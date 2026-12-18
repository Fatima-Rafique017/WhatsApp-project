
import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import axios from "axios";
import { getDeviceIdentity } from "../services/keyStore.jsx";

const AuthContext = createContext();

const API_URL = "http://localhost:5000/api/auth";
const USER_API_URL = "http://localhost:5000/api/users";

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // CHECK LOGGED-IN USER
  useEffect(() => {
    const checkUser = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(`${API_URL}/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        setUser(response.data.user);
      } catch (error) {
        console.log("Authentication Error:", error);
        localStorage.removeItem("token");
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkUser();
  }, []);

  // AUTOMATIC E2EE DEVICE REGISTRATION
  useEffect(() => {
    const registerEncryptionDevice = async () => {
      if (!user) return;

      const token = localStorage.getItem("token");
      if (!token) return;

      try {
        const device = await getDeviceIdentity();

        const response = await axios.put(
          `${USER_API_URL}/devices/register`,
          {
            deviceId: device.deviceId,
            publicKey: device.publicKey,
          },
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        console.log(
          "E2EE Device Registration:",
          response.data.message
        );
      } catch (error) {
        console.error(
          "E2EE Device Registration Failed:",
          error.response?.data || error.message
        );
      }
    };

    registerEncryptionDevice();
  }, [user]);

  // LOGIN
  const login = async (email, password) => {
    const response = await axios.post(`${API_URL}/login`, {
      email,
      password,
    });

    const { token, user: loginUser } = response.data;

    localStorage.setItem("token", token);

    try {
      const profileResponse = await axios.get(
        `${API_URL}/me`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const completeUser =
        profileResponse.data.user || loginUser;

      setUser(completeUser);

      return {
        ...response.data,
        user: completeUser,
      };
    } catch (error) {
      console.error(
        "Profile Fetch After Login Error:",
        error.response?.data || error.message
      );

      setUser(loginUser);

      return response.data;
    }
  };

  // SIGNUP
  const signup = async (name, email, password) => {
    const response = await axios.post(`${API_URL}/signup`, {
      name,
      email,
      password,
    });

    return response.data;
  };

  // UPLOAD PROFILE PICTURE
  const uploadProfilePicture = async (imageFile) => {
    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login first");
    }

    if (!imageFile) {
      throw new Error("Please select an image");
    }

    const formData = new FormData();
    formData.append("profilePicture", imageFile);

    const response = await axios.post(
      `${USER_API_URL}/upload-picture`,
      formData,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.data.user) {
      setUser((previousUser) => ({
        ...previousUser,
        ...response.data.user,
      }));
    } else if (response.data.profilePicture) {
      setUser((previousUser) => ({
        ...previousUser,
        profilePicture: response.data.profilePicture,
      }));
    }

    return response.data;
  };

  // UPDATE ABOUT
  const updateAbout = async (about) => {
    const token = localStorage.getItem("token");

    if (!token) {
      throw new Error("Please login first");
    }

    if (typeof about !== "string") {
      throw new Error("About must be text");
    }

    if (about.length > 139) {
      throw new Error("About cannot exceed 139 characters");
    }

    const response = await axios.put(
      `${USER_API_URL}/update`,
      {
        about: about.trim(),
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.data.user) {
      setUser((previousUser) => ({
        ...previousUser,
        ...response.data.user,
      }));
    }

    return response.data;
  };

  // LOGOUT
  const logout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        signup,
        logout,
        setUser,
        uploadProfilePicture,
        updateAbout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// CUSTOM HOOK
export const useAuth = () => {
  return useContext(AuthContext);
};
