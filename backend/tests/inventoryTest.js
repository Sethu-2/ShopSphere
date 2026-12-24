
require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("../models/Product");
const {
  reserveInventory,
  releaseInventory,
} = require("../utils/inventoryUtils");

const testReservation = async () => {
  let session;

  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB connected");

    // Find an existing product with sufficient stock
    const product = await Product.findOne({
      stock: { $gte: 10 },
    });

    if (!product) {
      throw new Error("No suitable test product found");
    }

    console.log("Before reservation:", {
      stock: product.stock,
      reservedStock: product.reservedStock,
    });

    session = await mongoose.startSession();

    await session.withTransaction(async () => {
      await reserveInventory(
        [{ product: product._id, quantity: 2 }],
        session
      );
    });

    const updatedProduct = await Product.findById(product._id);

    console.log("After reservation:", {
      stock: updatedProduct.stock,
      reservedStock: updatedProduct.reservedStock,
      availableStock:
        updatedProduct.stock - updatedProduct.reservedStock,
    });

    // Release the test reservation
await session.withTransaction(async () => {
  await releaseInventory(
    [{ product: product._id, quantity: 2 }],
    session
  );
});

const finalProduct = await Product.findById(product._id);

console.log("After cleanup:", {
  stock: finalProduct.stock,
  reservedStock: finalProduct.reservedStock,
  availableStock: finalProduct.stock - finalProduct.reservedStock,
});

  } catch (error) {
    console.error("Test failed:", error.message);
  } finally {
    if (session) await session.endSession();
    await mongoose.disconnect();
  }
};

testReservation();
