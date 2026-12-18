
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  createConversation,
  getUserConversations,
  getConversationById,
} = require("../controllers/conversationController");

// Create conversation

router.post("/", protect, createConversation);

// Get all conversations of logged-in user
router.get("/", protect, getUserConversations);

// Get single conversation
router.get("/:id", protect, getConversationById);

module.exports = router;
