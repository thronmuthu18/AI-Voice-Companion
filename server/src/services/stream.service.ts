import { ProviderRouter } from "../providers/provider.router";
import { messageService } from "./message.service";
import { conversationManager } from "./conversationManager";
import { summarizerService } from "./summarizer";
import { promptBuilder } from "./promptBuilder";
import { contextService } from "./context.service";
import { detectLanguage } from "../utils/langDetector";
import {
  webSearchService,
  WebSearchMetadata,
  WebSearchMode,
  WebSearchResult,
} from "./webSearch.service";

export interface StreamResponseOptions {
  webSearchMode?: WebSearchMode;
  hasAttachments?: boolean;
}

export interface StreamResponsePayload {
  stream: AsyncGenerator<string, void, unknown>;
  sources: WebSearchResult[];
  webSearch: WebSearchMetadata;
}

export class StreamService {
  async streamResponse(
    chatId: string,
    options: StreamResponseOptions = {}
  ): Promise<StreamResponsePayload> {
    const messages = await messageService.getConversationHistory(chatId);
    if (messages.length === 0) {
      throw new Error("No conversation history found to stream response.");
    }

    const lastMsg = messages[messages.length - 1];
    const latestUserText =
      typeof lastMsg.content === "string"
        ? lastMsg.content
        : lastMsg.content.find((c: any) => c.type === "text")?.text || "";

    const webSearchMode: WebSearchMode = options.webSearchMode || "auto";
    const hasAttachments = !!options.hasAttachments || Array.isArray(lastMsg.content);

    // 1. Language Intelligence: Detect language dynamically
    const detectedLang = detectLanguage(latestUserText);

    // 2. Context Manager turns tracking
    const session = conversationManager.getOrCreateSession(chatId);
    conversationManager.incrementUserTurn(chatId);
    conversationManager.updateSessionLanguage(chatId, detectedLang);
    conversationManager.updateState(chatId, "PROCESSING");

    // 3. Determine whether to execute real Web Search
    let sources: WebSearchResult[] = [];
    let webSearch: WebSearchMetadata = {
      used: false,
      mode: webSearchMode,
      status: "disabled",
    };
    let webSearchSection = "";

    const shouldSearch =
      webSearchMode === "on" ||
      (webSearchMode === "auto" && webSearchService.needsWebSearch(latestUserText, hasAttachments));

    if (shouldSearch) {
      const searchResult = await webSearchService.search(latestUserText, webSearchMode);
      sources = searchResult.results;
      webSearch = searchResult.metadata;

      if (sources.length > 0) {
        webSearchSection = webSearchService.buildSearchContextBlock(latestUserText, sources);
      } else if (webSearchMode === "on" || webSearch.status !== "unavailable") {
        webSearchSection =
          `[Live Web Search Status]: Live web search could not retrieve verified results (${webSearch.error || "unavailable"}).\n` +
          `Do NOT claim you searched the web or invent live URLs/facts. Briefly state that live search was unavailable, and help using established knowledge where safe.`;
      }
    }

    // 4. Run Rolling Summary & Active Context in parallel for lower TTFT
    const [rollingSummary, activeCtx] = await Promise.all([
      summarizerService.getOrUpdateSummary(chatId, messages),
      contextService.getActiveContext(chatId),
    ]);
    const resolvedContext = contextService.resolveReferences("", activeCtx);

    // 5. Prompt Builder compilation
    const { systemPrompt, finalUserMessage } = promptBuilder.buildPrompt(
      latestUserText,
      detectedLang,
      rollingSummary,
      resolvedContext,
      session,
      webSearchSection
    );

    // 6. Map users multimodal block parts if they uploaded images
    let userContent: any = finalUserMessage;
    if (Array.isArray(lastMsg.content)) {
      userContent = lastMsg.content.map((block: any) => {
        if (block.type === "text") {
          return { type: "text", text: finalUserMessage };
        }
        return block; // retains base64 images
      });
    }

    // Include up to last 8 prior messages for conversational continuity without heavy payload
    const recentPriorMessages = messages.slice(Math.max(0, messages.length - 9), messages.length - 1);
    const chatHistory = [
      {
        role: "system" as const,
        content: systemPrompt,
      },
      ...recentPriorMessages.map((m) => ({
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
      })),
      {
        role: "user" as const,
        content: userContent,
      },
    ];

    const provider = ProviderRouter.getProviderForAction("chat");
    const startTime = Date.now();

    let stream;
    // 7. Error Recovery: retry once on connection timeouts
    try {
      stream = await provider.streamChat(chatHistory);
    } catch (err) {
      console.warn("[StreamService] Gemini connection failed. Retrying once...", err);
      await new Promise((resolve) => setTimeout(resolve, 400));
      stream = await provider.streamChat(chatHistory);
    }

    // 8. Stream output wrap mapping: logs metrics and state transitions
    const responseGenerator = async function* () {
      let isFirstToken = true;
      try {
        for await (const token of stream) {
          if (isFirstToken) {
            const firstTokenTime = Date.now();
            console.log(`[StreamService] First response token received in ${firstTokenTime - startTime}ms`);
            isFirstToken = false;
          }
          yield token;
        }
        const finishTime = Date.now();
        console.log(`[StreamService] Streaming finished. Total response time: ${finishTime - startTime}ms`);
        conversationManager.incrementAssistantTurn(chatId);
        conversationManager.updateState(chatId, "IDLE");
      } catch (streamError) {
        console.error("[StreamService] Token stream generation error:", streamError);
        conversationManager.updateState(chatId, "ERROR");
        throw streamError;
      }
    };

    return {
      stream: responseGenerator(),
      sources,
      webSearch,
    };
  }
}

export const streamService = new StreamService();