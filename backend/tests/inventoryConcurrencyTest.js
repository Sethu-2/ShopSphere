
const dns = require("dns");

// Use reliable DNS servers for MongoDB Atlas SRV lookup
dns.setServers(["8.8.8.8", "1.1.1.1"]);


require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("../models/Product");
const { reserveInventory, releaseInventory } = require("../utils/inventoryUtils");

// Run one reservation inside its own MongoDB transaction
const attemptReservation = async (productId, quantity) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await reserveInventory(
        [{ product: productId, quantity }],
        session
      );
    });

    return { success: true };
  } catch (error) {
    if (
      typeof error.message === "string" &&
      error.message.startsWith("INSUFFICIENT_STOCK:")
    ) {
      return { success: false, reason: "INSUFFICIENT_STOCK" };
    }

    throw error;
  } finally {
    await session.endSession();
  }
};

// Release successful test reservations so the real inventory is restored
const releaseTestReservation = async (productId, quantity) => {
  const session = await mongoose.startSession();

  try {
    await session.withTransaction(async () => {
      await releaseInventory(
        [{ product: productId, quantity }],
        session
      );
    });
  } finally {
    await session.endSession();
  }
};

const runTest = async () => {
  const productId = process.argv[2];
  const quantity = Number(process.argv[3]);

  if (
    !productId ||
    !mongoose.isValidObjectId(productId) ||
    !Number.isInteger(quantity) ||
    quantity < 1
  ) {
    throw new Error(
      "Usage: node tests/inventoryConcurrencyTest.js <PRODUCT_ID> <QUANTITY>"
    );
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected for concurrency test.");

  const product = await Product.findById(productId).lean();

  if (!product) {
    throw new Error("Product not found.");
  }

  const availableStock =
    product.stock - (product.reservedStock || 0);

  console.log("Product:", product.name);
  console.log("Physical stock:", product.stock);
  console.log("Already reserved:", product.reservedStock || 0);
  console.log("Available stock:", availableStock);
  console.log("Quantity per customer:", quantity);

  if (
    availableStock < quantity ||
    availableStock >= quantity * 2
  ) {
    throw new Error(
      `Test requires available stock >= ${quantity} and < ${quantity * 2}. Adjust the test quantity or choose another product.`
    );
  }

  console.log("\nStarting two simultaneous reservations...\n");

  const results = await Promise.all([
    attemptReservation(productId, quantity),
    attemptReservation(productId, quantity),
  ]);

  const successfulCount = results.filter(
    (result) => result.success
  ).length;

  console.log("Reservation results:", results);
  console.log("Successful reservations:", successfulCount);

  // Restore every successful test reservation
  for (let i = 0; i < successfulCount; i++) {
    await releaseTestReservation(productId, quantity);
  }

  const finalProduct = await Product.findById(productId).lean();

  console.log("\nInventory after cleanup:");
  console.log("Physical stock:", finalProduct.stock);
  console.log("Reserved stock:", finalProduct.reservedStock);

  if (
    successfulCount === 1 &&
    finalProduct.reservedStock === (product.reservedStock || 0)
  ) {
    console.log("\nPASS: Only one simultaneous reservation succeeded.");
    console.log("PASS: Test reservations were cleaned up.");
  } else {
    throw new Error(
      "FAIL: Concurrency test did not produce the expected result."
    );
  }
};

runTest()
  .catch((error) => {
    console.error("\nConcurrency test error:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
