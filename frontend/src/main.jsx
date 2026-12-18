
import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import "./components/styles/global.css";

import { AuthProvider } from "./components/context/authContext";
import { SocketProvider } from "./components/context/socketContext";
import { ChatProvider } from "./components/context/chatContext";
import { CallProvider } from "./components/context/callContext";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <SocketProvider>
          <CallProvider>
            <ChatProvider>
              <App />
            </ChatProvider>
          </CallProvider>
        </SocketProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
