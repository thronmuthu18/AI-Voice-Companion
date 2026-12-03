import { Request, Response } from "express";
import mongoose from "mongoose";
import { messageService } from "../services/message.service";
import Chat from "../models/Chat.model";

export class MessageController {
  async createMessage(
    req: Request,
    res: Response
  ): Promise<Response> {
    try {
      const { chatId, content, attachment, attachments } = req.body;
      // SECURITY: role is NEVER accepted from the client. It is always "user".
      const role: "user" = "user";
      const userId = (req as any).user?.userId;

      if (!chatId || !content) {
        return res.status(400).json({
          success: false,
          message: "chatId and content are required",
        });
      }

      if (!mongoose.Types.ObjectId.isValid(chatId)) {
        return res.status(400).json({ success: false, message: "Invalid chat ID." });
      }

      // IDOR: verify the authenticated user owns this chat
      const chat = await Chat.findById(chatId);
      if (!chat) {
        return res.status(404).json({ success: false, message: "Chat not found." });
      }
      if (String(chat.userId) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Forbidden." });
      }

      // Handle single attachment or multiple attachments list
      let parsedAttachments = attachments;
      if (!parsedAttachments && attachment) {
        parsedAttachments = [attachment];
      }

      const message =
        await messageService.createMessage(
          chatId,
          role,
          content,
          parsedAttachments
        );

      return res.status(201).json({
        success: true,
        data: message,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        message: "An error occurred.",
      });
    }
  }

  async getMessages(
    req: Request,
    res: Response
  ): Promise<Response> {
    try {
      const userId = (req as any).user?.userId;
      const { chatId } = req.params;

      if (!chatId) {
        return res.status(400).json({
          success: false,
          message: "chatId is required",
        });
      }

      if (!mongoose.Types.ObjectId.isValid(chatId)) {
        return res.status(400).json({ success: false, message: "Invalid chat ID." });
      }

      // IDOR: verify the authenticated user owns this chat before returning messages
      const chat = await Chat.findById(chatId);
      if (!chat) {
        return res.status(404).json({ success: false, message: "Chat not found." });
      }
      if (String(chat.userId) !== String(userId)) {
        return res.status(403).json({ success: false, message: "Forbidden." });
      }

      const messages =
        await messageService.getMessages(chatId);

      return res.status(200).json({
        success: true,
        data: messages,
      });
    } catch (error: any) {
      return res.status(500).json({
        success: false,
        message: "An error occurred.",
      });
    }
  }

  async updateFeedback(req: Request, res: Response): Promise<Response> {
    try {
      const userId = (req as any).user?.userId;
      const { messageId } = req.params;
      const { feedback } = req.body;

      if (feedback !== "up" && feedback !== "down" && feedback !== null) {
        return res.status(400).json({
          success: false,
          message: "feedback must be 'up', 'down', or null",
        });
      }

      const updated = await messageService.updateFeedback(messageId, userId, feedback);
      return res.status(200).json({
        success: true,
        data: updated,
      });
    } catch (error: any) {
      const status = error.statusCode || 500;
      return res.status(status).json({
        success: false,
        message: status === 500 ? "An error occurred." : error.message,
      });
    }
  }

  async deleteMessage(req: Request, res: Response): Promise<Response> {
    try {
      const userId = (req as any).user?.userId;
      const { messageId } = req.params;
      await messageService.deleteMessage(messageId, userId);
      return res.status(200).json({
        success: true,
        message: "Message deleted.",
      });
    } catch (error: any) {
      const status = error.statusCode || 500;
      return res.status(status).json({
        success: false,
        message: status === 500 ? "An error occurred." : error.message,
      });
    }
  }
}

export const messageController =
  new MessageController();