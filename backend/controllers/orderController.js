
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Order = require("../models/Order");

const {
  reserveInventory,
  commitInventory,
  releaseInventory,
} = require("../utils/inventoryUtils");

// Round monetary values to 2 decimal places
const roundMoney = (amount) => Number(amount.toFixed(2));

// Checkout and create a new order
const checkoutOrder = async (req, res) => {
  let session;

  try {
    const { shippingAddress, paymentMethod } = req.body || {};

    // Validate payment method
    if (!["COD", "ONLINE"].includes(paymentMethod)) {
      return res.status(400).json({
        message: "Invalid payment method. Use COD or ONLINE",
      });
    }

    // Validate shipping address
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
      return res.status(400).json({
        message: "Please provide a complete shipping address",
      });
    }

    // Get authenticated user
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Start MongoDB session
    session = await mongoose.startSession();

    let createdOrder;

    // Execute checkout operations atomically
    await session.withTransaction(async () => {
      // Find user's cart
      const cart = await Cart.findOne({
        user: userId,
      }).session(session);

      if (!cart || cart.items.length === 0) {
        throw new Error("EMPTY_CART");
      }

      const orderItems = [];
      let itemsPrice = 0;

      // Validate each cart item
      for (const cartItem of cart.items) {
        if (
          !Number.isInteger(cartItem.quantity) ||
          cartItem.quantity < 1
        ) {
          throw new Error("INVALID_QUANTITY");
        }

        // Find product
        const product = await Product.findById(
          cartItem.product
        ).session(session);

        if (!product) {
          throw new Error("PRODUCT_NOT_FOUND");
        }

        // Calculate item price using database values
        const itemTotal = roundMoney(
          product.price * cartItem.quantity
        );

        itemsPrice = roundMoney(itemsPrice + itemTotal);

        // Save product details as order snapshots
        orderItems.push({
          product: product._id,
          name: product.name,
          image: product.images?.[0] || "",
          price: product.price,
          quantity: cartItem.quantity,
        });
      }

      // Reserve inventory atomically
      await reserveInventory(orderItems, session);

      // COD orders are committed immediately.
      // Online orders remain reserved until payment verification.
      let inventoryStatus = "RESERVED";
      let inventoryCommittedAt = null;

      if (paymentMethod === "COD") {
        await commitInventory(orderItems, session);
        inventoryStatus = "COMMITTED";
        inventoryCommittedAt = new Date();
      }

      // Give online customers 15 minutes to complete payment
      const reservationExpiresAt =
        paymentMethod === "ONLINE"
          ? new Date(Date.now() + 15 * 60 * 1000)
          : null;

      // MVP pricing policy
      const shippingPrice = 0;
      const taxPrice = 0;

      const totalPrice = roundMoney(
        itemsPrice + shippingPrice + taxPrice
      );

      // Create order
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

            // Record initial order status
            statusHistory: [
              {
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

      // Clear cart after successful order creation
      cart.items = [];
      await cart.save({ session });
    });

    return res.status(201).json({
      message: "Order placed successfully",
      order: createdOrder,
    });
  } catch (error) {
    // Handle known checkout errors
    if (error.message === "EMPTY_CART") {
      return res.status(400).json({
        message: "Your cart is empty",
      });
    }

    if (error.message === "INVALID_QUANTITY") {
      return res.status(400).json({
        message: "Invalid product quantity in cart",
      });
    }

    if (error.message === "PRODUCT_NOT_FOUND") {
      return res.status(404).json({
        message: "One or more products in your cart no longer exist",
      });
    }

    if (
      typeof error.message === "string" &&
      error.message.startsWith("INSUFFICIENT_STOCK:")
    ) {
      return res.status(400).json({
        message:
          "Insufficient available stock for one or more products",
      });
    }

    console.error("Checkout error:", error);

    return res.status(500).json({
      message: "Error processing checkout",
    });
  } finally {
    // Always close MongoDB session
    if (session) {
      await session.endSession();
    }
  }
};

// Get all orders belonging to the logged-in user
const getMyOrders = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Find user's orders and sort newest first
    const orders = await Order.find({
      user: userId,
    }).sort({ createdAt: -1 });

    return res.status(200).json({
      message: "Orders retrieved successfully",
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get orders error:", error);

    return res.status(500).json({
      message: "Error retrieving orders",
    });
  }
};

// Get details of a specific order
const getOrderById = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    const { id } = req.params;

    // Validate MongoDB ObjectId
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    // Find order belonging to the logged-in user
    const order = await Order.findOne({
      _id: id,
      user: userId,
    });

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    return res.status(200).json({
      message: "Order retrieved successfully",
      order,
    });
  } catch (error) {
    console.error("Get order by ID error:", error);

    return res.status(500).json({
      message: "Error retrieving order",
    });
  }
};

// Shared cancellation workflow for customers and admins
const cancelOrderWithInventory = async ({ id, userId, role }) => {
  const session = await mongoose.startSession();

  let cancelledOrder;

  try {
    // Execute cancellation operations atomically
    await session.withTransaction(async () => {
      // Customers can only cancel their own orders.
      // Admins can cancel any eligible order.
      const filter = { _id: id };

      if (role === "CUSTOMER") {
        filter.user = userId;
      }

      const order = await Order.findOne(filter).session(session);

      if (!order) {
        throw new Error("ORDER_NOT_FOUND");
      }

      // Prevent duplicate cancellation
      if (order.orderStatus === "CANCELLED") {
        throw new Error("ORDER_ALREADY_CANCELLED");
      }

      // Only these order statuses are cancellable
      const cancellableStatuses = [
        "PENDING",
        "CONFIRMED",
        "PROCESSING",
      ];

      if (!cancellableStatuses.includes(order.orderStatus)) {
        throw new Error("ORDER_CANNOT_BE_CANCELLED");
      }

      // Paid orders require refund processing first
      if (order.isPaid || order.paymentStatus === "PAID") {
        throw new Error("REFUND_REQUIRED");
      }

      // Restore inventory according to its lifecycle state
      if (order.inventoryStatus === "RESERVED") {
        // Release temporary reservation without changing physical stock
        await releaseInventory(order.orderItems, session);
      } else if (
        order.inventoryStatus === "COMMITTED" ||
        !order.inventoryStatus
      ) {
        // Restore physical stock for committed or legacy orders
        for (const item of order.orderItems) {
          const stockUpdate = await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.quantity } },
            { session }
          );

          if (stockUpdate.matchedCount !== 1) {
            throw new Error("PRODUCT_NOT_FOUND");
          }
        }
      } else {
        throw new Error("INVENTORY_ALREADY_RELEASED");
      }

      // Update order status and inventory lifecycle
      order.orderStatus = "CANCELLED";
      order.inventoryStatus = "RELEASED";
      order.inventoryReleasedAt = new Date();

      // Record cancellation in order status history
      order.statusHistory.push({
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
    // Always close MongoDB session
    await session.endSession();
  }
};

// Handle errors from customer and admin cancellation
const handleCancellationError = (error, res, action) => {
  if (error.message === "ORDER_NOT_FOUND") {
    return res.status(404).json({
      message: "Order not found",
    });
  }

  if (error.message === "ORDER_ALREADY_CANCELLED") {
    return res.status(400).json({
      message: "Order has already been cancelled",
    });
  }

  if (error.message === "ORDER_CANNOT_BE_CANCELLED") {
    return res.status(400).json({
      message: "This order cannot be cancelled",
    });
  }

  if (error.message === "REFUND_REQUIRED") {
    return res.status(400).json({
      message:
        "Paid orders require refund processing before cancellation",
    });
  }

  if (error.message === "PRODUCT_NOT_FOUND") {
    return res.status(404).json({
      message: "One or more ordered products no longer exist",
    });
  }

  if (error.message === "INVENTORY_ALREADY_RELEASED") {
    return res.status(400).json({
      message:
        "Inventory for this order has already been released or expired",
    });
  }

  console.error(`${action} error:`, error);

  return res.status(500).json({
    message: "Error cancelling order",
  });
};

// Cancel an order (Customer)
const cancelOrder = async (req, res) => {
  try {
    const userId = req.user?.userId;
    const { id } = req.params;

    if (!userId) {
      return res.status(401).json({
        message: "Authentication required",
      });
    }

    // Validate MongoDB ObjectId
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    const cancelledOrder = await cancelOrderWithInventory({
      id,
      userId,
      role: "CUSTOMER",
    });

    return res.status(200).json({
      message: "Order cancelled successfully",
      order: cancelledOrder,
    });
  } catch (error) {
    return handleCancellationError(error, res, "Customer cancellation");
  }
};

// Update order status (Admin only)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { orderStatus } = req.body || {};

    // Validate MongoDB ObjectId
    if (!mongoose.isObjectIdOrHexString(id)) {
      return res.status(400).json({
        message: "Invalid order ID",
      });
    }

    // Admin cancellation uses the shared cancellation workflow
    if (orderStatus === "CANCELLED") {
      try {
        const cancelledOrder = await cancelOrderWithInventory({
          id,
          userId: req.user?.userId || null,
          role: "ADMIN",
        });

        return res.status(200).json({
          message: "Order cancelled successfully by admin",
          order: cancelledOrder,
        });
      } catch (error) {
        return handleCancellationError(
          error,
          res,
          "Admin cancellation"
        );
      }
    }

    // Define allowed status transitions
    const statusTransitions = {
      PENDING: ["CONFIRMED"],
      CONFIRMED: ["PROCESSING"],
      PROCESSING: ["SHIPPED"],
      SHIPPED: ["DELIVERED"],
      DELIVERED: [],
      CANCELLED: [],
    };

    // Validate requested status
    if (
      !Object.prototype.hasOwnProperty.call(
        statusTransitions,
        orderStatus
      )
    ) {
      return res.status(400).json({
        message: "Invalid order status",
      });
    }

    // Find existing order
    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({
        message: "Order not found",
      });
    }

    // Check whether transition is allowed
    const allowedTransitions =
      statusTransitions[order.orderStatus];

    if (!allowedTransitions.includes(orderStatus)) {
      return res.status(400).json({
        message: `Cannot change order status from ${order.orderStatus} to ${orderStatus}`,
      });
    }

    // Prevent delivery before payment
    if (
      orderStatus === "DELIVERED" &&
      !order.isPaid
    ) {
      return res.status(400).json({
        message: "Cannot deliver an unpaid order",
      });
    }

    // Update current order status
    order.orderStatus = orderStatus;

    // Record every admin status transition
    order.statusHistory.push({
      status: orderStatus,
      updatedBy: req.user?.userId || null,
      role: "ADMIN",
      note: "Order status updated by admin",
      changedAt: new Date(),
    });

    // Record delivery date
    if (orderStatus === "DELIVERED") {
      order.deliveredAt = new Date();
    }

    await order.save();

    return res.status(200).json({
      message: "Order status updated successfully",
      order,
    });
  } catch (error) {
    console.error("Update order status error:", error);

    return res.status(500).json({
      message: "Error updating order status",
    });
  }
};

// Get all orders (Admin only)
const getAllOrders = async (req, res) => {
  try {
    const { status } = req.query;

    // Pagination defaults
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    const allowedStatuses = [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ];

    // Validate status filter
    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        message: "Invalid order status filter",
      });
    }

    // Validate pagination values
    if (
      !Number.isInteger(page) ||
      !Number.isInteger(limit) ||
      page < 1 ||
      limit < 1 ||
      limit > 100
    ) {
      return res.status(400).json({
        message:
          "Invalid pagination values. Page must be at least 1 and limit must be between 1 and 100.",
      });
    }

    // Apply status filter if provided
    const filter = status ? { orderStatus: status } : {};

    // Calculate how many documents to skip
    const skip = (page - 1) * limit;

    // Fetch orders and total count together
    const [orders, totalOrders] = await Promise.all([
      Order.find(filter)
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),

      Order.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalOrders / limit);

    return res.status(200).json({
      message: "Orders retrieved successfully",
      currentPage: page,
      limit,
      totalOrders,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error("Get all orders error:", error);

    return res.status(500).json({
      message: "Error retrieving orders",
    });
  }
};

module.exports = {
  checkoutOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  updateOrderStatus,
  getAllOrders,
};
