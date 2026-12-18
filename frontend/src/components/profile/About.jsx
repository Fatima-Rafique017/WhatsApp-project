
import React, { useEffect, useState } from "react";
import { X, Pencil, Check, UserCircle } from "lucide-react";

import { useAuth } from "../context/authContext.jsx";
import "./about.css";

const About = ({ onClose }) => {
  const { user, updateAbout } = useAuth();

  const [about, setAbout] = useState(user?.about || "");
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    setAbout(user?.about || "");
  }, [user?.about]);

  const username = user?.name || "User";

  const handleSave = async () => {
    if (about.length > 139) {
      setError("About cannot exceed 139 characters.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await updateAbout(about.trim());

      setIsEditing(false);
      setSuccess("About updated successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        "Unable to update About."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setAbout(user?.about || "");
    setIsEditing(false);
    setError("");
    setSuccess("");
  };

  const handleClose = () => {
    if (saving) return;
    onClose?.();
  };

  return (
    <div className="about-overlay" onClick={handleClose}>
      <div
        className="about-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="about-header">
          <h2>About</h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={saving}
          >
            <X size={21} />
          </button>
        </div>

        <div className="about-content">
          <div className="about-user">
            {user?.profilePicture ? (
              <img
                src={
                  user.profilePicture.startsWith("http")
                    ? user.profilePicture
                    : `http://localhost:5000${user.profilePicture}`
                }
                alt={username}
              />
            ) : (
              <UserCircle size={55} />
            )}

            <div>
              <h3>{username}</h3>
              <p>WhatsApp Profile</p>
            </div>
          </div>

          <div className="about-section">
            <div className="about-label">
              <span>About</span>

              {!isEditing && (
                <button
                  type="button"
                  onClick={() => {
                    setIsEditing(true);
                    setError("");
                    setSuccess("");
                  }}
                  title="Edit About"
                >
                  <Pencil size={18} />
                </button>
              )}
            </div>

            {isEditing ? (
              <>
                <textarea
                  value={about}
                  onChange={(event) => {
                    setAbout(event.target.value);
                    setError("");
                  }}
                  maxLength={139}
                  placeholder="Write something about yourself..."
                  autoFocus
                  rows={3}
                />

                <div className="about-character-count">
                  {about.length}/139
                </div>

                <div className="about-actions">
                  <button
                    type="button"
                    className="about-save-button"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    <Check size={17} />
                    {saving ? "Saving..." : "Save"}
                  </button>

                  <button
                    type="button"
                    className="about-cancel-button"
                    onClick={handleCancel}
                    disabled={saving}
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <p className="about-current-text">
                {user?.about || "Hey there! I am using WhatsApp."}
              </p>
            )}
          </div>

          {error && (
            <p className="about-error">{error}</p>
          )}

          {success && (
            <p className="about-success">{success}</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default About;
