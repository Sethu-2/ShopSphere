
const express = require("express");
const router = express.Router();

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

const {
  getUserProfile,
  adminDashboard,
} = require("../controllers/userController");

// Protected profile route
router.get("/profile", protect, getUserProfile);

// Admin-only dashboard
router.get(
  "/admin",
  protect,
  authorizeRoles("admin"),
  adminDashboard
);

module.exports = router;
