const Order = require("../models/Order");
const razorpay = require("../config/razorpay");
const mongoose = require("mongoose");
const crypto = require("crypto");

const {
  commitInventory,
} = require("../utils/inventoryUtils");
const {
  handleRefundWebhook,
} = require("./refundController");

// Shared transactional handler for payment verification and webhooks
const commitCapturedPayment = async ({
  orderId,
  razorpayOrderId,
  paymentId,
}) => {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const order = await Order.findOne({
        _id: orderId,
        razorpayOrderId,
      }).session(session);

      if (!order) throw new Error("ORDER_NOT_FOUND");

      if (order.paymentMethod !== "ONLINE") {
        throw new Error("ONLINE_PAYMENT_REQUIRED");
      }

      // Safe retry: the same capture may be delivered by both verification
      // and webhook, including after a cancelled order was paid late.
      if (order.isPaid || ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)) {
        if (
          order.razorpayPaymentId === paymentId &&
          (order.inventoryStatus === "COMMITTED" ||
            (order.orderStatus === "CANCELLED" &&
              order.inventoryStatus === "RELEASED"))
        ) {
          result = {
            order,
            alreadyProcessed: true,
            lateCapture:
              order.orderStatus === "CANCELLED" &&
              !(order.paymentStatus === "REFUNDED" &&
                order.refundStatus === "REFUNDED"),
          };
          return;
        }

        throw new Error("DIFFERENT_PAYMENT_RECORDED");
      }

      // Cancellation may win the race while Razorpay is completing payment.
      // Record the captured payment so the existing admin refund workflow can
      // refund it, but never recommit or restore inventory for a cancelled order.
      if (order.orderStatus === "CANCELLED") {
        if (order.inventoryStatus !== "RELEASED") {
          throw new Error("CANCELLED_ORDER_INVENTORY_NOT_RELEASED");
        }

        order.razorpayPaymentId = paymentId;
        order.paymentStatus = "PAID";
        order.isPaid = true;
        order.paidAt = new Date();

        await order.save({ session });

        result = {
          order,
          alreadyProcessed: false,
          lateCapture: true,
        };
        return;
      }

      if (order.inventoryStatus !== "RESERVED") {
        throw new Error("INVENTORY_NOT_RESERVED");
      }

      if (
        order.reservationExpiresAt &&
        order.reservationExpiresAt <= new Date()
      ) {
        throw new Error("RESERVATION_EXPIRED");
      }

      // Permanently deduct reserved inventory only for an active order.
      await commitInventory(order.orderItems, session);

      order.razorpayPaymentId = paymentId;
      order.paymentStatus = "PAID";
      order.isPaid = true;
      order.paidAt = new Date();

      order.inventoryStatus = "COMMITTED";
      order.inventoryCommittedAt = new Date();

      await order.save({ session });

      result = {
        order,
        alreadyProcessed: false,
        lateCapture: false,
      };
    });

    return result;
  } finally {
    await session.endSession();
  }
};

// Handle known payment commitment errors
const sendCaptureError = (res, error) => {
  const responses = {
    ORDER_NOT_FOUND: [
      404,
      "Order not found",
    ],

    DIFFERENT_PAYMENT_RECORDED: [
      409,
      "A different payment has already been recorded for this order",
    ],

    ONLINE_PAYMENT_REQUIRED: [
      400,
      "This order does not support online payment",
    ],

    ORDER_CANCELLED: [
      409,
      "Payment was captured but the order is cancelled. Manual refund review is required",
    ],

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

  const match = responses[error.message];

  if (!match) return false;

  res.status(match[0]).json({
    message: match[1],
  });

  return true;
};

// Create Razorpay payment order
const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const order = await Order.findOne({
      _id: orderId,
      user: req.user.userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (order.paymentMethod !== "ONLINE") {
      return res.status(400).json({
        message: "This order does not support online payment",
      });
    }

    if (order.isPaid || order.paymentStatus === "PAID") {
      return res.status(400).json({
        message: "Order has already been paid",
      });
    }

    if (order.orderStatus === "CANCELLED") {
      return res.status(400).json({
        message: "Cannot pay for a cancelled order",
      });
    }

    if (order.inventoryStatus !== "RESERVED") {
      return res.status(409).json({
        message: "Order inventory is not reserved",
      });
    }

    if (
      order.reservationExpiresAt &&
      order.reservationExpiresAt <= new Date()
    ) {
      return res.status(409).json({
        message: "Inventory reservation has expired",
      });
    }

    const amount = Math.round(order.totalPrice * 100);

    if (!Number.isSafeInteger(amount) || amount < 100) {
      return res.status(400).json({
        message: "Invalid payment amount. Minimum payment is ₹1",
      });
    }

    const razorpayOrder = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `shopsphere_${order._id}`,
      notes: {
        shopSphereOrderId: order._id.toString(),
        customerId: order.user.toString(),
      },
    });

    order.razorpayOrderId = razorpayOrder.id;
    await order.save();

    return res.status(201).json({
      message: "Payment order created successfully",
      shopSphereOrderId: order._id,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error(
      "Razorpay order creation failed:",
      error
    );

    return res.status(500).json({
      message: "Failed to create payment order",
    });
  }
};

// Verify Razorpay payment signature and details
const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Missing payment verification details",
      });
    }

    if (!/^[a-f0-9]{64}$/i.test(razorpay_signature)) {
      return res.status(400).json({
        message: "Invalid payment signature format",
      });
    }

    const order = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: req.user.userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (order.paymentMethod !== "ONLINE") {
      return res.status(400).json({
        message: "This order does not support online payment",
      });
    }

    // Recreate Razorpay signature
    const expectedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const expectedBuffer = Buffer.from(
      expectedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      razorpay_signature,
      "hex"
    );

    const authentic =
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
      );

    if (!authentic) {
      return res.status(400).json({
        message: "Invalid payment signature",
      });
    }

    // Fetch actual payment details from Razorpay
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (payment.order_id !== razorpay_order_id) {
      return res.status(400).json({
        message: "Payment does not belong to this order",
      });
    }

    const expectedAmount = Math.round(
      order.totalPrice * 100
    );

    if (
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        message: "Payment amount or currency mismatch",
      });
    }

    if (payment.status !== "captured") {
      return res.status(400).json({
        message: "Payment has not been captured",
        paymentStatus: payment.status,
      });
    }

    // Atomically commit inventory and mark payment as paid
    const result = await commitCapturedPayment({
      orderId: order._id,
      razorpayOrderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
    });

    return res.status(200).json({
      message: result.lateCapture
        ? "Payment was captured after cancellation. Inventory was not committed; an admin refund is required."
        : result.alreadyProcessed
          ? "Payment was already verified"
          : "Payment verified successfully",

      orderId: result.order._id,
      orderStatus: result.order.orderStatus,
      paymentStatus: result.order.paymentStatus,
      inventoryStatus: result.order.inventoryStatus,
      isPaid: result.order.isPaid,
      paidAt: result.order.paidAt,
      refundRequired: result.lateCapture,
    });

  } catch (error) {
    if (sendCaptureError(res, error)) return;

    console.error(
      "Payment verification failed:",
      error
    );

    return res.status(500).json({
      message: "Failed to verify payment",
    });
  }
};

// Handle payment failure
const handlePaymentFailure = async (req, res) => {
  try {
    const { razorpay_order_id } = req.body || {};

    if (!razorpay_order_id) {
      return res.status(400).json({
        message: "Razorpay order ID is required",
      });
    }

    const order = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: req.user.userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (order.paymentMethod !== "ONLINE") {
      return res.status(400).json({
        message: "This order does not support online payment",
      });
    }

    if (order.isPaid || order.paymentStatus === "PAID") {
      return res.status(400).json({
        message: "This order has already been paid",
      });
    }

    if (
      order.orderStatus === "CANCELLED" ||
      order.inventoryStatus !== "RESERVED"
    ) {
      return res.status(409).json({
        message: "This order is no longer payable",
      });
    }

    // Keep reservation for retry until expiry or cancellation
    order.paymentStatus = "FAILED";
    await order.save();

    return res.status(200).json({
      message: "Payment failure recorded; inventory remains reserved until expiry or cancellation",
      orderId: order._id,
      paymentStatus: order.paymentStatus,
      inventoryStatus: order.inventoryStatus,
      reservationExpiresAt: order.reservationExpiresAt,
    });

  } catch (error) {
    console.error(
      "Payment failure handling error:",
      error
    );

    return res.status(500).json({
      message: "Failed to record payment failure",
    });
  }
};


const processRefundWebhook = async (event, eventId) => {
  const refund = event.payload?.refund?.entity;

  if (
    !refund?.id ||
    !refund?.payment_id ||
    !["created", "pending", "processed", "failed"].includes(
      refund.status
    )
  ) {
    throw new Error("INVALID_REFUND_WEBHOOK_PAYLOAD");
  }

  const statusMap = {
    created: "CREATED",
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
  };

  const newStatus = statusMap[refund.status];

  // Find the ShopSphere order using its Razorpay payment ID
  const order = await Order.findOne({
    razorpayPaymentId: refund.payment_id,
    "refunds.razorpayRefundId": refund.id,
  });

  if (!order) {
    console.error(
      "Refund webhook: matching ShopSphere refund not found",
      refund.id
    );

    // Acknowledge unmatched events to avoid endless retries.
    // Reconcile manually if this is an unexpected refund.
    return { unmatched: true };
  }

  // Reject duplicate event deliveries atomically.
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      processedWebhookEvents: { $ne: eventId },
      refunds: {
  $elemMatch: {
    razorpayRefundId: refund.id,
    status: { $in: ["CREATED", "PENDING"] },
  },
},
    },
    {
      $set: {
        "refunds.$[item].status": newStatus,
        "refunds.$[item].failureReason":
          newStatus === "FAILED"
            ? "Razorpay reported refund failure"
            : null,
        "refunds.$[item].processedAt":
          newStatus === "PROCESSED" ? new Date() : null,
      },
      $addToSet: {
        processedWebhookEvents: eventId,
      },
    },
    {
      arrayFilters: [
  {
    "item.razorpayRefundId": refund.id,
    "item.status": { $in: ["CREATED", "PENDING"] },
  },
],
      returnDocument: "after",
    }
  );

  if (!updatedOrder) {
    const latestOrder = await Order.findById(order._id);

    if (latestOrder?.processedWebhookEvents.includes(eventId)) {
      return { duplicate: true };
    }

    const existingRefund = latestOrder?.refunds.find(
  (item) => item.razorpayRefundId === refund.id
);

if (
  existingRefund &&
  ["PROCESSED", "FAILED", "REVERSED"].includes(
    existingRefund.status
  )
) {
  await Order.updateOne(
    { _id: order._id },
    { $addToSet: { processedWebhookEvents: eventId } }
  );

  return { ignored: true, status: existingRefund.status };
}



    throw new Error("REFUND_WEBHOOK_UPDATE_FAILED");
  }

  // Calculate processed and pending refund totals from saved records.
  // Use a pipeline update to keep the summary consistent.
  const processedTotal = {
    $sum: {
      $map: {
        input: {
          $filter: {
            input: { $ifNull: ["$refunds", []] },
            as: "item",
            cond: { $eq: ["$$item.status", "PROCESSED"] },
          },
        },
        as: "item",
        in: "$$item.amount",
      },
    },
  };

  const pendingTotal = {
    $sum: {
      $map: {
        input: {
          $filter: {
            input: { $ifNull: ["$refunds", []] },
            as: "item",
            cond: {
              $in: ["$$item.status", ["CREATED", "PENDING"]],
            },
          },
        },
        as: "item",
        in: "$$item.amount",
      },
    },
  };

  await Order.updateOne(
    { _id: order._id },
    [
      {
        $set: {
          refundedAmount: processedTotal,

          refundStatus: {
            $switch: {
              branches: [
                {
                  case: { $gt: [pendingTotal, 0] },
                  then: "PENDING",
                },
                {
                  case: {
                    $gte: [processedTotal, "$totalPrice"],
                  },
                  then: "REFUNDED",
                },
                {
                  case: { $gt: [processedTotal, 0] },
                  then: "PARTIALLY_REFUNDED",
                },
              ],
              default: "NONE",
            },
          },

          paymentStatus: {
            $switch: {
              branches: [
                {
                  case: {
                    $gte: [processedTotal, "$totalPrice"],
                  },
                  then: "REFUNDED",
                },
                {
                  case: { $gt: [processedTotal, 0] },
                  then: "PARTIALLY_REFUNDED",
                },
              ],
              default: "$paymentStatus",
            },
          },
        },
      },
    ],
    { updatePipeline: true }
  );

  return {
    processed: true,
    refundId: refund.id,
    status: newStatus,
  };
};


// Handle Razorpay webhook
const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSignature =
      req.headers["x-razorpay-signature"];

    if (
      !webhookSignature ||
      !Buffer.isBuffer(req.body)
    ) {
      return res.status(400).json({
        message: "Invalid webhook request",
      });
    }

    if (!/^[a-f0-9]{64}$/i.test(webhookSignature)) {
      return res.status(400).json({
        message: "Invalid webhook signature format",
      });
    }

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_WEBHOOK_SECRET
      )
      .update(req.body)
      .digest("hex");

    const expectedBuffer = Buffer.from(
      expectedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      webhookSignature,
      "hex"
    );

    const authentic =
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
      );

    if (!authentic) {
      return res.status(400).json({
        message: "Invalid webhook signature",
      });
    }

    // Parse verified raw JSON
    const event = JSON.parse(
      req.body.toString("utf8")
    );

    // Process Razorpay refund events
if (
  [
    "refund.created",
    "refund.processed",
    "refund.failed",
  ].includes(event.event)
) {
  const eventId = req.headers["x-razorpay-event-id"];

  if (
    typeof eventId !== "string" ||
    eventId.length === 0 ||
    eventId.length > 255
  ) {
    return res.status(400).json({
      message: "Missing or invalid Razorpay event ID",
    });
  }

  const result = await processRefundWebhook(event, eventId);

  return res.status(200).json({
    message: result.duplicate
      ? "Duplicate refund event ignored"
      : result.unmatched
        ? "Refund event received; reconciliation required"
        : "Refund event processed successfully",
    ...result,
  });
}



    const supportedEvents = [
  "payment.captured",
  "payment.failed",
  "refund.created",
  "refund.processed",
  "refund.failed",
];

if (!supportedEvents.includes(event.event)) {
  return res.status(200).json({
    message: "Event received but not processed",
  });
}

// Process refund events separately.
if (event.event.startsWith("refund.")) {
  return handleRefundWebhook(event, res);
} {
      return res.status(200).json({
        message: "Event received but not processed",
      });
    }

    const payment =
      event.payload?.payment?.entity;

    if (
      !payment ||
      !payment.order_id ||
      !payment.id
    ) {
      return res.status(400).json({
        message: "Invalid payment event payload",
      });
    }

    const order = await Order.findOne({
      razorpayOrderId: payment.order_id,
    });

    if (!order) {
      console.error(
        "ShopSphere order not found:",
        payment.order_id
      );

      return res.status(404).json({
        message: "ShopSphere order not found",
      });
    }

    // Verify amount and currency
    const expectedAmount = Math.round(
      order.totalPrice * 100
    );

    if (
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        message: "Payment amount or currency mismatch",
      });
    }

    // Successful capture: commit inventory transactionally
    if (event.event === "payment.captured") {
      const result = await commitCapturedPayment({
        orderId: order._id,
        razorpayOrderId: payment.order_id,
        paymentId: payment.id,
      });

      return res.status(200).json({
        message: result.lateCapture
          ? "Late payment capture recorded for cancelled order; admin refund required"
          : result.alreadyProcessed
            ? "Payment event already processed"
            : "Payment captured and inventory committed",
        orderId: result.order._id,
        paymentStatus: result.order.paymentStatus,
        inventoryStatus: result.order.inventoryStatus,
        refundRequired: result.lateCapture,
      });
    }

    // Failed payment: keep inventory reserved for retries
    if (
      !order.isPaid &&
      order.paymentStatus !== "PAID" &&
      order.orderStatus !== "CANCELLED"
    ) {
      order.paymentStatus = "FAILED";
      await order.save();
    }

    return res.status(200).json({
      message: "Payment failure event processed",
    });

  } catch (error) {
    if (sendCaptureError(res, error)) {
      console.error(
        "Razorpay captured payment requires reconciliation:",
        error.message
      );
      return;
    }

    console.error(
      "Razorpay webhook error:",
      error
    );

    return res.status(500).json({
      message: "Webhook processing failed",
    });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  handlePaymentFailure,
  handleRazorpayWebhook,
};