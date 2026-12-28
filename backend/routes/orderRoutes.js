
const express = require("express");
const router = express.Router();

const {
  checkoutOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  updateOrderStatus,
  collectCODPayment,
  getAllOrders,
  getAdminOrderById,
} = require("../controllers/orderController");

const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");

// Customer: Checkout
router.post("/checkout", protect, checkoutOrder);

// Customer: Get own orders
router.get("/my-orders", protect, getMyOrders);

// Admin: Get all orders
router.get("/admin/all", protect, admin, getAllOrders);

// Admin: Get complete details of a specific order
router.get(
  "/admin/:id",
  protect,
  admin,
  getAdminOrderById
);

// Admin: Update order status
router.put(
  "/admin/:id/status",
  protect,
  admin,
  updateOrderStatus
);

// Admin: Record payment collected for a COD order
router.put(
  "/admin/:id/collect-cod",
  protect,
  admin,
  collectCODPayment
);

// Customer: Cancel own order
router.put("/:id/cancel", protect, cancelOrder);

// Customer: Get specific order
router.get("/:id", protect, getOrderById);

module.exports = router;
