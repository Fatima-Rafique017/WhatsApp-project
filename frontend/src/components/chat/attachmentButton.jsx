
import React, { useRef } from "react";
import { Paperclip } from "lucide-react";

const AttachmentButton = ({ onFileSelect, disabled = false }) => {
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];

    if (!file) return;

    const isImage = file.type.startsWith("image/");
    const isAudio = file.type.startsWith("audio/");

    const allowedExtensions = [
      "pdf", "doc", "docx", "txt",
      "xls", "xlsx", "ppt", "pptx", "zip"
    ];

    const extension = file.name.split(".").pop().toLowerCase();

    if (!isImage && !isAudio && !allowedExtensions.includes(extension)) {
      alert("This file type is not supported.");
      e.target.value = "";
      return;
    }

    if (isImage && file.size > 5 * 1024 * 1024) {
      alert("Image size must be less than 5 MB.");
      e.target.value = "";
      return;
    }

    onFileSelect(file);
    e.target.value = "";
  };

  return (
    <>
      <button
        type="button"
        className="emoji-button"
        title="Attach image, document or audio"
        disabled={disabled}
        onClick={() => fileInputRef.current?.click()}
      >
        <Paperclip size={22} />
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,audio/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,.ppt,.pptx,.zip"
        hidden
        onChange={handleFileChange}
      />
    </>
  );
};

export default AttachmentButton;
