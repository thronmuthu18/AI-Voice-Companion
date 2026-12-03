import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/layout/AppShell";
import ChatMessages, { ChatMessage } from "../components/chat/ChatMessages";
import EmptyState from "../components/chat/EmptyState";
import ChatComposer from "../components/chat/ChatComposer";
import VoiceModeOverlay from "../components/chat/VoiceModeOverlay";
import { useChatStore } from "../stores/chat.store";
import { useMessageStore } from "../stores/message.store";
import { Upload } from "lucide-react";

export default function Chat() {
  const { currentChat, createChat, fetchChats } = useChatStore();
  const {
    messages,
    isLoading,
    sendMessage,
    fetchMessages,
    regenerateLastResponse,
    retryMessage,
    submitFeedback,
  } = useMessageStore();

  const [isDragging, setIsDragging] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [droppedFiles, setDroppedFiles] = useState<{
    files: File[];
    timestamp: number;
  } | null>(null);

  // Load messages whenever current chat changes
  useEffect(() => {
    if (currentChat?._id) {
      fetchMessages(currentChat._id).catch((err) => {
        console.error("Error fetching messages:", err);
      });
    }
  }, [currentChat?._id, fetchMessages]);

  const handleSend = async (content: string, attachments?: any[]) => {
    try {
      let chatId = currentChat?._id;

      if (!chatId) {
        const newChat = await createChat("New Chat");
        chatId = newChat._id;
      }

      await sendMessage(chatId, content, attachments);
      await fetchChats();
    } catch (err) {
      console.error("Failed to send message:", err);
    }
  };

  const handleRegenerate = async () => {
    if (!currentChat?._id) return;
    await regenerateLastResponse(currentChat._id);
  };

  const handleRetry = async (failedMessageId: string) => {
    if (!currentChat?._id) return;
    await retryMessage(currentChat._id, failedMessageId);
  };

  const handleFeedback = async (
    messageId: string,
    feedback: "up" | "down" | null
  ) => {
    await submitFeedback(messageId, feedback);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX;
    const y = e.clientY;

    if (
      x < rect.left ||
      x >= rect.right ||
      y < rect.top ||
      y >= rect.bottom
    ) {
      setIsDragging(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      setDroppedFiles({
        files,
        timestamp: Date.now(),
      });
    }
  };

  const formattedMessages: ChatMessage[] = useMemo(
    () =>
      messages.map((msg) => ({
        id: msg._id,
        role: msg.role || (msg as any).sender || "user",
        content: msg.content,
        attachments: msg.attachments,
        sources: msg.sources,
        webSearch: msg.webSearch,
        feedback: msg.feedback,
        isError: msg.isError,
        timestamp: msg.createdAt
          ? new Date(msg.createdAt).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })
          : undefined,
      })),
    [messages]
  );

  return (
    <AppShell noPadding noScroll>
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="relative flex flex-1 flex-col h-full min-h-0 overflow-hidden"
      >
        {/* Visual Drop Overlay */}
        {isDragging && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-md border-2 border-dashed border-blue-400/60 m-3 rounded-3xl pointer-events-none">
            <div className="p-4 rounded-2xl bg-blue-500/15 border border-blue-400/30 text-blue-400 mb-3">
              <Upload size={28} />
            </div>
            <h3 className="text-lg font-semibold text-white">Drop files to attach</h3>
            <p className="text-xs text-slate-400 mt-1">
              Images, PDF, Word, Excel, CSV, Text, Audio & Video
            </p>
          </div>
        )}

        {formattedMessages.length === 0 && !isLoading ? (
          <div className="flex-1 flex flex-col justify-between min-h-0">
            <div className="flex-1 flex items-center justify-center">
              <EmptyState />
            </div>
            <div className="w-full pb-2 sm:pb-6">
              <ChatComposer
                onSend={handleSend}
                isLoading={isLoading}
                droppedFiles={droppedFiles}
                onStartVoiceMode={() => setIsVoiceOpen(true)}
              />
            </div>
          </div>
        ) : (
          <>
            <ChatMessages
              messages={formattedMessages}
              onRegenerate={handleRegenerate}
              onRetry={handleRetry}
              onFeedback={handleFeedback}
            />
            <ChatComposer
              onSend={handleSend}
              isLoading={isLoading}
              droppedFiles={droppedFiles}
              onStartVoiceMode={() => setIsVoiceOpen(true)}
            />
          </>
        )}

        {/* Real-time Voice Conversation Overlay (Feature Frozen) */}
        <VoiceModeOverlay
          isOpen={isVoiceOpen}
          onClose={() => setIsVoiceOpen(false)}
        />
      </div>
    </AppShell>
  );
}
