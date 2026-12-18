
import api from "./api";

// Get call history
export const getCallHistory = async (filters = {}) => {
  const response = await api.get("/calls", {
    params: filters
  });

  return response.data;
};
