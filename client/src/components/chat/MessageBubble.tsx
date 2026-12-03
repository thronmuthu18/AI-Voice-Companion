import {
  Copy,
  Check,
  Volume2,
  VolumeX,
  FileText,
  Maximize2,
  Download,
  X,
  Globe,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
} from "lucide-react";
import { memo, useMemo, useState, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import type {
  Attachment,
  SourceCitation,
  WebSearchMetadata,
} from "../../types/api.types";
import { API_BASE_URL } from "../../lib/constants";

interface MessageBubbleProps {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp?: string;
  attachments?: Attachment[];
  sources?: SourceCitation[];
  webSearch?: WebSearchMetadata;
  feedback?: "up" | "down" | null;
  isError?: boolean;
  isLatestAssistant?: boolean;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onRetry?: (messageId: string) => void;
  onFeedback?: (messageId: string, feedback: "up" | "down" | null) => void;
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const raw = String(children).replace(/\n$/, "");
  const match = /language-(\w+)/.exec(className || "");
  const lang = match?.[1] || "code";

  const copyCode = async () => {
    await navigator.clipboard.writeText(raw);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1500);
  };

  return (
    <div className="my-3 rounded-xl overflow-hidden border border-slate-300/50 dark:border-white/10 bg-slate-950/90 text-slate-100 shadow-md">
      <div className="flex items-center justify-between px-3.5 py-1.5 bg-white/[0.05] border-b border-white/10 text-[11px] text-slate-400">
        <span className="font-mono uppercase tracking-wider">{lang}</span>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex items-center gap-1 text-slate-300 hover:text-white transition"
        >
          {copiedCode ? <Check size={12} /> : <Copy size={12} />}
          <span>{copiedCode ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs sm:text-[13px] leading-relaxed font-mono">
        <code>{raw}</code>
      </pre>
    </div>
  );
}

/**
 * Links inline [1], [2] citations to verified source URLs outside code blocks.
 */
function linkifyInlineCitations(
  markdown: string,
  sources?: SourceCitation[]
): string {
  if (!sources || sources.length === 0) return markdown;

  // Split around fenced code blocks and inline code so we never rewrite code
  const segments = markdown.split(/(```[\s\S]*?```|`[^`]*`)/g);
  return segments
    .map((segment, idx) => {
      if (idx % 2 === 1) return segment;
      return segment.replace(/\[(\d{1,2})\](?!\()/g, (full, numStr) => {
        const index = parseInt(numStr, 10) - 1;
        const source = sources[index];
        if (!source) return full;
        return `[[${numStr}]](${source.url})`;
      });
    })
    .join("");
}

function MessageBubbleInner({
  id,
  role,
  content,
  timestamp,
  attachments,
  sources,
  webSearch,
  feedback,
  isError,
  isLatestAssistant,
  isStreaming,
  onRegenerate,
  onRetry,
  onFeedback,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [isPlayingSpeech, setIsPlayingSpeech] = useState(false);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);

  const isUser = role === "user";
  const hasErrorState = Boolean(isError || (!isUser && content.startsWith("❌ Error:")));
  const backendRoot = API_BASE_URL.replace("/api", "");

  const processedContent = useMemo(
    () => (isUser ? content : linkifyInlineCitations(content, sources)),
    [content, isUser, sources]
  );

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSpeak = () => {
    if (isPlayingSpeech) {
      window.speechSynthesis.cancel();
      setIsPlayingSpeech(false);
      return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(content);
    const isTamil = /[\u0B80-\u0BFF]/.test(content);
    const targetLang = isTamil ? "ta-IN" : "en-US";
    utterance.lang = targetLang;

    const voices = window.speechSynthesis.getVoices();
    const matchingVoices = voices.filter(
      (v) =>
        v.lang.startsWith(targetLang) ||
        v.lang.startsWith(isTamil ? "ta" : "en")
    );

    const bestVoice =
      matchingVoices.find((v) => v.name.toLowerCase().includes("google")) ||
      matchingVoices.find((v) => v.name.toLowerCase().includes("microsoft")) ||
      matchingVoices.find((v) => v.name.toLowerCase().includes("natural")) ||
      matchingVoices[0];

    if (bestVoice) utterance.voice = bestVoice;

    utterance.onend = () => setIsPlayingSpeech(false);
    utterance.onerror = () => setIsPlayingSpeech(false);

    setIsPlayingSpeech(true);
    window.speechSynthesis.speak(utterance);
  };

  useEffect(() => {
    return () => {
      if (isPlayingSpeech) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isPlayingSpeech]);

  const showSearchSuccess =
    !isUser && webSearch?.status === "success" && sources && sources.length > 0;
  const showSearchWarning =
    !isUser &&
    webSearch &&
    (webSearch.status === "unavailable" ||
      webSearch.status === "error" ||
      webSearch.status === "no_results");

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`
          group relative max-w-[92%] sm:max-w-3xl rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4
          transition-colors duration-200
          ${
            isUser
              ? "bg-gradient-to-br from-blue-600/90 via-indigo-600/90 to-violet-600/85 text-white border border-blue-400/30 shadow-lg shadow-indigo-500/15"
              : "galaxy-glass text-slate-900 dark:text-slate-100"
          }
        `}
      >
        {/* Live Web Search Status Badges */}
        {showSearchSuccess && (
          <div className="mb-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-[11px] font-medium text-blue-700 dark:text-blue-200">
            <Globe size={12} className="text-blue-500 dark:text-blue-300" />
            <span>
              Web Search • {sources.length} {sources.length === 1 ? "source" : "sources"}
            </span>
          </div>
        )}

        {showSearchWarning && (
          <div className="mb-2.5 flex items-start gap-2 px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-300">
            <AlertTriangle size={14} className="shrink-0 mt-0.5" />
            <span>
              {webSearch.error ||
                "Live web search was unavailable; response uses model knowledge."}
            </span>
          </div>
        )}

        {/* Attachments */}
        {attachments &&
          attachments.map((att, idx) => {
            const isImage = att.mimeType.startsWith("image/");
            const fullUrl =
              att.url.startsWith("http") || att.url.startsWith("data:")
                ? att.url
                : `${backendRoot}${att.url}`;

            if (isImage) {
              return (
                <div
                  key={idx}
                  className="relative group/img max-w-full inline-block rounded-xl overflow-hidden border border-white/15 bg-slate-950/25 mb-3 cursor-pointer"
                >
                  <img
                    src={fullUrl}
                    alt={att.name}
                    className="max-h-64 max-w-full object-contain transition duration-300 group-hover/img:scale-[1.02]"
                  />
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover/img:opacity-100 transition duration-200 flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setExpandedImageUrl(fullUrl)}
                      className="p-2 rounded-xl bg-slate-900/85 border border-white/15 text-white hover:bg-slate-800 transition"
                      title="Expand Image"
                      aria-label="Expand Image"
                    >
                      <Maximize2 size={15} />
                    </button>
                    <a
                      href={fullUrl}
                      download={att.name}
                      onClick={(e) => e.stopPropagation()}
                      className="p-2 rounded-xl bg-slate-900/85 border border-white/15 text-white hover:bg-slate-800 transition"
                      title="Download Image"
                      aria-label="Download Image"
                    >
                      <Download size={15} />
                    </a>
                  </div>
                </div>
              );
            }

            return (
              <a
                key={idx}
                href={fullUrl}
                download={att.name}
                className="flex items-center gap-3 rounded-xl border border-white/15 bg-slate-950/35 p-3 mb-3 max-w-md hover:bg-slate-900/50 transition text-slate-100"
              >
                <div className="p-2 rounded-lg bg-blue-500/15 border border-blue-400/25 text-blue-400">
                  <FileText size={18} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs sm:text-sm font-semibold truncate text-white">
                    {att.name}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {(att.size / 1024).toFixed(1)} KB • Document
                  </p>
                </div>
              </a>
            );
          })}

        {/* Message Body */}
        {isUser ? (
          <p className="whitespace-pre-wrap break-words text-sm sm:text-[15px] leading-relaxed">
            {content}
          </p>
        ) : (
          <div className="text-sm sm:text-[15px] leading-relaxed break-words space-y-2.5">
            {hasErrorState ? (
              <div className="flex flex-col gap-2.5 text-red-600 dark:text-red-300">
                <p className="whitespace-pre-wrap">{content}</p>
                {onRetry && (
                  <button
                    type="button"
                    onClick={() => onRetry(id)}
                    className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-xs font-semibold transition"
                  >
                    <RotateCcw size={13} /> Retry Response
                  </button>
                )}
              </div>
            ) : (
              <ReactMarkdown
                components={{
                  h1: ({ children }) => (
                    <h1 className="text-lg font-bold mt-3 mb-1.5 text-slate-900 dark:text-white">
                      {children}
                    </h1>
                  ),
                  h2: ({ children }) => (
                    <h2 className="text-base font-bold mt-3 mb-1.5 text-slate-900 dark:text-white">
                      {children}
                    </h2>
                  ),
                  h3: ({ children }) => (
                    <h3 className="text-sm font-bold mt-2.5 mb-1 text-slate-900 dark:text-white">
                      {children}
                    </h3>
                  ),
                  p: ({ children }) => (
                    <p className="leading-relaxed">{children}</p>
                  ),
                  ul: ({ children }) => (
                    <ul className="list-disc pl-5 space-y-1 my-1.5">{children}</ul>
                  ),
                  ol: ({ children }) => (
                    <ol className="list-decimal pl-5 space-y-1 my-1.5">{children}</ol>
                  ),
                  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                  blockquote: ({ children }) => (
                    <blockquote className="border-l-2 border-indigo-400/60 pl-3.5 py-0.5 my-2 text-slate-600 dark:text-slate-300 italic">
                      {children}
                    </blockquote>
                  ),
                  a: ({ href, children }) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:underline font-medium inline-flex items-center gap-0.5"
                    >
                      {children}
                    </a>
                  ),
                  table: ({ children }) => (
                    <div className="my-3 overflow-x-auto rounded-xl border border-slate-300/50 dark:border-white/10">
                      <table className="w-full text-left text-xs sm:text-sm border-collapse">
                        {children}
                      </table>
                    </div>
                  ),
                  thead: ({ children }) => (
                    <thead className="bg-slate-200/50 dark:bg-white/[0.06] text-slate-900 dark:text-white">
                      {children}
                    </thead>
                  ),
                  th: ({ children }) => (
                    <th className="px-3 py-2 font-semibold border-b border-slate-300/50 dark:border-white/10">
                      {children}
                    </th>
                  ),
                  td: ({ children }) => (
                    <td className="px-3 py-2 border-b border-slate-200/40 dark:border-white/[0.06]">
                      {children}
                    </td>
                  ),
                  code: ({ className, children, ...props }) => {
                    const isBlock = Boolean(className) || String(children).includes("\n");
                    if (isBlock) {
                      return <CodeBlock className={className}>{children}</CodeBlock>;
                    }
                    return (
                      <code
                        className="px-1.5 py-0.5 rounded-md bg-slate-200/70 dark:bg-white/10 font-mono text-[0.88em] text-indigo-700 dark:text-indigo-200"
                        {...props}
                      >
                        {children}
                      </code>
                    );
                  },
                }}
              >
                {processedContent}
              </ReactMarkdown>
            )}
          </div>
        )}

        {/* Verified Web Search Sources */}
        {!isUser && sources && sources.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-200/40 dark:border-white/10 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Sources
            </p>
            <div className="grid sm:grid-cols-2 gap-2">
              {sources.map((src, idx) => (
                <a
                  key={`${src.url}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group/src flex items-start justify-between gap-2 rounded-xl border border-slate-200/50 dark:border-white/10 bg-white/35 dark:bg-white/[0.04] hover:bg-white/60 dark:hover:bg-white/[0.09] px-3 py-2 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center justify-center h-4 min-w-[16px] px-1 rounded bg-blue-500/20 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                        {idx + 1}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {src.domain}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-slate-900 dark:text-slate-100 line-clamp-1 mt-0.5 group-hover/src:text-blue-600 dark:group-hover/src:text-blue-300">
                      {src.title}
                    </p>
                  </div>
                  <ExternalLink
                    size={12}
                    className="shrink-0 mt-1 text-slate-400 group-hover/src:text-blue-400"
                  />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Footer: Timestamp & Message Actions */}
        <div className="mt-2.5 flex items-center justify-between gap-3 pt-1">
          {timestamp ? (
            <span className="text-[11px] opacity-60">{timestamp}</span>
          ) : (
            <span />
          )}

          {!isStreaming && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy message"
                title="Copy"
                className={`p-1.5 rounded-lg transition ${
                  isUser
                    ? "text-white/75 hover:text-white hover:bg-white/15"
                    : "text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10"
                }`}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
              </button>

              {!isUser && !hasErrorState && (
                <>
                  <button
                    type="button"
                    onClick={handleSpeak}
                    aria-label={isPlayingSpeech ? "Stop reading aloud" : "Read aloud"}
                    title={isPlayingSpeech ? "Stop Speaking" : "Read Aloud"}
                    className={`p-1.5 rounded-lg transition ${
                      isPlayingSpeech
                        ? "text-blue-500 bg-blue-500/15"
                        : "text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10"
                    }`}
                  >
                    {isPlayingSpeech ? <VolumeX size={14} /> : <Volume2 size={14} />}
                  </button>

                  {isLatestAssistant && onRegenerate && (
                    <button
                      type="button"
                      onClick={onRegenerate}
                      aria-label="Regenerate response"
                      title="Regenerate response"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-white/40 dark:hover:bg-white/10 transition"
                    >
                      <RefreshCw size={14} />
                    </button>
                  )}

                  {onFeedback && (
                    <>
                      <button
                        type="button"
                        onClick={() => onFeedback(id, feedback === "up" ? null : "up")}
                        aria-label="Helpful response"
                        title="Good response"
                        className={`p-1.5 rounded-lg transition ${
                          feedback === "up"
                            ? "text-emerald-500 bg-emerald-500/15"
                            : "text-slate-400 hover:text-emerald-500 hover:bg-white/40 dark:hover:bg-white/10"
                        }`}
                      >
                        <ThumbsUp size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onFeedback(id, feedback === "down" ? null : "down")}
                        aria-label="Unhelpful response"
                        title="Poor response"
                        className={`p-1.5 rounded-lg transition ${
                          feedback === "down"
                            ? "text-amber-500 bg-amber-500/15"
                            : "text-slate-400 hover:text-amber-500 hover:bg-white/40 dark:hover:bg-white/10"
                        }`}
                      >
                        <ThumbsDown size={13} />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Full screen modal overlay for image zoom */}
      {expandedImageUrl && (
        <div
          onClick={() => setExpandedImageUrl(null)}
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out"
        >
          <img
            src={expandedImageUrl}
            alt="Expanded preview"
            className="max-w-full max-h-full object-contain rounded-xl shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setExpandedImageUrl(null)}
            aria-label="Close preview"
            className="absolute top-6 right-6 rounded-full p-2.5 bg-slate-900/80 border border-slate-700 text-white hover:bg-slate-800 transition"
          >
            <X size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

const MessageBubble = memo(MessageBubbleInner);
export default MessageBubble;
