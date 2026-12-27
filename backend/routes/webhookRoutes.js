
const express = require("express");
const router = express.Router();

const {
  handleRazorpayWebhook,
} = require("../controllers/paymentController");

// Preserve raw request body for Razorpay signature verification.
router.post(
  "/",
  express.raw({
    type: "application/json",
  }),
  handleRazorpayWebhook
);

module.exports = router;
