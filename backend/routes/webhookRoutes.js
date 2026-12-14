const express = require("express");
const router = express.Router();

const {
    handleRazorpayWebhook,
} = require("../controllers/paymentController");

// Preserve the raw request body for signature verification
router.post(
    "/",
    express.raw({ type: "application/json" }),
    handleRazorpayWebhook
);

module.exports = router;