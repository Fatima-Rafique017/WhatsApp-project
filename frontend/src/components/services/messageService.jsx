
import api from "./api";

// Send message with optional image, file or audio
export const sendMessage = async (formData) => {
  const response = await api.post("/messages", formData, {
    headers: {
      "Content-Type": "multipart/form-data"
    }
  });

  return response.data;
};

// Get messages of a conversation
export const getMessages = async (conversationId) => {
  const response = await api.get(`/messages/${conversationId}`);
  return response.data;
};

// Search messages
export const searchMessages = async (conversationId, query) => {
  const response = await api.get(
    `/messages/search/${conversationId}`,
    {
      params: { query }
    }
  );

  return response.data;
};

// Get pinned messages
export const getPinnedMessages = async (conversationId) => {
  const response = await api.get(
    `/messages/pinned/${conversationId}`
  );

  return response.data;
};

// Star message
export const starMessage = async (messageId) => {
  const response = await api.put(`/messages/${messageId}/star`);
  return response.data;
};

// Unstar message
export const unstarMessage = async (messageId) => {
  const response = await api.put(`/messages/${messageId}/unstar`);
  return response.data;
};

// Get starred messages
export const getStarredMessages = async () => {
  const response = await api.get("/messages/starred");
  return response.data;
};

// Forward message
export const forwardMessage = async (messageId, conversationId) => {
  const response = await api.post(
    `/messages/${messageId}/forward`,
    { conversationId }
  );

  return response.data;
};

// Pin message
export const pinMessage = async (messageId) => {
  const response = await api.put(`/messages/${messageId}/pin`);
  return response.data;
};

// Unpin message
export const unpinMessage = async (messageId) => {
  const response = await api.put(`/messages/${messageId}/unpin`);
  return response.data;
};

// Delete message
export const deleteMessage = async (messageId) => {
  const response = await api.delete(`/messages/${messageId}`);
  return response.data;
};

// Edit message
export const editMessage = async (messageId, text) => {
  const response = await api.put(`/messages/${messageId}`, {
    text
  });

  return response.data;
};

// Mark messages as read
export const markMessagesAsRead = async (conversationId) => {
  const response = await api.put(
    `/messages/read/${conversationId}`
  );

  return response.data;
};

// Get unread message count
export const getUnreadMessagesCount = async (conversationId) => {
  const response = await api.get(
    `/messages/unread/${conversationId}`
  );

  return response.data;
};

// Add reaction
export const addReaction = async (messageId, emoji) => {
  const response = await api.post(
    `/messages/${messageId}/reaction`,
    { emoji }
  );

  return response.data;
};

// Remove reaction
export const removeReaction = async (messageId, emoji) => {
  const response = await api.delete(
    `/messages/${messageId}/reaction`,
    {
      data: { emoji }
    }
  );

  return response.data;
};

