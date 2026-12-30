const mongoose = require("mongoose");
const {
  RefundServiceError,
  createRefund: createRefundService,
  reconcileRefund: reconcileRefundService,
} = require("../services/refundService");

const createRefund = async (req, res) => {
  try {
    const { orderId } = req.params;
    const { amount, reason } = req.body || {};

    if (!mongoose.isObjectIdOrHexString(orderId)) {
      return res.status(400).json({ message: "Invalid order ID" });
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

    const result = await createRefundService({
      orderId,
      amount,
      reason,
      idempotencyKey: `ss_${orderId}_${clientKey}`,
      requestedBy: req.user.userId,
    });

    if (result.alreadyExists) {
      return res.status(result.conflict ? 409 : 200).json({
        message: "Refund request already exists",
        refund: result.refund,
        refundedAmount: result.order.refundedAmount,
        refundStatus: result.order.refundStatus,
        paymentStatus: result.order.paymentStatus,
      });
    }

    if (result.providerRejected) {
      return res.status(502).json({
        message: result.refund.status === "FAILED"
          ? "Razorpay rejected the refund"
          : "Razorpay marked refund as failed",
        refund: result.refund,
        retryAllowed: true,
        instruction: "Use a new Idempotency-Key for a new attempt.",
        refundedAmount: result.order.refundedAmount,
        refundStatus: result.order.refundStatus,
      });
    }

    return res.status(201).json({
      message: "Refund request processed",
      refund: result.refund,
      refundedAmount: result.order.refundedAmount,
      refundStatus: result.order.refundStatus,
      paymentStatus: result.order.paymentStatus,
    });
  } catch (error) {
    if (error instanceof RefundServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
        ...error.details,
      });
    }
    console.error("Create refund error:", error);
    return res.status(500).json({ message: "Failed to process refund" });
  }
};

const reconcileRefund = async (req, res) => {
  try {
    const result = await reconcileRefundService({
      orderId: req.params.orderId,
      refundId: req.params.refundId,
    });

    return res.status(200).json({
      message: "Refund reconciled successfully",
      refund: result.refund,
      refundedAmount: result.order.refundedAmount,
      refundStatus: result.order.refundStatus,
      paymentStatus: result.order.paymentStatus,
    });
  } catch (error) {
    if (error instanceof RefundServiceError) {
      return res.status(error.statusCode).json({
        message: error.message,
        ...error.details,
      });
    }
    console.error("Refund reconciliation error:", error);
    return res.status(502).json({ message: "Unable to reconcile refund" });
  }
};

module.exports = {
  createRefund,
  reconcileRefund,
};
