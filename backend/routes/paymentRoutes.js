
const express = require("express");
const router = express.Router();

const {
  createPaymentOrder,
  verifyPayment,
  handlePaymentFailure,
} = require("../controllers/paymentController");

const protect = require("../middleware/authMiddleware");

// Create Razorpay payment order
router.post("/create-order", protect, createPaymentOrder);

// Verify successful payment
router.post("/verify-payment", protect, verifyPayment);

// Record payment failure
router.post("/failure", protect, handlePaymentFailure);

module.exports = router;
