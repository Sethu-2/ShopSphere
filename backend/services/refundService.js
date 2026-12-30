const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const razorpay = require("../config/razorpay");

class RefundServiceError extends Error {
  constructor(message, statusCode = 500, details = {}) {
    super(message);
    this.name = "RefundServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

const fail = (message, statusCode, details) => {
  throw new RefundServiceError(message, statusCode, details);
};

// Aggregate only completed refunds. A reversed refund no longer contributes
// to the amount returned to the customer.
const processedRefundTotal = {
  $sum: {
    $map: {
      input: {
        $filter: {
          input: { $ifNull: ["$refunds", []] },
          as: "refund",
          cond: {
            $in: ["$$refund.status", ["PROCESSED", "REVERSED"]],
          },
        },
      },
      as: "refund",
      in: {
        $cond: [
          { $eq: ["$$refund.status", "REVERSED"] },
          0,
          "$$refund.amount",
        ],
      },
    },
  },
};

const pendingRefundTotal = {
  $sum: {
    $map: {
      input: {
        $filter: {
          input: { $ifNull: ["$refunds", []] },
          as: "refund",
          cond: {
            $in: ["$$refund.status", ["CREATED", "PENDING"]],
          },
        },
      },
      as: "refund",
      in: "$$refund.amount",
    },
  },
};

const syncRefundSummary = async (orderId) => {
  const result = await Order.updateOne(
    { _id: orderId },
    [
      {
        $set: {
          refundedAmount: processedRefundTotal,
          refundStatus: {
            $switch: {
              branches: [
                { case: { $gt: [pendingRefundTotal, 0] }, then: "PENDING" },
                {
                  case: { $gte: [processedRefundTotal, "$totalPrice"] },
                  then: "REFUNDED",
                },
                { case: { $gt: [processedRefundTotal, 0] }, then: "PARTIALLY_REFUNDED" },
              ],
              default: "NONE",
            },
          },
          paymentStatus: {
            $switch: {
              branches: [
                {
                  case: { $gte: [processedRefundTotal, "$totalPrice"] },
                  then: "REFUNDED",
                },
                { case: { $gt: [processedRefundTotal, 0] }, then: "PARTIALLY_REFUNDED" },
              ],
              default: {
                $cond: [
                  { $in: ["$paymentStatus", ["REFUNDED", "PARTIALLY_REFUNDED"]] },
                  "PAID",
                  "$paymentStatus",
                ],
              },
            },
          },
        },
      },
    ],
    { updatePipeline: true }
  );

  return result;
};

const getAllowedCurrentStatuses = (nextStatus) => {
  const transitions = {
    CREATED: ["CREATED"],
    PENDING: ["CREATED", "PENDING"],
    PROCESSED: ["CREATED", "PENDING", "PROCESSED"],
    FAILED: ["CREATED", "PENDING", "FAILED"],
    REVERSED: ["PROCESSED", "REVERSED"],
  };

  if (!transitions[nextStatus]) {
    fail("Invalid refund status", 400);
  }

  return transitions[nextStatus];
};

// Update one refund record without allowing an older provider event to
// downgrade a completed/terminal refund state.
const updateRefundRecord = async (orderId, idempotencyKey, refundData) => {
  if (!refundData || typeof refundData !== "object") {
    fail("Refund update data is required", 400);
  }

  const allowedCurrentStatuses = getAllowedCurrentStatuses(refundData.status);
  const updateFields = {};

  for (const [key, value] of Object.entries(refundData)) {
    if (["idempotencyKey", "requestId", "requestedBy", "amount"].includes(key)) {
      continue;
    }
    updateFields[`refunds.$.${key}`] = value;
  }

  const result = await Order.updateOne(
    {
      _id: orderId,
      refunds: {
        $elemMatch: {
          idempotencyKey,
          status: { $in: allowedCurrentStatuses },
        },
      },
    },
    { $set: updateFields }
  );

  if (result.matchedCount === 0) {
    const existing = await Order.findOne({
      _id: orderId,
      "refunds.idempotencyKey": idempotencyKey,
    });

    if (!existing) fail("REFUND_RECORD_NOT_FOUND", 404);

    const record = existing.refunds.find(
      (refund) => refund.idempotencyKey === idempotencyKey
    );

    if (record.status !== refundData.status) {
      fail("REFUND_ALREADY_FINALIZED", 409, {
        currentStatus: record.status,
        requestedStatus: refundData.status,
      });
    }
  }

  await syncRefundSummary(orderId);
  return Order.findById(orderId);
};

const createRefund = async ({
  orderId,
  amount,
  reason,
  idempotencyKey,
  requestedBy,
}) => {
  if (!mongoose.isObjectIdOrHexString(orderId)) {
    fail("Invalid order ID", 400);
  }

  let amountInPaise = null;
  if (amount !== undefined) {
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      fail("Refund amount must be positive", 400);
    }

    amountInPaise = Math.round(amount * 100);
    if (
      !Number.isSafeInteger(amountInPaise) ||
      Math.abs(amountInPaise / 100 - amount) > 0.000001
    ) {
      fail("Refund amount can have at most two decimal places", 400);
    }
  }

  if (
    reason !== undefined &&
    (typeof reason !== "string" || reason.trim().length > 300)
  ) {
    fail("Invalid refund reason", 400);
  }

  let order = await Order.findById(orderId);
  if (!order) fail("Order not found", 404);

  if (
    order.paymentMethod !== "ONLINE" ||
    !order.isPaid ||
    !order.razorpayPaymentId ||
    !["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)
  ) {
    fail("Only captured online payments can be refunded", 400);
  }

  await syncRefundSummary(orderId);
  order = await Order.findById(orderId);

  let refundRecord = order.refunds.find(
    (refund) => refund.idempotencyKey === idempotencyKey
  );

  if (refundRecord) {
    if (
      amountInPaise !== null &&
      Math.round(refundRecord.amount * 100) !== amountInPaise
    ) {
      fail("Idempotency key was used with a different amount", 409);
    }

    if (["PENDING", "PROCESSED", "FAILED", "REVERSED"].includes(refundRecord.status)) {
      return {
        alreadyExists: true,
        conflict: ["FAILED", "REVERSED"].includes(refundRecord.status),
        order,
        refund: refundRecord,
      };
    }
  } else {
    const requestedAmount =
      amountInPaise === null
        ? Number(
            (
              order.totalPrice -
              order.refundedAmount -
              order.refunds
                .filter((item) => ["CREATED", "PENDING"].includes(item.status))
                .reduce((sum, item) => sum + item.amount, 0)
            ).toFixed(2)
          )
        : amountInPaise / 100;

    if (requestedAmount <= 0) fail("No refundable amount remains", 400);

    const reservedOrder = await Order.findOneAndUpdate(
      {
        _id: orderId,
        paymentMethod: "ONLINE",
        isPaid: true,
        paymentStatus: { $in: ["PAID", "PARTIALLY_REFUNDED"] },
        "refunds.idempotencyKey": { $ne: idempotencyKey },
        $expr: {
          $lte: [
            {
              $add: [
                { $ifNull: ["$refundedAmount", 0] },
                pendingRefundTotal,
                requestedAmount,
              ],
            },
            "$totalPrice",
          ],
        },
      },
      {
        $push: {
          refunds: {
            requestId: crypto.randomUUID(),
            idempotencyKey,
            amount: requestedAmount,
            status: "CREATED",
            reason: reason?.trim() || "Admin initiated refund",
            requestedBy,
          },
        },
      },
      { returnDocument: "after", runValidators: true }
    );

    if (!reservedOrder) {
      const concurrentOrder = await Order.findOne({
        _id: orderId,
        "refunds.idempotencyKey": idempotencyKey,
      });
      if (!concurrentOrder) {
        fail("Refund reservation failed. Refresh and try again.", 409);
      }
      order = concurrentOrder;
    } else {
      order = reservedOrder;
    }

    refundRecord = order.refunds.find(
      (refund) => refund.idempotencyKey === idempotencyKey
    );
  }

  if (!refundRecord) fail("Refund reservation could not be loaded", 500);

  const amountPaise = Math.round(refundRecord.amount * 100);
  let razorpayRefund;

  try {
    const response = await razorpay.api.rq.post(
      `/v1/payments/${order.razorpayPaymentId}/refund`,
      {
        amount: amountPaise,
        speed: "normal",
        receipt: `ss_${refundRecord.requestId}`,
        notes: {
          shopSphereOrderId: order._id.toString(),
          refundRequestId: refundRecord.requestId,
          reason: refundRecord.reason,
        },
      },
      { headers: { "X-Refund-Idempotency": idempotencyKey } }
    );
    razorpayRefund = response.data;
  } catch (error) {
    const statusCode = error.response?.status;
    const providerError = error.response?.data?.error;

    console.error("Razorpay refund error:", providerError || error.message);

    if (
      statusCode >= 400 &&
      statusCode < 500 &&
      ![408, 409, 429].includes(statusCode)
    ) {
      const latestOrder = await updateRefundRecord(orderId, idempotencyKey, {
        status: "FAILED",
        failureReason:
          providerError?.description ||
          providerError?.reason ||
          "Razorpay rejected the refund request",
      });
      const failedRefund = latestOrder.refunds.find(
        (item) => item.idempotencyKey === idempotencyKey
      );

      return {
        providerRejected: true,
        order: latestOrder,
        refund: failedRefund,
        retryAllowed: true,
      };
    }

    fail("Refund outcome is uncertain. Reconciliation required.", 503, {
      refundRequestId: refundRecord.requestId,
      retryAllowed: false,
    });
  }

  if (
    !razorpayRefund?.id ||
    razorpayRefund.payment_id !== order.razorpayPaymentId ||
    razorpayRefund.amount !== amountPaise
  ) {
    fail("Refund response requires reconciliation", 502, {
      refundRequestId: refundRecord.requestId,
    });
  }

  const statusMap = {
    created: "CREATED",
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
  };
  const status = statusMap[razorpayRefund.status];

  if (!status) {
    fail("Unknown Razorpay refund status", 502, {
      razorpayStatus: razorpayRefund.status,
      refundRequestId: refundRecord.requestId,
    });
  }

  order = await updateRefundRecord(orderId, idempotencyKey, {
    razorpayRefundId: razorpayRefund.id,
    status,
    failureReason:
      status === "FAILED" ? "Razorpay marked refund as failed" : null,
    processedAt: status === "PROCESSED" ? new Date() : null,
  });

  refundRecord = order.refunds.find(
    (refund) => refund.idempotencyKey === idempotencyKey
  );

  return {
    providerRejected: status === "FAILED",
    order,
    refund: refundRecord,
    retryAllowed: status === "FAILED",
  };
};

const reconcileRefund = async ({ orderId, refundId }) => {
  if (!mongoose.isObjectIdOrHexString(orderId) || !refundId) {
    fail("Invalid order ID or refund ID", 400);
  }

  const order = await Order.findById(orderId);
  if (!order) fail("Order not found", 404);

  const refundRecord = order.refunds.find(
    (refund) => refund.razorpayRefundId === refundId
  );
  if (!refundRecord) fail("Refund not found", 404);

  const providerRefund = await razorpay.refunds.fetch(refundId);
  if (
    providerRefund.id !== refundId ||
    providerRefund.payment_id !== order.razorpayPaymentId ||
    providerRefund.amount !== Math.round(refundRecord.amount * 100)
  ) {
    fail("Razorpay refund details do not match", 409);
  }

  const statusMap = {
    created: "CREATED",
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
  };
  const latestStatus = statusMap[providerRefund.status];
  if (!latestStatus) fail("Unknown Razorpay refund status", 409);

  if (
    ["FAILED", "REVERSED"].includes(refundRecord.status) &&
    refundRecord.status !== latestStatus
  ) {
    fail("Terminal refund state requires manual review", 409, {
      currentStatus: refundRecord.status,
      providerStatus: latestStatus,
    });
  }

  const updatedOrder = await updateRefundRecord(
    orderId,
    refundRecord.idempotencyKey,
    {
      status: latestStatus,
      failureReason:
        latestStatus === "FAILED" ? "Razorpay confirmed refund failure" : null,
      processedAt:
        latestStatus === "PROCESSED"
          ? refundRecord.processedAt || new Date()
          : null,
    }
  );

  return {
    order: updatedOrder,
    refund: updatedOrder.refunds.find((item) => item.razorpayRefundId === refundId),
  };
};

const processRefundWebhook = async (event, eventId) => {
  const refund = event.payload?.refund?.entity;
  if (!refund?.id || !refund?.payment_id) {
    fail("Invalid refund webhook payload", 400);
  }

  const statusMap = {
    created: "CREATED",
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
    reversed: "REVERSED",
  };
  const status = statusMap[refund.status];
  if (!status) return { ignored: true, reason: "UNSUPPORTED_REFUND_STATUS" };

  const order = await Order.findOne({
    razorpayPaymentId: refund.payment_id,
    "refunds.razorpayRefundId": refund.id,
  });
  if (!order) return { unmatched: true, refundId: refund.id };

  if (order.processedWebhookEvents.includes(eventId)) {
    // Also repair the denormalized totals if a previous delivery updated the
    // refund record but failed before the summary pipeline completed.
    await syncRefundSummary(order._id);
    return { duplicate: true, refundId: refund.id };
  }

  const refundRecord = order.refunds.find(
    (item) => item.razorpayRefundId === refund.id
  );
  if (!refundRecord) return { unmatched: true, refundId: refund.id };

  const allowedCurrentStatuses = getAllowedCurrentStatuses(status);
  const setFields = {
    "refunds.$[item].status": status,
    "refunds.$[item].failureReason":
      status === "FAILED"
        ? refund.error_description || refund.error_reason || "Razorpay refund failed"
        : null,
    "refunds.$[item].processedAt":
      status === "PROCESSED"
        ? refundRecord.processedAt || new Date()
        : null,
  };
  if (status === "REVERSED") {
    setFields["refunds.$[item].reversedAt"] = new Date();
  }

  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: order._id,
      processedWebhookEvents: { $ne: eventId },
      refunds: {
        $elemMatch: {
          razorpayRefundId: refund.id,
          status: { $in: allowedCurrentStatuses },
        },
      },
    },
    {
      $set: setFields,
      $addToSet: { processedWebhookEvents: eventId },
    },
    {
      arrayFilters: [
        {
          "item.razorpayRefundId": refund.id,
          "item.status": { $in: allowedCurrentStatuses },
        },
      ],
      returnDocument: "after",
    }
  );

  if (!updatedOrder) {
    const latestOrder = await Order.findById(order._id);
    if (latestOrder?.processedWebhookEvents.includes(eventId)) {
      return { duplicate: true, refundId: refund.id };
    }

    const latestRefund = latestOrder?.refunds.find(
      (item) => item.razorpayRefundId === refund.id
    );
    if (latestRefund) {
      // An older/out-of-order event must not downgrade a terminal state.
      await Order.updateOne(
        { _id: order._id, processedWebhookEvents: { $ne: eventId } },
        { $addToSet: { processedWebhookEvents: eventId } }
      );
      await syncRefundSummary(order._id);
      return { ignored: true, refundId: refund.id, status: latestRefund.status };
    }
    return { unmatched: true, refundId: refund.id };
  }

  await syncRefundSummary(order._id);
  return { processed: true, refundId: refund.id, status };
};

module.exports = {
  RefundServiceError,
  syncRefundSummary,
  updateRefundRecord,
  createRefund,
  reconcileRefund,
  processRefundWebhook,
};
