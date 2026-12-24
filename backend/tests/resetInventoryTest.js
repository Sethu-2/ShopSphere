require("dns").setServers(["8.8.8.8", "8.8.4.4"]);
require("dotenv").config();

const mongoose = require("mongoose");
const Product = require("../models/Product");

const reset = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    const product = await Product.findOne({
      stock: 23,
    });

    if (!product) {
      throw new Error("Test product not found");
    }

    product.reservedStock = 0;
    await product.save();

    console.log("Test product reset:", {
      stock: product.stock,
      reservedStock: product.reservedStock,
      availableStock: product.stock - product.reservedStock,
    });

  } catch (error) {
    console.error(error);
  } finally {
    await mongoose.disconnect();
  }
};

reset();
