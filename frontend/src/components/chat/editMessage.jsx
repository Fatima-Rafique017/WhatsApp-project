
import React from "react";
import { Pencil, X } from "lucide-react";

const EditMessage = ({ message, onCancel }) => {
  if (!message) return null;

  return (
    <div className="edit-message-preview">

      <div className="edit-message-icon">
        <Pencil size={18} />
      </div>

      <div className="edit-message-details">
        <strong>Edit message</strong>

        <span>
          {message.text || message.content || "Message"}
        </span>
      </div>

      <button
        type="button"
        className="edit-message-cancel"
        onClick={onCancel}
        title="Cancel editing"
      >
        <X size={19} />
      </button>

    </div>
  );
};

export default EditMessage;
