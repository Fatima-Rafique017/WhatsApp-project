
import React, { useState } from "react";

import {
  X,
  Phone,
  Video,
  Image as ImageIcon,
  FileText,
  Link as LinkIcon,
  Play,
  ExternalLink,
  LockKeyhole,
  ArrowLeft,
} from "lucide-react";

import { useChat } from "../context/chatContext";
import { useAuth } from "../context/authContext";
import "./contactInfo.css";

const API_BASE_URL = "http://localhost:5000";

const VIDEO_EXTENSIONS = [
  "mp4", "mov", "webm", "mkv", "avi", "m4v",
];

const getFileExtension = (fileName = "") => {
  const cleanName = String(fileName).split("?")[0];
  return cleanName.split(".").pop()?.toLowerCase() || "";
};

const getFileUrl = (path = "") => {
  if (!path) return "";

  if (
    path.startsWith("http://") ||
    path.startsWith("https://")
  ) {
    return path;
  }

  return `${API_BASE_URL}${path.startsWith("/") ? "" : "/"}${path}`;
};

const extractLinks = (text = "") => {
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) || [];

  return matches
    .map((url) => url.replace(/[.,!?;:)]+$/, ""))
    .filter(Boolean);
};

const ContactInfo = ({
  user,
  onClose,
  onAudioCall,
  onVideoCall,
}) => {
  const { messages = [] } = useChat();
  const { user: loggedInUser } = useAuth();

  const [activeTab, setActiveTab] = useState("media");
  const [previewImage, setPreviewImage] = useState(null);

  // Calculate shared items directly from the latest messages.
  // This avoids stale useMemo results if the messages array is mutated.
  const media = [];
  const documents = [];
  const links = [];

  const loggedInUserId =
    loggedInUser?._id || loggedInUser?.id;

  const safeMessages = Array.isArray(messages) ? messages : [];

  safeMessages.forEach((message, index) => {
    if (!message) return;

    const messageId =
      message._id || message.id || `message-${index}`;

    // Shared images
    if (message.image) {
      media.push({
        id: `${messageId}-image`,
        type: "image",
        url: getFileUrl(message.image),
        name: "Image",
        date: message.createdAt,
      });
    }

    // Shared files and documents
    if (message.file) {
      const filePath =
        typeof message.file === "string"
          ? message.file
          : message.file.url || message.file.path || "";

      const fileName =
        message.fileName ||
        (typeof message.file === "string"
          ? message.file.split("/").pop()
          : message.file.name) ||
        "Shared document";

      const extension = getFileExtension(fileName || filePath);

      const senderId =
        message.sender?._id ||
        message.sender?.id ||
        message.sender;

      const isOwnMessage =
        loggedInUserId &&
        senderId &&
        String(senderId) === String(loggedInUserId);

      const senderName = isOwnMessage
        ? "You"
        : message.sender?.name || "Contact";

      const fileItem = {
        id: `${messageId}-file`,
        url: getFileUrl(filePath),
        name: fileName,
        date: message.createdAt,
        extension,
        senderName,
      };

      if (VIDEO_EXTENSIONS.includes(extension)) {
        media.push({
          ...fileItem,
          type: "video",
        });
      } else {
        documents.push(fileItem);
      }
    }

    // Shared links
    const messageLinks = extractLinks(message.text || "");

    messageLinks.forEach((url, linkIndex) => {
      links.push({
        id: `${messageId}-link-${linkIndex}`,
        url,
        name: url,
        date: message.createdAt,
      });
    });
  });

  const sharedItems = {
    media: [...media].reverse(),
    documents: [...documents].reverse(),
    links: [...links].reverse(),
  };

  const currentItems =
    activeTab === "docs"
      ? sharedItems.documents
      : sharedItems[activeTab] || [];

  const tabs = [
    {
      id: "media",
      label: "Media",
      count: sharedItems.media.length,
      icon: ImageIcon,
    },
    {
      id: "links",
      label: "Links",
      count: sharedItems.links.length,
      icon: LinkIcon,
    },
    {
      id: "docs",
      label: "Docs",
      count: sharedItems.documents.length,
      icon: FileText,
    },
  ];

  const getDocumentIcon = (extension) => {
    if (extension === "pdf") return "PDF";
    if (["doc", "docx"].includes(extension)) return "DOC";
    if (["xls", "xlsx", "csv"].includes(extension)) return "XLS";
    if (["ppt", "pptx"].includes(extension)) return "PPT";

    return "FILE";
  };

  return (
    <div
      className="contact-info-overlay"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="contact-info-modal">

        {/* Header */}
        <div className="contact-info-header">
          <button
            type="button"
            className="contact-info-back"
            onClick={onClose}
            title="Back"
          >
            <ArrowLeft size={21} />
          </button>

          <h3>Contact info</h3>
        </div>

        <div className="contact-info-content">

          {/* Profile */}
          <div className="contact-info-profile">
            {user?.profilePicture ? (
              <img
                src={getFileUrl(user.profilePicture)}
                alt={user?.name || "Contact"}
                className="contact-info-avatar"
              />
            ) : (
              <div className="contact-info-avatar-placeholder">
                {user?.name?.charAt(0)?.toUpperCase() || "?"}
              </div>
            )}

            <h2>{user?.name || "Unknown contact"}</h2>

            <p className="contact-info-about">
              {user?.about?.trim() || "About isn't available"}
            </p>
          </div>

          {/* Call Actions */}
          <div className="contact-info-call-actions">
            <button type="button" onClick={onAudioCall}>
              <Phone size={21} />
              <span>Audio</span>
            </button>

            <button type="button" onClick={onVideoCall}>
              <Video size={21} />
              <span>Video</span>
            </button>
          </div>

          {/* Shared Items */}
          <div className="contact-info-shared">
            <h4>Shared media</h4>

            {/* Tabs */}
            <div className="contact-info-tabs">
              {tabs.map((tab) => {
                const Icon = tab.icon;

                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={
                      activeTab === tab.id
                        ? "contact-info-tab active"
                        : "contact-info-tab"
                    }
                    onClick={() => setActiveTab(tab.id)}
                  >
                    <Icon size={17} />
                    <span>{tab.label}</span>

                    <span className="contact-info-count">
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Media */}
            {activeTab === "media" && (
              <div className="contact-info-media-grid">
                {currentItems.length === 0 ? (
                  <div className="contact-info-empty">
                    No shared photos or videos
                  </div>
                ) : (
                  currentItems.map((item) => (
                    <button
                      type="button"
                      className="contact-info-media-item"
                      key={item.id}
                      onClick={() => {
                        if (item.type === "image") {
                          setPreviewImage(item.url);
                        } else {
                          window.open(
                            item.url,
                            "_blank",
                            "noopener,noreferrer"
                          );
                        }
                      }}
                    >
                      {item.type === "image" ? (
                        <img
                          src={item.url}
                          alt="Shared media"
                          loading="lazy"
                        />
                      ) : (
                        <div className="contact-info-video-preview">
                          <Play size={30} />
                          <span>Video</span>
                        </div>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            {/* Links */}
            {activeTab === "links" && (
              <div className="contact-info-list">
                {currentItems.length === 0 ? (
                  <div className="contact-info-empty">
                    No shared links
                  </div>
                ) : (
                  currentItems.map((item) => (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-info-link-item"
                    >
                      <div className="contact-info-item-icon">
                        <LinkIcon size={21} />
                      </div>

                      <div className="contact-info-item-details">
                        <span className="contact-info-item-name">
                          {item.name}
                        </span>

                        <span className="contact-info-item-date">
                          {item.date
                            ? new Date(item.date).toLocaleDateString()
                            : ""}
                        </span>
                      </div>

                      <ExternalLink size={17} />
                    </a>
                  ))
                )}
              </div>
            )}

            {/* Documents */}
            {activeTab === "docs" && (
              <div className="contact-info-list">
                {currentItems.length === 0 ? (
                  <div className="contact-info-empty">
                    No shared documents
                  </div>
                ) : (
                  currentItems.map((item) => (
                    <a
                      key={item.id}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="contact-info-document-item"
                    >
                      <div className="contact-info-document-icon">
                        {getDocumentIcon(item.extension)}
                      </div>

                      <div className="contact-info-item-details">
                        <span className="contact-info-item-name">
                          {item.name}
                        </span>

                        <span className="contact-info-item-date">
                          Sent by {item.senderName}
                        </span>

                        <span className="contact-info-item-date">
                          {item.date
                            ? new Date(item.date).toLocaleDateString()
                            : ""}
                        </span>
                      </div>

                      <ExternalLink size={17} />
                    </a>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Security Information */}
          <div className="contact-info-security">
            <LockKeyhole size={19} />

            <div>
              <strong>Privacy and security</strong>
              <p>
                Your shared messages and media are available
                in this conversation.
              </p>
            </div>
          </div>

        </div>
      </div>

      {/* Full Image Preview */}
      {previewImage && (
        <div
          className="contact-info-image-preview"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            className="contact-info-preview-close"
            onClick={() => setPreviewImage(null)}
          >
            <X size={27} />
          </button>

          <img
            src={previewImage}
            alt="Full shared image"
            onClick={(event) => event.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};

export default ContactInfo;


