import mongoose, { Schema, Document } from "mongoose";

export interface IAttachment {
  name: string;
  mimeType: string;
  url: string; // Base64 data URL
  size: number;
  extractedText?: string;
}

export interface ISourceCitation {
  title: string;
  url: string;
  domain: string;
  snippet?: string;
  publishedDate?: string;
}

export interface IWebSearchMetadata {
  used: boolean;
  mode?: "auto" | "on" | "off";
  query?: string;
  provider?: string;
  status: "success" | "unavailable" | "no_results" | "error" | "disabled";
  errorCode?: string;
  error?: string;
  resultCount?: number;
}

export interface IMessage extends Document {
  chatId: mongoose.Types.ObjectId;

  sender: "user" | "assistant" | "system";

  content: string;

  attachments?: IAttachment[];

  sources?: ISourceCitation[];

  webSearch?: IWebSearchMetadata;

  feedback?: "up" | "down" | null;

  createdAt: Date;

  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    chatId: {
      type: Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
      index: true,
    },

    sender: {
      type: String,
      enum: ["user", "assistant", "system"],
      required: true,
    },

    content: {
      type: String,
      required: true,
      trim: true,
    },

    attachments: [
      {
        name: { type: String, required: true },
        mimeType: { type: String, required: true },
        url: { type: String, required: true },
        size: { type: Number, required: true },
        extractedText: { type: String },
      },
    ],

    sources: [
      {
        title: { type: String, required: true },
        url: { type: String, required: true },
        domain: { type: String, required: true },
        snippet: { type: String },
        publishedDate: { type: String },
      },
    ],

    webSearch: {
      used: { type: Boolean },
      mode: { type: String, enum: ["auto", "on", "off"] },
      query: { type: String },
      provider: { type: String },
      status: { type: String, enum: ["success", "unavailable", "no_results", "error", "disabled"] },
      errorCode: { type: String },
      error: { type: String },
      resultCount: { type: Number },
    },

    feedback: {
      type: String,
      enum: ["up", "down"],
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model<IMessage>(
  "Message",
  MessageSchema
);