
import React, {
  createContext,
  useContext,
  useEffect,
  useState
} from "react";

import { io } from "socket.io-client";
import { useAuth } from "./authContext";

const SocketContext = createContext();

const SOCKET_URL = "http://localhost:5000";

export const SocketProvider = ({ children }) => {
  const { user } = useAuth();

  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  const userId = user?._id || user?.id;

  useEffect(() => {
    const token = localStorage.getItem("token");

    if (!userId || !token) {
      setSocket(null);
      setConnected(false);
      return;
    }

    const newSocket = io(SOCKET_URL, {
      auth: {
        token
      },
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      timeout: 20000
    });

    const handleConnect = () => {
      console.log("Socket Connected:", newSocket.id);
      setConnected(true);
    };

    const handleDisconnect = (reason) => {
      console.log("Socket Disconnected:", reason);
      setConnected(false);
    };

    const handleConnectError = (error) => {
      console.log("Socket Connection Error:", error.message);
      setConnected(false);
    };

    newSocket.on("connect", handleConnect);
    newSocket.on("disconnect", handleDisconnect);
    newSocket.on("connect_error", handleConnectError);

    setSocket(newSocket);

    return () => {
      newSocket.off("connect", handleConnect);
      newSocket.off("disconnect", handleDisconnect);
      newSocket.off("connect_error", handleConnectError);

      newSocket.disconnect();
    };
  }, [userId]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  return useContext(SocketContext);
};
