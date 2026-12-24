
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Import database connection
const connectDB = require("./config/db");

// Import routes
const testRoutes = require("./routes/testRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const productRoutes = require("./routes/productRoutes");
const cartRoutes = require("./routes/cartRoutes");
const orderRoutes = require("./routes/orderRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const webhookRoutes = require("./routes/webhookRoutes");
const uploadErrorMiddleware = require("./middleware/uploadErrorMiddleware");

const app = express();
const {
  startReservationExpiryJob,
} = require("./jobs/reservationExpiryJob");

// Middleware
app.use(cors());

// Razorpay webhook must receive the raw request body
app.use("/api/payments/webhook", webhookRoutes);

// Parse JSON for all other API routes
app.use(express.json());

// API routes
app.use("/api/test", testRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/products", productRoutes);
app.use("/api/cart", cartRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payments", paymentRoutes);
// Image upload error handling
app.use(uploadErrorMiddleware);

// Start server after database connection
const startServer = async () => {
    try {
        await connectDB();

// Start automatic inventory reservation expiry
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
