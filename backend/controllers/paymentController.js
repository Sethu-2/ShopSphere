const {
  PaymentServiceError,
  createPaymentOrder: createPaymentOrderService,
  verifyPayment: verifyPaymentService,
  handlePaymentFailure: handlePaymentFailureService,
} = require("../services/paymentService");
const {
  WebhookServiceError,
  processWebhook,
} = require("../services/webhookService");

const CAPTURE_ERRORS = {
  ORDER_NOT_FOUND: [404, "Order not found"],
  DIFFERENT_PAYMENT_RECORDED: [
    409,
    "A different payment has already been recorded for this order",
  ],
  ONLINE_PAYMENT_REQUIRED: [400, "This order does not support online payment"],
  CANCELLED_ORDER_INVENTORY_NOT_RELEASED: [
    409,
    "Payment was captured for a cancelled order, but its inventory state is inconsistent. Admin reconciliation is required",
  ],
  INVENTORY_NOT_RESERVED: [
    409,
    "Payment was captured but inventory is not reserved. Manual refund review is required",
  ],
  RESERVATION_EXPIRED: [
    409,
    "Payment was captured after the reservation expired. Manual refund review is required",
  ],
};

const sendCaptureError = (res, error) => {
  const match = CAPTURE_ERRORS[error.message];
  if (!match) return false;
  res.status(match[0]).json({ message: match[1] });
  return true;
};

const createPaymentOrder = async (req, res) => {
  try {
    const result = await createPaymentOrderService({
      orderId: req.body?.orderId,
      userId: req.user.userId,
    });

    return res.status(201).json({
      message: "Payment order created successfully",
      ...result,
    });
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Razorpay order creation failed:", error);
    return res.status(500).json({ message: "Failed to create payment order" });
  }
};

const verifyPayment = async (req, res) => {
  try {
    const result = await verifyPaymentService({
      ...(req.body || {}),
      userId: req.user.userId,
    });
    return res.status(200).json(result);
  } catch (error) {
    if (sendCaptureError(res, error)) return;
    if (error instanceof PaymentServiceError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Payment verification failed:", error);
    return res.status(500).json({ message: "Failed to verify payment" });
  }
};

const handlePaymentFailure = async (req, res) => {
  try {
    const result = await handlePaymentFailureService({
      razorpay_order_id: req.body?.razorpay_order_id,
      userId: req.user.userId,
    });
    return res.status(200).json({
      message:
        "Payment failure recorded; inventory remains reserved until expiry or cancellation",
      ...result,
    });
  } catch (error) {
    if (error instanceof PaymentServiceError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("Payment failure handling error:", error);
    return res.status(500).json({ message: "Failed to record payment failure" });
  }
};

const handleRazorpayWebhook = async (req, res) => {
  try {
    const result = await processWebhook({
      rawBody: req.body,
      signature: req.headers["x-razorpay-signature"],
      eventId: req.headers["x-razorpay-event-id"],
    });
    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof WebhookServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
        ...error.details,
      });
    }

    if (sendCaptureError(res, error)) return;
    console.error("Razorpay webhook error:", error);
    return res.status(500).json({ message: "Webhook processing failed" });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  handlePaymentFailure,
  handleRazorpayWebhook,
};
