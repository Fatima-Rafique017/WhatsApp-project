
import React, { useState } from "react";

import {
  FileText,
  Download,
  Reply,
  Forward,
  Smile,
  ChevronDown,
  Pin,
  Star,
  Trash2,
  Pencil
} from "lucide-react";

import VoiceMessagePlayer from "./voiceMessagePlayer";
import ReplyMessage from "./replyMessage";
import Reactions from "./reactions";

import "./voiceAndReply.css";

const SERVER_URL = "http://localhost:5000";

// MEDIA URL
const getMediaUrl = (path) => {
  if (!path) return "";

  if (
    path.startsWith("http://") ||
    path.startsWith("https://")
  ) {
    return path;
  }

  return `${SERVER_URL}${path.startsWith("/") ? "" : "/"}${path}`;
};

// RENDER CLICKABLE LINKS INSIDE MESSAGE TEXT
const renderMessageText = (text) => {
  if (!text) return null;

  const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;

  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;:]+$/, "");
      const ending = part.slice(cleanUrl.length);

      const href = /^www\./i.test(cleanUrl)
        ? `https://${cleanUrl}`
        : cleanUrl;

      return (
        <React.Fragment key={index}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="chat-message-link"
            style={{
              color: "#53bdeb",
              textDecoration: "underline",
              cursor: "pointer",
              wordBreak: "break-word"
            }}
            onClick={(event) => event.stopPropagation()}
          >
            {cleanUrl}
          </a>
          {ending}
        </React.Fragment>
      );
    }

    return <React.Fragment key={index}>{part}</React.Fragment>;
  });
};

const MessageBubble = ({
  message,
  isOwnMessage,
  formatTime,
  renderMessageStatus,
  onReply,
  replyingTo,
  onForward,
  onReaction,
  onPin,
  onUnpin,
  onStar,
  onUnstar,
  onDelete,
  onEdit
}) => {
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  const imageUrl = getMediaUrl(message.image);
  const audioUrl = getMediaUrl(message.audio);
  const fileUrl = getMediaUrl(message.file);

  const isReplyActive = replyingTo?._id === message._id;

  const repliedMessage =
    message.replyTo &&
    typeof message.replyTo === "object"
      ? message.replyTo
      : null;

  const handleReplyClick = () => {
    onReply?.(isReplyActive ? null : message);
    setShowMenu(false);
  };

  const handleForwardClick = () => {
    onForward?.(message);
    setShowMenu(false);
  };

  const handleOpenReaction = () => {
    setShowMenu(false);
    setShowReactionPicker(true);
  };

  const handleReactionSelect = (emoji) => {
    if (!emoji) return;

    onReaction?.(message._id, emoji);
    setShowReactionPicker(false);
    setShowMenu(false);
  };

  const handlePinClick = () => {
    if (message.isPinned) {
      onUnpin?.(message);
    } else {
      onPin?.(message);
    }

    setShowMenu(false);
  };

  const handleStarClick = () => {
    if (message.isStarred) {
      onUnstar?.(message);
    } else {
      onStar?.(message);
    }

    setShowMenu(false);
  };

  const handleEditClick = () => {
    onEdit?.(message);
    setShowMenu(false);
  };

  const handleDeleteClick = () => {
    onDelete?.(message);
    setShowMenu(false);
  };

  const groupedReactions = (message.reactions || []).reduce(
    (groups, reaction) => {
      const emoji = reaction.emoji;
      groups[emoji] = (groups[emoji] || 0) + 1;
      return groups;
    },
    {}
  );

  const isEdited =
    message.isEdited ||
    message.edited ||
    message.editedAt;

  return (
    <div
      className={`message-wrapper ${
        isOwnMessage ? "own-message" : "received-message"
      }`}
    >
      <div className="message-bubble">

        {message.isPinned && (
          <div className="pinned-message-indicator">
            <Pin size={13} />
            <span>Pinned</span>
          </div>
        )}

        <button
          type="button"
          className="message-menu-button"
          onClick={() => {
            setShowMenu((previous) => !previous);
            setShowReactionPicker(false);
          }}
          title="Message options"
        >
          <ChevronDown size={18} />
        </button>

        {showMenu && (
          <div className="message-dropdown-menu">

            <button type="button" onClick={handleReplyClick}>
              <Reply size={16} />
              <span>Reply</span>
            </button>

            <button type="button" onClick={handleForwardClick}>
              <Forward size={16} />
              <span>Forward</span>
            </button>

            <button
              type="button"
              onClick={handleOpenReaction}
            >
              <Smile size={16} />
              <span>React</span>
            </button>

            <button type="button" onClick={handlePinClick}>
              <Pin size={16} />
              <span>
                {message.isPinned ? "Unpin message" : "Pin message"}
              </span>
            </button>

            <button type="button" onClick={handleStarClick}>
              <Star
                size={16}
                fill={message.isStarred ? "currentColor" : "none"}
              />
              <span>
                {message.isStarred ? "Unstar message" : "Star message"}
              </span>
            </button>

            {isOwnMessage && (
              <button type="button" onClick={handleEditClick}>
                <Pencil size={16} />
                <span>Edit</span>
              </button>
            )}

            <button
              type="button"
              className="dropdown-delete"
              onClick={handleDeleteClick}
            >
              <Trash2 size={16} />
              <span>Delete</span>
            </button>

          </div>
        )}

        {message.isForwarded && (
          <div className="forwarded-message-label">
            <Forward size={13} />
            <span>Forwarded</span>
          </div>
        )}

        <ReplyMessage
          message={repliedMessage}
          variant="message"
        />

        {/* TEXT WITH CLICKABLE LINKS */}
        {message.text && (
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {renderMessageText(message.text)}
          </p>
        )}

        {message.content && !message.text && (
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {renderMessageText(message.content)}
          </p>
        )}

        {imageUrl && (
          <div className="message-image-container">
            <img
              src={imageUrl}
              alt="Shared image"
              className="message-image"
            />
          </div>
        )}

        {audioUrl && (
          <div className="message-audio-container">
            <VoiceMessagePlayer src={audioUrl} />
          </div>
        )}

        {fileUrl && (
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="message-file"
          >
            <FileText size={24} />
            <span>{message.fileName || "Download file"}</span>
            <Download size={20} />
          </a>
        )}

        <div className="message-meta">

          {message.isStarred && (
            <Star
              size={12}
              className="starred-message-icon"
              fill="currentColor"
            />
          )}

          {isEdited && (
            <span className="message-edited-label">
              edited
            </span>
          )}

          <span className="message-time">
            {formatTime(message.createdAt)}
          </span>

          {isOwnMessage && renderMessageStatus(message)}

        </div>

        {Object.keys(groupedReactions).length > 0 && (
          <div className="message-reactions">
            {Object.entries(groupedReactions).map(
              ([emoji, count]) => (
                <button
                  key={emoji}
                  type="button"
                  className="message-reaction-item"
                  onClick={() => handleReactionSelect(emoji)}
                  title="React with this emoji"
                >
                  <span>{emoji}</span>
                  <span>{count}</span>
                </button>
              )
            )}
          </div>
        )}

        {showReactionPicker && (
          <Reactions
            mode="reaction"
            onSelect={handleReactionSelect}
            onClose={() => setShowReactionPicker(false)}
          />
        )}

      </div>
    </div>
  );
};

export default MessageBubble;
