
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
 

  try {
    // Authorization header check
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("Token missing or incorrect format");

      return res.status(401).json({
        message: "Not authorized, token missing",
      });
    }

    // Get token from header
    const token = authHeader.split(" ")[1];

    // Verify JWT token
    const decoded = jwt.verify(
      token,
      process.env.JWT_SECRET
    );

    console.log("TOKEN VERIFIED SUCCESSFULLY");

    // Find logged-in user
    const user = await User.findById(decoded.id).select("-password");

    if (!user) {
      console.log("USER NOT FOUND");

      return res.status(401).json({
        message: "User not found",
      });
    }

    // Attach user to request
    req.user = user;

    console.log("USER AUTHENTICATED:", user.email);

    next();

  } catch (error) {
    console.log("JWT ERROR:", error.message);

    return res.status(401).json({
      message: "Invalid token",
    });
  }
};

module.exports = protect;
