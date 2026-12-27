
const mongoose = require("mongoose");
const crypto = require("crypto");

const Order = require("../models/Order");
const razorpay = require("../config/razorpay");

// --------------------------------------------------
// 1. REFUND TOTAL CALCULATIONS
// --------------------------------------------------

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

// --------------------------------------------------
// 2. SYNCHRONIZE ORDER REFUND SUMMARY
// --------------------------------------------------

const syncRefundSummary = async (orderId) => {
  await Order.updateOne(
    { _id: orderId },
    [
      {
        $set: {
          refundedAmount: processedRefundTotal,

          refundStatus: {
            $switch: {
              branches: [
                {
                  case: { $gt: [pendingRefundTotal, 0] },
                  then: "PENDING",
                },
                {
                  case: {
                    $gte: [processedRefundTotal, "$totalPrice"],
                  },
                  then: "REFUNDED",
                },
                {
                  case: { $gt: [processedRefundTotal, 0] },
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
                    $gte: [processedRefundTotal, "$totalPrice"],
                  },
                  then: "REFUNDED",
                },
                {
                  case: { $gt: [processedRefundTotal, 0] },
                  then: "PARTIALLY_REFUNDED",
                },
              ],
              default: {
                $cond: [
                  {
                    $in: [
                      "$paymentStatus",
                      ["REFUNDED", "PARTIALLY_REFUNDED"],
                    ],
                  },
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
};

// --------------------------------------------------
// 3. UPDATE AN EXISTING REFUND
// --------------------------------------------------

const updateRefundRecord = async (
  orderId,
  idempotencyKey,
  refundData
) => {
  const allowedCurrentStatuses = [
    "CREATED",
    "PENDING",
    "PROCESSED",
    "FAILED",
  ];

  const updateFields = {};

  for (const [key, value] of Object.entries(refundData)) {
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
    {
      $set: updateFields,
    }
  );

  if (result.matchedCount === 0) {
    const existing = await Order.findOne({
      _id: orderId,
      "refunds.idempotencyKey": idempotencyKey,
    });

    if (!existing) {
      throw new Error("REFUND_RECORD_NOT_FOUND");
    }

    const record = existing.refunds.find(
      (refund) => refund.idempotencyKey === idempotencyKey
    );

    const requestedStatus = refundData.status;

    if (record.status !== requestedStatus) {
      throw new Error("REFUND_ALREADY_FINALIZED");
    }
  }

  await syncRefundSummary(orderId);

  return Order.findById(orderId);
};

// --------------------------------------------------
// 4. CREATE FULL / PARTIAL REFUND
// --------------------------------------------------

const createRefund = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { amount, reason } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(orderId)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const clientKey = req.get("Idempotency-Key");

    if (
      typeof clientKey !== "string" ||
      !/^[A-Za-z0-9_-]{10,100}$/.test(clientKey)
    ) {
      return res.status(400).json({
        message: "Provide a valid Idempotency-Key header",
      });
    }

    const idempotencyKey = `ss_${orderId}_${clientKey}`;

    let amountInPaise = null;

    if (amount !== undefined) {
      if (
        typeof amount !== "number" ||
        !Number.isFinite(amount) ||
        amount <= 0
      ) {
        return res.status(400).json({
          message: "Refund amount must be positive",
        });
      }

      amountInPaise = Math.round(amount * 100);

      if (
        !Number.isSafeInteger(amountInPaise) ||
        Math.abs(amountInPaise / 100 - amount) > 0.000001
      ) {
        return res.status(400).json({
          message: "Refund amount can have at most two decimal places",
        });
      }
    }

    if (
      reason !== undefined &&
      (typeof reason !== "string" || reason.trim().length > 300)
    ) {
      return res.status(400).json({
        message: "Invalid refund reason",
      });
    }

    let order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    if (
      order.paymentMethod !== "ONLINE" ||
      !order.isPaid ||
      !order.razorpayPaymentId ||
      !["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(
        order.paymentStatus
      )
    ) {
      return res.status(400).json({
        message: "Only captured online payments can be refunded",
      });
    }

    // Always recalculate before accepting another refund.
    await syncRefundSummary(orderId);
    order = await Order.findById(orderId);

    let refundRecord = order.refunds.find(
      (refund) => refund.idempotencyKey === idempotencyKey
    );

    // ----------------------------------------------
    // EXISTING IDEMPOTENCY KEY
    // ----------------------------------------------

    if (refundRecord) {
      if (
        amountInPaise !== null &&
        Math.round(refundRecord.amount * 100) !== amountInPaise
      ) {
        return res.status(409).json({
          message: "Idempotency key was used with a different amount",
        });
      }

      if (
        ["PENDING", "PROCESSED", "FAILED", "REVERSED"].includes(
          refundRecord.status
        )
      ) {
        return res.status(
          refundRecord.status === "FAILED" ||
          refundRecord.status === "REVERSED"
            ? 409
            : 200
        ).json({
          message: "Refund request already exists",
          refund: refundRecord,
          refundedAmount: order.refundedAmount,
          refundStatus: order.refundStatus,
        });
      }

      // CREATED requests may be safely retried only with the
      // same provider idempotency key.
    } else {
      // --------------------------------------------
      // RESERVE REFUND AMOUNT ATOMICALLY
      // --------------------------------------------

      const requestedAmount =
        amountInPaise === null
          ? Number(
              (
                order.totalPrice -
                order.refundedAmount -
                order.refunds
                  .filter((r) =>
                    ["CREATED", "PENDING"].includes(r.status)
                  )
                  .reduce((sum, r) => sum + r.amount, 0)
              ).toFixed(2)
            )
          : amountInPaise / 100;

      if (requestedAmount <= 0) {
        return res.status(400).json({
          message: "No refundable amount remains",
        });
      }

      const pendingExpression = pendingRefundTotal;

      const reservedOrder = await Order.findOneAndUpdate(
        {
          _id: orderId,
          paymentMethod: "ONLINE",
          isPaid: true,
          paymentStatus: {
            $in: ["PAID", "PARTIALLY_REFUNDED"],
          },
          "refunds.idempotencyKey": {
            $ne: idempotencyKey,
          },
          $expr: {
            $lte: [
              {
                $add: [
                  { $ifNull: ["$refundedAmount", 0] },
                  pendingExpression,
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
              requestedBy: req.user.userId,
            },
          },
        },
        {
          returnDocument: "after",
          runValidators: true,
        }
      );

      if (!reservedOrder) {
        return res.status(409).json({
          message: "Refund reservation failed. Refresh and try again.",
        });
      }

      order = reservedOrder;

      refundRecord = order.refunds.find(
        (refund) => refund.idempotencyKey === idempotencyKey
      );
    }

    // ----------------------------------------------
    // CREATE RAZORPAY REFUND
    // ----------------------------------------------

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
        {
          headers: {
            "X-Refund-Idempotency": idempotencyKey,
          },
        }
      );

      razorpayRefund = response.data;

    } catch (error) {
      const statusCode = error.response?.status;
      const providerError = error.response?.data?.error;

      console.error(
        "Razorpay refund error:",
        providerError || error.message
      );

      // Definitive client-side rejection.
      // 408 and 409 are kept uncertain because the provider
      // may have received or processed the request.
      if (
        statusCode >= 400 &&
        statusCode < 500 &&
        statusCode !== 408 &&
        statusCode !== 409 &&
        statusCode !== 429
      ) {
        const latestOrder = await updateRefundRecord(
          orderId,
          idempotencyKey,
          {
            status: "FAILED",
            failureReason:
              providerError?.description ||
              providerError?.reason ||
              "Razorpay rejected the refund request",
          }
        );

        const failedRefund = latestOrder.refunds.find(
          (r) => r.idempotencyKey === idempotencyKey
        );

        return res.status(502).json({
          message: "Razorpay rejected the refund",
          refund: failedRefund,
          retryAllowed: true,
          instruction: "Use a new Idempotency-Key for a new attempt.",
        });
      }

      // Unknown outcome: keep reservation and retry only with
      // the same provider key after reconciliation.
      return res.status(503).json({
        message: "Refund outcome is uncertain. Reconciliation required.",
        refundRequestId: refundRecord.requestId,
        retryAllowed: false,
      });
    }

    // ----------------------------------------------
    // VERIFY RAZORPAY RESPONSE
    // ----------------------------------------------

    if (
      !razorpayRefund?.id ||
      razorpayRefund.payment_id !== order.razorpayPaymentId ||
      razorpayRefund.amount !== amountPaise
    ) {
      return res.status(502).json({
        message: "Refund response requires reconciliation",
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
      return res.status(502).json({
        message: "Unknown Razorpay refund status",
        razorpayStatus: razorpayRefund.status,
        refundRequestId: refundRecord.requestId,
      });
    }

    order = await updateRefundRecord(
      orderId,
      idempotencyKey,
      {
        razorpayRefundId: razorpayRefund.id,
        status,
        failureReason:
          status === "FAILED"
            ? "Razorpay marked refund as failed"
            : null,
        processedAt:
          status === "PROCESSED"
            ? new Date()
            : null,
      }
    );

    refundRecord = order.refunds.find(
      (refund) => refund.idempotencyKey === idempotencyKey
    );

    return res.status(status === "FAILED" ? 502 : 201).json({
      message: "Refund request processed",
      refund: refundRecord,
      refundedAmount: order.refundedAmount,
      refundStatus: order.refundStatus,
      paymentStatus: order.paymentStatus,
    });

  } catch (error) {
    console.error("Create refund error:", error);

    return res.status(500).json({
      message: "Failed to process refund",
    });
  }
};

// --------------------------------------------------
// 5. RECONCILE REFUND WITH RAZORPAY
// --------------------------------------------------

const reconcileRefund = async (req, res) => {
  try {
    const { orderId, refundId } = req.params;

    if (
      !mongoose.isObjectIdOrHexString(orderId) ||
      !refundId
    ) {
      return res.status(400).json({
        message: "Invalid order ID or refund ID",
      });
    }

    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    const refundRecord = order.refunds.find(
      (refund) => refund.razorpayRefundId === refundId
    );

    if (!refundRecord) {
      return res.status(404).json({
        message: "Refund not found",
      });
    }

    const providerRefund = await razorpay.refunds.fetch(refundId);

    if (
      providerRefund.id !== refundId ||
      providerRefund.payment_id !== order.razorpayPaymentId ||
      providerRefund.amount !== Math.round(refundRecord.amount * 100)
    ) {
      return res.status(409).json({
        message: "Razorpay refund details do not match",
      });
    }

    const statusMap = {
      created: "CREATED",
      pending: "PENDING",
      processed: "PROCESSED",
      failed: "FAILED",
    };

    const latestStatus = statusMap[providerRefund.status];

    if (!latestStatus) {
      return res.status(409).json({
        message: "Unknown Razorpay refund status",
      });
    }

    if (
      ["FAILED", "REVERSED"].includes(refundRecord.status) &&
      refundRecord.status !== latestStatus
    ) {
      return res.status(409).json({
        message: "Terminal refund state requires manual review",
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
          latestStatus === "FAILED"
            ? "Razorpay confirmed refund failure"
            : null,
        processedAt:
          latestStatus === "PROCESSED"
            ? refundRecord.processedAt || new Date()
            : null,
      }
    );

    const updatedRefund = updatedOrder.refunds.find(
      (r) => r.razorpayRefundId === refundId
    );

    return res.status(200).json({
      message: "Refund reconciled successfully",
      refund: updatedRefund,
      refundedAmount: updatedOrder.refundedAmount,
      refundStatus: updatedOrder.refundStatus,
      paymentStatus: updatedOrder.paymentStatus,
    });

  } catch (error) {
    console.error("Refund reconciliation error:", error);

    return res.status(502).json({
      message: "Unable to reconcile refund",
    });
  }
};

// --------------------------------------------------
// 6. HANDLE REFUND WEBHOOK EVENTS
// --------------------------------------------------

const handleRefundWebhook = async (event, res) => {
  const refund = event.payload?.refund?.entity;

  if (!refund?.id || !refund?.payment_id) {
    return res.status(400).json({
      message: "Invalid refund webhook payload",
    });
  }

  const order = await Order.findOne({
    razorpayPaymentId: refund.payment_id,
    "refunds.razorpayRefundId": refund.id,
  });

  if (!order) {
    return res.status(404).json({
      message: "ShopSphere refund not found",
    });
  }

  const eventId =
    event.id ||
    `${event.event}_${refund.id}_${refund.status}`;

  if (order.processedWebhookEvents.includes(eventId)) {
    return res.status(200).json({
      message: "Refund webhook already processed",
    });
  }

  const statusMap = {
    created: "CREATED",
    pending: "PENDING",
    processed: "PROCESSED",
    failed: "FAILED",
  };

  const status = statusMap[refund.status];

  if (!status) {
    return res.status(200).json({
      message: "Refund status not handled",
    });
  }

  const refundRecord = order.refunds.find(
    (r) => r.razorpayRefundId === refund.id
  );

  if (!refundRecord) {
    return res.status(404).json({
      message: "Refund record not found",
    });
  }

  // Do not overwrite terminal states with older events.
  if (
    ["FAILED", "REVERSED"].includes(refundRecord.status) &&
    refundRecord.status !== status
  ) {
    return res.status(200).json({
      message: "Terminal refund state retained for review",
    });
  }

  await updateRefundRecord(
    order._id,
    refundRecord.idempotencyKey,
    {
      status,
      failureReason:
        status === "FAILED"
          ? refund.error_description ||
            refund.error_reason ||
            "Razorpay refund failed"
          : null,
      processedAt:
        status === "PROCESSED"
          ? refundRecord.processedAt || new Date()
          : null,
    }
  );

  await Order.updateOne(
    {
      _id: order._id,
      processedWebhookEvents: { $ne: eventId },
    },
    {
      $addToSet: {
        processedWebhookEvents: eventId,
      },
    }
  );

  return res.status(200).json({
    message: "Refund webhook processed successfully",
  });
};

module.exports = {
  createRefund,
  reconcileRefund,
  syncRefundSummary,
  updateRefundRecord,
  handleRefundWebhook,
};
