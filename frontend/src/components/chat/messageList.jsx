
import React, { useEffect, useRef, useState } from "react";
import axios from "axios";

import {
  Check,
  CheckCheck,
  Pin,
  ChevronRight,
  Phone,
  Video,
  PhoneMissed
} from "lucide-react";

import { useChat } from "../context/chatContext";
import { useAuth } from "../context/authContext";

import MessageBubble from "./messageBubble";
import ForwardMessage from "./forwardMessage";
import DeleteMessage from "./deleteMessage";

const MessageList = ({ conversationId }) => {
  const {
    messages,
    loading,
    typingUsers,
    replyingTo,
    setReplyingTo,
    conversations,
    forwardMessage,
    toggleMessageReaction,
    pinChatMessage,
    unpinChatMessage,
    pinnedMessages,
    starredMessages,
    starChatMessage,
    unstarChatMessage,
    setEditingMessage,
    deleteChatMessage
  } = useChat();

  const { user } = useAuth();

  const bottomRef = useRef(null);
  const messageRefs = useRef({});

  const [forwardingMessage, setForwardingMessage] = useState(null);
  const [deletingMessage, setDeletingMessage] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // CALL HISTORY
  const [callHistory, setCallHistory] = useState([]);

  const currentUserId = user?._id || user?.id;

  // FETCH CALL HISTORY
  useEffect(() => {
    if (!conversationId) {
      setCallHistory([]);
      return;
    }

    let isActive = true;

    const fetchCallHistory = async () => {
      try {
        const response = await axios.get(
          "http://localhost:5000/api/calls",
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`
            },
            params: {
              type: "all"
            }
          }
        );

        if (!isActive) return;

        const allCalls = response.data?.calls || [];

        // Sirf current conversation ki calls
        const filteredCalls = allCalls.filter((call) => {
          const callConversationId =
            call.conversation?._id || call.conversation;

          return (
            String(callConversationId) === String(conversationId)
          );
        });

        setCallHistory(filteredCalls);

      } catch (error) {
        console.error(
          "Call History Fetch Error:",
          error.response?.data || error.message
        );
      }
    };

    fetchCallHistory();

    return () => {
      isActive = false;
    };
  }, [conversationId]);

  // KEEP CHAT AT BOTTOM
  useEffect(() => {
    bottomRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, typingUsers, callHistory]);

  // FORMAT MESSAGE TIME
  const formatTime = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // FORMAT CALL DATE AND TIME
  const formatCallDate = (date) => {
    if (!date) return "";

    return new Date(date).toLocaleString([], {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  // FORMAT CALL DURATION
  const formatDuration = (seconds) => {
    if (!seconds || seconds <= 0) return "0 sec";

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    if (minutes === 0) {
      return `${remainingSeconds} sec`;
    }

    return `${minutes} min ${remainingSeconds} sec`;
  };

  // CALL STATUS TEXT
  const getCallStatus = (call) => {
    switch (call.status) {
      case "missed":
        return "Missed call";

      case "rejected":
        return "Declined";

      case "cancelled":
        return "Cancelled";

      case "completed":
        return "Completed";

      case "accepted":
        return "Connected";

      case "ringing":
        return "Calling...";

      default:
        return "Call";
    }
  };

  // GET CALL CONTACT NAME
  const getCallContactName = (call) => {
    const callerId =
      call.caller?._id || call.caller;

    const isOutgoing =
      String(callerId) === String(currentUserId);

    const otherUser = isOutgoing
      ? call.receiver
      : call.caller;

    return otherUser?.name || "Unknown user";
  };

  // CHECK CALL DIRECTION
  const isOutgoingCall = (call) => {
    const callerId =
      call.caller?._id || call.caller;

    return String(callerId) === String(currentUserId);
  };

  // GET CALL ICON
  const getCallIcon = (call) => {
    if (
      call.status === "missed" ||
      call.status === "rejected"
    ) {
      return <PhoneMissed size={19} />;
    }

    if (call.callType === "video") {
      return <Video size={19} />;
    }

    return <Phone size={19} />;
  };

  // PINNED MESSAGE LIST
  const pinnedList = Array.isArray(pinnedMessages)
    ? pinnedMessages
    : [];

  const getActualMessage = (item) => {
    return item?.message || item;
  };

  const validPinnedMessages = pinnedList
    .map(getActualMessage)
    .filter((message) => message && message._id);

  const firstPinnedMessage = validPinnedMessages[0];

  // SCROLL TO PINNED MESSAGE
  const handlePinnedMessageClick = (message) => {
    const messageElement =
      messageRefs.current[String(message._id)];

    if (messageElement) {
      messageElement.scrollIntoView({
        behavior: "smooth",
        block: "center"
      });

      messageElement.classList.add(
        "highlight-pinned-message"
      );

      setTimeout(() => {
        messageElement.classList.remove(
          "highlight-pinned-message"
        );
      }, 2000);
    }
  };

  // MESSAGE STATUS
  const renderMessageStatus = (message) => {
    if (message.isRead) {
      return (
        <CheckCheck
          size={16}
          strokeWidth={2.5}
          className="message-status read"
          title="Read"
        />
      );
    }

    if (message.isDelivered) {
      return (
        <CheckCheck
          size={16}
          strokeWidth={2.5}
          className="message-status delivered"
          title="Delivered"
        />
      );
    }

    return (
      <Check
        size={16}
        strokeWidth={2.5}
        className="message-status sent"
        title="Sent"
      />
    );
  };

  // FORWARD POPUP
  const handleOpenForward = (message) => {
    setForwardingMessage(message);
  };

  const handleCloseForward = () => {
    setForwardingMessage(null);
  };

  const handleForwardMessage = async (
    messageId,
    conversationIds
  ) => {
    try {
      await forwardMessage(messageId, conversationIds);
    } catch (error) {
      console.log("Forward Message Error:", error);
      throw error;
    }
  };

  // REACTION
  const handleReaction = async (messageId, emoji) => {
    try {
      await toggleMessageReaction(messageId, emoji);
    } catch (error) {
      console.error("Reaction Error:", error);
      alert(
        "Reaction could not be updated. Please try again."
      );
    }
  };

  // PIN
  const handlePin = async (message) => {
    try {
      await pinChatMessage(message._id);
    } catch (error) {
      console.error("Pin Message Error:", error);
      alert(
        "Message could not be pinned. Please try again."
      );
    }
  };

  // UNPIN
  const handleUnpin = async (message) => {
    try {
      await unpinChatMessage(message._id);
    } catch (error) {
      console.error("Unpin Message Error:", error);
      alert(
        "Message could not be unpinned. Please try again."
      );
    }
  };

  // STAR
  const handleStar = async (message) => {
    try {
      await starChatMessage(message._id);
    } catch (error) {
      console.error("Star Message Error:", error);
      alert(
        "Message could not be starred. Please try again."
      );
    }
  };

  // UNSTAR
  const handleUnstar = async (message) => {
    try {
      await unstarChatMessage(message._id);
    } catch (error) {
      console.error("Unstar Message Error:", error);
      alert(
        "Message could not be unstarred. Please try again."
      );
    }
  };

  // EDIT
  const handleEdit = (message) => {
    if (!message || !message._id) return;

    setReplyingTo(null);
    setEditingMessage(message);
  };

  // OPEN DELETE POPUP
  const handleOpenDelete = (message) => {
    if (!message || !message._id) return;

    setDeletingMessage(message);
  };

  // CANCEL DELETE
  const handleCancelDelete = () => {
    if (deleting) return;

    setDeletingMessage(null);
  };

  // CONFIRM DELETE
  const handleConfirmDelete = async () => {
    if (!deletingMessage?._id || deleting) return;

    try {
      setDeleting(true);

      await deleteChatMessage(deletingMessage._id);

      setDeletingMessage(null);

    } catch (error) {
      console.error("Delete Message Error:", error);

      alert(
        error?.response?.data?.message ||
        "Message could not be deleted. Please try again."
      );

    } finally {
      setDeleting(false);
    }
  };

  // COMBINE MESSAGES AND CALLS IN ONE TIMELINE
  const timelineItems = [
    ...(messages || []).map((message) => ({
      itemType: "message",
      data: message,
      date: new Date(message.createdAt || 0).getTime()
    })),

    ...callHistory.map((call) => ({
      itemType: "call",
      data: call,
      date: new Date(
        call.startedAt || call.createdAt || 0
      ).getTime()
    }))
  ].sort((a, b) => a.date - b.date);

  if (loading) {
    return (
      <div className="message-list">
        <p className="sidebar-empty">
          Loading messages...
        </p>
      </div>
    );
  }

  return (
    <div className="message-list">

      {/* PINNED MESSAGE TOP BANNER */}
      {firstPinnedMessage && (
        <button
          type="button"
          className="pinned-chat-banner"
          onClick={() =>
            handlePinnedMessageClick(firstPinnedMessage)
          }
        >
          <div className="pinned-chat-icon">
            <Pin size={18} />
          </div>

          <div className="pinned-chat-details">
            <span className="pinned-chat-title">
              Pinned Message
              {validPinnedMessages.length > 1 &&
                ` (${validPinnedMessages.length})`}
            </span>

            <span className="pinned-chat-preview">
              {firstPinnedMessage.text ||
                firstPinnedMessage.content ||
                firstPinnedMessage.fileName ||
                (firstPinnedMessage.image
                  ? "Photo"
                  : firstPinnedMessage.audio
                  ? "Voice message"
                  : "Pinned message")}
            </span>
          </div>

          <ChevronRight size={19} />
        </button>
      )}

      {/* MESSAGES AND CALL HISTORY */}
      {timelineItems.length === 0 ? (
        <div className="empty-messages">
          <p>No messages yet</p>

          <span>
            Send a message to start chatting!
          </span>
        </div>
      ) : (
        timelineItems.map((item, index) => {

          // CALL HISTORY CARD
          if (item.itemType === "call") {
            const call = item.data;

            const outgoing = isOutgoingCall(call);

            const missed =
              call.status === "missed" ||
              call.status === "rejected";

            return (
              <div
                key={`call-${call._id}`}
                className={`call-history-card ${
                  outgoing ? "outgoing" : "incoming"
                } ${missed ? "missed" : ""}`}
              >
                <div className="call-history-icon">
                  {getCallIcon(call)}
                </div>

                <div className="call-history-details">

                  <div className="call-history-title">
                    {call.callType === "video"
                      ? "Video call"
                      : "Audio call"}
                  </div>

                  <div className="call-history-status">
                    {outgoing ? "Outgoing" : "Incoming"}
                    {" · "}
                    {getCallStatus(call)}
                  </div>

                  {call.status === "completed" && (
                    <div className="call-history-duration">
                      Duration: {formatDuration(call.duration)}
                    </div>
                  )}

                  <div className="call-history-date">
                    {formatCallDate(
                      call.startedAt || call.createdAt
                    )}
                  </div>

                  <div className="call-history-contact">
                    {getCallContactName(call)}
                  </div>

                </div>
              </div>
            );
          }

          // NORMAL MESSAGE
          const message = item.data;

          const senderId =
            message.sender?._id ||
            message.sender?.id ||
            message.sender;

          const isOwnMessage =
            String(senderId) === String(currentUserId);

          const isMessageStarred =
            Array.isArray(starredMessages)
              ? starredMessages.some((item) => {
                  const actualMessage =
                    item?.message || item;

                  return (
                    String(actualMessage?._id) ===
                    String(message._id)
                  );
                })
              : false;

          const messageWithStarStatus = {
            ...message,
            isStarred: isMessageStarred
          };

          return (
            <div
              key={message._id || `message-${index}`}
              ref={(element) => {
                if (message._id) {
                  messageRefs.current[String(message._id)] =
                    element;
                }
              }}
              className="message-scroll-target"
            >
              <MessageBubble
                message={messageWithStarStatus}
                isOwnMessage={isOwnMessage}
                formatTime={formatTime}
                renderMessageStatus={renderMessageStatus}

                onReply={(selectedMessage) =>
                  setReplyingTo(selectedMessage)
                }
                replyingTo={replyingTo}
                setReplyingTo={setReplyingTo}

                onForward={handleOpenForward}
                onReaction={handleReaction}

                onPin={handlePin}
                onUnpin={handleUnpin}

                onStar={handleStar}
                onUnstar={handleUnstar}

                onEdit={handleEdit}
                onDelete={handleOpenDelete}
              />
            </div>
          );
        })
      )}

      {/* TYPING INDICATOR */}
      {typingUsers.length > 0 && (
        <div className="typing-indicator">
          <span>Typing</span>

          <div className="typing-dots">
            <span></span>
            <span></span>
            <span></span>
          </div>
        </div>
      )}

      <div ref={bottomRef} />

      {/* FORWARD MESSAGE POPUP */}
      {forwardingMessage && (
        <ForwardMessage
          conversations={conversations}
          message={forwardingMessage}
          onClose={handleCloseForward}
          onForward={handleForwardMessage}
        />
      )}

      {/* DELETE MESSAGE POPUP */}
      {deletingMessage && (
        <DeleteMessage
          message={deletingMessage}
          onConfirm={handleConfirmDelete}
          onCancel={handleCancelDelete}
          loading={deleting}
        />
      )}

    </div>
  );
};

export default MessageList;
