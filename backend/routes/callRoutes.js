
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");

const {
  getCallHistory
} = require("../controllers/callController");

router.get("/", protect, getCallHistory);

module.exports = router;
