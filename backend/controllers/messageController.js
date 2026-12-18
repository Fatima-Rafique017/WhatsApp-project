
const Message = require("../models/Message");
const Conversation = require("../models/Conversation");
const User = require("../models/User");
const mongoose = require("mongoose");

// ============================================
// Check Blocked Users
// ============================================

const checkBlockedUsers = async (senderId, receiverIds) => {
  if (!receiverIds || receiverIds.length === 0) {
    return false;
  }

  const senderBlockedReceiver = await User.exists({
    _id: senderId,
    blockedUsers: { $in: receiverIds },
  });

  const receiverBlockedSender = await User.exists({
    _id: { $in: receiverIds },
    blockedUsers: senderId,
  });

  return Boolean(senderBlockedReceiver || receiverBlockedSender);
};

// ============================================
// Send Message
// ============================================

const sendMessage = async (req, res) => {
  try {
    const { conversationId, text, replyTo } = req.body;
    const senderId = req.user._id;

    const messageText =
      typeof text === "string" ? text.trim() : "";

    const imageFile = req.files?.image?.[0];
    const image = imageFile?.filename
      ? `/uploads/${imageFile.filename}`
      : "";

    const documentFile = req.files?.file?.[0];
    const file = documentFile?.filename
      ? `/uploads/${documentFile.filename}`
      : "";

    const fileName = documentFile?.originalname || "";

    const audioFile = req.files?.audio?.[0];
    const audio = audioFile?.filename
      ? `/uploads/${audioFile.filename}`
      : "";

    const audioName = audioFile?.originalname || "";

    if (!conversationId) {
      return res.status(400).json({
        message: "Conversation ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    if (!messageText && !image && !file && !audio) {
      return res.status(400).json({
        message:
          "Message text, image, document or audio is required",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === senderId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "You are not a participant in this conversation",
      });
    }

    const receiverIds = conversation.participants.filter(
      (participant) =>
        participant.toString() !== senderId.toString()
    );

    const isBlocked = await checkBlockedUsers(
      senderId,
      receiverIds
    );

    if (isBlocked) {
      return res.status(403).json({
        success: false,
        message:
          "Message cannot be sent because one of the users has blocked the other",
      });
    }

    if (replyTo) {
      if (!mongoose.Types.ObjectId.isValid(replyTo)) {
        return res.status(400).json({
          message: "Invalid reply message ID",
        });
      }

      const originalMessage = await Message.findOne({
        _id: replyTo,
        conversation: conversationId,
        deletedFor: { $ne: senderId },
      });

      if (!originalMessage) {
        return res.status(404).json({
          message:
            "Original message not found in this conversation",
        });
      }
    }

    const newMessage = await Message.create({
      conversation: conversationId,
      sender: senderId,
      text: messageText,
      image,
      file,
      fileName,
      audio,
      audioName,
      isDelivered: false,
      isRead: false,
      isForwarded: false,
      replyTo: replyTo || null,
    });

    conversation.lastMessage = newMessage._id;
    await conversation.save();

    const populatedMessage = await Message.findById(newMessage._id)
      .populate("sender", "name email profilePicture")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name email profilePicture",
        },
      });

    const io = req.app.get("io");

    if (io) {
      receiverIds.forEach((receiverId) => {
        io.to(receiverId.toString()).emit(
          "newMessage",
          populatedMessage
        );
      });
    }

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      newMessage: populatedMessage,
    });

  } catch (error) {
    console.error("Send Message Error:", error);

    return res.status(500).json({
      message: "Server error while sending message",
    });
  }
};

// ============================================
// Get Messages of a Conversation
// ============================================

const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "You are not allowed to view these messages",
      });
    }

    // Get the other participant's privacy settings
    const otherParticipant = conversation.participants.find(
      (participant) =>
        participant.toString() !== userId.toString()
    );

    const otherUser = otherParticipant
      ? await User.findById(otherParticipant).select(
          "privacySettings.readReceipts"
        )
      : null;

    const otherUserAllowsReceipts =
      otherUser?.privacySettings?.readReceipts !== false;

    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name email profilePicture",
        },
      })
      .sort({ createdAt: 1 });

    // Hide blue ticks when the reader has disabled read receipts
    messages.forEach((message) => {
      const isMyMessage =
        message.sender?._id?.toString() === userId.toString();

      if (isMyMessage) {
        message.isRead = Boolean(
          message.isRead &&
          message.readReceiptVisible &&
          otherUserAllowsReceipts
        );
      }
    });

    return res.status(200).json({
      success: true,
      count: messages.length,
      messages,
    });

  } catch (error) {
    console.error("Get Messages Error:", error);

    return res.status(500).json({
      message: "Server error while fetching messages",
    });
  }
};

// ============================================
// Search Messages
// ============================================

const searchMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { query } = req.query;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Search query is required",
      });
    }

    if (query.trim().length > 100) {
      return res.status(400).json({
        success: false,
        message: "Search query cannot exceed 100 characters",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message:
          "You are not allowed to search this conversation",
      });
    }

    const escapedQuery = query.trim().replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: userId },
      text: {
        $regex: escapedQuery,
        $options: "i",
      },
    })
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name email profilePicture",
        },
      })
      .sort({ createdAt: -1 })
      .limit(50);

    return res.status(200).json({
      success: true,
      count: messages.length,
      query: query.trim(),
      messages,
    });

  } catch (error) {
    console.error("Search Messages Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while searching messages",
    });
  }
};

// ============================================
// Get Pinned Messages
// ============================================

const getPinnedMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "You are not allowed to view pinned messages",
      });
    }

    const pinnedMessages = await Message.find({
      _id: { $in: conversation.pinnedMessages || [] },
      conversation: conversationId,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name email profilePicture",
        },
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: pinnedMessages.length,
      pinnedMessages,
    });

  } catch (error) {
    console.error("Get Pinned Messages Error:", error);

    return res.status(500).json({
      message: "Server error while fetching pinned messages",
    });
  }
};

// ============================================
// Star Message
// ============================================

const starMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message: "You are not allowed to star this message",
      });
    }

    const alreadyStarred = message.starredBy.some(
      (id) => id.toString() === userId.toString()
    );

    if (alreadyStarred) {
      return res.status(400).json({
        message: "Message is already starred",
      });
    }

    message.starredBy.push(userId);
    await message.save();

    const io = req.app.get("io");

    if (io) {
      io.to(userId.toString()).emit("messageStarred", {
        messageId: message._id,
        conversationId: message.conversation,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message starred successfully",
      starredBy: message.starredBy,
    });

  } catch (error) {
    console.error("Star Message Error:", error);

    return res.status(500).json({
      message: "Server error while starring message",
    });
  }
};

// ============================================
// Unstar Message
// ============================================

const unstarMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message: "You are not allowed to unstar this message",
      });
    }

    const isStarred = message.starredBy.some(
      (id) => id.toString() === userId.toString()
    );

    if (!isStarred) {
      return res.status(400).json({
        message: "Message is not starred by you",
      });
    }

    message.starredBy = message.starredBy.filter(
      (id) => id.toString() !== userId.toString()
    );

    await message.save();

    const io = req.app.get("io");

    if (io) {
      io.to(userId.toString()).emit("messageUnstarred", {
        messageId: message._id,
        conversationId: message.conversation,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message unstarred successfully",
      starredBy: message.starredBy,
    });

  } catch (error) {
    console.error("Unstar Message Error:", error);

    return res.status(500).json({
      message: "Server error while unstarring message",
    });
  }
};

// ============================================
// Get My Starred Messages
// ============================================

const getStarredMessages = async (req, res) => {
  try {
    const userId = req.user._id;

    const starredMessages = await Message.find({
      starredBy: userId,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture")
      .populate({
        path: "replyTo",
        populate: {
          path: "sender",
          select: "name email profilePicture",
        },
      })
      .populate("conversation")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      success: true,
      count: starredMessages.length,
      starredMessages,
    });

  } catch (error) {
    console.error("Get Starred Messages Error:", error);

    return res.status(500).json({
      message: "Server error while fetching starred messages",
    });
  }
};

// ============================================
// Forward Message
// ============================================

const forwardMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { conversationId } = req.body;
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(messageId) ||
      !mongoose.Types.ObjectId.isValid(conversationId)
    ) {
      return res.status(400).json({
        message: "Invalid message ID or conversation ID",
      });
    }

    const originalMessage = await Message.findOne({
      _id: messageId,
      deletedFor: { $ne: userId },
    });

    if (!originalMessage) {
      return res.status(404).json({
        message: "Original message not found",
      });
    }

    const originalConversation = await Conversation.findOne({
      _id: originalMessage.conversation,
      participants: userId,
    });

    if (!originalConversation) {
      return res.status(403).json({
        message: "You are not allowed to forward this message",
      });
    }

    const targetConversation = await Conversation.findById(conversationId);

    if (!targetConversation) {
      return res.status(404).json({
        message: "Destination conversation not found",
      });
    }

    const isParticipant = targetConversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        message:
          "You are not a participant in the destination conversation",
      });
    }

    const receiverIds = targetConversation.participants.filter(
      (participant) =>
        participant.toString() !== userId.toString()
    );

    const isBlocked = await checkBlockedUsers(
      userId,
      receiverIds
    );

    if (isBlocked) {
      return res.status(403).json({
        success: false,
        message:
          "Message cannot be forwarded because one of the users has blocked the other",
      });
    }

    const forwardedMessage = await Message.create({
      conversation: conversationId,
      sender: userId,
      text: originalMessage.text || "",
      image: originalMessage.image || "",
      file: originalMessage.file || "",
      fileName: originalMessage.fileName || "",
      audio: originalMessage.audio || "",
      audioName: originalMessage.audioName || "",
      isForwarded: true,
      isDelivered: false,
      isRead: false,
      replyTo: null,
    });

    targetConversation.lastMessage = forwardedMessage._id;
    await targetConversation.save();

    const populatedMessage = await Message.findById(forwardedMessage._id)
      .populate("sender", "name email profilePicture");

    const io = req.app.get("io");

    if (io) {
      targetConversation.participants.forEach((participant) => {
        if (participant.toString() !== userId.toString()) {
          io.to(participant.toString()).emit(
            "newMessage",
            populatedMessage
          );
        }
      });
    }

    return res.status(201).json({
      success: true,
      message: "Message forwarded successfully",
      forwardedMessage: populatedMessage,
    });

  } catch (error) {
    console.error("Forward Message Error:", error);

    return res.status(500).json({
      message: "Server error while forwarding message",
    });
  }
};

// ============================================
// Pin Message
// ============================================

const pinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      deletedFor: { $ne: userId },
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message: "You are not allowed to pin this message",
      });
    }

    if (
      conversation.pinnedMessages.some(
        (id) => id.toString() === messageId
      )
    ) {
      return res.status(400).json({
        message: "Message is already pinned",
      });
    }

    conversation.pinnedMessages.push(message._id);
    await conversation.save();

    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participant) => {
        io.to(participant.toString()).emit("messagePinned", {
          conversationId: conversation._id,
          messageId: message._id,
        });
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message pinned successfully",
      pinnedMessages: conversation.pinnedMessages,
    });

  } catch (error) {
    console.error("Pin Message Error:", error);

    return res.status(500).json({
      message: "Server error while pinning this message",
    });
  }
};

// ============================================
// Unpin Message
// ============================================

const unpinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message: "You are not allowed to unpin this message",
      });
    }

    const isPinned = conversation.pinnedMessages.some(
      (id) => id.toString() === messageId
    );

    if (!isPinned) {
      return res.status(400).json({
        message: "Message is not pinned",
      });
    }

    conversation.pinnedMessages = conversation.pinnedMessages.filter(
      (id) => id.toString() !== messageId
    );

    await conversation.save();

    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participant) => {
        io.to(participant.toString()).emit("messageUnpinned", {
          conversationId: conversation._id,
          messageId: message._id,
        });
      });
    }

    return res.status(200).json({
      success: true,
      message: "Message unpinned successfully",
      pinnedMessages: conversation.pinnedMessages,
    });

  } catch (error) {
    console.error("Unpin Message Error:", error);

    return res.status(500).json({
      message: "Server error while unpinning this message",
    });
  }
};

// ============================================
// Delete Message - Delete for Me
// ============================================

const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid message ID",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to delete this message",
      });
    }

    const alreadyDeleted = (message.deletedFor || []).some(
      (id) => id.toString() === userId.toString()
    );

    if (alreadyDeleted) {
      return res.status(400).json({
        success: false,
        message: "Message is already deleted for you",
      });
    }

    message.deletedFor.push(userId);

    message.starredBy = (message.starredBy || []).filter(
      (id) => id.toString() !== userId.toString()
    );

    await message.save();

    return res.status(200).json({
      success: true,
      message: "Message deleted from your chat successfully",
      deletedMessageId: message._id,
    });

  } catch (error) {
    console.error("Delete Message Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while deleting this message",
    });
  }
};

// ============================================
// Edit Message
// ============================================

const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;
    const userId = req.user._id;

    if (!text || !text.trim()) {
      return res.status(400).json({
        message: "Message text is required",
      });
    }

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    if (message.sender.toString() !== userId.toString()) {
      return res.status(403).json({
        message: "You can only edit your own messages",
      });
    }

    message.text = text.trim();
    await message.save();

    return res.status(200).json({
      success: true,
      message: "Message updated successfully",
      updatedMessage: message,
    });

  } catch (error) {
    console.error("Edit Message Error:", error);

    return res.status(500).json({
      message: "Server error while editing message",
    });
  }
};

// ============================================
// Mark Messages as Read
// ============================================

const markMessagesAsRead = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: "You are not allowed to access this conversation",
      });
    }

    // Get reader's privacy setting
    const reader = await User.findById(userId).select(
      "privacySettings.readReceipts"
    );

    const readReceiptsEnabled =
      reader?.privacySettings?.readReceipts !== false;

    // Find unread messages received by current user
    const unreadMessages = await Message.find({
      conversation: conversationId,
      sender: { $ne: userId },
      isRead: false,
      deletedFor: { $ne: userId },
    });

    if (unreadMessages.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No unread messages",
        count: 0,
      });
    }

    // Always mark messages as read internally
    // Save whether the sender is allowed to see the receipt
    await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: userId },
        isRead: false,
        deletedFor: { $ne: userId },
      },
      {
        $set: {
          isRead: true,
          isDelivered: true,
          readReceiptVisible: readReceiptsEnabled,
        },
      }
    );

    // Notify sender only when read receipts are enabled
    const io = req.app.get("io");

    if (io && readReceiptsEnabled) {
      const messageIds = unreadMessages.map((message) =>
        message._id.toString()
      );

      const senderIds = [
        ...new Set(
          unreadMessages.map((message) =>
            message.sender.toString()
          )
        ),
      ];

      senderIds.forEach((senderId) => {
        io.to(senderId).emit("messagesRead", {
          conversationId,
          readerId: userId.toString(),
          messageIds,
        });
      });
    }

    return res.status(200).json({
      success: true,
      message: readReceiptsEnabled
        ? "Messages marked as read"
        : "Messages marked as read privately",
      count: unreadMessages.length,
    });

  } catch (error) {
    console.error("Mark Messages Read Error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while marking messages as read",
    });
  }
};

// ============================================
// Get Unread Messages Count
// ============================================

const getUnreadMessagesCount = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;

    const conversation = await Conversation.findById(conversationId);

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (participant) =>
        participant.toString() === userId.toString()
    );

    if (!isParticipant) {
      return res.status(403).json({
        message: "You are not allowed to access this conversation",
      });
    }

    const unreadCount = await Message.countDocuments({
      conversation: conversationId,
      sender: { $ne: userId },
      isRead: false,
      deletedFor: { $ne: userId },
    });

    return res.status(200).json({
      success: true,
      unreadCount,
    });

  } catch (error) {
    console.error("Unread Messages Count Error:", error);

    return res.status(500).json({
      message: "Server error while getting unread messages count",
    });
  }
};

// ============================================
// Add or Update Message Reaction
// ============================================

const addReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const userId = req.user._id;

    const allowedEmojis = ["❤️", "😂", "👍", "😢", "😮", "😡"];

    if (!emoji || !allowedEmojis.includes(emoji)) {
      return res.status(400).json({
        message: "Invalid emoji reaction",
        allowedEmojis,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      deletedFor: { $ne: userId },
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message: "You are not allowed to react to this message",
      });
    }

    const existingReactionIndex = message.reactions.findIndex(
      (reaction) =>
        reaction.user.toString() === userId.toString()
    );

    if (existingReactionIndex !== -1) {
      message.reactions[existingReactionIndex].emoji = emoji;
    } else {
      message.reactions.push({
        user: userId,
        emoji,
      });
    }

    await message.save();

    const updatedMessage = await Message.findById(messageId)
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture");

    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participant) => {
        io.to(participant.toString()).emit(
          "messageReactionUpdated",
          {
            messageId,
            reactions: updatedMessage.reactions,
          }
        );
      });
    }

    return res.status(200).json({
      success: true,
      message: "Reaction added successfully",
      reactions: updatedMessage.reactions,
    });

  } catch (error) {
    console.error("Add Reaction Error:", error);

    return res.status(500).json({
      message: "Server error while adding reaction",
    });
  }
};

// ============================================
// Remove Own Message Reaction
// ============================================

const removeReaction = async (req, res) => {
  try {
    const { messageId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(messageId)) {
      return res.status(400).json({
        message: "Invalid message ID",
      });
    }

    const message = await Message.findOne({
      _id: messageId,
      deletedFor: { $ne: userId },
    });

    if (!message) {
      return res.status(404).json({
        message: "Message not found",
      });
    }

    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: userId,
    });

    if (!conversation) {
      return res.status(403).json({
        message:
          "You are not allowed to remove a reaction from this message",
      });
    }

    message.reactions = message.reactions.filter(
      (reaction) =>
        reaction.user.toString() !== userId.toString()
    );

    await message.save();

    const updatedMessage = await Message.findById(messageId)
      .populate("sender", "name email profilePicture")
      .populate("reactions.user", "name email profilePicture");

    const io = req.app.get("io");

    if (io) {
      conversation.participants.forEach((participant) => {
        io.to(participant.toString()).emit(
          "messageReactionUpdated",
          {
            messageId,
            reactions: updatedMessage.reactions,
          }
        );
      });
    }

    return res.status(200).json({
      success: true,
      message: "Reaction removed successfully",
      reactions: updatedMessage.reactions,
    });

  } catch (error) {
    console.error("Remove Reaction Error:", error);

    return res.status(500).json({
      message: "Server error while removing reaction",
    });
  }
};

// ============================================
// Export All Controllers
// ============================================

module.exports = {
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
};
