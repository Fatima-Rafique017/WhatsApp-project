
import axios from "axios";

const API_URL = "http://localhost:5000/api";

const getConfig = () => ({
  headers: {
    Authorization: `Bearer ${localStorage.getItem("token")}`,
  },
});

export const getPrivacySettings = async () => {
  const response = await axios.get(
    `${API_URL}/users/privacy`,
    getConfig()
  );

  return response.data;
};

export const updatePrivacySettings = async (settings) => {
  const response = await axios.put(
    `${API_URL}/users/privacy`,
    settings,
    getConfig()
  );

  return response.data;
};

export const getBlockedUsers = async () => {
  const response = await axios.get(
    `${API_URL}/users/blocked`,
    getConfig()
  );

  return response.data;
};

export const getAllUsers = async () => {
  const response = await axios.get(
    `${API_URL}/users`,
    getConfig()
  );

  return response.data;
};

export const blockUser = async (userId) => {
  const response = await axios.put(
    `${API_URL}/users/block/${userId}`,
    {},
    getConfig()
  );

  return response.data;
};

export const unblockUser = async (userId) => {
  const response = await axios.put(
    `${API_URL}/users/unblock/${userId}`,
    {},
    getConfig()
  );

  return response.data;
};
