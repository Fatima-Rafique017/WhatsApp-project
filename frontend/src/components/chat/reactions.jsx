
import React from "react";
import { X } from "lucide-react";

import "./voiceAndReply.css";

const reactionEmojis = [
  "❤️",
  "😂",
  "👍",
  "😢",
  "😮",
  "😡"
];

const chatEmojis = [
  "😀", "😃", "😄", "😁", "😆", "😅",
  "🤣", "😂", "🙂", "🙃", "😉", "😊",
  "😍", "🥰", "😘", "😗", "😙", "😚",
  "😋", "😛", "😜", "🤪", "😎", "🤩",
  "🥳", "😏", "😒", "😔", "😴", "🥺",
  "😭", "😢", "😤", "😠", "😡", "🤔",
  "🤗", "🤭", "🫢", "🫣", "🤫", "🤥",
  "😷", "🤒", "🤕", "🤧", "🥶", "🥵",
  "❤️", "🧡", "💛", "💚", "💙", "💜",
  "🖤", "🤍", "🤎", "💔", "💕", "💞",
  "💓", "💗", "💖", "💘", "💝", "💯",
  "👍", "👎", "👏", "🙌", "🙏", "🤝",
  "👋", "✋", "👌", "✌️", "🤞", "🤟",
  "🤘", "💪", "👀", "💋", "🌹", "🌸",
  "🌺", "🌻", "🌷", "✨", "⭐", "🔥",
  "🎉", "🎊", "💐", "☀️", "🌙", "⚡"
];

const Reactions = ({
  onSelect,
  onClose,
  mode = "composer"
}) => {
  const emojis =
    mode === "reaction"
      ? reactionEmojis
      : chatEmojis;

  return (
    <div
      className={`emoji-picker ${
        mode === "reaction"
          ? "reaction-emoji-picker"
          : "composer-emoji-picker"
      }`}
      onClick={(event) => event.stopPropagation()}
    >
      <div className="emoji-picker-header">
        <strong>
          {mode === "reaction"
            ? "React to message"
            : "Choose an emoji"}
        </strong>

        <button
          type="button"
          className="emoji-picker-close"
          onClick={onClose}
        >
          <X size={17} />
        </button>
      </div>

      <div className="emoji-picker-grid">
        {emojis.map((emoji, index) => (
          <button
            key={`${emoji}-${index}`}
            type="button"
            className="emoji-picker-item"
            onClick={() => {
              onSelect?.(emoji);
            }}
            title={emoji}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
};

export default Reactions;
