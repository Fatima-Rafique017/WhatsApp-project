const mongoose = require("mongoose");

// MULTI-DEVICE E2EE SCHEMA
const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
    },

    publicKey: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },

    lastSeen: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// PRIVACY SETTINGS SCHEMA
const privacySettingsSchema = new mongoose.Schema(
  {
    lastSeenVisibility: {
      type: String,
      enum: ["everyone", "my_contacts", "nobody"],
      default: "everyone",
    },

    onlineVisibility: {
      type: String,
      enum: ["everyone", "same_as_last_seen"],
      default: "everyone",
    },

    profilePhotoVisibility: {
      type: String,
      enum: ["everyone", "my_contacts", "nobody"],
      default: "everyone",
    },

    aboutVisibility: {
      type: String,
      enum: ["everyone", "my_contacts", "nobody"],
      default: "everyone",
    },

    readReceipts: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
    },

    profilePicture: {
      type: String,
      default: "",
    },

    about: {
      type: String,
      default: "Hey there! I am using ChatSphere.",
    },

    isOnline: {
      type: Boolean,
      default: false,
    },

    lastSeen: {
      type: Date,
      default: null,
    },

    // OLD PUBLIC KEY (KEEP FOR COMPATIBILITY)
    publicKey: {
      type: String,
      default: "",
    },

    // NEW MULTI-DEVICE PUBLIC KEYS
    devices: {
      type: [deviceSchema],
      default: [],
    },

    // PRIVACY SETTINGS
    privacySettings: {
      type: privacySettingsSchema,
      default: () => ({}),
    },

    // BLOCKED USERS
    blockedUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);