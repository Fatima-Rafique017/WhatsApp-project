
import React, { useState } from "react";

import {
  MessageCircle,
  CircleDashed,
  Users,
  Megaphone,
  Archive,
  Settings,
  UserCircle,
  Info,
} from "lucide-react";

import { useAuth } from "../context/authContext";
import { useChat } from "../context/chatContext";

import Sidebar from "./sidebar";
import ChatArea from "./chatArea";
import Privacy from "../privacy/privacy.jsx";
import ProfilePicture from "../profile/ProfilePicture.jsx";
import About from "../profile/About.jsx";

import "./mainLayout.css";

const API_BASE_URL = "http://localhost:5000";

const MainLayout = () => {
  const { user } = useAuth();

  const {
    selectedConversation,
    selectConversation,
  } = useChat();

  const [isDark, setIsDark] = useState(true);
  const [activePage, setActivePage] = useState("chats");
  const [showProfilePicture, setShowProfilePicture] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const toggleTheme = () => {
    setIsDark((previous) => !previous);
  };

  const username = user?.name || user?.username || "User";

  // PROFILE PICTURE URL
  const profilePicturePath =
    user?.profilePicture || user?.avatar;

  const profilePictureUrl = profilePicturePath
    ? profilePicturePath.startsWith("http")
      ? profilePicturePath
      : `${API_BASE_URL}${profilePicturePath}`
    : null;

  return (
    <div
      className={`whatsapp-layout ${
        isDark ? "dark-theme" : "light-theme"
      }`}
      data-theme={isDark ? "dark" : "light"}
    >
      {/* LEFT NAVIGATION BAR */}
      <aside className="left-navigation">
        <div className="navigation-top">

          {/* CHATS */}
          <button
            type="button"
            className={`navigation-icon ${
              activePage === "chats" ? "active" : ""
            }`}
            title="Chats"
            onClick={() => setActivePage("chats")}
          >
            <MessageCircle size={22} />
          </button>

          {/* STATUS */}
          <button
            type="button"
            className="navigation-icon"
            title="Status"
          >
            <CircleDashed size={22} />
          </button>

          {/* COMMUNITIES */}
          <button
            type="button"
            className="navigation-icon"
            title="Communities"
          >
            <Users size={22} />
          </button>

          {/* CHANNELS */}
          <button
            type="button"
            className="navigation-icon"
            title="Channels"
          >
            <Megaphone size={22} />
          </button>

        </div>

        <div className="navigation-bottom">

          {/* ARCHIVED */}
          <button
            type="button"
            className="navigation-icon"
            title="Archived"
          >
            <Archive size={21} />
          </button>

          {/* SETTINGS / PRIVACY */}
          <button
            type="button"
            className={`navigation-icon ${
              activePage === "privacy" ? "active" : ""
            }`}
            title="Settings"
            onClick={() => setActivePage("privacy")}
          >
            <Settings size={21} />
          </button>

          {/* ABOUT */}
          <button
            type="button"
            className="navigation-icon"
            title="About"
            onClick={() => setShowAbout(true)}
          >
            <Info size={21} />
          </button>

          {/* PROFILE PICTURE */}
          <div
            className="navigation-profile"
            title="Profile Picture"
            role="button"
            tabIndex={0}
            onClick={() => setShowProfilePicture(true)}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                setShowProfilePicture(true);
              }
            }}
          >
            {profilePictureUrl ? (
              <img
                src={profilePictureUrl}
                alt={username}
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              <UserCircle size={25} />
            )}
          </div>

        </div>
      </aside>

      {/* MAIN CONTENT */}
      {activePage === "privacy" ? (
        <div className="privacy-screen-wrapper">
          <Privacy
            onBack={() => setActivePage("chats")}
          />
        </div>
      ) : (
        <>
          {/* CHAT SIDEBAR */}
          <Sidebar
            activeChat={selectedConversation}
            onSelectChat={selectConversation}
            isDark={isDark}
            onToggleTheme={toggleTheme}
          />

          {/* MAIN CHAT PANEL */}
          <ChatArea
            activeChat={selectedConversation}
            currentUser={user}
            onBack={() => selectConversation(null)}
          />
        </>
      )}

      {/* PROFILE PICTURE POPUP */}
      {showProfilePicture && (
        <ProfilePicture
          onClose={() => setShowProfilePicture(false)}
        />
      )}

      {/* ABOUT POPUP */}
      {showAbout && (
        <About
          onClose={() => setShowAbout(false)}
        />
      )}

    </div>
  );
};

export default MainLayout;
