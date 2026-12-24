
require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("../models/Product");

const {
  reserveInventory,
} = require("../utils/inventoryUtils");

const testInsufficientStock = async () => {
  let session;

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");

    // Find the dedicated test product
    const product = await Product.findOne({ stock: 23 });

    if (!product) {
      throw new Error("Test product not found");
    }

    const availableStock =
      product.stock - product.reservedStock;

    console.log("Available stock:", availableStock);
    console.log("Requested quantity: 24");

    session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        await reserveInventory(
          [{ product: product._id, quantity: 24 }],
          session
        );
      });

      console.log("ERROR: Reservation should have failed");

    } catch (error) {
      if (error.message.startsWith("INSUFFICIENT_STOCK:")) {
        console.log("PASS: Insufficient stock rejected");
      } else {
        throw error;
      }
    }

    const updatedProduct = await Product.findById(product._id);

    console.log("After test:", {
      stock: updatedProduct.stock,
      reservedStock: updatedProduct.reservedStock,
      availableStock:
        updatedProduct.stock - updatedProduct.reservedStock,
    });

  } catch (error) {
    console.error("Test failed:", error.message);
  } finally {
    if (session) await session.endSession();
    await mongoose.disconnect();
  }
};

testInsufficientStock();
