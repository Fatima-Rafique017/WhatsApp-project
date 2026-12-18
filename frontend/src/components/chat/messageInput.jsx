
import React, {
  useState,
  useEffect,
  useRef
} from "react";

import { Send, Smile, Check } from "lucide-react";

import { useChat } from "../context/chatContext";
import { useSocket } from "../context/socketContext";

import AttachmentButton from "./attachmentButton";
import FilePreview from "./filePreview";
import VoiceRecorder from "./voiceRecorder";
import ReplyMessage from "./replyMessage";
import Reactions from "./reactions";
import EditMessage from "./editMessage";

import { prepareMediaMessage } from "./mediaHandler";

import "./voiceAndReply.css";

const MessageInput = ({ conversationId }) => {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const {
    sendMessage,
    replyingTo,
    setReplyingTo,
    editingMessage,
    setEditingMessage,
    editChatMessage
  } = useChat();

  const { socket } = useSocket();

  const inputRef = useRef(null);
  const typingTimer = useRef(null);
  const isTyping = useRef(false);

  console.log(
    "REPLYING TO FULL DATA:",
    JSON.stringify(replyingTo, null, 2)
  );

  // Stop typing indicator
  const stopTyping = () => {
    clearTimeout(typingTimer.current);

    if (isTyping.current && socket && conversationId) {
      socket.emit("stopTyping", { conversationId });
      isTyping.current = false;
    }
  };

  // Typing indicator
  const handleTyping = (value) => {
    setText(value);

    if (!socket || !conversationId) return;

    if (value.trim()) {
      if (!isTyping.current) {
        socket.emit("typing", { conversationId });
        isTyping.current = true;
      }

      clearTimeout(typingTimer.current);

      typingTimer.current = setTimeout(() => {
        stopTyping();
      }, 2000);
    } else {
      stopTyping();
    }
  };

  // When Edit is clicked, load old message text
  useEffect(() => {
    if (editingMessage) {
      setText(
        editingMessage.text ||
        editingMessage.content ||
        ""
      );

      setSelectedFile(null);
      setReplyingTo(null);
      setShowEmojiPicker(false);

      stopTyping();

      inputRef.current?.focus();
    }
  }, [editingMessage]);

  // Cancel editing
  const cancelEdit = () => {
    stopTyping();

    setEditingMessage(null);
    setText("");
    setSelectedFile(null);
    setShowEmojiPicker(false);
  };

  // Insert emoji at cursor position
  const handleEmojiSelect = (emoji) => {
    const input = inputRef.current;

    const start =
      input?.selectionStart ?? text.length;

    const end =
      input?.selectionEnd ?? text.length;

    const newText =
      text.slice(0, start) +
      emoji +
      text.slice(end);

    handleTyping(newText);

    setShowEmojiPicker(false);

    requestAnimationFrame(() => {
      if (inputRef.current) {
        const newPosition = start + emoji.length;

        inputRef.current.focus();

        inputRef.current.setSelectionRange(
          newPosition,
          newPosition
        );
      }
    });
  };

  // File selection
  const handleFileSelect = (file) => {
    setSelectedFile(file);
  };

  // Remove selected file
  const removeFile = () => {
    setSelectedFile(null);
  };

  // Voice recording
  const handleVoiceRecording = (audioFile) => {
    setSelectedFile(audioFile);
  };

  // Cancel reply
  const cancelReply = () => {
    setReplyingTo(null);
  };

  // Send normal message OR save edited message
  const handleSend = async (e) => {
    e.preventDefault();

    if (sending) return;

    // EDIT MESSAGE
    if (editingMessage) {
      if (!text.trim()) return;

      try {
        setSending(true);

        stopTyping();

        await editChatMessage(
          editingMessage._id,
          text.trim()
        );

        setText("");
        setSelectedFile(null);
        setShowEmojiPicker(false);
        setEditingMessage(null);

      } catch (error) {
        console.error("Message editing error:", error);

        alert(
          error?.response?.data?.message ||
          "Message could not be edited. Please try again."
        );
      } finally {
        setSending(false);
      }

      return;
    }

    // NORMAL MESSAGE
    if (!text.trim() && !selectedFile) return;

    try {
      setSending(true);

      stopTyping();

      const formData = prepareMediaMessage(
        conversationId,
        text,
        selectedFile
      );

      if (replyingTo?._id) {
        formData.append("replyTo", replyingTo._id);
      }

      await sendMessage(formData);

      setText("");
      setSelectedFile(null);
      setReplyingTo(null);
      setShowEmojiPicker(false);

    } catch (error) {
      console.error("Message sending error:", error);

      alert(
        "Message could not be sent. Please try again."
      );
    } finally {
      setSending(false);
    }
  };

  // Cleanup typing indicator
  useEffect(() => {
    return () => {
      clearTimeout(typingTimer.current);

      if (isTyping.current && socket && conversationId) {
        socket.emit("stopTyping", { conversationId });
        isTyping.current = false;
      }
    };
  }, [socket, conversationId]);

  return (
    <form
      className="message-input-container"
      onSubmit={handleSend}
    >

      {/* Edit Message Preview */}
      {editingMessage && (
        <EditMessage
          message={editingMessage}
          onCancel={cancelEdit}
        />
      )}

      {/* Reply Preview */}
      {!editingMessage && (
        <ReplyMessage
          message={replyingTo}
          onCancel={cancelReply}
        />
      )}

      {/* File Preview */}
      {!editingMessage && (
        <FilePreview
          file={selectedFile}
          onRemove={removeFile}
        />
      )}

      {/* Emoji Picker */}
      {showEmojiPicker && (
        <Reactions
          mode="composer"
          onSelect={handleEmojiSelect}
          onClose={() => setShowEmojiPicker(false)}
        />
      )}

      {/* Emoji Button */}
      <button
        type="button"
        className="emoji-button"
        onClick={() =>
          setShowEmojiPicker((previous) => !previous)
        }
        title="Choose emoji"
        disabled={sending}
      >
        <Smile size={23} />
      </button>

      {/* Attachments - hidden during editing */}
      {!editingMessage && (
        <AttachmentButton
          onFileSelect={handleFileSelect}
          disabled={sending || !!selectedFile}
        />
      )}

      {/* Message Input */}
      <input
        ref={inputRef}
        type="text"
        placeholder={
          editingMessage
            ? "Edit your message..."
            : "Type a message..."
        }
        value={text}
        onChange={(e) => handleTyping(e.target.value)}
        disabled={sending}
      />

      {/* Voice Recorder - hidden during editing */}
      {!editingMessage && (
        <VoiceRecorder
          onRecordingComplete={handleVoiceRecording}
          disabled={sending || !!selectedFile}
        />
      )}

      {/* Send / Save Button */}
      <button
        type="submit"
        className="send-button"
        disabled={
          (!text.trim() && !selectedFile) ||
          sending
        }
        title={
          editingMessage
            ? "Save changes"
            : "Send message"
        }
      >
        {editingMessage ? (
          <Check size={21} />
        ) : (
          <Send size={20} />
        )}
      </button>

    </form>
  );
};

export default MessageInput;


