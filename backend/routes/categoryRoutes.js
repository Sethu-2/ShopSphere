
const express = require("express");
const router = express.Router();

const {
  createCategory,
  getAllCategories,
  getSingleCategory,
  updateCategory,
  deleteCategory,
} = require("../controllers/categoryController");

const protect = require("../middleware/authMiddleware");
const authorizeRoles = require("../middleware/authorizeRoles");

// Create category (Admin only)
router.post("/", protect, authorizeRoles("admin"), createCategory);

// Get all categories (Public)
router.get("/", getAllCategories);

// Get single category (Public)
router.get("/:id", getSingleCategory);

// Update category (Admin only)
router.put("/:id", protect, authorizeRoles("admin"), updateCategory);

// Delete category (Admin only)
router.delete("/:id", protect, authorizeRoles("admin"), deleteCategory);

module.exports = router;
