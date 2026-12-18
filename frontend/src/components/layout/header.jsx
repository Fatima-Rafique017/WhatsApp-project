
import { useEffect, useRef, useState } from "react";

import {
  Phone,
  Video,
  Search,
  MoreVertical,
  ArrowLeft,
  User,
  X,
  MessageCircle
} from "lucide-react";

import { useSocket } from "../context/socketContext";
import { useChat } from "../context/chatContext";

import ContactInfo from "../profile/ContactInfo";

import "./header.css";

const Header = ({ user, onBack, onAudioCall, onVideoCall }) => {
  const { socket } = useSocket();
  const { typingUsers } = useChat();

  const userId = user?._id || user?.id;

  const [isOnline, setIsOnline] = useState(
    Boolean(user?.isOnline)
  );

  const [lastSeen, setLastSeen] = useState(
    user?.lastSeen || null
  );

  const [showContactInfo, setShowContactInfo] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  const menuRef = useRef(null);

  const lastSeenVisibility =
    user?.privacySettings?.lastSeenVisibility || "everyone";

  const onlineVisibility =
    user?.privacySettings?.onlineVisibility || "everyone";

  const canSeeOnline =
    onlineVisibility === "everyone" ||
    (
      onlineVisibility === "same_as_last_seen" &&
      lastSeenVisibility !== "nobody"
    );

  const canSeeLastSeen =
    lastSeenVisibility !== "nobody";

  const isTyping = typingUsers.some(
    (id) => String(id) === String(userId)
  );

  useEffect(() => {
    setIsOnline(canSeeOnline && Boolean(user?.isOnline));

    if (!canSeeLastSeen) {
      setLastSeen(null);
    } else if (user?.lastSeen) {
      setLastSeen(user.lastSeen);
    }
  }, [
    user?.isOnline,
    user?.lastSeen,
    userId,
    canSeeOnline,
    canSeeLastSeen,
  ]);

  useEffect(() => {
    if (!socket || !userId) return;

    const handleUserOnline = (data) => {
      if (String(data.userId) !== String(userId)) return;

      setIsOnline(canSeeOnline);
      setLastSeen(null);
    };

    const handleUserOffline = (data) => {
      if (String(data.userId) !== String(userId)) return;

      setIsOnline(false);

      if (canSeeLastSeen && data.lastSeen) {
        setLastSeen(data.lastSeen);
      }
    };

    socket.on("userOnline", handleUserOnline);
    socket.on("userOffline", handleUserOffline);

    return () => {
      socket.off("userOnline", handleUserOnline);
      socket.off("userOffline", handleUserOffline);
    };
  }, [
    socket,
    userId,
    canSeeOnline,
    canSeeLastSeen,
  ]);

  // CLOSE MENU WHEN CLICKING OUTSIDE
  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (
        menuRef.current &&
        !menuRef.current.contains(event.target)
      ) {
        setShowMoreMenu(false);
      }
    };

    document.addEventListener("mousedown", handleOutsideClick);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, []);

  if (!user) return null;

  const getLastSeenText = () => {
    if (!lastSeen) return "offline";

    const date = new Date(lastSeen);

    if (Number.isNaN(date.getTime())) {
      return "offline";
    }

    const now = new Date();

    const time = date.toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });

    const isToday =
      date.toDateString() === now.toDateString();

    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);

    const isYesterday =
      date.toDateString() === yesterday.toDateString();

    if (isToday) {
      return `last seen today at ${time}`;
    }

    if (isYesterday) {
      return `last seen yesterday at ${time}`;
    }

    const formattedDate = date.toLocaleDateString([], {
      day: "numeric",
      month: "long",
    });

    return `last seen on ${formattedDate} at ${time}`;
  };

  const profilePicturePath =
    user?.profilePicture || user?.avatar;

  const profilePictureUrl = profilePicturePath
    ? profilePicturePath.startsWith("http")
      ? profilePicturePath
      : `http://localhost:5000${profilePicturePath.startsWith("/") ? "" : "/"}${profilePicturePath}`
    : null;

  // MENU ACTIONS
  const handleContactInfo = () => {
    setShowMoreMenu(false);
    setShowContactInfo(true);
  };

  const handleAudioCall = () => {
    setShowMoreMenu(false);
    onAudioCall?.();
  };

  const handleVideoCall = () => {
    setShowMoreMenu(false);
    onVideoCall?.();
  };

  const handleCloseChat = () => {
    setShowMoreMenu(false);
    onBack?.();
  };

  return (
    <>
      <header className="chat-header">
        <div className="chat-header-user">

          <button
            className="mobile-back"
            onClick={onBack}
            type="button"
          >
            <ArrowLeft size={20} />
          </button>

          <button
            type="button"
            className="header-avatar"
            title="View contact info"
            onClick={() => setShowContactInfo(true)}
          >
            {profilePictureUrl ? (
              <img
                src={profilePictureUrl}
                alt={user.name || "Profile"}
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : (
              user.name?.charAt(0)?.toUpperCase() || "U"
            )}
          </button>

          <button
            type="button"
            className="header-user-details"
            onClick={() => setShowContactInfo(true)}
          >
            <h3>{user.name}</h3>

            <span
              className={`header-user-status ${
                isTyping
                  ? "typing"
                  : isOnline
                  ? "online"
                  : "offline"
              }`}
            >
              {isTyping
                ? "typing..."
                : isOnline
                ? "online"
                : getLastSeenText()}
            </span>
          </button>

        </div>

        <div className="header-actions">

          <button
            title="Search messages"
            type="button"
          >
            <Search size={20} />
          </button>

          <button
            title="Audio call"
            onClick={onAudioCall}
            type="button"
          >
            <Phone size={20} />
          </button>

          <button
            title="Video call"
            onClick={onVideoCall}
            type="button"
          >
            <Video size={21} />
          </button>

          {/* THREE DOTS MENU */}
          <div
            ref={menuRef}
            style={{
              position: "relative",
              display: "flex",
              alignItems: "center"
            }}
          >
            <button
              title="More options"
              type="button"
              onClick={() => setShowMoreMenu((previous) => !previous)}
            >
              <MoreVertical size={21} />
            </button>

            {showMoreMenu && (
              <div
                style={{
                  position: "absolute",
                  top: "45px",
                  right: "0",
                  width: "225px",
                  background: "var(--menu-bg, #ffffff)",
                  color: "var(--menu-text, #222222)",
                  borderRadius: "9px",
                  boxShadow: "0 4px 18px rgba(0,0,0,0.22)",
                  padding: "7px 0",
                  zIndex: 5000
                }}
              >
                <button
                  type="button"
                  onClick={handleContactInfo}
                  style={menuItemStyle}
                >
                  <User size={18} />
                  <span>Contact info</span>
                </button>

                <button
                  type="button"
                  onClick={handleAudioCall}
                  style={menuItemStyle}
                >
                  <Phone size={18} />
                  <span>Audio call</span>
                </button>

                <button
                  type="button"
                  onClick={handleVideoCall}
                  style={menuItemStyle}
                >
                  <Video size={18} />
                  <span>Video call</span>
                </button>

                <div
                  style={{
                    height: "1px",
                    background: "rgba(128,128,128,0.25)",
                    margin: "6px 0"
                  }}
                />

                <button
                  type="button"
                  onClick={handleCloseChat}
                  style={{
                    ...menuItemStyle,
                    color: "#e05252"
                  }}
                >
                  <X size={18} />
                  <span>Close chat</span>
                </button>
              </div>
            )}
          </div>

        </div>
      </header>

      {showContactInfo && (
        <ContactInfo
          user={user}
          onClose={() => setShowContactInfo(false)}
          onAudioCall={onAudioCall}
          onVideoCall={onVideoCall}
        />
      )}
    </>
  );
};

const menuItemStyle = {
  width: "100%",
  display: "flex",
  alignItems: "center",
  gap: "13px",
  padding: "12px 16px",
  border: "none",
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
  fontSize: "14px",
  textAlign: "left"
};

export default Header;
