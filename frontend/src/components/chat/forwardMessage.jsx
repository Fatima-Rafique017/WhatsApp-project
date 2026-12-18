
import React, { useMemo, useState } from "react";
import {
  X,
  Search,
  Forward,
  Check,
  Users
} from "lucide-react";

import { useAuth } from "../context/authContext";
import "./forwardMessage.css";

const ForwardMessage = ({
  conversations = [],
  message,
  onClose,
  onForward
}) => {
  const [search, setSearch] = useState("");
  const [selectedChats, setSelectedChats] = useState([]);
  const [forwarding, setForwarding] = useState(false);

  // Get current logged-in user from Auth Context
  const { user } = useAuth();

  const currentUserId = user?._id || user?.id;

  // Debug logs
  console.log("CURRENT USER:", user);
  console.log("CURRENT USER ID:", currentUserId);
  console.log("ALL CONVERSATIONS:", conversations);

  const getOtherUser = (conversation) => {
    const participants = conversation?.participants || [];

    return participants.find((participant) => {
      const participantId =
        participant?._id ||
        participant?.id ||
        participant;

      return String(participantId) !== String(currentUserId);
    });
  };

  const getContactName = (conversation) => {
    const otherUser = getOtherUser(conversation);

    return (
      otherUser?.name ||
      otherUser?.username ||
      conversation?.name ||
      conversation?.title ||
      "Unknown Contact"
    );
  };

  const getProfilePicture = (conversation) => {
    const otherUser = getOtherUser(conversation);

    return otherUser?.profilePicture || "";
  };

  const getConversationId = (conversation) => {
    return String(
      conversation?._id ||
      conversation?.id ||
      ""
    );
  };

  const filteredConversations = useMemo(() => {
    return conversations.filter((conversation) =>
      getContactName(conversation)
        .toLowerCase()
        .includes(search.toLowerCase())
    );
  }, [conversations, search, currentUserId]);

  const toggleChat = (conversationId) => {
    setSelectedChats((previous) =>
      previous.includes(conversationId)
        ? previous.filter((id) => id !== conversationId)
        : [...previous, conversationId]
    );
  };

  const handleForward = async () => {
    if (!message?._id || selectedChats.length === 0) {
      return;
    }

    try {
      setForwarding(true);

      await onForward(message._id, selectedChats);

      onClose();
    } catch (error) {
      console.log("Forward Message Error:", error);

      alert(
        error.response?.data?.message ||
        error.message ||
        "Message forwarding failed"
      );
    } finally {
      setForwarding(false);
    }
  };

  return (
    <div
      className="forward-overlay"
      onClick={onClose}
    >
      <div
        className="forward-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="forward-header">
          <div>
            <h3>Forward Message</h3>
            <p>Select conversations</p>
          </div>

          <button
            className="forward-close"
            onClick={onClose}
            type="button"
          >
            <X size={21} />
          </button>
        </div>

        <div className="forward-search">
          <Search size={19} />

          <input
            type="text"
            placeholder="Search contacts..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
          />
        </div>

        <div className="forward-selected-count">
          <Users size={16} />
          <span>{selectedChats.length} selected</span>
        </div>

        <div className="forward-contact-list">
          {filteredConversations.length === 0 ? (
            <div className="forward-empty">
              No conversations found
            </div>
          ) : (
            filteredConversations.map((conversation) => {
              const conversationId =
                getConversationId(conversation);

              const contactName =
                getContactName(conversation);

              const profilePicture =
                getProfilePicture(conversation);

              const isSelected =
                selectedChats.includes(conversationId);

              return (
                <div
                  key={conversationId}
                  className={`forward-contact ${
                    isSelected ? "selected" : ""
                  }`}
                  onClick={() => toggleChat(conversationId)}
                >
                  <div className="forward-avatar">
                    {profilePicture ? (
                      <img
                        src={
                          profilePicture.startsWith("http")
                            ? profilePicture
                            : `http://localhost:5000${profilePicture}`
                        }
                        alt={contactName}
                      />
                    ) : (
                      <span>
                        {contactName.charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>

                  <div className="forward-contact-info">
                    <strong>{contactName}</strong>
                  </div>

                  <div
                    className={`forward-checkbox ${
                      isSelected ? "checked" : ""
                    }`}
                  >
                    {isSelected && <Check size={15} />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="forward-footer">
          <button
            className="forward-cancel-btn"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>

          <button
            className="forward-send-btn"
            onClick={handleForward}
            disabled={
              selectedChats.length === 0 ||
              forwarding
            }
            type="button"
          >
            <Forward size={17} />

            {forwarding
              ? "Forwarding..."
              : `Forward (${selectedChats.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForwardMessage;

