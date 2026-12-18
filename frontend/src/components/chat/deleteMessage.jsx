
import React from "react";
import { Trash2, X } from "lucide-react";
import "./deleteMessage.css";

const DeleteMessage = ({
  message,
  onConfirm,
  onCancel,
  loading = false
}) => {
  if (!message) return null;

  return (
    <div className="delete-message-overlay">
      <div className="delete-message-modal">

        <div className="delete-message-header">
          <div className="delete-message-icon">
            <Trash2 size={22} />
          </div>

          <button
            type="button"
            className="delete-message-close"
            onClick={onCancel}
            disabled={loading}
          >
            <X size={20} />
          </button>
        </div>

        <h3>Delete message?</h3>

        <p>
          Are you sure you want to delete this message?
          This action cannot be undone.
        </p>

        <div className="delete-message-preview">
          {message.text ||
            message.content ||
            message.fileName ||
            (message.image ? "Image" : "") ||
            (message.audio ? "Voice message" : "") ||
            "Message"}
        </div>

        <div className="delete-message-actions">
          <button
            type="button"
            className="delete-cancel-button"
            onClick={onCancel}
            disabled={loading}
          >
            Cancel
          </button>

          <button
            type="button"
            className="delete-confirm-button"
            onClick={onConfirm}
            disabled={loading}
          >
            <Trash2 size={16} />
            {loading ? "Deleting..." : "Delete"}
          </button>
        </div>

      </div>
    </div>
  );
};

export default DeleteMessage;
