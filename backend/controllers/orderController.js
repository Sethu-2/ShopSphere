
const orderService = require("../services/orderService");

// Checkout and create a new order
const checkoutOrder = async (req, res) => {
  try {
    const order = await orderService.checkoutOrder({
      userId: req.user?.userId,
      shippingAddress: req.body?.shippingAddress,
      paymentMethod: req.body?.paymentMethod,
    });

    return res.status(201).json({
      message: "Order placed successfully",
      order,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("Checkout error:", error);

    return res.status(500).json({
      message: "Error processing checkout",
    });
  }
};

// Get all orders belonging to the logged-in user
const getMyOrders = async (req, res) => {
  try {
    const orders = await orderService.getMyOrders(
      req.user?.userId
    );

    return res.status(200).json({
      message: "Orders retrieved successfully",
      count: orders.length,
      orders,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("Get orders error:", error);

    return res.status(500).json({
      message: "Error retrieving orders",
    });
  }
};

// Get details of a specific order
const getOrderById = async (req, res) => {
  try {
    const order = await orderService.getOrderById({
      id: req.params.id,
      userId: req.user?.userId,
    });

    return res.status(200).json({
      message: "Order retrieved successfully",
      order,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("Get order by ID error:", error);

    return res.status(500).json({
      message: "Error retrieving order",
    });
  }
};



// Get complete order details (Admin only)
const getAdminOrderById = async (req, res) => {
  try {
    const order = await orderService.getAdminOrderById(
      req.params.id
    );

    return res.status(200).json({
      message: "Admin order details retrieved successfully",
      order,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    console.error("Admin order details error:", error);

    return res.status(500).json({
      message: "Error retrieving admin order details",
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

      // A captured online payment can be cancelled only after its full
      // refund has been confirmed by Razorpay and synchronized to the order.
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
          throw new Error("COD_MANUAL_REFUND_REQUIRED");
        }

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

      // Capture the current status before changing it
      const previousStatus = order.orderStatus;

      // Update order status and inventory lifecycle
      order.orderStatus = "CANCELLED";
      order.inventoryStatus = "RELEASED";
      order.inventoryReleasedAt = new Date();

      // Record cancellation in order status history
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
    return res.status(409).json({
      message:
        "The online payment must be fully refunded and confirmed before the order can be cancelled. Create a full refund through the admin refund endpoint, then retry cancellation after the refund status becomes REFUNDED.",
      requiredPaymentStatus: "REFUNDED",
      requiredRefundStatus: "REFUNDED",
    });
  }

  if (error.message === "COD_MANUAL_REFUND_REQUIRED") {
    return res.status(409).json({
      message:
        "This COD order has already been paid in cash. A manual cash refund must be completed before cancellation. Razorpay refunds cannot be used for COD orders.",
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
    const order = await orderService.cancelOrderWithInventory({
      id: req.params.id,
      userId: req.user?.userId,
      role: "CUSTOMER",
    });

    return res.status(200).json({
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    if (error.statusCode) {
      const response = { message: error.message };

      if (error.code === "REFUND_REQUIRED") {
        response.requiredPaymentStatus = "REFUNDED";
        response.requiredRefundStatus = "REFUNDED";
      }

      return res.status(error.statusCode).json(response);
    }

    console.error("Customer cancellation error:", error);

    return res.status(500).json({
      message: "Error cancelling order",
    });
  }
};

// Update order status (Admin only)
const updateOrderStatus = async (req, res) => {
  try {
    const order = await orderService.updateOrderStatus({
      id: req.params.id,
      orderStatus: req.body?.orderStatus,
      adminId: req.user?.userId,
    });

    const isCancellation =
      req.body?.orderStatus === "CANCELLED";

    return res.status(200).json({
      message: isCancellation
        ? "Order cancelled successfully by admin"
        : "Order status updated successfully",
      order,
    });
  } catch (error) {
    if (error.statusCode) {
      const response = { message: error.message };

      if (error.code === "REFUND_REQUIRED") {
        response.requiredPaymentStatus = "REFUNDED";
        response.requiredRefundStatus = "REFUNDED";
      }

      return res.status(error.statusCode).json(response);
    }

    console.error("Update order status error:", error);

    return res.status(500).json({
      message: "Error updating order status",
    });
  }
};

// Record collection of a Cash on Delivery payment (Admin only)
const collectCODPayment = async (req, res) => {
  try {
    const result = await orderService.collectCODPayment({
      id: req.params.id,
      adminId: req.user?.userId,
      note: req.body?.note,
    });

    return res.status(200).json({
      message: result.alreadyRecorded
        ? "COD payment was already recorded"
        : "COD payment collected successfully",
      alreadyRecorded: result.alreadyRecorded,
      order: result.order,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
        ...(error.details || {}),
      });
    }

    console.error("COD payment collection error:", error);

    return res.status(500).json({
      message: "Error recording COD payment collection",
    });
  }
};

// Get all orders (Admin only)
const getAllOrders = async (req, res) => {
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    const result = await orderService.getAllOrders({
      status: req.query.status,
      page,
      limit,
    });

    return res.status(200).json({
      message: "Orders retrieved successfully",
      ...result,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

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
  getAdminOrderById,
  cancelOrder,
  updateOrderStatus,
  collectCODPayment,
  getAllOrders,
};