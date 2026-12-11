
const User = require("../models/User");

// Get logged-in user's profile
const getUserProfile = async (req, res) => {
  try {
    // Find user using ID from verified JWT
    const user = await User.findById(req.user.userId).select("-password");

    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.status(200).json({
      message: "Profile fetched successfully",
      user,
    });

  } catch (error) {
    res.status(500).json({
      message: "Failed to fetch profile",
    });
  }
};


// Admin-only test controller
const adminDashboard = (req, res) => {
  res.status(200).json({
    message: "Welcome to the ShopSphere Admin Dashboard",
    user: req.user,
  });
};


module.exports = {
  getUserProfile,
  adminDashboard,
};