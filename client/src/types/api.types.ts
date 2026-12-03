export interface ApiResponse<T = unknown> {
  success: boolean;
  message?: string;
  data?: T;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  subscription?: "free" | "pro";
  emailVerified?: boolean;
  provider?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RegisterResponse {
  success: boolean;
  message: string;
  verificationEmailSent?: boolean;
  user?: User;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  accessToken: string;
  refreshToken?: string;
  user: User;
}

export interface Chat {
  _id: string;
  userId: string;
  title: string;
  lastMessage: string;
  isPinned: boolean;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  name: string;
  mimeType: string;
  url: string;
  size: number;
  extractedText?: string;
}

export type WebSearchMode = "auto" | "on" | "off";

export interface SourceCitation {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  publishedDate?: string;
}

export interface WebSearchMetadata {
  used: boolean;
  mode?: WebSearchMode;
  query?: string;
  provider?: string;
  status: "success" | "unavailable" | "no_results" | "error" | "disabled";
  errorCode?: string;
  error?: string;
  resultCount?: number;
}

export interface Message {
  _id: string;
  chatId: string;
  role: "user" | "assistant";
  sender?: "user" | "assistant" | "system";
  content: string;
  attachments?: Attachment[];
  sources?: SourceCitation[];
  webSearch?: WebSearchMetadata;
  feedback?: "up" | "down" | null;
  isError?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AIChatResponse {
  success: boolean;
  response: string;
}

export interface CreateChatRequest {
  title: string;
}

export interface SendMessageRequest {
  chatId: string;
  message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}
