import {
  Loader2,
  Mic,
  Paperclip,
  Image as ImageIcon,
  SendHorizontal,
  X,
  FileText,
  AlertCircle,
  RotateCcw,
  Headphones,
  Globe,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Attachment, WebSearchMode } from "../../types/api.types";
import api from "../../services/api";
import { aiService } from "../../services/ai.service";
import { API_BASE_URL } from "../../lib/constants";
import AiPresence from "../ui/AiPresence";
import { useMessageStore } from "../../stores/message.store";

interface ChatComposerProps {
  disabled?: boolean;
  isLoading?: boolean;
  onSend: (message: string, attachments?: Attachment[]) => void;
  droppedFiles?: { files: File[]; timestamp: number } | null;
  onStartVoiceMode?: () => void;
}

interface UploadingFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  progress: number;
  processing: boolean;
  error: string | null;
  file: File;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileTypeLabel(mimeType: string, filename: string): string {
  if (mimeType.startsWith("image/")) return "IMAGE";
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType.includes("wordprocessingml") || mimeType === "application/msword") return "DOCX";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "XLSX";
  if (mimeType === "text/csv") return "CSV";
  if (mimeType.startsWith("audio/")) return "AUDIO";
  if (mimeType.startsWith("video/")) return "VIDEO";
  const ext = filename.split(".").pop()?.toUpperCase();
  return ext && ext.length <= 5 ? ext : "FILE";
}

export default function ChatComposer({
  disabled = false,
  isLoading = false,
  onSend,
  droppedFiles = null,
  onStartVoiceMode,
}: ChatComposerProps) {
  const [message, setMessage] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);

  const { webSearchMode, setWebSearchMode } = useMessageStore();
  const [searchConfigured, setSearchConfigured] = useState<boolean | null>(null);

  const [speechLang, setSpeechLang] = useState(() => {
    return localStorage.getItem("champai_speech_lang") || "en-US";
  });

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Query non-secret backend search availability once on mount
  useEffect(() => {
    let mounted = true;
    aiService
      .getSearchStatus()
      .then((res) => {
        if (mounted) setSearchConfigured(res.available);
      })
      .catch(() => {
        if (mounted) setSearchConfigured(null);
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-resize textarea on input
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 176)}px`;
  }, [message]);

  // Handle forwarded dropped files from Chat view
  useEffect(() => {
    if (droppedFiles && droppedFiles.files.length > 0) {
      droppedFiles.files.forEach(uploadFile);
    }
  }, [droppedFiles]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, []);

  const uploadFile = async (file: File) => {
    const fileId = Math.random().toString(36).substring(2, 9);

    setUploadingFiles((prev) => [
      ...prev,
      {
        id: fileId,
        name: file.name,
        size: file.size,
        mimeType: file.type || "application/octet-stream",
        progress: 0,
        processing: false,
        error: null,
        file,
      },
    ]);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await api.post("/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          const progress = Math.round(
            (progressEvent.loaded * 100) / (progressEvent.total || 1)
          );
          setUploadingFiles((prev) =>
            prev.map((f) =>
              f.id === fileId
                ? { ...f, progress, processing: progress >= 100 }
                : f
            )
          );
        },
      });

      const att: Attachment = response.data.attachment;
      setAttachments((prev) => [...prev, att]);
      setUploadingFiles((prev) => prev.filter((f) => f.id !== fileId));
    } catch (err: any) {
      console.error("File upload failed:", file.name, err);
      const errorMsg =
        err.response?.data?.message || "Upload failed. Check file type or size (max 20MB).";
      setUploadingFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? { ...f, error: errorMsg, progress: 0, processing: false }
            : f
        )
      );
    }
  };

  const retryUpload = (id: string) => {
    const target = uploadingFiles.find((f) => f.id === id);
    if (!target) return;
    setUploadingFiles((prev) => prev.filter((f) => f.id !== id));
    uploadFile(target.file);
  };

  const cancelUpload = (id: string) => {
    setUploadingFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const removeAttachment = (idx: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSend = () => {
    const trimmed = message.trim();
    if (!trimmed && attachments.length === 0) return;
    if (disabled || isLoading || uploadingFiles.some((f) => !f.error)) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
    }

    onSend(trimmed, attachments);

    setMessage("");
    setAttachments([]);
    setUploadingFiles([]);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      files.forEach(uploadFile);
    }
    if (e.target) e.target.value = "";
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (disabled || isLoading) return;
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            uploadFile(file);
            e.preventDefault();
            break;
          }
        }
      }
    }
  };

  const toggleSpeechLang = () => {
    const nextLang = speechLang === "en-US" ? "ta-IN" : "en-US";
    setSpeechLang(nextLang);
    localStorage.setItem("champai_speech_lang", nextLang);
  };

  const cycleWebSearchMode = () => {
    const nextMode: WebSearchMode =
      webSearchMode === "auto" ? "on" : webSearchMode === "on" ? "off" : "auto";
    setWebSearchMode(nextMode);
  };

  const toggleListening = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert(
        "Speech recognition is not supported in this browser. Please use Google Chrome or Microsoft Edge."
      );
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      window.speechSynthesis.cancel();

      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = speechLang;

        recognition.onstart = () => setIsListening(true);

        recognition.onresult = (event: any) => {
          let finalTranscript = "";
          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript;
            }
          }

          if (finalTranscript) {
            setMessage((prev) => {
              const separator = prev ? " " : "";
              return prev + separator + finalTranscript.trim();
            });
          }
        };

        recognition.onerror = (e: any) => {
          console.error("Speech recognition error:", e);
          setIsListening(false);
        };

        recognition.onend = () => setIsListening(false);

        recognitionRef.current = recognition;
        recognition.start();
      } catch (err) {
        console.error("Failed to start speech recognition:", err);
        setIsListening(false);
      }
    }
  };

  const focusTextarea = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a") || target.closest("input")) {
      return;
    }
    textareaRef.current?.focus();
  };

  const isUploadingAny = uploadingFiles.some((f) => !f.error);
  const backendRoot = API_BASE_URL.replace("/api", "");
  const canSend =
    !disabled &&
    !isLoading &&
    !isUploadingAny &&
    (message.trim().length > 0 || attachments.length > 0);

  const searchLabel =
    webSearchMode === "on"
      ? "Web Search: On"
      : webSearchMode === "off"
      ? "Web Search: Off"
      : "Web Search: Auto";

  return (
    <div className="bg-transparent px-3 sm:px-6 pt-2 pb-safe">
      <div className="mx-auto max-w-4xl">
        {/* Hidden File & Image Pickers */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          multiple
          accept=".pdf,.docx,.doc,.txt,.md,.csv,.xlsx,.xls,.pptx,.ppt,.zip,.mp3,.wav,.mp4,image/*"
          className="hidden"
        />
        <input
          type="file"
          ref={imageInputRef}
          onChange={handleFileChange}
          multiple
          accept="image/*"
          className="hidden"
        />

        {/* Floating Glass Composer Surface */}
        <div
          onClick={focusTextarea}
          className={`
            galaxy-composer rounded-3xl p-3 sm:p-3.5 cursor-text
            ${isFocused ? "scale-[1.002]" : ""}
          `}
        >
          {/* Dedicated File & Image Attachment Area */}
          {(attachments.length > 0 || uploadingFiles.length > 0) && (
            <div
              aria-label="Selected attachments"
              className="flex flex-wrap gap-2.5 mb-3 pb-3 border-b border-slate-200/40 dark:border-white/10 max-h-44 overflow-y-auto"
            >
              {attachments.map((att, idx) => {
                const isImg = att.mimeType.startsWith("image/");
                const resolvedUrl =
                  att.url.startsWith("http") || att.url.startsWith("data:")
                    ? att.url
                    : `${backendRoot}${att.url}`;
                const typeLabel = getFileTypeLabel(att.mimeType, att.name);

                return (
                  <div
                    key={`att-${idx}-${att.name}`}
                    className="relative flex items-center gap-2.5 rounded-2xl border border-slate-200/60 dark:border-white/10 bg-white/50 dark:bg-slate-900/70 p-2 pr-8 shadow-sm max-w-[240px]"
                  >
                    <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl border border-slate-200/60 dark:border-white/10 bg-slate-100/80 dark:bg-slate-950/80 text-blue-500 overflow-hidden">
                      {isImg ? (
                        <img
                          src={resolvedUrl}
                          alt={att.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <FileText size={18} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {att.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {typeLabel} • {formatFileSize(att.size)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeAttachment(idx)}
                      aria-label={`Remove ${att.name}`}
                      title="Remove attachment"
                      className="absolute right-1.5 top-1.5 rounded-full p-1 bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:bg-red-500/20 hover:text-red-400 transition"
                    >
                      <X size={12} />
                    </button>
                  </div>
                );
              })}

              {uploadingFiles.map((uf) => (
                <div
                  key={`uf-${uf.id}`}
                  className={`relative flex items-center gap-2.5 rounded-2xl border p-2 pr-8 min-w-[210px] max-w-[260px] transition ${
                    uf.error
                      ? "border-red-500/40 bg-red-500/10"
                      : "border-slate-200/60 dark:border-white/10 bg-white/40 dark:bg-slate-900/50"
                  }`}
                >
                  <div className="h-10 w-10 shrink-0 flex items-center justify-center rounded-xl bg-slate-100/80 dark:bg-slate-950/80 border border-slate-200/50 dark:border-white/10">
                    {uf.error ? (
                      <AlertCircle size={18} className="text-red-500" />
                    ) : (
                      <Loader2 size={18} className="animate-spin text-blue-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {uf.name}
                    </p>
                    {uf.error ? (
                      <div className="mt-0.5 space-y-1">
                        <p className="text-[10px] text-red-500 dark:text-red-400 leading-tight line-clamp-2">
                          {uf.error}
                        </p>
                        <button
                          type="button"
                          onClick={() => retryUpload(uf.id)}
                          className="text-[10px] text-blue-500 dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-1"
                        >
                          <RotateCcw size={10} /> Retry
                        </button>
                      </div>
                    ) : (
                      <div className="mt-1 space-y-1">
                        <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                          <span>{uf.processing ? "Processing..." : `Uploading ${uf.progress}%`}</span>
                          <span>{formatFileSize(uf.size)}</span>
                        </div>
                        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-1 overflow-hidden">
                          <div
                            className="bg-gradient-to-r from-blue-500 to-indigo-500 h-1 rounded-full transition-all duration-200"
                            style={{ width: `${uf.progress}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => cancelUpload(uf.id)}
                    aria-label={`Cancel ${uf.name}`}
                    title="Remove"
                    className="absolute right-1.5 top-1.5 rounded-full p-1 bg-slate-200/80 dark:bg-slate-800 text-slate-500 dark:text-slate-300 hover:text-white transition"
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Message Input Area */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={message}
            disabled={disabled || isLoading}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            onChange={(e) => setMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            aria-label="Message input"
            placeholder={
              isListening
                ? `Listening in ${speechLang === "ta-IN" ? "Tamil" : "English"}...`
                : "Ask anything, attach files, or search the web..."
            }
            className="
              w-full min-h-[40px] max-h-44
              resize-none overflow-y-auto
              bg-transparent px-1.5 py-1
              text-sm sm:text-[15px] leading-relaxed
              text-slate-900 dark:text-white
              placeholder:text-slate-400 dark:placeholder:text-slate-400/80
              outline-none
            "
          />

          {/* Separated Control Bar */}
          <div className="mt-2 pt-2 border-t border-slate-200/35 dark:border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
            {/* Left Group: Attachments & Web Search */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={disabled || isLoading || isUploadingAny}
                aria-label="Attach file"
                title="Attach document or file"
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/55 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Paperclip size={16} />
                <span className="hidden sm:inline">File</span>
              </button>

              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                disabled={disabled || isLoading || isUploadingAny}
                aria-label="Attach image"
                title="Attach image"
                className="inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-white/55 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <ImageIcon size={16} />
                <span className="hidden sm:inline">Image</span>
              </button>

              <button
                type="button"
                onClick={cycleWebSearchMode}
                disabled={disabled || isLoading}
                aria-label={searchLabel}
                aria-pressed={webSearchMode === "on"}
                title={
                  searchConfigured === false
                    ? `${searchLabel} (Server search API key not configured)`
                    : `${searchLabel} — click to cycle Auto / On / Off`
                }
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-xl text-xs font-medium border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:opacity-50 ${
                  webSearchMode === "on"
                    ? "bg-blue-500/20 text-blue-700 dark:text-blue-200 border-blue-400/50 shadow-sm shadow-blue-500/20"
                    : webSearchMode === "auto"
                    ? "bg-white/35 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 border-slate-300/50 dark:border-white/10 hover:bg-white/55 dark:hover:bg-white/10"
                    : "bg-transparent text-slate-400 dark:text-slate-500 border-transparent hover:bg-white/30 dark:hover:bg-white/5"
                }`}
              >
                <Globe size={15} className={webSearchMode === "on" ? "text-blue-500 dark:text-blue-300" : ""} />
                <span>
                  {webSearchMode === "on"
                    ? "Web On"
                    : webSearchMode === "off"
                    ? "Web Off"
                    : "Web Auto"}
                </span>
              </button>
            </div>

            {/* Right Group: Language, Dictation, Voice Mode & Send */}
            <div className="flex items-center gap-1.5 ml-auto">
              <button
                type="button"
                onClick={toggleSpeechLang}
                disabled={disabled || isLoading || isListening}
                aria-label={`Speech language: ${speechLang === "ta-IN" ? "Tamil" : "English"}`}
                title={`Voice input language: ${
                  speechLang === "ta-IN" ? "Tamil" : "English"
                } (click to switch)`}
                className="h-9 px-2.5 rounded-xl text-xs font-bold border border-slate-300/60 dark:border-white/10 bg-white/40 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                {speechLang === "ta-IN" ? "தமிழ்" : "EN"}
              </button>

              <button
                type="button"
                onClick={toggleListening}
                disabled={disabled || isLoading || isUploadingAny}
                aria-label={isListening ? "Stop voice dictation" : "Start voice dictation"}
                title={isListening ? "Stop Listening" : "Voice Input"}
                className={`h-9 w-9 rounded-xl transition flex items-center justify-center disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  isListening
                    ? "bg-blue-500/20 text-blue-500 border border-blue-400/40"
                    : "text-slate-600 dark:text-slate-300 hover:bg-white/55 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {isListening ? <AiPresence state="listening" size={20} /> : <Mic size={18} />}
              </button>

              {onStartVoiceMode && (
                <button
                  type="button"
                  onClick={onStartVoiceMode}
                  disabled={disabled || isLoading || isUploadingAny}
                  aria-label="Start live voice conversation"
                  title="Live Voice Conversation"
                  className="h-9 w-9 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-white/55 dark:hover:bg-white/10 hover:text-slate-900 dark:hover:text-white transition flex items-center justify-center disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <Headphones size={18} />
                </button>
              )}

              <button
                type="button"
                onClick={handleSend}
                disabled={!canSend}
                aria-label={isLoading ? "Sending message" : "Send message"}
                title="Send message"
                className="
                  flex h-9 w-10 sm:w-11 items-center justify-center rounded-xl
                  bg-gradient-to-r from-blue-600 to-indigo-600
                  hover:from-blue-500 hover:to-indigo-500
                  text-white shadow-md shadow-indigo-500/25
                  border border-white/20
                  transition duration-150
                  hover:scale-[1.03] active:scale-95
                  disabled:cursor-not-allowed disabled:opacity-45 disabled:scale-100
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400
                "
              >
                {isLoading ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : (
                  <SendHorizontal size={17} />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
