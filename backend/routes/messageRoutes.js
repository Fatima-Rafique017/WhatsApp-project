
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const {
  sendMessage,
  getMessages,
  searchMessages,
  getPinnedMessages,
  starMessage,
  unstarMessage,
  getStarredMessages,
  forwardMessage,
  pinMessage,
  unpinMessage,
  deleteMessage,
  editMessage,
  markMessagesAsRead,
  getUnreadMessagesCount,
  addReaction,
  removeReaction,
} = require("../controllers/messageController");

// Send Text + Image + Document + Audio
router.post(
  "/",
  protect,
  upload.fields([
    { name: "image", maxCount: 1 },
    { name: "file", maxCount: 1 },
    { name: "audio", maxCount: 1 },
  ]),
  sendMessage
);

// Unread messages count
router.get("/unread/:conversationId", protect, getUnreadMessagesCount);

// Mark messages as read
router.put("/read/:conversationId", protect, markMessagesAsRead);

// Search Messages
router.get("/search/:conversationId", protect, searchMessages);

// Get Pinned Messages
router.get("/pinned/:conversationId", protect, getPinnedMessages);

// Get My Starred Messages
router.get("/starred", protect, getStarredMessages);

// Star Message
router.put("/:messageId/star", protect, starMessage);

// Unstar Message
router.put("/:messageId/unstar", protect, unstarMessage);

// Add or update message reaction
router.post("/:messageId/reaction", protect, addReaction);

// Remove message reaction
router.delete("/:messageId/reaction", protect, removeReaction);

// Forward a message
router.post("/:messageId/forward", protect, forwardMessage);

// Pin a message
router.put("/:messageId/pin", protect, pinMessage);

// Unpin a message
router.put("/:messageId/unpin", protect, unpinMessage);

// Get all messages of a conversation
router.get("/:conversationId", protect, getMessages);

// Delete a message
router.delete("/:messageId", protect, deleteMessage);

// Edit a message
router.put("/:messageId", protect, editMessage);

module.exports = router;






