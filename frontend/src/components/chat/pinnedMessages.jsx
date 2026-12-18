
import React, { useEffect } from "react";
import { Pin, X, FileText, Image as ImageIcon, Music } from "lucide-react";

import { useChat } from "../context/chatContext";

import "./pinnedMessages.css";

const PinnedMessages = ({ onClose }) => {
  const {
    pinnedMessages,
    fetchPinnedMessages,
    unpinChatMessage,
    selectedConversation
  } = useChat();

  useEffect(() => {
    if (selectedConversation?._id) {
      fetchPinnedMessages(selectedConversation._id).catch(
        (error) => {
          console.error("Pinned Messages Error:", error);
        }
      );
    }
  }, [selectedConversation?._id]);

  const handleUnpin = async (messageId) => {
    try {
      await unpinChatMessage(messageId);
    } catch (error) {
      console.error("Unpin Error:", error);
      alert("Could not unpin this message.");
    }
  };

  const renderPreview = (message) => {
    if (message.text || message.content) {
      return message.text || message.content;
    }

    if (message.image) {
      return (
        <span>
          <ImageIcon size={16} />
          Photo
        </span>
      );
    }

    if (message.audio) {
      return (
        <span>
          <Music size={16} />
          Voice message
        </span>
      );
    }

    if (message.file) {
      return (
        <span>
          <FileText size={16} />
          {message.fileName || "Document"}
        </span>
      );
    }

    return "Message";
  };

  return (
    <div className="pinned-messages-panel">
      <div className="pinned-header">
        <div>
          <Pin size={20} />
          <h3>Pinned Messages</h3>
        </div>

        <button onClick={onClose} title="Close">
          <X size={20} />
        </button>
      </div>

      <div className="pinned-messages-list">
        {pinnedMessages.length === 0 ? (
          <div className="pinned-empty">
            <Pin size={35} />
            <p>No pinned messages</p>
            <span>
              Messages you pin will appear here.
            </span>
          </div>
        ) : (
          pinnedMessages.map((message) => (
            <div
              className="pinned-message-item"
              key={message._id}
            >
              <div className="pinned-message-content">
                <Pin size={15} />

                <p>{renderPreview(message)}</p>
              </div>

              <button
                className="pinned-unpin-button"
                onClick={() => handleUnpin(message._id)}
                title="Unpin message"
              >
                <X size={17} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default PinnedMessages;
