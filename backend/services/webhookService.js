const crypto = require("crypto");

const {
  PaymentServiceError,
  processPaymentWebhook,
} = require("./paymentService");
const {
  RefundServiceError,
  processRefundWebhook,
} = require("./refundService");

class WebhookServiceError extends Error {
  constructor(message, statusCode = 500, details = {}) {
    super(message);
    this.name = "WebhookServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

const SUPPORTED_PAYMENT_EVENTS = ["payment.captured", "payment.failed"];
const SUPPORTED_REFUND_EVENTS = [
  "refund.created",
  "refund.processed",
  "refund.failed",
  "refund.reversed",
];

const verifySignature = (rawBody, signature) => {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret) {
    throw new WebhookServiceError("Razorpay webhook secret is not configured", 500);
  }

  if (!Buffer.isBuffer(rawBody) || !signature) {
    throw new WebhookServiceError("Invalid webhook request", 400);
  }

  if (typeof signature !== "string" || !/^[a-f0-9]{64}$/i.test(signature)) {
    throw new WebhookServiceError("Invalid webhook signature format", 400);
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(rawBody)
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  const receivedBuffer = Buffer.from(signature, "hex");

  const authentic =
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

  if (!authentic) {
    throw new WebhookServiceError("Invalid webhook signature", 400);
  }
};

const processWebhook = async ({ rawBody, signature, eventId }) => {
  verifySignature(rawBody, signature);

  let event;
  try {
    event = JSON.parse(rawBody.toString("utf8"));
  } catch (error) {
    throw new WebhookServiceError("Invalid webhook JSON payload", 400);
  }

  if (!event || typeof event.event !== "string") {
    throw new WebhookServiceError("Invalid webhook event", 400);
  }

  const supported = [
    ...SUPPORTED_PAYMENT_EVENTS,
    ...SUPPORTED_REFUND_EVENTS,
  ];

  if (!supported.includes(event.event)) {
    return {
      ignored: true,
      message: "Event received but not processed",
      event: event.event,
    };
  }

  if (
    typeof eventId !== "string" ||
    eventId.trim().length === 0 ||
    eventId.length > 255
  ) {
    throw new WebhookServiceError("Missing or invalid Razorpay event ID", 400);
  }

  try {
    if (SUPPORTED_REFUND_EVENTS.includes(event.event)) {
      const result = await processRefundWebhook(event, eventId);
      return {
        message: result.duplicate
          ? "Duplicate refund event ignored"
          : result.unmatched
            ? "Refund event received; reconciliation required"
            : result.ignored
              ? "Refund event ignored"
              : "Refund event processed successfully",
        ...result,
      };
    }

    const result = await processPaymentWebhook({ event, eventId });
    return {
      message: result.duplicate
        ? "Duplicate payment event ignored"
        : result.ignored
          ? "Payment event ignored"
          : result.refundRequired
            ? "Late payment capture recorded; admin refund required"
            : "Payment event processed successfully",
      ...result,
    };
  } catch (error) {
    if (
      error instanceof PaymentServiceError ||
      error instanceof RefundServiceError
    ) {
      throw new WebhookServiceError(error.message, error.statusCode, error.details);
    }
    throw error;
  }
};

module.exports = {
  WebhookServiceError,
  processWebhook,
};
