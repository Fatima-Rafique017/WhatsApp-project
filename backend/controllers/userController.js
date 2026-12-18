
const User = require("../models/User");
const Conversation = require("../models/Conversation");

// ============================================
// CHECK WHETHER VIEWER CAN SEE USER INFORMATION
// ============================================

const getVisibleUser = async (user, viewerId, contactIds) => {
  const userId = String(user._id);
  const isOwnProfile = userId === String(viewerId);
  const isContact = contactIds.has(userId);

  const settings = user.privacySettings || {};

  // LAST SEEN VISIBILITY

  const lastSeenVisibility =
    settings.lastSeenVisibility || "everyone";

  const canSeeLastSeen =
    isOwnProfile ||
    lastSeenVisibility === "everyone" ||
    (
      lastSeenVisibility === "my_contacts" &&
      isContact
    );

  // ONLINE VISIBILITY

  const onlineVisibility =
    settings.onlineVisibility || "everyone";

  const canSeeOnline =
    isOwnProfile ||
    onlineVisibility === "everyone" ||
    (
      onlineVisibility === "same_as_last_seen" &&
      canSeeLastSeen
    );

  // PROFILE PHOTO VISIBILITY

  const profilePhotoVisibility =
    settings.profilePhotoVisibility || "everyone";

  const canSeeProfilePhoto =
    isOwnProfile ||
    profilePhotoVisibility === "everyone" ||
    (
      profilePhotoVisibility === "my_contacts" &&
      isContact
    );

  // ABOUT VISIBILITY

  const aboutVisibility =
    settings.aboutVisibility || "everyone";

  const canSeeAbout =
    isOwnProfile ||
    aboutVisibility === "everyone" ||
    (
      aboutVisibility === "my_contacts" &&
      isContact
    );

  return {
    _id: user._id,
    name: user.name,
    email: user.email,

    profilePicture: canSeeProfilePhoto
      ? user.profilePicture
      : "",

    about: canSeeAbout
      ? user.about
      : "",

    isOnline: canSeeOnline
      ? user.isOnline
      : false,

    lastSeen: canSeeLastSeen
      ? user.lastSeen
      : null,
  };
};

// ============================================
// GET CONTACT IDS
// My Contacts = Users with an existing conversation
// ============================================

const getContactIds = async (userId) => {
  const participantIds = await Conversation.distinct(
    "participants",
    {
      participants: userId,
    }
  );

  return new Set(
    participantIds.map((id) => String(id))
  );
};

// ============================================
// GET ALL USERS
// ============================================

const getAllUsers = async (req, res) => {
  try {
    const viewerId = req.user._id;

    const [users, contactIds] = await Promise.all([
      User.find({
        _id: { $ne: viewerId },
      }).select(
        "name email profilePicture about isOnline lastSeen privacySettings"
      ),

      getContactIds(viewerId),
    ]);

    const visibleUsers = await Promise.all(
      users.map((user) =>
        getVisibleUser(user, viewerId, contactIds)
      )
    );

    res.status(200).json({
      message: "Users fetched successfully",
      users: visibleUsers,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// SEARCH USERS BY NAME
// ============================================

const searchUsers = async (req, res) => {
  try {
    const { name } = req.query;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Please enter a name to search",
      });
    }

    const viewerId = req.user._id;

    const [users, contactIds] = await Promise.all([
      User.find({
        name: {
          $regex: name.trim(),
          $options: "i",
        },
        _id: { $ne: viewerId },
      }).select(
        "name email profilePicture about isOnline lastSeen privacySettings"
      ),

      getContactIds(viewerId),
    ]);

    const visibleUsers = await Promise.all(
      users.map((user) =>
        getVisibleUser(user, viewerId, contactIds)
      )
    );

    res.status(200).json({
      message: "Search results fetched successfully",
      users: visibleUsers,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// GET USER PROFILE
// ============================================

const getUserProfile = async (req, res) => {
  try {
    const viewerId = req.user._id;
    const profileId = req.params.id;

    if (!/^[0-9a-fA-F]{24}$/.test(profileId)) {
      return res.status(400).json({
        message: "Invalid user ID",
      });
    }

    const [user, contactIds] = await Promise.all([
      User.findById(profileId).select(
        "name email profilePicture about isOnline lastSeen privacySettings"
      ),

      getContactIds(viewerId),
    ]);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const visibleUser = await getVisibleUser(
      user,
      viewerId,
      contactIds
    );

    res.status(200).json({
      message: "User profile fetched successfully",
      user: visibleUser,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// UPDATE USER PROFILE
// ============================================

const updateUserProfile = async (req, res) => {
  try {
    const { name, about } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (name !== undefined) {
      user.name = name;
    }

    if (about !== undefined) {
      user.about = about;
    }

    const updatedUser = await user.save();

    res.status(200).json({
      message: "Profile updated successfully",
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        profilePicture: updatedUser.profilePicture,
        about: updatedUser.about,
      },
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// UPLOAD PROFILE PICTURE
// ============================================

const uploadProfilePicture = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "Please select an image",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.profilePicture = `/uploads/${req.file.filename}`;

    const updatedUser = await user.save();

    res.status(200).json({
      message: "Profile picture uploaded successfully",
      profilePicture: updatedUser.profilePicture,
      user: {
        _id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        profilePicture: updatedUser.profilePicture,
        about: updatedUser.about,
        isOnline: updatedUser.isOnline,
      },
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

// ============================================
// SAVE OR UPDATE OWN PUBLIC KEY
// ============================================

const savePublicKey = async (req, res) => {
  try {
    const { publicKey } = req.body;

    if (
      typeof publicKey !== "string" ||
      !publicKey.trim() ||
      publicKey.length > 10000
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid public key is required",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.publicKey = publicKey.trim();

    await user.save();

    res.status(200).json({
      success: true,
      message: "Public key saved successfully",
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// GET ANOTHER USER'S PUBLIC KEY
// ============================================

const getPublicKey = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(userId)
      .select("publicKey name");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.publicKey) {
      return res.status(404).json({
        success: false,
        message: "Public key not registered",
      });
    }

    res.status(200).json({
      success: true,
      publicKey: user.publicKey,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// REGISTER THIS DEVICE
// ============================================

const registerDevice = async (req, res) => {
  try {
    const { deviceId, publicKey } = req.body;

    if (
      typeof deviceId !== "string" ||
      !deviceId.trim() ||
      deviceId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid device ID is required",
      });
    }

    if (
      !publicKey ||
      typeof publicKey !== "object" ||
      publicKey.kty !== "RSA" ||
      publicKey.alg !== "RSA-OAEP-256" ||
      typeof publicKey.n !== "string" ||
      typeof publicKey.e !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid RSA public key is required",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const existingDevice = user.devices.find(
      (device) => device.deviceId === deviceId
    );

    if (existingDevice) {
      existingDevice.publicKey = publicKey;
      existingDevice.lastSeen = new Date();

    } else {
      user.devices.push({
        deviceId,
        publicKey,
        createdAt: new Date(),
        lastSeen: new Date(),
      });
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Device registered successfully",
      device: {
        deviceId,
        publicKey,
      },
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// GET ANOTHER USER'S REGISTERED DEVICES
// ============================================

const getUserDevices = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(userId)
      .select("name devices");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const devices = user.devices.map((device) => ({
      deviceId: device.deviceId,
      publicKey: device.publicKey,
      createdAt: device.createdAt,
      lastSeen: device.lastSeen,
    }));

    res.status(200).json({
      success: true,
      userId: user._id,
      name: user.name,
      devices,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// GET MY PRIVACY SETTINGS
// ============================================

const getPrivacySettings = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("privacySettings blockedUsers");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      privacySettings: user.privacySettings,
      blockedUsers: user.blockedUsers,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// UPDATE MY PRIVACY SETTINGS
// ============================================

const updatePrivacySettings = async (req, res) => {
  try {
    const {
      lastSeenVisibility,
      onlineVisibility,
      profilePhotoVisibility,
      aboutVisibility,
      readReceipts,
    } = req.body;

    const allowedVisibility = [
      "everyone",
      "my_contacts",
      "nobody",
    ];

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const updates = {
      lastSeenVisibility,
      onlineVisibility,
      profilePhotoVisibility,
      aboutVisibility,
      readReceipts,
    };

    for (const [key, value] of Object.entries(updates)) {
      if (value === undefined) continue;

      if (
        [
          "lastSeenVisibility",
          "profilePhotoVisibility",
          "aboutVisibility",
        ].includes(key) &&
        !allowedVisibility.includes(value)
      ) {
        return res.status(400).json({
          success: false,
          message: `Invalid value for ${key}`,
        });
      }

      if (
        key === "onlineVisibility" &&
        !["everyone", "same_as_last_seen"].includes(value)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid online visibility",
        });
      }

      if (
        key === "readReceipts" &&
        typeof value !== "boolean"
      ) {
        return res.status(400).json({
          success: false,
          message: "Read receipts must be true or false",
        });
      }

      user.privacySettings.set(key, value);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: "Privacy settings updated successfully",
      privacySettings: user.privacySettings,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// BLOCK A USER
// ============================================

const blockUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    if (String(req.user._id) === String(userId)) {
      return res.status(400).json({
        success: false,
        message: "You cannot block yourself",
      });
    }

    const [userToBlock, currentUser] = await Promise.all([
      User.findById(userId),
      User.findById(req.user._id),
    ]);

    if (!userToBlock) {
      return res.status(404).json({
        message: "User to block not found",
      });
    }

    if (!currentUser) {
      return res.status(404).json({
        message: "Your account was not found",
      });
    }

    const alreadyBlocked = currentUser.blockedUsers.some(
      (id) => String(id) === String(userId)
    );

    if (!alreadyBlocked) {
      currentUser.blockedUsers.push(userToBlock._id);
      await currentUser.save();
    }

    res.status(200).json({
      success: true,
      message: "User blocked successfully",
      blockedUsers: currentUser.blockedUsers,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// UNBLOCK A USER
// ============================================

const unblockUser = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    user.blockedUsers = user.blockedUsers.filter(
      (id) => String(id) !== String(userId)
    );

    await user.save();

    res.status(200).json({
      success: true,
      message: "User unblocked successfully",
      blockedUsers: user.blockedUsers,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// GET BLOCKED USERS
// ============================================

const getBlockedUsers = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate(
        "blockedUsers",
        "name email profilePicture"
      );

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      blockedUsers: user.blockedUsers,
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ============================================
// EXPORTS
// ============================================

module.exports = {
  getAllUsers,
  searchUsers,
  getUserProfile,
  updateUserProfile,
  uploadProfilePicture,
  savePublicKey,
  getPublicKey,
  registerDevice,
  getUserDevices,
  getPrivacySettings,
  updatePrivacySettings,
  blockUser,
  unblockUser,
  getBlockedUsers,
};
