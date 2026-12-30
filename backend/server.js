const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

const testRoutes = require("./routes/testRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const webhookRoutes = require("./routes/webhookRoutes");

const notFoundMiddleware = require("./middleware/notFoundMiddleware");
const uploadErrorMiddleware = require("./middleware/uploadErrorMiddleware");
const errorMiddleware = require("./middleware/errorMiddleware");

const app = express();
const { startReservationExpiryJob } = require("./jobs/reservationExpiryJob");

app.use(cors());

// Razorpay webhook must receive the raw request body before JSON parsing.
app.use("/api/payments/webhook", webhookRoutes);

app.use(express.json());

app.use("/api/test", testRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);

// Error middleware must be registered after all routes.
// Upload errors are forwarded to the centralized handler.
app.use(uploadErrorMiddleware);
app.use(notFoundMiddleware);
app.use(errorMiddleware);

const startServer = async () => {
  try {
    await connectDB();
    startReservationExpiryJob();

    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => {
      console.log(`ShopSphere server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
