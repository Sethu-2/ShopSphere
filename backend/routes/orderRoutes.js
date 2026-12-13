
const express = require("express");
const router = express.Router();

const {
  checkoutOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  updateOrderStatus,
  getAllOrders,
} = require("../controllers/orderController");

const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");

// Checkout
router.post("/checkout", protect, checkoutOrder);

// Get user's orders
router.get("/my-orders", protect, getMyOrders);

// Cancel order
router.put("/:id/cancel", protect, cancelOrder);

// Admin: Update order status
router.put("/:id/status", protect, admin, updateOrderStatus);

// Get specific order
router.get("/:id", protect, getOrderById);


router.get("/admin/all", protect, admin, getAllOrders);

module.exports = router;
