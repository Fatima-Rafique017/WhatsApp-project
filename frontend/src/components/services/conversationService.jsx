
import api from "./api";

// Get all conversations of logged-in user
export const getConversations = async () => {
  const response = await api.get("/conversations");
  return response.data;
};

// Create or open a conversation
export const createConversation = async (receiverId) => {
  const response = await api.post("/conversations", {
    receiverId
  });

  return response.data;
};

// Get conversation by ID
export const getConversationById = async (conversationId) => {
  const response = await api.get(
    `/conversations/${conversationId}`
  );

  return response.data;
};
