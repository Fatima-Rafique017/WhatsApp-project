
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  Shield,
  Eye,
  EyeOff,
  UserX,
  Unlock,
  Save,
  RefreshCw,
  Lock,
} from "lucide-react";

import "./privacy.css";

const API_URL = "http://localhost:5000/api";

const defaultSettings = {
  lastSeenVisibility: "everyone",
  onlineVisibility: "everyone",
  profilePhotoVisibility: "everyone",
  aboutVisibility: "everyone",
  readReceipts: true,
};

const Privacy = ({ onBack }) => {
  const [settings, setSettings] = useState(defaultSettings);
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [userId, setUserId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [blocking, setBlocking] = useState(false);

  const [success, setSuccess] = useState("");
  const [error, setError] = useState("");

  // API REQUEST HELPER
  const apiRequest = async (endpoint, options = {}) => {
    const token = localStorage.getItem("token");

    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok || data.success === false) {
      throw new Error(data.message || "Something went wrong");
    }

    return data;
  };

  // LOAD BLOCKED USERS
  const loadBlockedUsers = async () => {
    const data = await apiRequest("/users/blocked");
    setBlockedUsers(data.blockedUsers || []);
  };

  // LOAD PRIVACY SETTINGS
  const loadPrivacySettings = async () => {
    try {
      setLoading(true);
      setError("");
      setSuccess("");

      const data = await apiRequest("/users/privacy");

      setSettings({
        ...defaultSettings,
        ...(data.privacySettings || {}),
      });

      // IMPORTANT CORRECTION:
      // Fetch populated blocked users (name, email, profile picture)
      const blockedData = await apiRequest("/users/blocked");

      setBlockedUsers(blockedData.blockedUsers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrivacySettings();
  }, []);

  // CHANGE SETTING
  const handleSettingChange = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setSuccess("");
    setError("");
  };

  // SAVE PRIVACY SETTINGS
  const handleSave = async () => {
    try {
      setSaving(true);
      setError("");
      setSuccess("");

      await apiRequest("/users/privacy", {
        method: "PUT",
        body: JSON.stringify(settings),
      });

      setSuccess("Privacy settings saved successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // BLOCK USER
  const handleBlockUser = async (e) => {
    e.preventDefault();

    const trimmedId = userId.trim();

    if (!trimmedId) {
      setError("Please enter a user ID.");
      return;
    }

    try {
      setBlocking(true);
      setError("");
      setSuccess("");

      await apiRequest(`/users/block/${trimmedId}`, {
        method: "PUT",
      });

      setUserId("");

      await loadBlockedUsers();

      setSuccess("User blocked successfully!");
    } catch (err) {
      setError(err.message);
    } finally {
      setBlocking(false);
    }
  };

  // UNBLOCK USER
  const handleUnblockUser = async (blockedUserId) => {
    try {
      setError("");
      setSuccess("");

      await apiRequest(`/users/unblock/${blockedUserId}`, {
        method: "PUT",
      });

      await loadBlockedUsers();

      setSuccess("User unblocked successfully!");
    } catch (err) {
      setError(err.message);
    }
  };

  // VISIBILITY SELECT
  const VisibilitySelect = ({ label, description, settingKey, options }) => (
    <div className="privacy-setting-row">
      <div className="privacy-setting-info">
        <h3>{label}</h3>
        <p>{description}</p>
      </div>

      <select
        className="privacy-select"
        value={settings[settingKey]}
        onChange={(e) =>
          handleSettingChange(settingKey, e.target.value)
        }
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );

  if (loading) {
    return (
      <div className="privacy-container">
        <div className="privacy-loading">
          <RefreshCw className="privacy-spinner" size={28} />
          <p>Loading privacy settings...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="privacy-container">
      {/* HEADER */}
      <div className="privacy-header">
        <button
          className="privacy-back-button"
          onClick={onBack}
          title="Go back"
        >
          <ArrowLeft size={21} />
        </button>

        <div className="privacy-header-icon">
          <Shield size={25} />
        </div>

        <div>
          <h1>Privacy</h1>
          <p>Manage your privacy and security settings</p>
        </div>
      </div>

      {/* ALERTS */}
      {success && (
        <div className="privacy-alert privacy-success">
          {success}
        </div>
      )}

      {error && (
        <div className="privacy-alert privacy-error">
          {error}
        </div>
      )}

      {/* LAST SEEN AND ONLINE */}
      <section className="privacy-section">
        <div className="privacy-section-heading">
          <Eye size={20} />
          <h2>Last Seen and Online</h2>
        </div>

        <VisibilitySelect
          label="Last Seen"
          description="Who can see when you were last online?"
          settingKey="lastSeenVisibility"
          options={[
            { value: "everyone", label: "Everyone" },
            { value: "my_contacts", label: "My Contacts" },
            { value: "nobody", label: "Nobody" },
          ]}
        />

        <VisibilitySelect
          label="Online"
          description="Who can see when you are online?"
          settingKey="onlineVisibility"
          options={[
            { value: "everyone", label: "Everyone" },
            {
              value: "same_as_last_seen",
              label: "Same as Last Seen",
            },
          ]}
        />
      </section>

      {/* PROFILE PHOTO */}
      <section className="privacy-section">
        <div className="privacy-section-heading">
          <Eye size={20} />
          <h2>Profile Photo</h2>
        </div>

        <VisibilitySelect
          label="Profile Photo"
          description="Who can see your profile picture?"
          settingKey="profilePhotoVisibility"
          options={[
            { value: "everyone", label: "Everyone" },
            { value: "my_contacts", label: "My Contacts" },
            { value: "nobody", label: "Nobody" },
          ]}
        />
      </section>

      {/* ABOUT */}
      <section className="privacy-section">
        <div className="privacy-section-heading">
          <Eye size={20} />
          <h2>About</h2>
        </div>

        <VisibilitySelect
          label="About"
          description="Who can see your About information?"
          settingKey="aboutVisibility"
          options={[
            { value: "everyone", label: "Everyone" },
            { value: "my_contacts", label: "My Contacts" },
            { value: "nobody", label: "Nobody" },
          ]}
        />
      </section>

      {/* READ RECEIPTS */}
      <section className="privacy-section">
        <div className="privacy-section-heading">
          {settings.readReceipts ? (
            <Eye size={20} />
          ) : (
            <EyeOff size={20} />
          )}
          <h2>Read Receipts</h2>
        </div>

        <div className="privacy-setting-row">
          <div className="privacy-setting-info">
            <h3>Read Receipts</h3>
            <p>
              If turned off, you won't send or receive read receipts.
              Group chats may behave differently.
            </p>
          </div>

          <label className="privacy-toggle">
            <input
              type="checkbox"
              checked={settings.readReceipts}
              onChange={(e) =>
                handleSettingChange(
                  "readReceipts",
                  e.target.checked
                )
              }
            />
            <span className="privacy-toggle-slider"></span>
          </label>
        </div>
      </section>

      {/* BLOCKED CONTACTS */}
      <section className="privacy-section">
        <div className="privacy-section-heading">
          <UserX size={20} />
          <h2>Blocked Contacts</h2>
        </div>

        <p className="privacy-description">
          Blocked contacts cannot send you messages or contact you
          through supported app features.
        </p>

        <form
          className="privacy-block-form"
          onSubmit={handleBlockUser}
        >
          <input
            type="text"
            placeholder="Enter user ID to block"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
          />

          <button type="submit" disabled={blocking}>
            {blocking ? "Blocking..." : "Block User"}
          </button>
        </form>

        <div className="privacy-blocked-list">
          {blockedUsers.length === 0 ? (
            <div className="privacy-empty">
              <Lock size={25} />
              <p>No blocked contacts</p>
            </div>
          ) : (
            blockedUsers.map((blockedUser) => (
              <div
                className="privacy-blocked-user"
                key={blockedUser._id}
              >
                <div className="privacy-user-info">
                  {blockedUser.profilePicture ? (
                    <img
                      src={
                        blockedUser.profilePicture.startsWith("http")
                          ? blockedUser.profilePicture
                          : `http://localhost:5000${blockedUser.profilePicture}`
                      }
                      alt={blockedUser.name || "User"}
                    />
                  ) : (
                    <div className="privacy-avatar">
                      {(blockedUser.name || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                  )}

                  <div>
                    <h3>{blockedUser.name || "Unknown User"}</h3>
                    <p>{blockedUser.email || ""}</p>
                  </div>
                </div>

                <button
                  className="privacy-unblock-button"
                  onClick={() =>
                    handleUnblockUser(blockedUser._id)
                  }
                  title="Unblock user"
                >
                  <Unlock size={16} />
                  Unblock
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* SAVE BUTTON */}
      <div className="privacy-save-area">
        <button
          className="privacy-save-button"
          onClick={handleSave}
          disabled={saving}
        >
          <Save size={18} />
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>
    </div>
  );
};

export default Privacy;
