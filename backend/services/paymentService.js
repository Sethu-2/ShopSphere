
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const razorpay = require("../config/razorpay");
const { commitInventory } = require("../utils/inventoryUtils");

class PaymentServiceError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = "PaymentServiceError";
    this.statusCode = statusCode;
  }
}

const fail = (message, statusCode) => {
  throw new PaymentServiceError(message, statusCode);
};

// Shared transactional handler used by payment verification
// and the payment.captured webhook.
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

      // Same capture can arrive through verification and webhook.
      if (
        order.isPaid ||
        ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(
          order.paymentStatus
        )
      ) {
        if (
          order.razorpayPaymentId === paymentId &&
          (
            order.inventoryStatus === "COMMITTED" ||
            (
              order.orderStatus === "CANCELLED" &&
              order.inventoryStatus === "RELEASED"
            )
          )
        ) {
          result = {
            order,
            alreadyProcessed: true,
            lateCapture:
              order.orderStatus === "CANCELLED" &&
              !(
                order.paymentStatus === "REFUNDED" &&
                order.refundStatus === "REFUNDED"
              ),
          };
          return;
        }

        throw new Error("DIFFERENT_PAYMENT_RECORDED");
      }

      // A cancellation may finish while Razorpay is capturing payment.
      // Record the late capture but never recommit released inventory.
      if (order.orderStatus === "CANCELLED") {
        if (order.inventoryStatus !== "RELEASED") {
          throw new Error(
            "CANCELLED_ORDER_INVENTORY_NOT_RELEASED"
          );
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

// Create a Razorpay order for an existing ShopSphere order.
const createPaymentOrder = async ({ orderId, userId }) => {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    fail("Invalid order ID", 400);
  }

  const order = await Order.findOne({
    _id: orderId,
    user: userId,
  });

  if (!order) fail("Order not found", 404);

  if (order.paymentMethod !== "ONLINE") {
    fail("This order does not support online payment", 400);
  }

  if (order.isPaid || order.paymentStatus === "PAID") {
    fail("Order has already been paid", 400);
  }

  if (order.orderStatus === "CANCELLED") {
    fail("Cannot pay for a cancelled order", 400);
  }

  if (order.inventoryStatus !== "RESERVED") {
    fail("Order inventory is not reserved", 409);
  }

  if (
    order.reservationExpiresAt &&
    order.reservationExpiresAt <= new Date()
  ) {
    fail("Inventory reservation has expired", 409);
  }

  const amount = Math.round(order.totalPrice * 100);

  if (!Number.isSafeInteger(amount) || amount < 100) {
    fail("Invalid payment amount. Minimum payment is ₹1", 400);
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

  return {
    shopSphereOrderId: order._id,
    razorpayOrderId: razorpayOrder.id,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency,
    keyId: process.env.RAZORPAY_KEY_ID,
  };
};

// Verify the signature and fetch the payment directly from Razorpay.
const verifyPayment = async ({
  razorpay_order_id,
  razorpay_payment_id,
  razorpay_signature,
  userId,
}) => {
  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature
  ) {
    fail("Missing payment verification details", 400);
  }

  if (!/^[a-f0-9]{64}$/i.test(razorpay_signature)) {
    fail("Invalid payment signature format", 400);
  }

  const order = await Order.findOne({
    razorpayOrderId: razorpay_order_id,
    user: userId,
  });

  if (!order) fail("Order not found", 404);

  if (order.paymentMethod !== "ONLINE") {
    fail("This order does not support online payment", 400);
  }

  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest("hex");

  const expectedBuffer = Buffer.from(expectedSignature, "hex");
  const receivedBuffer = Buffer.from(razorpay_signature, "hex");

  const authentic =
    expectedBuffer.length === receivedBuffer.length &&
    crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

  if (!authentic) {
    fail("Invalid payment signature", 400);
  }

  const payment = await razorpay.payments.fetch(
    razorpay_payment_id
  );

  if (payment.order_id !== razorpay_order_id) {
    fail("Payment does not belong to this order", 400);
  }

  const expectedAmount = Math.round(order.totalPrice * 100);

  if (
    payment.amount !== expectedAmount ||
    payment.currency !== "INR"
  ) {
    fail("Payment amount or currency mismatch", 400);
  }

  if (payment.status !== "captured") {
    fail("Payment has not been captured", 400);
  }

  const result = await commitCapturedPayment({
    orderId: order._id,
    razorpayOrderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
  });

  return {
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
  };
};

// Record a failed attempt while retaining the reservation for retry.
const handlePaymentFailure = async ({ razorpay_order_id, userId }) => {
  if (!razorpay_order_id) {
    fail("Razorpay order ID is required", 400);
  }

  const order = await Order.findOne({
    razorpayOrderId: razorpay_order_id,
    user: userId,
  });

  if (!order) fail("Order not found", 404);

  if (order.paymentMethod !== "ONLINE") {
    fail("This order does not support online payment", 400);
  }

  if (order.isPaid || order.paymentStatus === "PAID") {
    fail("This order has already been paid", 400);
  }

  if (
    order.orderStatus === "CANCELLED" ||
    order.inventoryStatus !== "RESERVED"
  ) {
    fail("This order is no longer payable", 409);
  }

  // Keep the reservation until expiry or cancellation.
  order.paymentStatus = "FAILED";
  await order.save();

  return {
    orderId: order._id,
    paymentStatus: order.paymentStatus,
    inventoryStatus: order.inventoryStatus,
    reservationExpiresAt: order.reservationExpiresAt,
  };
};

// Process verified payment webhook events. Signature verification belongs to
// webhookService; this service owns payment/order state transitions.
const processPaymentWebhook = async ({ event, eventId }) => {
  const payment = event.payload?.payment?.entity;
  if (!payment?.id || !payment?.order_id) {
    fail("Invalid payment webhook payload", 400);
  }

  const order = await Order.findOne({ razorpayOrderId: payment.order_id });
  if (!order) fail("ShopSphere order not found", 404);

  if (order.processedWebhookEvents.includes(eventId)) {
    return { duplicate: true, orderId: order._id };
  }

  const expectedAmount = Math.round(order.totalPrice * 100);
  if (payment.amount !== expectedAmount || payment.currency !== "INR") {
    fail("Payment amount or currency mismatch", 400);
  }

  if (event.event === "payment.captured") {
    if (payment.status && payment.status !== "captured") {
      fail("Payment capture event has an unexpected provider status", 400);
    }

    const result = await commitCapturedPayment({
      orderId: order._id,
      razorpayOrderId: payment.order_id,
      paymentId: payment.id,
    });

    await Order.updateOne(
      { _id: order._id },
      { $addToSet: { processedWebhookEvents: eventId } }
    );

    return {
      processed: true,
      event: event.event,
      orderId: result.order._id,
      paymentStatus: result.order.paymentStatus,
      inventoryStatus: result.order.inventoryStatus,
      refundRequired: result.lateCapture,
      alreadyProcessed: result.alreadyProcessed,
    };
  }

  if (event.event === "payment.failed") {
    const result = await Order.updateOne(
      {
        _id: order._id,
        processedWebhookEvents: { $ne: eventId },
        isPaid: { $ne: true },
        orderStatus: { $ne: "CANCELLED" },
      },
      {
        $set: { paymentStatus: "FAILED" },
        $addToSet: { processedWebhookEvents: eventId },
      }
    );

    if (result.modifiedCount === 0) {
      const latest = await Order.findById(order._id);
      if (latest?.processedWebhookEvents.includes(eventId)) {
        return { duplicate: true, orderId: order._id };
      }

      // A failure event arriving after capture/cancellation is acknowledged,
      // but must never roll back the authoritative order state.
      await Order.updateOne(
        { _id: order._id },
        { $addToSet: { processedWebhookEvents: eventId } }
      );
      return { ignored: true, orderId: order._id, reason: "ORDER_ALREADY_FINALIZED" };
    }

    return {
      processed: true,
      event: event.event,
      orderId: order._id,
      paymentStatus: "FAILED",
    };
  }

  return { ignored: true, reason: "UNSUPPORTED_PAYMENT_EVENT" };
};

module.exports = {
  PaymentServiceError,
  createPaymentOrder,
  verifyPayment,
  handlePaymentFailure,
  commitCapturedPayment,
  processPaymentWebhook,
};
