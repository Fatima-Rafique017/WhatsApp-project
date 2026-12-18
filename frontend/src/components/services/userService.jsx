
import api from "./api";

// Get all users
export const getAllUsers = async () => {
  const response = await api.get("/users");
  return response.data;
};

// Search users by name
export const searchUsers = async (name) => {
  const response = await api.get("/users/search", {
    params: { name }
  });

  return response.data;
};

// Get user profile
export const getUserProfile = async (userId) => {
  const response = await api.get(`/users/${userId}`);
  return response.data;
};

// Update profile
export const updateUserProfile = async (userData) => {
  const response = await api.put("/users/update", userData);
  return response.data;
};

// Upload profile picture
export const uploadProfilePicture = async (formData) => {
  const response = await api.post(
    "/users/upload-picture",
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data"
      }
    }
  );

  return response.data;
};

// Save public key
export const savePublicKey = async (publicKey) => {
  const response = await api.put("/users/public-key", {
    publicKey
  });

  return response.data;
};

// Get another user's public key
export const getPublicKey = async (userId) => {
  const response = await api.get(`/users/public-key/${userId}`);
  return response.data;
};
