
import React, { useEffect, useState } from "react";
import { Star, X, MessageCircle, Clock, Image, FileText, Mic } from "lucide-react";

import { useChat } from "../context/chatContext";
import "./starredMessages.css";

const StarredMessages = ({ onClose }) => {
  const {
    starredMessages,
    fetchStarredMessages,
    unstarChatMessage
  } = useChat();

  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    const loadStarredMessages = async () => {
      try {
        setLoading(true);
        await fetchStarredMessages();
      } catch (error) {
        console.error("Load Starred Messages Error:", error);
      } finally {
        setLoading(false);
      }
    };

    loadStarredMessages();
  }, []);

  const getMessage = (item) => item?.message || item;

  const handleUnstar = async (item) => {
    const message = getMessage(item);

    if (!message?._id) return;

    try {
      setRemovingId(message._id);
      await unstarChatMessage(message._id);
    } catch (error) {
      console.error("Unstar Error:", error);
      alert("Message could not be unstarred.");
    } finally {
      setRemovingId(null);
    }
  };

  const getPreview = (message) => {
    if (message.text) return message.text;
    if (message.image) return "Photo";
    if (message.audio) return "Voice message";
    if (message.file) return message.fileName || "Document";

    return "Message";
  };

  const getIcon = (message) => {
    if (message.image) return <Image size={20} />;
    if (message.audio) return <Mic size={20} />;
    if (message.file) return <FileText size={20} />;

    return <MessageCircle size={20} />;
  };

  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString([], {
      dateStyle: "medium",
      timeStyle: "short"
    });
  };

  return (
    <div className="starred-messages-overlay">
      <div className="starred-messages-panel">

        <div className="starred-messages-header">
          <div className="starred-header-title">
            <Star size={22} fill="currentColor" />
            <h2>Starred Messages</h2>
          </div>

          <button
            className="starred-close-btn"
            onClick={onClose}
            title="Close"
          >
            <X size={22} />
          </button>
        </div>

        <div className="starred-messages-content">

          {loading ? (
            <p className="starred-status">
              Loading starred messages...
            </p>
          ) : starredMessages.length === 0 ? (
            <div className="starred-empty">
              <Star size={48} />
              <h3>No starred messages</h3>
              <p>
                Important messages that you star will appear here.
              </p>
            </div>
          ) : (
            starredMessages.map((item, index) => {
              const message = getMessage(item);

              if (!message?._id) return null;

              const sender =
                message.sender?.name ||
                message.sender?.username ||
                "Unknown user";

              return (
                <div
                  className="starred-message-card"
                  key={message._id || index}
                >
                  <div className="starred-message-icon">
                    {getIcon(message)}
                  </div>

                  <div className="starred-message-details">
                    <strong>{sender}</strong>

                    <p>{getPreview(message)}</p>

                    <span>
                      <Clock size={13} />
                      {formatTime(message.createdAt)}
                    </span>
                  </div>

                  <button
                    className="unstar-message-btn"
                    onClick={() => handleUnstar(item)}
                    disabled={removingId === message._id}
                    title="Unstar message"
                  >
                    <Star size={19} fill="currentColor" />
                  </button>
                </div>
              );
            })
          )}

        </div>
      </div>
    </div>
  );
};

export default StarredMessages;
