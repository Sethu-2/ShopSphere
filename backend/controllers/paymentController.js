const Order = require("../models/Order");
const razorpay = require("../config/razorpay");
const mongoose = require("mongoose");
const crypto = require("crypto");

// Create Razorpay payment order
const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body;

    // Validate order ID
    if (!mongoose.Types.ObjectId.isValid(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    // Find order belonging to the logged-in user
    const order = await Order.findOne({
      _id: orderId,
      user: req.user.userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Only online orders can use Razorpay
    if (order.paymentMethod !== "ONLINE") {
      return res.status(400).json({
        message: "This order does not support online payment",
      });
    }

    // Prevent payment for already paid orders
    if (order.isPaid || order.paymentStatus === "PAID") {
      return res.status(400).json({
        message: "Order has already been paid",
      });
    }

    // Prevent payment for cancelled orders
    if (order.orderStatus === "CANCELLED") {
      return res.status(400).json({
        message: "Cannot pay for a cancelled order",
      });
    }

    // Convert INR into paise
    const amount = Math.round(order.totalPrice * 100);

    if (!Number.isSafeInteger(amount) || amount < 100) {
      return res.status(400).json({
        message: "Invalid payment amount. Minimum payment is ₹1",
      });
    }

    // Create Razorpay order
    const razorpayOrder = await razorpay.orders.create({
      amount,
      currency: "INR",
      receipt: `shopsphere_${order._id}`,
      notes: {
        shopSphereOrderId: order._id.toString(),
        customerId: order.user.toString(),
      },
    });

    // Save Razorpay order ID in MongoDB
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
    console.error("Razorpay order creation failed:", error.message);

    return res.status(500).json({
      message: "Failed to create payment order",
    });
  }
};



// Verify Razorpay payment signature and payment details
const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body;

    // Validate required fields
    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        message: "Missing payment verification details",
      });
    }

    // Validate signature format (SHA256 hex digest = 64 characters)
    if (!/^[a-f0-9]{64}$/i.test(razorpay_signature)) {
      return res.status(400).json({
        message: "Invalid payment signature format",
      });
    }

    // Find the ShopSphere order belonging to the logged-in user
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

    // Recreate the signature using our secret key
    const body = `${razorpay_order_id}|${razorpay_payment_id}`;

    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest("hex");

    // Compare signatures safely
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpay_signature, "hex");

    const isAuthentic =
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

    if (!isAuthentic) {
      return res.status(400).json({
        message: "Invalid payment signature",
      });
    }

    // Fetch the actual payment details from Razorpay
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    // Confirm that this payment belongs to the expected Razorpay order
    if (payment.order_id !== razorpay_order_id) {
      return res.status(400).json({
        message: "Payment does not belong to this order",
      });
    }

    // Verify amount and currency against our ShopSphere order
    const expectedAmount = Math.round(order.totalPrice * 100);

    if (
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      return res.status(400).json({
        message: "Payment amount or currency mismatch",
      });
    }

    // Only mark the order paid after Razorpay confirms capture
    if (payment.status !== "captured") {
      return res.status(400).json({
        message: "Payment has not been captured",
        paymentStatus: payment.status,
      });
    }

    // Allow safe retries if this exact payment was already recorded
    if (order.isPaid || order.paymentStatus === "PAID") {
      if (order.razorpayPaymentId === razorpay_payment_id) {
        return res.status(200).json({
          message: "Payment was already verified",
          orderId: order._id,
          paymentStatus: order.paymentStatus,
          isPaid: order.isPaid,
          paidAt: order.paidAt,
        });
      }

      return res.status(409).json({
        message: "A different payment has already been recorded for this order",
      });
    }

    // Save the verified payment against the ShopSphere order
    order.razorpayPaymentId = razorpay_payment_id;
    order.paymentStatus = "PAID";
    order.isPaid = true;
    order.paidAt = new Date();

    await order.save();

    return res.status(200).json({
      message: "Payment verified successfully",
      orderId: order._id,
      paymentStatus: order.paymentStatus,
      isPaid: order.isPaid,
      paidAt: order.paidAt,
    });
  } catch (error) {
    console.error("Payment verification failed:", error.message);

    return res.status(500).json({
      message: "Failed to verify payment",
    });
  }
};



const handlePaymentFailure = async (req, res) => {
  try {
    const { razorpay_order_id } = req.body;

    // Validate Razorpay order ID
    if (!razorpay_order_id) {
      return res.status(400).json({
        message: "Razorpay order ID is required",
      });
    }

    // Find the order belonging to the logged-in user
    const order = await Order.findOne({
      razorpayOrderId: razorpay_order_id,
      user: req.user.userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Only online orders support Razorpay
    if (order.paymentMethod !== "ONLINE") {
      return res.status(400).json({
        message: "This order does not support online payment",
      });
    }

    // Never overwrite a successful payment
    if (order.isPaid || order.paymentStatus === "PAID") {
      return res.status(400).json({
        message: "This order has already been paid",
      });
    }

    // Record the reported payment failure
    order.paymentStatus = "FAILED";
    await order.save();

    return res.status(200).json({
      message: "Payment failure recorded",
      orderId: order._id,
      paymentStatus: order.paymentStatus,
    });
  } catch (error) {
    console.error("Payment failure handling error:", error.message);

    return res.status(500).json({
      message: "Failed to record payment failure",
    });
  }
};



const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSignature = req.headers["x-razorpay-signature"];

    // Validate webhook signature header
    if (!webhookSignature || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({
        message: "Invalid webhook request",
      });
    }

    // Generate expected webhook signature
    const expectedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(req.body)
      .digest("hex");

    // Compare signatures safely
    const expectedBuffer = Buffer.from(expectedSignature, "hex");
    const receivedBuffer = Buffer.from(webhookSignature, "hex");

    const isAuthentic =
      /^[a-f0-9]{64}$/i.test(webhookSignature) &&
      expectedBuffer.length === receivedBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, receivedBuffer);

    if (!isAuthentic) {
      return res.status(400).json({
        message: "Invalid webhook signature",
      });
    }

    // Parse the verified raw JSON body
    const event = JSON.parse(req.body.toString("utf8"));

    const payment = event.payload?.payment?.entity;

    // Handle supported Razorpay events
    if (
      event.event !== "payment.captured" &&
      event.event !== "payment.failed"
    ) {
      return res.status(200).json({
        message: "Event received but not processed",
      });
    }

    if (!payment || !payment.order_id) {
      return res.status(400).json({
        message: "Invalid payment event payload",
      });
    }

    // Find corresponding ShopSphere order
    const order = await Order.findOne({
      razorpayOrderId: payment.order_id,
    });

    if (!order) {
      console.error("ShopSphere order not found:", payment.order_id);

      return res.status(404).json({
        message: "ShopSphere order not found",
      });
    }

    // Verify amount and currency
    const expectedAmount = Math.round(order.totalPrice * 100);

    if (
      payment.amount !== expectedAmount ||
      payment.currency !== "INR"
    ) {
      console.error("Webhook payment amount mismatch:", payment.order_id);

      return res.status(400).json({
        message: "Payment amount or currency mismatch",
      });
    }

    // Handle successful payment capture
    if (event.event === "payment.captured") {
      if (
        order.isPaid &&
        order.razorpayPaymentId === payment.id
      ) {
        return res.status(200).json({
          message: "Payment event already processed",
        });
      }

      if (order.isPaid) {
        console.error("Different payment captured for an already-paid order");

        return res.status(409).json({
          message: "Another payment is already recorded for this order",
        });
      }

      order.razorpayPaymentId = payment.id;
      order.paymentStatus = "PAID";
      order.isPaid = true;
      order.paidAt = new Date();

      await order.save();
    }

    // Handle failed payment
    if (event.event === "payment.failed") {
      // Never overwrite a successful payment
      if (!order.isPaid && order.paymentStatus !== "PAID") {
        order.paymentStatus = "FAILED";
        await order.save();
      }
    }

    return res.status(200).json({
      message: "Webhook processed successfully",
    });

  } catch (error) {
    console.error("Razorpay webhook error:", error.message);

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