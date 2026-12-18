
import React from "react";
import { X, File, Image, Music } from "lucide-react";

const FilePreview = ({ file, onRemove }) => {
  if (!file) return null;

  const isImage = file.type.startsWith("image/");
  const isAudio = file.type.startsWith("audio/");

  return (
    <div className="selected-file-preview">
      <div className="file-preview-icon">
        {isImage ? (
          <Image size={22} />
        ) : isAudio ? (
          <Music size={22} />
        ) : (
          <File size={22} />
        )}
      </div>

      <div className="file-preview-info">
        <span className="file-preview-name">
          {file.name}
        </span>

        <small>
          {(file.size / 1024).toFixed(1)} KB
        </small>
      </div>

      <button
        type="button"
        onClick={onRemove}
        title="Remove file"
        className="remove-file-button"
      >
        <X size={18} />
      </button>
    </div>
  );
};

export default FilePreview;
