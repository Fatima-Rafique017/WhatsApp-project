
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback
} from "react";

import axios from "axios";

import {
  addReaction as addReactionRequest,
  removeReaction as removeReactionRequest,
  pinMessage as pinMessageRequest,
  unpinMessage as unpinMessageRequest,
  getPinnedMessages as getPinnedMessagesRequest,
  starMessage as starMessageRequest,
  unstarMessage as unstarMessageRequest,
  getStarredMessages as getStarredMessagesRequest,
  editMessage as editMessageRequest
} from "../services/messageService";

import { useAuth } from "./authContext";
import { useSocket } from "./socketContext";

const ChatContext = createContext();

const API_URL = "http://localhost:5000/api";

export const ChatProvider = ({ children }) => {
  const { user } = useAuth();
  const { socket } = useSocket();

  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [replyingTo, setReplyingTo] = useState(null);
  const [pinnedMessages, setPinnedMessages] = useState([]);
  const [starredMessages, setStarredMessages] = useState([]);
  const [editingMessage, setEditingMessage] = useState(null);

  const getHeaders = () => ({
    Authorization: `Bearer ${localStorage.getItem("token")}`
  });

  const getConversationId = (conversation) => {
    if (!conversation) return "";

    return String(
      conversation._id || conversation.id || conversation
    );
  };

  const getCurrentUserId = () => {
    return String(user?._id || user?.id || "");
  };

  const updateMessageInList = (messageId, updater) => {
    setMessages((previous) =>
      previous.map((message) =>
        String(message._id) === String(messageId)
          ? updater(message)
          : message
      )
    );
  };

  const updateConversationMessageStatus = (messageIds, updates) => {
    const ids = messageIds.map(String);

    setConversations((previous) =>
      previous.map((conversation) => {
        const lastMessage = conversation.lastMessage;

        if (
          !lastMessage ||
          typeof lastMessage !== "object" ||
          !ids.includes(String(lastMessage._id))
        ) {
          return conversation;
        }

        return {
          ...conversation,
          lastMessage: {
            ...lastMessage,
            ...updates
          }
        };
      })
    );
  };

  // Fetch conversations
  const fetchConversations = useCallback(async () => {
    if (!user) return [];

    try {
      const response = await axios.get(
        `${API_URL}/conversations`,
        {
          headers: getHeaders()
        }
      );

      const fetchedConversations =
        response.data.conversations || [];

      setConversations(fetchedConversations);

      return fetchedConversations;
    } catch (error) {
      console.log("Fetch Conversations Error:", error);
      return [];
    }
  }, [user]);

  // Fetch messages with media debugging
  const fetchMessages = useCallback(async (conversationId) => {
    if (!conversationId) return;

    setLoading(true);

    try {
      const response = await axios.get(
        `${API_URL}/messages/${conversationId}`,
        {
          headers: getHeaders()
        }
      );

      const fetchedMessages = response.data.messages || [];

      console.log("MESSAGES API RESPONSE:", fetchedMessages);

      console.table(
        fetchedMessages.map((message) => ({
          id: message._id,
          text: message.text,
          image: message.image,
          file: message.file,
          fileName: message.fileName,
          audio: message.audio
        }))
      );

      setMessages(fetchedMessages);
    } catch (error) {
      console.log("Fetch Messages Error:", error);
      console.log("Fetch Messages Error Response:", error.response?.data);
      setMessages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  // Fetch pinned messages
  const fetchPinnedMessages = async (conversationId) => {
    if (!conversationId) {
      setPinnedMessages([]);
      return [];
    }

    try {
      const response = await getPinnedMessagesRequest(conversationId);

      const pinned =
        response.pinnedMessages ||
        response.messages ||
        response.data?.pinnedMessages ||
        response.data?.messages ||
        [];

      setPinnedMessages(Array.isArray(pinned) ? pinned : []);

      return pinned;
    } catch (error) {
      console.log("Fetch Pinned Messages Error:", error);
      throw error;
    }
  };

  // Fetch starred messages
  const fetchStarredMessages = async () => {
    try {
      const response = await getStarredMessagesRequest();

      const starred =
        response.starredMessages ||
        response.messages ||
        response.data?.starredMessages ||
        response.data?.messages ||
        (Array.isArray(response) ? response : []);

      setStarredMessages(Array.isArray(starred) ? starred : []);

      return starred;
    } catch (error) {
      console.log("Fetch Starred Messages Error:", error);
      throw error;
    }
  };

  // Star message
  const starChatMessage = async (messageId) => {
    try {
      if (!messageId) return;

      const currentMessage = messages.find(
        (message) => String(message._id) === String(messageId)
      );

      const response = await starMessageRequest(messageId);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null);

      updateMessageInList(messageId, (message) => ({
        ...message,
        ...(updatedMessage || {}),
        isStarred: true
      }));

      setStarredMessages((previous) => {
        const alreadyExists = previous.some((item) => {
          const actualMessage = item?.message || item;
          return String(actualMessage?._id) === String(messageId);
        });

        if (alreadyExists) return previous;

        return [
          ...previous,
          updatedMessage || currentMessage
        ].filter(Boolean);
      });

      await fetchStarredMessages();

      return response;
    } catch (error) {
      console.log("Star Message Error:", error);
      throw error;
    }
  };

  // Unstar message
  const unstarChatMessage = async (messageId) => {
    try {
      if (!messageId) return;

      const response = await unstarMessageRequest(messageId);

      updateMessageInList(messageId, (message) => ({
        ...message,
        isStarred: false
      }));

      setStarredMessages((previous) =>
        previous.filter((item) => {
          const actualMessage = item?.message || item;
          return String(actualMessage?._id) !== String(messageId);
        })
      );

      await fetchStarredMessages();

      return response;
    } catch (error) {
      console.log("Unstar Message Error:", error);
      throw error;
    }
  };

  // Edit message
  const editChatMessage = async (messageId, text) => {
    try {
      if (!messageId) {
        throw new Error("Message ID is required");
      }

      const cleanText = text.trim();

      if (!cleanText) {
        throw new Error("Message text cannot be empty");
      }

      const response = await editMessageRequest(messageId, cleanText);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null) ||
        (typeof response.data?.updatedMessage === "object"
          ? response.data.updatedMessage
          : null);

      updateMessageInList(messageId, (message) => ({
        ...message,
        ...(updatedMessage || {}),
        text: updatedMessage?.text ?? cleanText,
        isEdited: updatedMessage?.isEdited ?? true,
        editedAt: updatedMessage?.editedAt || new Date().toISOString()
      }));

      setConversations((previous) =>
        previous.map((conversation) => {
          const lastMessage = conversation.lastMessage;

          if (
            !lastMessage ||
            String(lastMessage._id) !== String(messageId)
          ) {
            return conversation;
          }

          return {
            ...conversation,
            lastMessage: {
              ...lastMessage,
              ...(updatedMessage || {}),
              text: updatedMessage?.text ?? cleanText,
              isEdited: true
            }
          };
        })
      );

      setEditingMessage(null);

      return response;
    } catch (error) {
      console.log("Edit Message Error:", error);
      throw error;
    }
  };

  // Delete message
  const deleteChatMessage = async (messageId) => {
    try {
      if (!messageId) {
        throw new Error("Message ID is required");
      }

      const response = await axios.delete(
        `${API_URL}/messages/${messageId}`,
        {
          headers: getHeaders()
        }
      );

      setMessages((previous) =>
        previous.filter(
          (message) => String(message._id) !== String(messageId)
        )
      );

      setPinnedMessages((previous) =>
        previous.filter((item) => {
          const actualMessage = item?.message || item;
          return String(actualMessage?._id) !== String(messageId);
        })
      );

      setStarredMessages((previous) =>
        previous.filter((item) => {
          const actualMessage = item?.message || item;
          return String(actualMessage?._id) !== String(messageId);
        })
      );

      await fetchConversations();

      return response.data;
    } catch (error) {
      console.error("Delete Message Error:", error);
      throw error;
    }
  };

  // Mark messages as read
  const markConversationAsRead = useCallback(async (conversationId) => {
    if (!conversationId) return;

    try {
      await axios.put(
        `${API_URL}/messages/read/${conversationId}`,
        {},
        {
          headers: getHeaders()
        }
      );

      await fetchConversations();
    } catch (error) {
      console.log("Mark Messages Read Error:", error);
    }
  }, [fetchConversations]);

  // Select conversation
  const selectConversation = (conversation) => {
    setSelectedConversation(conversation);
    setMessages([]);
    setTypingUsers([]);
    setReplyingTo(null);
    setEditingMessage(null);
    setPinnedMessages([]);
  };

  // Create conversation
  const createConversation = async (receiverId) => {
    try {
      const response = await axios.post(
        `${API_URL}/conversations`,
        { receiverId },
        {
          headers: getHeaders()
        }
      );

      const createdConversation =
        response.data.conversation;

      const updatedConversations = await fetchConversations();

      const populatedConversation =
        updatedConversations.find(
          (item) =>
            String(item._id) === String(createdConversation?._id)
        ) || createdConversation;

      setSelectedConversation(populatedConversation);

      return populatedConversation;
    } catch (error) {
      console.log("Create Conversation Error:", error);
      throw error;
    }
  };

  // Send message
  const sendMessage = async (formData) => {
    try {
      const response = await axios.post(
        `${API_URL}/messages`,
        formData,
        {
          headers: {
            ...getHeaders(),
            "Content-Type": "multipart/form-data"
          }
        }
      );

      const newMessage =
        response.data.newMessage ||
        response.data.message;

      if (newMessage && typeof newMessage === "object") {
        setMessages((previous) => {
          const alreadyExists = previous.some(
            (item) => String(item._id) === String(newMessage._id)
          );

          return alreadyExists
            ? previous
            : [...previous, newMessage];
        });
      }

      await fetchConversations();

      return response.data;
    } catch (error) {
      console.log("Send Message Error:", error);
      throw error;
    }
  };

  // Forward message
  const forwardMessage = async (messageId, conversationIds) => {
    try {
      if (!messageId || !conversationIds?.length) {
        throw new Error("Message and destination chats are required");
      }

      const results = await Promise.all(
        conversationIds.map((conversationId) =>
          axios.post(
            `${API_URL}/messages/${messageId}/forward`,
            { conversationId },
            {
              headers: getHeaders()
            }
          )
        )
      );

      const currentConversationId =
        getConversationId(selectedConversation);

      const forwardedMessages = results
        .map((result) => result.data.forwardedMessage)
        .filter(Boolean);

      const messagesForCurrentChat = forwardedMessages.filter(
        (message) =>
          getConversationId(message.conversation) === currentConversationId
      );

      if (messagesForCurrentChat.length > 0) {
        setMessages((previous) => {
          const existingIds = new Set(
            previous.map((message) => String(message._id))
          );

          const newMessages = messagesForCurrentChat.filter(
            (message) => !existingIds.has(String(message._id))
          );

          return [...previous, ...newMessages];
        });
      }

      await fetchConversations();

      return results.map((result) => result.data);
    } catch (error) {
      console.log("Forward Message Error:", error);
      throw error;
    }
  };

  // Add reaction
  const addMessageReaction = async (messageId, emoji) => {
    try {
      if (!messageId || !emoji) return;

      const response = await addReactionRequest(messageId, emoji);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null);

      if (updatedMessage?._id) {
        updateMessageInList(messageId, () => updatedMessage);
      } else {
        const currentUserId = getCurrentUserId();

        updateMessageInList(messageId, (message) => {
          const otherReactions = (message.reactions || []).filter(
            (reaction) =>
              String(
                reaction.user?._id ||
                reaction.user?.id ||
                reaction.user
              ) !== currentUserId
          );

          return {
            ...message,
            reactions: [
              ...otherReactions,
              { user: currentUserId, emoji }
            ]
          };
        });
      }

      return response;
    } catch (error) {
      console.log("Add Reaction Error:", error);
      throw error;
    }
  };

  // Remove reaction
  const removeMessageReaction = async (messageId, emoji) => {
    try {
      if (!messageId || !emoji) return;

      const response = await removeReactionRequest(messageId, emoji);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null);

      if (updatedMessage?._id) {
        updateMessageInList(messageId, () => updatedMessage);
      } else {
        const currentUserId = getCurrentUserId();

        updateMessageInList(messageId, (message) => ({
          ...message,
          reactions: (message.reactions || []).filter(
            (reaction) =>
              !(
                String(
                  reaction.user?._id ||
                  reaction.user?.id ||
                  reaction.user
                ) === currentUserId &&
                reaction.emoji === emoji
              )
          )
        }));
      }

      return response;
    } catch (error) {
      console.log("Remove Reaction Error:", error);
      throw error;
    }
  };

  // Toggle reaction
  const toggleMessageReaction = async (messageId, emoji) => {
    const currentUserId = getCurrentUserId();

    const message = messages.find(
      (item) => String(item._id) === String(messageId)
    );

    if (!message || !currentUserId) {
      throw new Error("Message or current user not found");
    }

    const ownReaction = (message.reactions || []).find(
      (reaction) =>
        String(
          reaction.user?._id ||
          reaction.user?.id ||
          reaction.user
        ) === currentUserId
    );

    try {
      if (ownReaction?.emoji === emoji) {
        return await removeMessageReaction(messageId, emoji);
      }

      if (ownReaction?.emoji) {
        await removeMessageReaction(messageId, ownReaction.emoji);
      }

      return await addMessageReaction(messageId, emoji);
    } catch (error) {
      console.log("Toggle Reaction Error:", error);
      throw error;
    }
  };

  // Pin message
  const pinChatMessage = async (messageId) => {
    try {
      if (!messageId) return;

      const response = await pinMessageRequest(messageId);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null);

      updateMessageInList(messageId, (message) => ({
        ...message,
        ...(updatedMessage || {}),
        isPinned: true
      }));

      await fetchPinnedMessages(
        getConversationId(selectedConversation)
      );

      await fetchConversations();

      return response;
    } catch (error) {
      console.log("Pin Message Error:", error);
      throw error;
    }
  };

  // Unpin message
  const unpinChatMessage = async (messageId) => {
    try {
      if (!messageId) return;

      const response = await unpinMessageRequest(messageId);

      const updatedMessage =
        response.updatedMessage ||
        response.messageData ||
        (typeof response.message === "object"
          ? response.message
          : null);

      updateMessageInList(messageId, (message) => ({
        ...message,
        ...(updatedMessage || {}),
        isPinned: false
      }));

      setPinnedMessages((previous) =>
        previous.filter(
          (message) => String(message._id) !== String(messageId)
        )
      );

      await fetchPinnedMessages(
        getConversationId(selectedConversation)
      );

      await fetchConversations();

      return response;
    } catch (error) {
      console.log("Unpin Message Error:", error);
      throw error;
    }
  };

  // Initial conversations
  useEffect(() => {
    if (user) {
      fetchConversations();
      fetchStarredMessages().catch(() => {});
    } else {
      setConversations([]);
      setSelectedConversation(null);
      setMessages([]);
      setTypingUsers([]);
      setReplyingTo(null);
      setEditingMessage(null);
      setPinnedMessages([]);
      setStarredMessages([]);
    }
  }, [user, fetchConversations]);

  // Load messages and mark read
  useEffect(() => {
    const conversationId = selectedConversation?._id;

    if (conversationId) {
      fetchMessages(conversationId);
      markConversationAsRead(conversationId);
      fetchPinnedMessages(conversationId).catch(() => {});
    } else {
      setPinnedMessages([]);
    }
  }, [
    selectedConversation,
    fetchMessages,
    markConversationAsRead
  ]);

  // Socket events
  useEffect(() => {
    if (!socket) return;

    const currentConversationId =
      getConversationId(selectedConversation);

    const handleNewMessage = (message) => {
      const messageConversationId =
        getConversationId(message.conversation);

      if (messageConversationId === currentConversationId) {
        setMessages((previous) => {
          const alreadyExists = previous.some(
            (item) => String(item._id) === String(message._id)
          );

          return alreadyExists
            ? previous
            : [...previous, message];
        });

        markConversationAsRead(messageConversationId);
      }

      socket.emit("messageReceived", {
        messageId: message._id
      });

      fetchConversations();
    };

    const handlePendingMessages = (pendingMessages) => {
      pendingMessages.forEach((message) => {
        socket.emit("messageReceived", {
          messageId: message._id
        });
      });

      fetchConversations();
    };

    const handleMessageDelivered = (data) => {
      const messageId = data.messageId;

      setMessages((previous) =>
        previous.map((message) =>
          String(message._id) === String(messageId)
            ? { ...message, isDelivered: true }
            : message
        )
      );

      updateConversationMessageStatus(
        [messageId],
        { isDelivered: true }
      );
    };

    const handleMessagesRead = async (data) => {
      const readMessageIds = (data.messageIds || []).map(String);

      setMessages((previous) =>
        previous.map((message) =>
          readMessageIds.includes(String(message._id))
            ? {
                ...message,
                isDelivered: true,
                isRead: true
              }
            : message
        )
      );

      updateConversationMessageStatus(
        readMessageIds,
        {
          isDelivered: true,
          isRead: true
        }
      );

      await fetchConversations();
    };

    const handleTyping = (data) => {
      if (
        String(data.conversationId) !== currentConversationId
      ) {
        return;
      }

      const currentUserId = String(user?._id || user?.id || "");

      if (String(data.userId) === currentUserId) return;

      setTypingUsers((previous) =>
        previous.some((id) => String(id) === String(data.userId))
          ? previous
          : [...previous, data.userId]
      );
    };

    const handleStopTyping = (data) => {
      if (
        String(data.conversationId) !== currentConversationId
      ) {
        return;
      }

      setTypingUsers((previous) =>
        previous.filter(
          (id) => String(id) !== String(data.userId)
        )
      );
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("pendingMessages", handlePendingMessages);
    socket.on("messageDelivered", handleMessageDelivered);
    socket.on("messagesRead", handleMessagesRead);
    socket.on("userTyping", handleTyping);
    socket.on("userStoppedTyping", handleStopTyping);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("pendingMessages", handlePendingMessages);
      socket.off("messageDelivered", handleMessageDelivered);
      socket.off("messagesRead", handleMessagesRead);
      socket.off("userTyping", handleTyping);
      socket.off("userStoppedTyping", handleStopTyping);
    };
  }, [
    socket,
    selectedConversation,
    user,
    fetchConversations,
    markConversationAsRead
  ]);

  const value = {
    conversations,
    selectedConversation,
    setSelectedConversation,
    selectConversation,
    messages,
    setMessages,
    loading,
    typingUsers,
    replyingTo,
    setReplyingTo,

    editingMessage,
    setEditingMessage,
    editChatMessage,

    deleteChatMessage,

    pinnedMessages,
    fetchPinnedMessages,
    pinChatMessage,
    unpinChatMessage,

    starredMessages,
    fetchStarredMessages,
    starChatMessage,
    unstarChatMessage,

    fetchConversations,
    fetchMessages,
    createConversation,
    sendMessage,
    forwardMessage,
    addMessageReaction,
    removeMessageReaction,
    toggleMessageReaction,
    markConversationAsRead
  };

  return (
    <ChatContext.Provider value={value}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => useContext(ChatContext);
