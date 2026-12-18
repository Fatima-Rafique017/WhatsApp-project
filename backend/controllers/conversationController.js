
const Conversation = require("../models/Conversation");
const User = require("../models/User");
const Message = require("../models/Message");
const mongoose = require("mongoose");

// ============================================
// PRIVACY HELPER
// ============================================

const getVisibleParticipant = async (
  participant,
  viewerId,
  conversationId
) => {
  if (!participant) return null;

  const user = participant.toObject
    ? participant.toObject()
    : participant;

  const ownerId = String(user._id);
  const viewer = String(viewerId);

  // Apna profile hamesha complete dikhega
  if (ownerId === viewer) {
    return user;
  }

  const settings = user.privacySettings || {};

  // ============================================
  // CONTACT CHECK
  // ============================================

  let isContact = false;

  if (conversationId) {
    isContact = Boolean(
      await Conversation.exists({
        _id: conversationId,
        participants: { $all: [ownerId, viewerId] },
      })
    );
  }

  // ============================================
  // PROFILE PHOTO PRIVACY
  // ============================================

  const profilePhotoVisibility =
    settings.profilePhotoVisibility || "everyone";

  const canSeeProfilePhoto =
    profilePhotoVisibility === "everyone" ||
    (
      profilePhotoVisibility === "my_contacts" &&
      isContact
    );

  // ============================================
  // LAST SEEN PRIVACY
  // ============================================

  const lastSeenVisibility =
    settings.lastSeenVisibility || "everyone";

  let canSeeLastSeen = false;

  if (lastSeenVisibility === "everyone") {
    canSeeLastSeen = true;
  } else if (lastSeenVisibility === "my_contacts") {
    canSeeLastSeen = isContact;
  }

  // ============================================
  // ONLINE PRIVACY
  // ============================================

  const onlineVisibility =
    settings.onlineVisibility || "everyone";

  let canSeeOnline = false;

  if (onlineVisibility === "everyone") {
    canSeeOnline = true;
  } else if (onlineVisibility === "same_as_last_seen") {
    canSeeOnline = canSeeLastSeen;
  }

  // ============================================
  // REMOVE PRIVATE DATA
  // ============================================

  const visibleUser = { ...user };

  delete visibleUser.privacySettings;
  delete visibleUser.password;
  delete visibleUser.blockedUsers;
  delete visibleUser.devices;
  delete visibleUser.publicKey;

  // ============================================
  // APPLY PROFILE PHOTO PRIVACY
  // ============================================

  if (!canSeeProfilePhoto) {
    visibleUser.profilePicture = "";
  }

  // ============================================
  // APPLY ONLINE PRIVACY
  // ============================================

  if (!canSeeOnline) {
    visibleUser.isOnline = false;
  }

  // ============================================
  // APPLY LAST SEEN PRIVACY
  // ============================================

  if (!canSeeLastSeen) {
    visibleUser.lastSeen = null;
  }

  return visibleUser;
};

// ============================================
// LAST MESSAGE PRIVACY HELPER
// ============================================

const getVisibleLastMessage = async (
  lastMessage,
  viewerId,
  conversationId
) => {
  if (!lastMessage) return null;

  const message = lastMessage.toObject
    ? lastMessage.toObject()
    : lastMessage;

  if (message.sender) {
    message.sender = await getVisibleParticipant(
      message.sender,
      viewerId,
      conversationId
    );
  }

  return message;
};

// ============================================
// CREATE CONVERSATION
// ============================================

const createConversation = async (req, res) => {
  try {
    const { receiverId } = req.body;
    const senderId = req.user._id;

    if (!receiverId) {
      return res.status(400).json({
        message: "Receiver ID is required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({
        message: "Invalid receiver ID",
      });
    }

    if (senderId.toString() === receiverId.toString()) {
      return res.status(400).json({
        message: "You cannot create a conversation with yourself",
      });
    }

    const receiver = await User.findById(receiverId);

    if (!receiver) {
      return res.status(404).json({
        message: "Receiver not found",
      });
    }

    let conversation = await Conversation.findOne({
      participants: {
        $all: [senderId, receiverId],
        $size: 2,
      },
    }).populate("participants", "-password");

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [senderId, receiverId],
      });

      conversation = await Conversation.findById(conversation._id)
        .populate("participants", "-password");
    }

    const visibleParticipants = await Promise.all(
      conversation.participants.map((participant) =>
        getVisibleParticipant(
          participant,
          senderId,
          conversation._id
        )
      )
    );

    return res.status(200).json({
      message: "Conversation fetched successfully",
      conversation: {
        ...conversation.toObject(),
        participants: visibleParticipants,
      },
    });

  } catch (error) {
    console.error("Create Conversation Error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// GET ALL CONVERSATIONS
// ============================================

const getUserConversations = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .populate("participants", "-password")
      .sort({ updatedAt: -1 });

    const conversationsWithDetails = await Promise.all(
      conversations.map(async (conversation) => {

        // Apply participant privacy
        const visibleParticipants = await Promise.all(
          conversation.participants.map((participant) =>
            getVisibleParticipant(
              participant,
              userId,
              conversation._id
            )
          )
        );

        // Get last message
        const lastMessage = await Message.findOne({
          conversation: conversation._id,
          deletedFor: { $ne: userId },
        })
          .populate("sender", "name email profilePicture privacySettings isOnline lastSeen")
          .sort({ createdAt: -1 });

        // Apply sender privacy
        const visibleLastMessage = await getVisibleLastMessage(
          lastMessage,
          userId,
          conversation._id
        );

        // Unread messages
        const unreadCount = await Message.countDocuments({
          conversation: conversation._id,
          sender: { $ne: userId },
          isRead: false,
          deletedFor: { $ne: userId },
        });

        return {
          ...conversation.toObject(),
          participants: visibleParticipants,
          lastMessage: visibleLastMessage,
          unreadCount,
        };
      })
    );

    return res.status(200).json({
      message: "Conversations fetched successfully",
      conversations: conversationsWithDetails,
    });

  } catch (error) {
    console.error("Get User Conversations Error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// GET SINGLE CONVERSATION
// ============================================

const getConversationById = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      participants: userId,
    })
      .populate("participants", "-password");

    if (!conversation) {
      return res.status(404).json({
        message: "Conversation not found",
      });
    }

    const visibleParticipants = await Promise.all(
      conversation.participants.map((participant) =>
        getVisibleParticipant(
          participant,
          userId,
          conversation._id
        )
      )
    );

    // Get last message
    const lastMessage = await Message.findOne({
      conversation: conversation._id,
      deletedFor: { $ne: userId },
    })
      .populate("sender", "name email profilePicture privacySettings isOnline lastSeen")
      .sort({ createdAt: -1 });

    // Apply sender privacy
    const visibleLastMessage = await getVisibleLastMessage(
      lastMessage,
      userId,
      conversation._id
    );

    return res.status(200).json({
      message: "Conversation fetched successfully",
      conversation: {
        ...conversation.toObject(),
        participants: visibleParticipants,
        lastMessage: visibleLastMessage,
      },
    });

  } catch (error) {
    console.error("Get Conversation By ID Error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// EXPORT
// ============================================

module.exports = {
  createConversation,
  getUserConversations,
  getConversationById,
};
