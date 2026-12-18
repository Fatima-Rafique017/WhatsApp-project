
import { useEffect, useState, useCallback } from "react";

import {
  Search,
  Plus,
  MessageCircle,
  Sun,
  Moon,
  LogOut,
  X,
  Image as ImageIcon,
  FileText,
  Mic,
  Check,
  CheckCheck,
  Phone,
  PhoneOutgoing,
  PhoneIncoming,
  PhoneMissed,
  Video,
} from "lucide-react";

import { useAuth } from "../context/authContext";
import { useChat } from "../context/chatContext";

import * as userService from "../services/userService";
import * as conversationService from "../services/conversationService";

import "./sideBar.css";

const API_BASE_URL = "http://localhost:5000";

const Sidebar = ({
  onSelectChat,
  activeChat,
  isDark,
  onToggleTheme
}) => {
  const { user, logout } = useAuth();

  const {
    conversations,
    fetchConversations
  } = useChat();

  const [search, setSearch] = useState("");
  const [users, setUsers] = useState([]);
  const [showSearch, setShowSearch] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("All");

  // CALL HISTORY
  const [callHistory, setCallHistory] = useState([]);

  const [favoriteChats] = useState(() => {
    const currentId = user?._id || user?.id;

    try {
      return JSON.parse(
        localStorage.getItem(
          `favoriteChats_${currentId || "guest"}`
        ) || "[]"
      );
    } catch {
      return [];
    }
  });

  const userId = user?._id || user?.id;

  // NORMALIZE IDS
  const getId = (value) => {
    if (!value) return "";

    if (typeof value === "object") {
      return String(
        value._id ||
        value.id ||
        ""
      );
    }

    return String(value);
  };

  // INITIAL CONVERSATIONS LOADING
  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    let isMounted = true;

    setLoading(true);

    fetchConversations().finally(() => {
      if (isMounted) {
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [user, fetchConversations]);

  // FETCH CALL HISTORY
  const fetchCallHistory = useCallback(async () => {
    if (!user) {
      setCallHistory([]);
      return;
    }

    try {
      const token = localStorage.getItem("token");

      if (!token) {
        console.error("Call history: Authentication token not found");
        return;
      }

      const response = await fetch(
        `${API_BASE_URL}/api/calls`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
          }
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to fetch call history"
        );
      }

      setCallHistory(
        Array.isArray(data.calls)
          ? data.calls
          : []
      );

    } catch (error) {
      console.error(
        "Call history error:",
        error.message
      );
    }
  }, [user]);

  // LOAD CALL HISTORY AND REFRESH PERIODICALLY
  useEffect(() => {
    if (!user) return;

    fetchCallHistory();

    const interval = setInterval(() => {
      fetchCallHistory();
    }, 15000);

    const handleWindowFocus = () => {
      fetchCallHistory();
    };

    window.addEventListener(
      "focus",
      handleWindowFocus
    );

    return () => {
      clearInterval(interval);

      window.removeEventListener(
        "focus",
        handleWindowFocus
      );
    };
  }, [user, fetchCallHistory]);

  // SEARCH REGISTERED USERS
  useEffect(() => {
    const searchUsers = async () => {
      if (!search.trim()) {
        setUsers([]);
        return;
      }

      try {
        const results = await userService.searchUsers(
          search.trim()
        );

        setUsers(
          Array.isArray(results)
            ? results
            : results?.users || []
        );

      } catch (error) {
        console.error("User search error:", error);
        setUsers([]);
      }
    };

    const timer = setTimeout(searchUsers, 400);

    return () => clearTimeout(timer);
  }, [search]);

  // OPEN CONVERSATION
  const openConversation = async (receiverId) => {
    try {
      const response =
        await conversationService.createConversation(receiverId);

      const createdConversation =
        response?.conversation || response;

      const updatedConversations =
        await fetchConversations();

      const conversation =
        updatedConversations.find(
          (item) =>
            String(item._id) ===
            String(createdConversation?._id)
        ) || createdConversation;

      onSelectChat(conversation);

      setSearch("");
      setShowSearch(false);
      setUsers([]);

    } catch (error) {
      console.error(
        "Open conversation error:",
        error.response?.data || error.message
      );
    }
  };

  // GET OTHER PARTICIPANT
  const getOtherUser = (conversation) => {
    const participants = conversation?.participants || [];

    return participants.find((participant) => {
      return getId(participant) !== getId(userId);
    });
  };

  // CHECK GROUP CONVERSATION
  const isGroupChat = (conversation) => {
    return (
      conversation.isGroup === true ||
      conversation.type === "group" ||
      conversation.participants?.length > 2
    );
  };

  // GET CHAT NAME
  const getChatName = (conversation, otherUser) => {
    if (isGroupChat(conversation)) {
      return conversation.name || conversation.groupName || "Group";
    }

    return otherUser?.name || otherUser?.username || "User";
  };

  // FORMAT TIME
  const formatTime = (date) => {
    if (!date) return "";

    const messageDate = new Date(date);

    if (Number.isNaN(messageDate.getTime())) return "";

    const today = new Date();

    if (messageDate.toDateString() === today.toDateString()) {
      return messageDate.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      });
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    if (messageDate.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    }

    return messageDate.toLocaleDateString([], {
      day: "2-digit",
      month: "short"
    });
  };

  // FORMAT CALL DURATION
  const formatCallDuration = (duration) => {
    const totalSeconds = Math.max(
      0,
      Number(duration) || 0
    );

    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return (
      `${String(minutes).padStart(2, "0")}:` +
      `${String(seconds).padStart(2, "0")}`
    );
  };

  // GET LAST MESSAGE
  const getLastMessage = (conversation) => {
    const lastMessage = conversation.lastMessage;

    if (!lastMessage || typeof lastMessage !== "object") {
      return {
        text: "Start a conversation",
        type: "text",
        message: null
      };
    }

    if (lastMessage.audio || lastMessage.audioName) {
      return {
        text: "Voice message",
        type: "audio",
        message: lastMessage
      };
    }

    if (lastMessage.image) {
      return {
        text: "Photo",
        type: "image",
        message: lastMessage
      };
    }

    if (lastMessage.file || lastMessage.fileName) {
      return {
        text: lastMessage.fileName || "Document",
        type: "file",
        message: lastMessage
      };
    }

    if (lastMessage.text?.trim()) {
      return {
        text: lastMessage.text,
        type: "text",
        message: lastMessage
      };
    }

    return {
      text: "Message",
      type: "text",
      message: lastMessage
    };
  };

  // GET CONVERSATION CALLS
  const getConversationCalls = (conversationId) => {
    return callHistory
      .filter((call) => {
        return (
          getId(call.conversation) ===
          String(conversationId)
        );
      })
      .sort((a, b) => {
        const dateA = new Date(
          a.endedAt || a.createdAt || 0
        ).getTime();

        const dateB = new Date(
          b.endedAt || b.createdAt || 0
        ).getTime();

        return dateB - dateA;
      });
  };

  // GET LATEST CALL
  const getLatestCall = (conversation) => {
    const calls = getConversationCalls(conversation._id);

    return calls.length > 0 ? calls[0] : null;
  };

  // GET CALL DATE
  const getCallDate = (call) => {
    return call?.endedAt || call?.createdAt || null;
  };

  // GET LATEST ACTIVITY
  const getLatestActivity = (conversation) => {
    const lastMessage = getLastMessage(conversation);
    const latestCall = getLatestCall(conversation);

    const messageDate =
      lastMessage.message?.createdAt ||
      lastMessage.message?.updatedAt ||
      null;

    const callDate = getCallDate(latestCall);

    if (!latestCall) {
      return {
        type: "message",
        message: lastMessage,
        call: null,
        date: messageDate || conversation.updatedAt
      };
    }

    if (!messageDate) {
      return {
        type: "call",
        message: null,
        call: latestCall,
        date: callDate
      };
    }

    const messageTime = new Date(messageDate).getTime();
    const callTime = new Date(callDate).getTime();

    if (
      !Number.isNaN(callTime) &&
      callTime > messageTime
    ) {
      return {
        type: "call",
        message: null,
        call: latestCall,
        date: callDate
      };
    }

    return {
      type: "message",
      message: lastMessage,
      call: null,
      date: messageDate
    };
  };

  // RENDER LAST MESSAGE AND TICKS
  const renderLastMessage = (conversation) => {
    const last = getLastMessage(conversation);
    const message = last.message;

    const senderId = getId(message?.sender);
    const currentUserId = getId(userId);

    const isOwnMessage =
      Boolean(senderId) &&
      Boolean(currentUserId) &&
      senderId === currentUserId;

    return (
      <div className="last-message-preview">

        {isOwnMessage && (
          <span className="last-message-ticks">
            {message.isRead ? (
              <CheckCheck size={16} className="read-tick" />
            ) : message.isDelivered ? (
              <CheckCheck size={16} className="delivered-tick" />
            ) : (
              <Check size={16} className="sent-tick" />
            )}
          </span>
        )}

        {last.type === "audio" && (
          <Mic size={15} className="last-message-icon" />
        )}

        {last.type === "image" && (
          <ImageIcon size={15} className="last-message-icon" />
        )}

        {last.type === "file" && (
          <FileText size={15} className="last-message-icon" />
        )}

        <span className="last-message-text">
          {last.text}
        </span>

      </div>
    );
  };

  // RENDER CALL PREVIEW
  const renderCallPreview = (call) => {
    if (!call) return null;

    const currentUserId = getId(userId);
    const callerId = getId(call.caller);

    const isOutgoing =
      callerId === currentUserId;

    const isMissed =
      call.status === "missed";

    const isRejected =
      call.status === "rejected";

    const isCancelled =
      call.status === "cancelled";

    const isVideoCall =
      call.callType === "video";

    let label = "";

    if (isMissed) {
      label = isVideoCall
        ? "Missed video call"
        : "Missed audio call";
    } else if (isRejected) {
      label = isVideoCall
        ? "Declined video call"
        : "Declined audio call";
    } else if (isCancelled) {
      label = isVideoCall
        ? "Cancelled video call"
        : "Cancelled audio call";
    } else {
      label = isVideoCall
        ? "Video call"
        : "Audio call";
    }

    let CallIcon = Phone;

    if (isMissed) {
      CallIcon = PhoneMissed;
    } else if (isVideoCall) {
      CallIcon = Video;
    } else if (isOutgoing) {
      CallIcon = PhoneOutgoing;
    } else {
      CallIcon = PhoneIncoming;
    }

    const isFailedCall =
      isMissed || isRejected;

    return (
      <div className="last-message-preview">

        <CallIcon
          size={15}
          className="last-message-icon"
          style={{
            color: isFailedCall ? "#ef4444" : "#16a34a",
            flexShrink: 0
          }}
        />

        <span
          className="last-message-text"
          style={{
            color: isMissed ? "#ef4444" : undefined
          }}
        >
          {label}

          {!isMissed &&
            !isRejected &&
            !isCancelled &&
            Number(call.duration) > 0 && (
              <> · {formatCallDuration(call.duration)}</>
            )}
        </span>

      </div>
    );
  };

  // PROFILE PICTURE URL FIX
  const getProfilePictureUrl = (person) => {
    const image =
      person?.profilePicture ||
      person?.avatar ||
      person?.profilePic;

    if (!image) return null;

    return image.startsWith("http")
      ? image
      : `${API_BASE_URL}${image.startsWith("/") ? "" : "/"}${image}`;
  };

  // PROFILE PICTURE OR FIRST LETTER
  const renderAvatar = (person, className) => {
    const imageUrl = getProfilePictureUrl(person);

    const firstLetter =
      person?.name?.trim()?.charAt(0)?.toUpperCase() ||
      person?.username?.trim()?.charAt(0)?.toUpperCase() ||
      "U";

    return (
      <div className={className}>
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={person?.name || "Profile"}
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          firstLetter
        )}
      </div>
    );
  };

  // FILTER CONVERSATIONS
  const filteredConversations = conversations
    .filter((conversation) => {
      const isFavorite = favoriteChats.includes(conversation._id);
      const isGroup = isGroupChat(conversation);
      const hasUnread = Number(conversation.unreadCount || 0) > 0;

      if (activeFilter === "Unread") return hasUnread;
      if (activeFilter === "Favorites") return isFavorite;
      if (activeFilter === "Groups") return isGroup;

      return true;
    })
    .sort((a, b) => {
      const activityA = getLatestActivity(a);
      const activityB = getLatestActivity(b);

      const dateA = new Date(
        activityA.date || a.updatedAt || 0
      ).getTime();

      const dateB = new Date(
        activityB.date || b.updatedAt || 0
      ).getTime();

      return dateB - dateA;
    });

  const filters = ["All", "Unread", "Favorites", "Groups"];

  // UI
  return (
    <aside className="sidebar">

      <div className="sidebar-top">

        <div className="sidebar-profile">

          <div className="profile-left">

            {renderAvatar(user, "sidebar-avatar")}

            <div className="sidebar-user-info">
              <h3>{user?.name || user?.username || "User"}</h3>

              <span className="sidebar-user-about">
                {user?.about?.trim() ||
                  "Hey there! I am using WhatsApp."}
              </span>
            </div>

          </div>

          <div className="profile-actions">

            <button
              className="icon-button"
              onClick={onToggleTheme}
              title="Change theme"
              type="button"
            >
              {isDark ? <Sun size={19} /> : <Moon size={19} />}
            </button>

            <button
              className="icon-button logout-button"
              onClick={logout}
              title="Logout"
              type="button"
            >
              <LogOut size={19} />
            </button>

          </div>

        </div>

        <div className="sidebar-heading">

          <div>
            <h2>Chats</h2>
            <p>Your conversations</p>
          </div>

          <button
            className="new-chat-button"
            type="button"
            onClick={() => {
              setShowSearch(!showSearch);
              setSearch("");
              setUsers([]);
            }}
            title="New chat"
          >
            {showSearch ? <X size={20} /> : <Plus size={20} />}
          </button>

        </div>

        <div className="sidebar-search">

          <Search size={18} />

          <input
            type="text"
            placeholder="Search conversations or users..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShowSearch(true);
            }}
          />

        </div>

        {!search.trim() && (
          <div className="chat-filters">

            {filters.map((filter) => (
              <button
                key={filter}
                type="button"
                className={`chat-filter ${
                  activeFilter === filter ? "selected" : ""
                }`}
                onClick={() => setActiveFilter(filter)}
              >
                {filter}
              </button>
            ))}

          </div>
        )}

      </div>

      <div className="sidebar-list">

        {search.trim() ? (
          <>

            <div className="list-section-title">
              REGISTERED USERS
            </div>

            {users.length > 0 ? (
              users.map((item) => (
                <button
                  className="chat-list-item"
                  key={item._id}
                  onClick={() => openConversation(item._id)}
                  type="button"
                >

                  {renderAvatar(item, "chat-avatar")}

                  <div className="chat-item-details">

                    <strong>
                      {item.name || item.username}
                    </strong>

                    <span>{item.email}</span>

                  </div>

                </button>
              ))
            ) : (
              <div className="sidebar-empty">
                <Search size={25} />
                <p>No matching users found</p>
              </div>
            )}

          </>
        ) : (
          <>

            <div className="list-section-title">

              {activeFilter === "All" && "ALL MESSAGES"}
              {activeFilter === "Unread" && "UNREAD MESSAGES"}
              {activeFilter === "Favorites" && "FAVORITE CHATS"}
              {activeFilter === "Groups" && "GROUP CHATS"}

            </div>

            {loading ? (
              <div className="sidebar-empty">
                Loading chats...
              </div>
            ) : filteredConversations.length > 0 ? (
              filteredConversations.map((conversation) => {

                const otherUser = getOtherUser(conversation);
                const isGroup = isGroupChat(conversation);

                if (!otherUser && !isGroup) {
                  return null;
                }

                const isActive =
                  String(activeChat?._id) === String(conversation._id);

                const chatName = getChatName(
                  conversation,
                  otherUser
                );

                const latestActivity =
                  getLatestActivity(conversation);

                return (
                  <button
                    className={`chat-list-item ${
                      isActive ? "active" : ""
                    }`}
                    key={conversation._id}
                    onClick={() => onSelectChat(conversation)}
                    type="button"
                  >

                    {renderAvatar(
                      isGroup ? { name: chatName } : otherUser,
                      "chat-avatar"
                    )}

                    <div className="chat-item-details">

                      <div className="chat-item-top">

                        <strong>{chatName}</strong>

                        <small>
                          {formatTime(latestActivity.date)}
                        </small>

                      </div>

                      <div className="chat-item-bottom">

                        {latestActivity.type === "call"
                          ? renderCallPreview(latestActivity.call)
                          : renderLastMessage(conversation)
                        }

                        {conversation.unreadCount > 0 && (
                          <small className="unread-count">
                            {conversation.unreadCount}
                          </small>
                        )}

                      </div>

                    </div>

                  </button>
                );
              })
            ) : (
              <div className="sidebar-empty">

                <MessageCircle size={28} />

                <p>
                  {activeFilter === "Unread" && "No unread messages"}
                  {activeFilter === "Favorites" && "No favorite chats yet"}
                  {activeFilter === "Groups" && "No group chats yet"}
                  {activeFilter === "All" && "No conversations yet"}
                </p>

                {activeFilter === "All" && (
                  <span>
                    Click + to find registered users
                  </span>
                )}

              </div>
            )}

          </>
        )}

      </div>

    </aside>
  );
};

export default Sidebar;
