import { Router } from "express";
import { messageController } from "../controllers/message.controller";
import { authenticate } from "../middleware/auth.middleware";

const router = Router();

// Create Message
router.post(
  "/",
  authenticate,
  messageController.createMessage
);

// Get Messages by Chat ID
router.get(
  "/:chatId",
  authenticate,
  messageController.getMessages
);

// Update message feedback (thumbs up / down)
router.patch(
  "/:messageId/feedback",
  authenticate,
  messageController.updateFeedback
);

// Delete a message (used for regenerate / retry flows)
router.delete(
  "/:messageId",
  authenticate,
  messageController.deleteMessage
);

export default router;