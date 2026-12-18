
import { MessageCircle, LockKeyhole } from "lucide-react";

import Header from "./header";
import MessageList from "../chat/messageList";
import MessageInput from "../chat/messageInput";

import { useCall } from "../context/callContext";

import "./chatArea.css";

const ChatArea = ({
  activeChat,
  currentUser,
  onBack,
}) => {
  const { startCall } = useCall();

  const participants = activeChat?.participants || [];

  const currentUserId = String(
    currentUser?._id || currentUser?.id || ""
  );

  const otherUser = participants.find((participant) => {
    const participantId =
      typeof participant === "object"
        ? String(participant?._id || participant?.id || "")
        : String(participant || "");

    return participantId && participantId !== currentUserId;
  });

  const handleAudioCall = () => {
    if (!otherUser?._id || !activeChat?._id) return;

    startCall({
      receiverId: otherUser._id,
      receiverName: otherUser.name,
      receiverPicture: otherUser.profilePicture,
      conversationId: activeChat._id,
      callType: "audio",
    });
  };

  const handleVideoCall = () => {
    if (!otherUser?._id || !activeChat?._id) return;

    startCall({
      receiverId: otherUser._id,
      receiverName: otherUser.name,
      receiverPicture: otherUser.profilePicture,
      conversationId: activeChat._id,
      callType: "video",
    });
  };

  if (!activeChat || !otherUser || typeof otherUser !== "object") {
    return (
      <main className="chat-area empty-chat-area">
        <div className="empty-chat-content">
          <div className="empty-chat-icon">
            <MessageCircle size={54} />
          </div>

          <h2>WhatsApp Web</h2>

          <p>
            Send and receive messages without keeping your phone online.
          </p>

          <div className="empty-chat-security">
            <LockKeyhole size={14} />
            Your personal messages are private
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="chat-area">
      <Header
        user={otherUser}
        onBack={onBack}
        onAudioCall={handleAudioCall}
        onVideoCall={handleVideoCall}
      />

      <MessageList conversationId={activeChat._id} />

      <MessageInput conversationId={activeChat._id} />
    </main>
  );
};

export default ChatArea;
