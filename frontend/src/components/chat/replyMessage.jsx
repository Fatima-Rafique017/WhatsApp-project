
import React from "react";
import { Reply, X } from "lucide-react";

const ReplyMessage = ({
  message,
  onCancel,
  variant = "input"
}) => {
  if (!message) return null;

  const replyText =
    message.text?.trim() ||
    message.content?.trim() ||
    message.fileName ||
    (message.image ? "Photo" : "") ||
    (message.audio ? "Voice message" : "") ||
    (message.file ? "Document" : "") ||
    "Message";

  if (variant === "message") {
    return (
      <div className="message-reply-preview">
        <Reply size={16} />

        <div className="reply-preview-text">
          <strong>Replied message</strong>
          <p>{replyText}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="reply-input-preview">
      <div className="reply-input-content">
        <Reply size={18} />

        <div className="reply-preview-text">
          <strong>Replying to message</strong>
          <p>{replyText}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={onCancel}
        className="reply-cancel-button"
        title="Cancel reply"
      >
        <X size={18} />
      </button>
    </div>
  );
};

export default ReplyMessage;
