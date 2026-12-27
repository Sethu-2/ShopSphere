
const express = require("express");
const router = express.Router();

const {
  createPaymentOrder,
  verifyPayment,
  handlePaymentFailure,
} = require("../controllers/paymentController");
const {
  createRefund,
  reconcileRefund,
} = require("../controllers/refundController");

const protect = require("../middleware/authMiddleware");
const admin = require("../middleware/adminMiddleware");

// Create Razorpay payment order
router.post("/create-order", protect, createPaymentOrder);

// Verify successful payment
router.post("/verify-payment", protect, verifyPayment);

// Record payment failure
router.post("/failure", protect, handlePaymentFailure);

// Refund routes (Admin only)
router.post(
  "/refunds/:orderId",
  protect,
  admin,
  createRefund
);

router.post(
  "/refunds/:orderId/:refundId/reconcile",
  protect,
  admin,
  reconcileRefund
);


module.exports = router;
