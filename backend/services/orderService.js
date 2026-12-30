
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Order = require("../models/Order");

const {
  reserveInventory,
  commitInventory,
  releaseInventory,
} = require("../utils/inventoryUtils");

class OrderServiceError extends Error {
  constructor(message, statusCode = 500, code = null, details = null) {
    super(message);
    this.name = "OrderServiceError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const roundMoney = (amount) => Number(amount.toFixed(2));

// Checkout and create a new order
const checkoutOrder = async ({ userId, shippingAddress, paymentMethod }) => {
  if (!userId) {
    throw new OrderServiceError("Authentication required", 401);
  }

  if (!["COD", "ONLINE"].includes(paymentMethod)) {
    throw new OrderServiceError(
      "Invalid payment method. Use COD or ONLINE",
      400
    );
  }

  const requiredAddressFields = [
    "fullName",
    "phone",
    "address",
    "city",
    "state",
    "postalCode",
    "country",
  ];

  if (
    !shippingAddress ||
    typeof shippingAddress !== "object" ||
    Array.isArray(shippingAddress) ||
    requiredAddressFields.some(
      (field) =>
        typeof shippingAddress[field] !== "string" ||
        !shippingAddress[field].trim()
    )
  ) {
    throw new OrderServiceError(
      "Please provide a complete shipping address",
      400
    );
  }

  let session;

  try {
    session = await mongoose.startSession();

    let createdOrder;

    await session.withTransaction(async () => {
      const cart = await Cart.findOne({
        user: userId,
      }).session(session);

      if (!cart || cart.items.length === 0) {
        throw new OrderServiceError("Your cart is empty", 400);
      }

      const orderItems = [];
      let itemsPrice = 0;

      for (const cartItem of cart.items) {
        if (
          !Number.isInteger(cartItem.quantity) ||
          cartItem.quantity < 1
        ) {
          throw new OrderServiceError(
            "Invalid product quantity in cart",
            400
          );
        }

        const product = await Product.findById(
          cartItem.product
        ).session(session);

        if (!product) {
          throw new OrderServiceError(
            "One or more products in your cart no longer exist",
            404
          );
        }

        const itemTotal = roundMoney(
          product.price * cartItem.quantity
        );

        itemsPrice = roundMoney(itemsPrice + itemTotal);

        orderItems.push({
          product: product._id,
          name: product.name,
          image: product.images?.[0] || "",
          price: product.price,
          quantity: cartItem.quantity,
        });
      }

      // Keep inventory reservation inside the checkout transaction.
      await reserveInventory(orderItems, session);

      let inventoryStatus = "RESERVED";
      let inventoryCommittedAt = null;

      // COD stock is committed immediately.
      // Online stock remains reserved until payment verification.
      if (paymentMethod === "COD") {
        await commitInventory(orderItems, session);
        inventoryStatus = "COMMITTED";
        inventoryCommittedAt = new Date();
      }

      const reservationExpiresAt =
        paymentMethod === "ONLINE"
          ? new Date(Date.now() + 15 * 60 * 1000)
          : null;

      const shippingPrice = 0;
      const taxPrice = 0;

      const totalPrice = roundMoney(
        itemsPrice + shippingPrice + taxPrice
      );

      const orders = await Order.create(
        [
          {
            user: userId,
            orderItems,
            shippingAddress: {
              fullName: shippingAddress.fullName.trim(),
              phone: shippingAddress.phone.trim(),
              address: shippingAddress.address.trim(),
              city: shippingAddress.city.trim(),
              state: shippingAddress.state.trim(),
              postalCode: shippingAddress.postalCode.trim(),
              country: shippingAddress.country.trim(),
            },
            itemsPrice,
            shippingPrice,
            taxPrice,
            totalPrice,
            paymentMethod,
            paymentStatus: "PENDING",
            orderStatus: "PENDING",
            statusHistory: [
              {
                previousStatus: null,
                status: "PENDING",
                updatedBy: userId,
                role: "CUSTOMER",
                note: "Order placed successfully",
                changedAt: new Date(),
              },
            ],
            isPaid: false,
            inventoryStatus,
            inventoryCommittedAt,
            reservationExpiresAt,
          },
        ],
        { session }
      );

      createdOrder = orders[0];

      // Cart is cleared only after successful order creation.
      cart.items = [];
      await cart.save({ session });
    });

    return createdOrder;
  } catch (error) {
    if (
      typeof error.message === "string" &&
      error.message.startsWith("INSUFFICIENT_STOCK:")
    ) {
      throw new OrderServiceError(
        "Insufficient available stock for one or more products",
        400
      );
    }

    throw error;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};

// Get all orders belonging to one customer
const getMyOrders = async (userId) => {
  if (!userId) {
    throw new OrderServiceError("Authentication required", 401);
  }

  return Order.find({
    user: userId,
  }).sort({ createdAt: -1 });
};

// Get one order belonging to one customer
const getOrderById = async ({ id, userId }) => {
  if (!userId) {
    throw new OrderServiceError("Authentication required", 401);
  }

  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new OrderServiceError("Invalid order ID", 400);
  }

  const order = await Order.findOne({
    _id: id,
    user: userId,
  });

  if (!order) {
    throw new OrderServiceError("Order not found", 404);
  }

  return order;
};

// Get complete order details (Admin only)
const getAdminOrderById = async (id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new OrderServiceError("Invalid order ID", 400);
  }

  const order = await Order.findById(id)
    .populate("user", "name email createdAt")
    .populate("statusHistory.updatedBy", "name email")
    .populate("refunds.requestedBy", "name email");

  if (!order) {
    throw new OrderServiceError("Order not found", 404);
  }

  return order;
};

// Get all orders with optional status filter and pagination
const getAllOrders = async ({ status, page, limit }) => {
  const allowedStatuses = [
    "PENDING",
    "CONFIRMED",
    "PROCESSING",
    "SHIPPED",
    "DELIVERED",
    "CANCELLED",
  ];

  if (status && !allowedStatuses.includes(status)) {
    throw new OrderServiceError(
      "Invalid order status filter",
      400
    );
  }

  if (
    !Number.isInteger(page) ||
    !Number.isInteger(limit) ||
    page < 1 ||
    limit < 1 ||
    limit > 100
  ) {
    throw new OrderServiceError(
      "Invalid pagination values. Page must be at least 1 and limit must be between 1 and 100.",
      400
    );
  }

  const filter = status ? { orderStatus: status } : {};
  const skip = (page - 1) * limit;

  const [orders, totalOrders] = await Promise.all([
    Order.find(filter)
      .populate("user", "name email")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),

    Order.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(totalOrders / limit);

  return {
    currentPage: page,
    limit,
    totalOrders,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
    count: orders.length,
    orders,
  };
};

// --------------------------------------------------
// ORDER CANCELLATION
// --------------------------------------------------

const cancelOrderWithInventory = async ({ id, userId, role }) => {
  const session = await mongoose.startSession();
  let cancelledOrder;

  try {
    await session.withTransaction(async () => {
      const filter = { _id: id };

      if (role === "CUSTOMER") {
        filter.user = userId;
      }

      const order = await Order.findOne(filter).session(session);

      if (!order) {
        throw new OrderServiceError("Order not found", 404, "ORDER_NOT_FOUND");
      }

      if (order.orderStatus === "CANCELLED") {
        throw new OrderServiceError(
          "Order has already been cancelled",
          400,
          "ORDER_ALREADY_CANCELLED"
        );
      }

      const cancellableStatuses = [
        "PENDING",
        "CONFIRMED",
        "PROCESSING",
      ];

      if (!cancellableStatuses.includes(order.orderStatus)) {
        throw new OrderServiceError(
          "This order cannot be cancelled",
          400,
          "ORDER_CANNOT_BE_CANCELLED"
        );
      }

      // A captured online payment must be fully refunded first.
      const refundedAmountPaise = Math.round(
        Number(order.refundedAmount || 0) * 100
      );

      const totalAmountPaise = Math.round(
        Number(order.totalPrice || 0) * 100
      );

      const isFullyRefundedOnlineOrder =
        order.paymentMethod === "ONLINE" &&
        order.isPaid === true &&
        order.paymentStatus === "REFUNDED" &&
        order.refundStatus === "REFUNDED" &&
        refundedAmountPaise >= totalAmountPaise;

      const paymentWasRecorded =
        order.isPaid === true ||
        ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(
          order.paymentStatus
        );

      if (paymentWasRecorded && !isFullyRefundedOnlineOrder) {
        if (order.paymentMethod === "COD") {
          throw new OrderServiceError(
            "This COD order has already been paid in cash. A manual cash refund must be completed before cancellation. Razorpay refunds cannot be used for COD orders.",
            409,
            "COD_MANUAL_REFUND_REQUIRED"
          );
        }

        throw new OrderServiceError(
          "The online payment must be fully refunded and confirmed before the order can be cancelled. Create a full refund through the admin refund endpoint, then retry cancellation after the refund status becomes REFUNDED.",
          409,
          "REFUND_REQUIRED"
        );
      }

      // Restore stock according to its inventory lifecycle.
      if (order.inventoryStatus === "RESERVED") {
        await releaseInventory(order.orderItems, session);
      } else if (
        order.inventoryStatus === "COMMITTED" ||
        !order.inventoryStatus
      ) {
        // Legacy and committed orders require physical stock restoration.
        for (const item of order.orderItems) {
          const stockUpdate = await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity } },
            { session }
          );

          if (stockUpdate.matchedCount !== 1) {
            throw new OrderServiceError(
              "One or more ordered products no longer exist",
              404,
              "PRODUCT_NOT_FOUND"
            );
          }
        }
      } else {
        throw new OrderServiceError(
          "Inventory for this order has already been released or expired",
          400,
          "INVENTORY_ALREADY_RELEASED"
        );
      }

      const previousStatus = order.orderStatus;

      order.orderStatus = "CANCELLED";
      order.inventoryStatus = "RELEASED";
      order.inventoryReleasedAt = new Date();

      order.statusHistory.push({
        previousStatus,
        status: "CANCELLED",
        updatedBy: userId || null,
        role,
        note:
          role === "ADMIN"
            ? "Order cancelled by admin"
            : "Order cancelled by customer",
        changedAt: new Date(),
      });

      await order.save({ session });

      cancelledOrder = order;
    });

    return cancelledOrder;
  } finally {
    await session.endSession();
  }
};

// --------------------------------------------------
// ADMIN ORDER STATUS TRANSITIONS
// --------------------------------------------------

const updateOrderStatus = async ({ id, orderStatus, adminId }) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new OrderServiceError(
      "Invalid order ID",
      400,
      "INVALID_ORDER_ID"
    );
  }

  // Admin cancellation must use the same inventory/refund workflow.
  if (orderStatus === "CANCELLED") {
    return cancelOrderWithInventory({
      id,
      userId: adminId || null,
      role: "ADMIN",
    });
  }

  const statusTransitions = {
    PENDING: ["CONFIRMED"],
    CONFIRMED: ["PROCESSING"],
    PROCESSING: ["SHIPPED"],
    SHIPPED: ["DELIVERED"],
    DELIVERED: [],
    CANCELLED: [],
  };

  if (
    !Object.prototype.hasOwnProperty.call(
      statusTransitions,
      orderStatus
    )
  ) {
    throw new OrderServiceError(
      "Invalid order status",
      400,
      "INVALID_ORDER_STATUS"
    );
  }

  const order = await Order.findById(id);

  if (!order) {
    throw new OrderServiceError(
      "Order not found",
      404,
      "ORDER_NOT_FOUND"
    );
  }

  const allowedTransitions = statusTransitions[order.orderStatus];

  if (!allowedTransitions.includes(orderStatus)) {
    throw new OrderServiceError(
      `Cannot change order status from ${order.orderStatus} to ${orderStatus}`,
      400,
      "INVALID_STATUS_TRANSITION"
    );
  }

  if (
    orderStatus === "DELIVERED" &&
    (!order.isPaid || order.paymentStatus !== "PAID")
  ) {
    throw new OrderServiceError(
      "Cannot deliver an unpaid order",
      400,
      "UNPAID_DELIVERY"
    );
  }

  const previousStatus = order.orderStatus;

  order.orderStatus = orderStatus;

  order.statusHistory.push({
    previousStatus,
    status: orderStatus,
    updatedBy: adminId || null,
    role: "ADMIN",
    note: "Order status updated by admin",
    changedAt: new Date(),
  });

  if (orderStatus === "DELIVERED") {
    order.deliveredAt = new Date();
  }

  await order.save();

  return order;
};

// --------------------------------------------------
// COD PAYMENT COLLECTION
// --------------------------------------------------

const collectCODPayment = async ({ id, adminId, note }) => {
  if (!adminId) {
    throw new OrderServiceError(
      "Authentication required",
      401,
      "AUTHENTICATION_REQUIRED"
    );
  }

  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new OrderServiceError(
      "Invalid order ID",
      400,
      "INVALID_ORDER_ID"
    );
  }

  if (
    note !== undefined &&
    (typeof note !== "string" || note.trim().length > 300)
  ) {
    throw new OrderServiceError(
      "Payment collection note must be a string of at most 300 characters",
      400,
      "INVALID_COD_NOTE"
    );
  }

  const existingOrder = await Order.findById(id);

  if (!existingOrder) {
    throw new OrderServiceError(
      "Order not found",
      404,
      "ORDER_NOT_FOUND"
    );
  }

  if (existingOrder.paymentMethod !== "COD") {
    throw new OrderServiceError(
      "COD collection can only be recorded for Cash on Delivery orders",
      400,
      "NOT_COD_ORDER"
    );
  }

  // Idempotent retry: don't create a second collection record.
  if (existingOrder.isPaid && existingOrder.paymentStatus === "PAID") {
    if (!existingOrder.codCollectedAt) {
      throw new OrderServiceError(
        "This order is already marked as paid, but has no COD collection record. Review the order before proceeding.",
        409,
        "COD_RECORD_MISSING"
      );
    }

    return {
      order: existingOrder,
      alreadyRecorded: true,
    };
  }

  if (existingOrder.orderStatus !== "SHIPPED") {
    throw new OrderServiceError(
      "COD payment can only be collected when the order is in SHIPPED status",
      400,
      "COD_ORDER_NOT_SHIPPED",
      { currentOrderStatus: existingOrder.orderStatus }
    );
  }

  if (
    existingOrder.isPaid ||
    existingOrder.paymentStatus !== "PENDING"
  ) {
    throw new OrderServiceError(
      "Order payment fields are inconsistent. Review the order before recording collection.",
      409,
      "COD_PAYMENT_INCONSISTENT",
      {
        paymentStatus: existingOrder.paymentStatus,
        isPaid: existingOrder.isPaid,
      }
    );
  }

  const collectedAt = new Date();

  // Only one concurrent request can satisfy this conditional update.
  const updatedOrder = await Order.findOneAndUpdate(
    {
      _id: id,
      paymentMethod: "COD",
      paymentStatus: "PENDING",
      isPaid: false,
      orderStatus: "SHIPPED",
    },
    {
      $set: {
        paymentStatus: "PAID",
        isPaid: true,
        paidAt: collectedAt,
        codCollectedBy: adminId,
        codCollectedAt: collectedAt,
        codCollectionNote: note?.trim() || null,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!updatedOrder) {
    // Another request may have completed the collection after our read.
    const latestOrder = await Order.findById(id);

    if (
      latestOrder &&
      latestOrder.paymentMethod === "COD" &&
      latestOrder.isPaid &&
      latestOrder.paymentStatus === "PAID" &&
      latestOrder.codCollectedAt
    ) {
      return {
        order: latestOrder,
        alreadyRecorded: true,
      };
    }

    throw new OrderServiceError(
      "Order changed while recording COD payment. Refresh the order and try again if it is still eligible.",
      409,
      "COD_ORDER_CHANGED"
    );
  }

  return {
    order: updatedOrder,
    alreadyRecorded: false,
  };
};

module.exports = {
  OrderServiceError,
  checkoutOrder,
  getMyOrders,
  getOrderById,
  getAdminOrderById,
  getAllOrders,
  cancelOrderWithInventory,
  updateOrderStatus,
  collectCODPayment,
};
