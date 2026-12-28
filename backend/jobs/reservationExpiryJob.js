
const mongoose = require("mongoose");
const Order = require("../models/Order");

const {
  releaseInventory,
} = require("../utils/inventoryUtils");

// Release one expired order's reserved inventory
const expireReservation = async (orderId) => {
  const session = await mongoose.startSession();

  let didExpire = false;

  try {
    await session.withTransaction(async () => {
      didExpire = false;

      // Find an unpaid order whose reservation has expired
      const order = await Order.findOne({
        _id: orderId,
        inventoryStatus: "RESERVED",
        reservationExpiresAt: { $lte: new Date() },
        isPaid: { $ne: true },
        paymentStatus: { $ne: "PAID" },
        orderStatus: { $ne: "CANCELLED" },
      }).session(session);

      // Another process may have already handled this order
      if (!order) return;

      // Release the temporarily reserved products
      await releaseInventory(order.orderItems, session);

      // Update the order's inventory lifecycle
      order.inventoryStatus = "EXPIRED";
      order.inventoryReleasedAt = new Date();

      // Capture the current status before automatic cancellation
      const previousStatus = order.orderStatus;

      // Expired unpaid orders cannot proceed
      order.orderStatus = "CANCELLED";

      // Record automatic cancellation
      order.statusHistory.push({
        previousStatus,
        status: "CANCELLED",
        updatedBy: null,
        role: "SYSTEM",
        note: "Order automatically cancelled because inventory reservation expired",
        changedAt: new Date(),
      });

      await order.save({ session });

      didExpire = true;
    });

    return didExpire;
  } finally {
    await session.endSession();
  }
};


// Find and process all expired reservations
const processExpiredReservations = async () => {
  const expiredOrders = await Order.find({
    inventoryStatus: "RESERVED",
    reservationExpiresAt: { $lte: new Date() },
    isPaid: { $ne: true },
    paymentStatus: { $ne: "PAID" },
    orderStatus: { $ne: "CANCELLED" },
  })
    .select("_id")
    .limit(100)
    .lean();

  let expiredCount = 0;

  for (const order of expiredOrders) {
    try {
      const expired = await expireReservation(order._id);

      if (expired) {
        expiredCount++;
        console.log(
          `Reservation expired for order: ${order._id}`
        );
      }
    } catch (error) {
      console.error(
        `Failed to expire order ${order._id}:`,
        error.message
      );
    }
  }

  if (expiredCount > 0) {
    console.log(
      `Inventory expiry job completed. Expired orders: ${expiredCount}`
    );
  }

  return expiredCount;
};


// Run the job automatically
const startReservationExpiryJob = () => {
  console.log("Reservation expiry job started");

  // Run once immediately when the server starts
  processExpiredReservations().catch((error) => {
    console.error("Initial expiry job failed:", error);
  });

  // Check for expired reservations every 60 seconds
  const interval = setInterval(async () => {
    try {
      await processExpiredReservations();
    } catch (error) {
      console.error("Reservation expiry job failed:", error);
    }
  }, 60 * 1000);

  return interval;
};

module.exports = {
  processExpiredReservations,
  startReservationExpiryJob,
};
