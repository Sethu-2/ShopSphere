
const Product = require("../models/Product");

// Combine duplicate product entries and validate quantities
const aggregateOrderItems = (orderItems) => {
  const productQuantities = new Map();

  for (const item of orderItems) {
    const productId = item.product?._id || item.product;
    const quantity = item.quantity;

    if (!productId || !Number.isInteger(quantity) || quantity < 1) {
      throw new Error("INVALID_ORDER_ITEM");
    }

    const key = productId.toString();

    productQuantities.set(
      key,
      (productQuantities.get(key) || 0) + quantity
    );
  }

  return Array.from(productQuantities, ([productId, quantity]) => ({
    productId,
    quantity,
  }));
};

// Reserve stock without permanently deducting it
const reserveInventory = async (orderItems, session) => {
  if (!session) throw new Error("TRANSACTION_SESSION_REQUIRED");

  const items = aggregateOrderItems(orderItems);

  for (const item of items) {
    const result = await Product.updateOne(
      {
        _id: item.productId,
        $expr: {
          $gte: [
            {
              $subtract: [
                "$stock",
                { $ifNull: ["$reservedStock", 0] },
              ],
            },
            item.quantity,
          ],
        },
      },
      {
        $inc: {
          reservedStock: item.quantity,
        },
      },
      { session }
    );

    if (result.modifiedCount !== 1) {
      throw new Error(`INSUFFICIENT_STOCK:${item.productId}`);
    }
  }
};

// Permanently deduct stock after the order is committed
const commitInventory = async (orderItems, session) => {
  if (!session) throw new Error("TRANSACTION_SESSION_REQUIRED");

  const items = aggregateOrderItems(orderItems);

  for (const item of items) {
    const result = await Product.updateOne(
      {
        _id: item.productId,
        stock: { $gte: item.quantity },
        reservedStock: { $gte: item.quantity },
      },
      {
        $inc: {
          stock: -item.quantity,
          reservedStock: -item.quantity,
        },
      },
      { session }
    );

    if (result.modifiedCount !== 1) {
      throw new Error(`RESERVATION_NOT_FOUND:${item.productId}`);
    }
  }
};

// Release reserved stock without changing physical stock
const releaseInventory = async (orderItems, session) => {
  if (!session) throw new Error("TRANSACTION_SESSION_REQUIRED");

  const items = aggregateOrderItems(orderItems);

  for (const item of items) {
    const result = await Product.updateOne(
      {
        _id: item.productId,
        reservedStock: { $gte: item.quantity },
      },
      {
        $inc: {
          reservedStock: -item.quantity,
        },
      },
      { session }
    );

    if (result.modifiedCount !== 1) {
      throw new Error(`RESERVATION_NOT_FOUND:${item.productId}`);
    }
  }
};

module.exports = {
  reserveInventory,
  commitInventory,
  releaseInventory,
  aggregateOrderItems,
};
