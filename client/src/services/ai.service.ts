import api from "./api";
import type {
  AIChatResponse,
  Attachment,
  SourceCitation,
  WebSearchMetadata,
  WebSearchMode,
} from "../types/api.types";
import { API_BASE_URL, TOKEN_KEY } from "../lib/constants";

export interface StreamMetaEvent {
  webSearch?: WebSearchMetadata;
  sources?: SourceCitation[];
}

export interface SearchStatusResponse {
  success: boolean;
  available: boolean;
  provider: string | null;
}

export class AIService {
  async getSearchStatus(): Promise<SearchStatusResponse> {
    const response = await api.get<SearchStatusResponse>("/ai/search-status");
    return response.data;
  }

  async generateResponse(
    chatId: string,
    message: string,
    attachments?: Attachment[]
  ): Promise<AIChatResponse> {
    const response = await api.post<AIChatResponse>("/ai/chat", {
      chatId,
      message,
      attachments,
    });

    return response.data;
  }

  async streamResponse(
    chatId: string,
    message: string,
    onMessage: (token: string) => void,
    onComplete?: () => void,
    attachments?: Attachment[],
    options?: {
      webSearchMode?: WebSearchMode;
      onMeta?: (meta: StreamMetaEvent) => void;
    }
  ): Promise<void> {
    const token = localStorage.getItem(TOKEN_KEY);

    const response = await fetch(`${API_BASE_URL}/ai/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        chatId,
        message,
        attachments: attachments || [],
        webSearchMode: options?.webSearchMode || "auto",
      }),
    });

    if (!response.ok) {
      const errBody = await response.json().catch(() => ({}));
      const err: any = new Error(
        errBody.message || `Request failed with status ${response.status}`
      );
      err.code = errBody.code;
      err.feature = errBody.feature;
      err.plan = errBody.plan;
      err.used = errBody.used;
      err.limit = errBody.limit;
      err.remaining = errBody.remaining;
      err.resetAt = errBody.resetAt;
      err.upgradeAvailable = errBody.upgradeAvailable;
      err.availablePlans = errBody.availablePlans;
      throw err;
    }

    if (!response.body) {
      throw new Error("Streaming not supported");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let sseBuffer = "";
    let completedCalled = false;

    const processLines = (lines: string[]) => {
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith("data:")) continue;
        const jsonStr = trimmed.slice(5).trim();
        if (!jsonStr) continue;

        try {
          const json = JSON.parse(jsonStr);

          if (json.webSearch || json.sources) {
            options?.onMeta?.({
              webSearch: json.webSearch,
              sources: json.sources,
            });
          }

          if (json.token) {
            onMessage(json.token);
          }

          if (json.done && !completedCalled) {
            completedCalled = true;
            onComplete?.();
          }
        } catch {
          // ignore partial/malformed SSE lines
        }
      }
    };

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        if (sseBuffer.trim().length > 0) {
          processLines(sseBuffer.split("\n"));
        }
        if (!completedCalled) {
          completedCalled = true;
          onComplete?.();
        }
        break;
      }

      sseBuffer += decoder.decode(value, { stream: true });
      const lines = sseBuffer.split("\n");
      sseBuffer = lines.pop() || "";
      processLines(lines);
    }
  }
}

export const aiService = new AIService();
