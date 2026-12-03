import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, Globe } from "lucide-react";
import MessageBubble from "./MessageBubble";
import EmptyState from "./EmptyState";
import AiPresence from "../ui/AiPresence";
import { useMessageStore } from "../../stores/message.store";
import type {
  Attachment,
  SourceCitation,
  WebSearchMetadata,
} from "../../types/api.types";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  attachments?: Attachment[];
  sources?: SourceCitation[];
  webSearch?: WebSearchMetadata;
  feedback?: "up" | "down" | null;
  isError?: boolean;
}

interface ChatMessagesProps {
  messages: ChatMessage[];
  onRegenerate?: () => void;
  onRetry?: (messageId: string) => void;
  onFeedback?: (messageId: string, feedback: "up" | "down" | null) => void;
}

export default function ChatMessages({
  messages,
  onRegenerate,
  onRetry,
  onFeedback,
}: ChatMessagesProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const isLoading = useMessageStore((state) => state.isLoading);
  const isSearching = useMessageStore((state) => state.isSearching);

  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 120;
    isNearBottomRef.current = nearBottom;
    setShowScrollButton(!nearBottom && el.scrollHeight > el.clientHeight + 100);
  }, []);

  // Auto-scroll only when the user is already near the bottom
  useEffect(() => {
    if (isNearBottomRef.current) {
      bottomRef.current?.scrollIntoView({
        behavior: isLoading ? "auto" : "smooth",
      });
    }
  }, [messages, isLoading]);

  const scrollToLatest = () => {
    isNearBottomRef.current = true;
    setShowScrollButton(false);
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // Find last assistant message index
  let lastAssistantId: string | null = null;
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === "assistant") {
      lastAssistantId = messages[i].id;
      break;
    }
  }

  const lastMessage = messages[messages.length - 1];
  const isWaitingFirstToken =
    isLoading &&
    (!lastMessage ||
      lastMessage.role !== "assistant" ||
      lastMessage.content.length === 0);

  // Filter out empty placeholder bubble while waiting for first token so only thinking indicator shows
  const visibleMessages = messages.filter(
    (m) => !(isLoading && m.role === "assistant" && m.content.length === 0)
  );

  return (
    <div className="relative flex-1 min-h-0 flex flex-col">
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 sm:py-6"
      >
        <div className="mx-auto max-w-4xl space-y-5">
          {visibleMessages.length === 0 && !isLoading ? (
            <EmptyState />
          ) : (
            visibleMessages.map((msg) => (
              <MessageBubble
                key={msg.id}
                id={msg.id}
                role={msg.role}
                content={msg.content}
                timestamp={msg.timestamp}
                attachments={msg.attachments}
                sources={msg.sources}
                webSearch={msg.webSearch}
                feedback={msg.feedback}
                isError={msg.isError}
                isLatestAssistant={msg.id === lastAssistantId}
                isStreaming={isLoading && msg.id === lastAssistantId}
                onRegenerate={onRegenerate}
                onRetry={onRetry}
                onFeedback={onFeedback}
              />
            ))
          )}

          {isWaitingFirstToken && (
            <div className="flex justify-start items-center">
              <div className="galaxy-glass rounded-2xl px-4 py-3 flex items-center gap-3">
                <AiPresence state="thinking" size={22} />
                <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {isSearching ? (
                    <>
                      <Globe size={14} className="text-blue-400 animate-pulse" />
                      <span>Searching live web sources...</span>
                    </>
                  ) : (
                    <span>Thinking...</span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} className="h-2" />
        </div>
      </div>

      {/* Scroll-to-latest control */}
      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToLatest}
          aria-label="Scroll to latest message"
          title="Scroll to latest"
          className="
            absolute bottom-4 right-5 z-20
            h-9 px-3 rounded-full
            galaxy-glass-elevated
            text-xs font-medium text-slate-800 dark:text-white
            inline-flex items-center gap-1.5
            hover:scale-105 active:scale-95 transition
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
          "
        >
          <ArrowDown size={14} />
          <span className="hidden sm:inline">Latest</span>
        </button>
      )}
    </div>
  );
}
