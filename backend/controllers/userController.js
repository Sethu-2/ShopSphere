
const userService = require("../services/userService");

// Get logged-in user's profile
const getUserProfile = async (req, res) => {
  try {
    const user = await userService.getUserProfile(
      req.user.userId
    );

    return res.status(200).json({
      message: "Profile fetched successfully",
      user,
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        message: error.message,
      });
    }

    return res.status(500).json({
      message: "Failed to fetch profile",
    });
  }
};

// Admin-only dashboard
const adminDashboard = (req, res) => {
  return res.status(200).json({
    message: "Welcome to the ShopSphere Admin Dashboard",
    user: req.user,
  });
};

module.exports = {
  getUserProfile,
  adminDashboard,
};
