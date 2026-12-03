import { create } from "zustand";
import { messageService } from "../services/message.service";
import { aiService } from "../services/ai.service";
import type {
  Message,
  Attachment,
  WebSearchMode,
  WebSearchMetadata,
  SourceCitation,
} from "../types/api.types";
import { useSubscriptionStore } from "./subscription.store";

interface MessageState {
  messages: Message[];
  isLoading: boolean;
  isSearching: boolean;
  webSearchMode: WebSearchMode;

  setWebSearchMode: (mode: WebSearchMode) => void;
  fetchMessages: (chatId: string) => Promise<void>;
  sendMessage: (
    chatId: string,
    content: string,
    attachments?: Attachment[],
    onToken?: (token: string) => void,
    webSearchModeOverride?: WebSearchMode
  ) => Promise<void>;
  regenerateLastResponse: (chatId: string) => Promise<void>;
  retryMessage: (chatId: string, failedMessageId: string) => Promise<void>;
  submitFeedback: (messageId: string, feedback: "up" | "down" | null) => Promise<void>;
  clearMessages: () => void;
}

export const useMessageStore = create<MessageState>((set, get) => ({
  messages: [],
  isLoading: false,
  isSearching: false,
  webSearchMode:
    (localStorage.getItem("champai_web_search_mode") as WebSearchMode) || "auto",

  setWebSearchMode(mode) {
    localStorage.setItem("champai_web_search_mode", mode);
    set({ webSearchMode: mode });
  },

  async fetchMessages(chatId) {
    set({ isLoading: true, isSearching: false });

    try {
      const messages = await messageService.getMessages(chatId);

      set({
        messages,
        isLoading: false,
      });
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },

  async sendMessage(
    chatId,
    content,
    attachments,
    onToken,
    webSearchModeOverride
  ) {
    const assistantMsgId = crypto.randomUUID();
    const activeSearchMode = webSearchModeOverride || get().webSearchMode;

    set({
      isLoading: true,
      isSearching: activeSearchMode === "on",
    });

    try {
      // Save user message in the database
      const userMessage = await messageService.sendMessage(
        chatId,
        content,
        attachments
      );

      // Append user message and streaming placeholder immediately
      const placeholderAssistantMsg: Message = {
        _id: assistantMsgId,
        chatId,
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      set((state) => ({
        messages: [...state.messages, userMessage, placeholderAssistantMsg],
      }));

      await streamIntoPlaceholder({
        chatId,
        content,
        attachments,
        assistantMsgId,
        webSearchMode: activeSearchMode,
        onToken,
        set,
      });
    } catch (error: any) {
      handleSendError(error, assistantMsgId, set);
    }
  },

  async regenerateLastResponse(chatId) {
    const { messages, isLoading, webSearchMode } = get();
    if (isLoading || messages.length === 0) return;

    // Find latest user message
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
      const role = messages[i].role || messages[i].sender;
      if (role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex === -1) return;

    const lastUserMsg = messages[lastUserIndex];
    const trailingMessages = messages.slice(lastUserIndex + 1);

    // Delete persisted trailing assistant messages if they have real MongoDB IDs
    for (const msg of trailingMessages) {
      if (msg._id && /^[a-f\d]{24}$/i.test(msg._id)) {
        await messageService.deleteMessage(msg._id).catch(() => {});
      }
    }

    const assistantMsgId = crypto.randomUUID();
    const placeholderAssistantMsg: Message = {
      _id: assistantMsgId,
      chatId,
      role: "assistant",
      content: "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    set({
      isLoading: true,
      isSearching: webSearchMode === "on",
      messages: [...messages.slice(0, lastUserIndex + 1), placeholderAssistantMsg],
    });

    try {
      await streamIntoPlaceholder({
        chatId,
        content: lastUserMsg.content,
        attachments: lastUserMsg.attachments,
        assistantMsgId,
        webSearchMode,
        set,
      });
    } catch (error: any) {
      handleSendError(error, assistantMsgId, set);
    }
  },

  async retryMessage(chatId, failedMessageId) {
    const { messages, isLoading, webSearchMode } = get();
    if (isLoading) return;

    const failedIdx = messages.findIndex((m) => m._id === failedMessageId);
    if (failedIdx <= 0) return;

    // Find preceding user message
    let userMsg: Message | null = null;
    for (let i = failedIdx - 1; i >= 0; i--) {
      const role = messages[i].role || messages[i].sender;
      if (role === "user") {
        userMsg = messages[i];
        break;
      }
    }
    if (!userMsg) return;

    const assistantMsgId = crypto.randomUUID();
    set({
      isLoading: true,
      isSearching: webSearchMode === "on",
      messages: messages.map((m) =>
        m._id === failedMessageId
          ? { ...m, _id: assistantMsgId, content: "", isError: false }
          : m
      ),
    });

    try {
      await streamIntoPlaceholder({
        chatId,
        content: userMsg.content,
        attachments: userMsg.attachments,
        assistantMsgId,
        webSearchMode,
        set,
      });
    } catch (error: any) {
      handleSendError(error, assistantMsgId, set);
    }
  },

  async submitFeedback(messageId, feedback) {
    set((state) => ({
      messages: state.messages.map((m) =>
        m._id === messageId ? { ...m, feedback } : m
      ),
    }));

    if (/^[a-f\d]{24}$/i.test(messageId)) {
      await messageService.updateFeedback(messageId, feedback).catch((err) => {
        console.error("Failed to persist feedback:", err);
      });
    }
  },

  clearMessages() {
    set({
      messages: [],
      isLoading: false,
      isSearching: false,
    });
  },
}));

async function streamIntoPlaceholder(params: {
  chatId: string;
  content: string;
  attachments?: Attachment[];
  assistantMsgId: string;
  webSearchMode: WebSearchMode;
  onToken?: (token: string) => void;
  set: (partial: any) => void;
}) {
  const {
    chatId,
    content,
    attachments,
    assistantMsgId,
    webSearchMode,
    onToken,
    set,
  } = params;

  let bufferedTokens = "";
  let rafScheduled = false;

  const flushTokens = () => {
    rafScheduled = false;
    if (!bufferedTokens) return;
    const chunk = bufferedTokens;
    bufferedTokens = "";
    set((state: MessageState) => ({
      messages: state.messages.map((m) =>
        m._id === assistantMsgId ? { ...m, content: m.content + chunk } : m
      ),
    }));
  };

  await aiService.streamResponse(
    chatId,
    content,
    (token) => {
      bufferedTokens += token;
      if (!rafScheduled) {
        rafScheduled = true;
        requestAnimationFrame(flushTokens);
      }
      if (onToken) {
        onToken(token);
      }
    },
    async () => {
      flushTokens();
      try {
        const messages = await messageService.getMessages(chatId);
        set({ messages, isLoading: false, isSearching: false });

        // Automatically speak response if Auto Speak preference is active
        const autoSpeak = localStorage.getItem("champai_auto_speak") === "true";
        if (autoSpeak && messages.length > 0) {
          const lastMsg = messages[messages.length - 1];
          const role = lastMsg.role || lastMsg.sender || "user";
          if (role === "assistant") {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(lastMsg.content);
            const isTamil = /[\u0B80-\u0BFF]/.test(lastMsg.content);
            const targetLang = isTamil ? "ta-IN" : "en-US";
            utterance.lang = targetLang;

            const voices = window.speechSynthesis.getVoices();
            const matchingVoices = voices.filter(
              (v) =>
                v.lang.startsWith(targetLang) ||
                v.lang.startsWith(isTamil ? "ta" : "en")
            );

            const bestVoice =
              matchingVoices.find((v) =>
                v.name.toLowerCase().includes("google")
              ) ||
              matchingVoices.find((v) =>
                v.name.toLowerCase().includes("microsoft")
              ) ||
              matchingVoices.find((v) =>
                v.name.toLowerCase().includes("natural")
              ) ||
              matchingVoices[0];

            if (bestVoice) {
              utterance.voice = bestVoice;
            }
            window.speechSynthesis.speak(utterance);
          }
        }
      } catch {
        set({ isLoading: false, isSearching: false });
      }
    },
    attachments,
    {
      webSearchMode,
      onMeta: (meta: { webSearch?: WebSearchMetadata; sources?: SourceCitation[] }) => {
        set((state: MessageState) => ({
          isSearching: false,
          messages: state.messages.map((m) =>
            m._id === assistantMsgId
              ? {
                  ...m,
                  webSearch: meta.webSearch ?? m.webSearch,
                  sources: meta.sources ?? m.sources,
                }
              : m
          ),
        }));
      },
    }
  );
}

function handleSendError(
  error: any,
  assistantMsgId: string,
  set: (partial: any) => void
) {
  if (error.code === "APP_DAILY_QUOTA_EXCEEDED") {
    set((state: MessageState) => ({
      isLoading: false,
      isSearching: false,
      messages: state.messages.filter((m) => m._id !== assistantMsgId),
    }));

    useSubscriptionStore.getState().openQuotaModal({
      feature: error.feature,
      plan: error.plan,
      used: error.used,
      limit: error.limit,
      resetAt: error.resetAt,
      upgradeAvailable: error.upgradeAvailable,
      availablePlans: error.availablePlans,
    });
  } else {
    set((state: MessageState) => ({
      isLoading: false,
      isSearching: false,
      messages: state.messages.map((m) =>
        m._id === assistantMsgId
          ? {
              ...m,
              isError: true,
              content: error.message || "Failed to generate response.",
            }
          : m
      ),
    }));
  }
}
