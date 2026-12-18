
import React, { useRef, useState, useEffect } from "react";
import {
  Camera,
  Upload,
  X,
  Trash2,
  UserCircle,
} from "lucide-react";

import { useAuth } from "../context/authContext.jsx";
import "./profilePicture.css";

const API_BASE_URL = "http://localhost:5000";

const ProfilePicture = ({ onClose }) => {
  const { user, uploadProfilePicture } = useAuth();

  const fileInputRef = useRef(null);

  const [preview, setPreview] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const username = user?.name || user?.username || "User";

  const about =
    user?.about?.trim() || "Hey there! I am using WhatsApp.";

  const profilePicturePath =
    user?.profilePicture || user?.avatar || user?.profilePic;

  const currentPicture = profilePicturePath
    ? profilePicturePath.startsWith("http")
      ? profilePicturePath
      : `${API_BASE_URL}${profilePicturePath.startsWith("/") ? "" : "/"}${profilePicturePath}`
    : null;

  const picture = preview || currentPicture;

  useEffect(() => {
    return () => {
      if (preview) {
        URL.revokeObjectURL(preview);
      }
    };
  }, [preview]);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    setError("");
    setSelectedFile(file);

    const newPreview = URL.createObjectURL(file);
    setPreview(newPreview);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    try {
      setUploading(true);
      setError("");

      await uploadProfilePicture(selectedFile);

      setSelectedFile(null);
      setPreview(null);

      onClose?.();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Profile picture upload failed."
      );
    } finally {
      setUploading(false);
    }
  };

  const handleRemovePreview = () => {
    setSelectedFile(null);
    setPreview(null);
    setError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleClose = () => {
    if (uploading) return;
    onClose?.();
  };

  return (
    <div
      className="profile-picture-overlay"
      onClick={handleClose}
    >
      <div
        className="profile-picture-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="profile-picture-header">
          <h2>Profile</h2>

          <button
            type="button"
            onClick={handleClose}
            disabled={uploading}
          >
            <X size={21} />
          </button>
        </div>

        <div className="profile-picture-content">

          <div className="profile-picture-preview">
            {picture ? (
              <img
                src={picture}
                alt={username}
                onError={() => {
                  setError("Profile picture could not be loaded.");
                }}
              />
            ) : (
              <UserCircle size={120} />
            )}
          </div>

          <h3>{username}</h3>

          {/* ACCOUNT ABOUT */}
          <p className="account-about">
            {about}
          </p>

          <p>
            {preview
              ? "Preview of your new profile picture."
              : "Your current WhatsApp profile picture."}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleFileChange}
          />

          <button
            type="button"
            className="profile-select-button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
          >
            <Camera size={18} />
            Choose Photo
          </button>

          {selectedFile && (
            <div className="profile-picture-actions">

              <button
                type="button"
                className="profile-upload-button"
                onClick={handleUpload}
                disabled={uploading}
              >
                <Upload size={17} />
                {uploading ? "Uploading..." : "Save Picture"}
              </button>

              <button
                type="button"
                className="profile-cancel-button"
                onClick={handleRemovePreview}
                disabled={uploading}
              >
                <Trash2 size={17} />
                Cancel
              </button>

            </div>
          )}

          {error && (
            <p className="profile-picture-error">
              {error}
            </p>
          )}

        </div>
      </div>
    </div>
  );
};

export default ProfilePicture;
