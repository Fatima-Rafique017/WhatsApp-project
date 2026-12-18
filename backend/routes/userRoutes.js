
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const upload = require("../middleware/uploadMiddleware");

const {
  getAllUsers,
  searchUsers,
  getUserProfile,
  updateUserProfile,
  uploadProfilePicture,
  savePublicKey,
  getPublicKey,
  registerDevice,
  getUserDevices,

  // PRIVACY SETTINGS
  getPrivacySettings,
  updatePrivacySettings,

  // BLOCK / UNBLOCK USERS
  blockUser,
  unblockUser,
  getBlockedUsers,
} = require("../controllers/userController");

// GET ALL USERS
router.get("/", protect, getAllUsers);

// SEARCH USERS
router.get("/search", protect, searchUsers);

// UPLOAD PROFILE PICTURE
router.post(
  "/upload-picture",
  protect,
  upload.single("profilePicture"),
  uploadProfilePicture
);

// OLD PUBLIC KEY ROUTES
router.put("/public-key", protect, savePublicKey);
router.get("/public-key/:userId", protect, getPublicKey);

// NEW MULTI-DEVICE E2EE ROUTES
router.put("/devices/register", protect, registerDevice);
router.get("/devices/:userId", protect, getUserDevices);

// PRIVACY SETTINGS ROUTES
router.get("/privacy", protect, getPrivacySettings);
router.put("/privacy", protect, updatePrivacySettings);

// BLOCKED USERS ROUTES
router.get("/blocked", protect, getBlockedUsers);
router.put("/block/:userId", protect, blockUser);
router.put("/unblock/:userId", protect, unblockUser);

// UPDATE PROFILE
router.put("/update", protect, updateUserProfile);

// GET USER PROFILE
router.get("/:id", protect, getUserProfile);

module.exports = router;
