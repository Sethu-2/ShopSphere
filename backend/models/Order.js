
const mongoose = require("mongoose");

// --------------------------------------------------
// ORDER ITEM
// --------------------------------------------------

const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: true,
    },
    name: {
      type: String,
      required: true,
    },
    image: String,
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
  },
  { _id: false }
);

// --------------------------------------------------
// SHIPPING ADDRESS
// --------------------------------------------------

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true },
  },
  { _id: false }
);

// --------------------------------------------------
// ORDER STATUS HISTORY
// --------------------------------------------------

const statusHistorySchema = new mongoose.Schema({
  previousStatus: {
    type: String,
    enum: [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ],
    default: null,
  },
  status: {
    type: String,
    enum: [
      "PENDING",
      "CONFIRMED",
      "PROCESSING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ],
    required: true,
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },
  role: {
    type: String,
    enum: ["CUSTOMER", "ADMIN", "SYSTEM"],
    required: true,
  },
  note: {
    type: String,
    trim: true,
    maxlength: 300,
  },
  changedAt: {
    type: Date,
    default: Date.now,
  },
});

// --------------------------------------------------
// REFUND SCHEMA
// --------------------------------------------------

const refundSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      required: true,
    },

    idempotencyKey: {
      type: String,
      required: true,
    },

    razorpayRefundId: {
      type: String,
      default: null,
    },

    amount: {
      type: Number,
      required: true,
      min: 0.01,
    },

    status: {
      type: String,
      enum: [
        "CREATED",
        "PENDING",
        "PROCESSED",
        "FAILED",
        "REVERSED",
      ],
      default: "CREATED",
    },

    reason: {
      type: String,
      trim: true,
      maxlength: 300,
    },

    failureReason: {
      type: String,
      default: null,
    },

    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    processedAt: {
      type: Date,
      default: null,
    },

    reversedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// --------------------------------------------------
// MAIN ORDER SCHEMA
// --------------------------------------------------

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    orderItems: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => items.length > 0,
        message: "An order must contain at least one product",
      },
    },

    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },

    itemsPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    shippingPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    taxPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    totalPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    paymentMethod: {
      type: String,
      enum: ["COD", "ONLINE"],
      required: true,
    },

    // ----------------------------------------------
    // PAYMENT
    // ----------------------------------------------

    processedWebhookEvents: {
      type: [String],
      default: [],
    },

    razorpayOrderId: String,

    razorpayPaymentId: String,

    paymentStatus: {
      type: String,
      enum: [
        "PENDING",
        "PAID",
        "FAILED",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
      default: "PENDING",
    },

    // ----------------------------------------------
    // REFUND MANAGEMENT
    // ----------------------------------------------

    refunds: {
      type: [refundSchema],
      default: [],
    },

    refundedAmount: {
      type: Number,
      default: 0,
      min: 0,
    },

    refundStatus: {
      type: String,
      enum: [
        "NONE",
        "PENDING",
        "PARTIALLY_REFUNDED",
        "REFUNDED",
      ],
      default: "NONE",
    },

    // ----------------------------------------------
    // ORDER STATUS
    // ----------------------------------------------

    orderStatus: {
      type: String,
      enum: [
        "PENDING",
        "CONFIRMED",
        "PROCESSING",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
      ],
      default: "PENDING",
    },

    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },

    // ----------------------------------------------
    // INVENTORY
    // ----------------------------------------------

    inventoryStatus: {
      type: String,
      enum: [
        "RESERVED",
        "COMMITTED",
        "RELEASED",
        "EXPIRED",
      ],
    },

    reservationExpiresAt: Date,

    inventoryCommittedAt: Date,

    inventoryReleasedAt: Date,

    // ----------------------------------------------
    // PAYMENT CONFIRMATION
    // ----------------------------------------------

    isPaid: {
      type: Boolean,
      default: false,
    },

    paidAt: Date,

    // COD collection audit details (set only by an authorized admin)
    codCollectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    codCollectedAt: {
      type: Date,
      default: null,
    },

    codCollectionNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },

    deliveredAt: Date,
  },
  {
    timestamps: true,
  }
);

// --------------------------------------------------
// INDEXES
// --------------------------------------------------

orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ orderStatus: 1 });

orderSchema.index({
  inventoryStatus: 1,
  reservationExpiresAt: 1,
});

orderSchema.index({
  "refunds.razorpayRefundId": 1,
});

orderSchema.index({
  "refunds.idempotencyKey": 1,
});

const Order = mongoose.model("Order", orderSchema);

module.exports = Order;
