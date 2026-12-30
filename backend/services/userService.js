
const User = require("../models/User");

class UserServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "UserServiceError";
    this.statusCode = statusCode;
  }
}

// Get logged-in user's profile
const getUserProfile = async (userId) => {
  const user = await User.findById(userId).select("-password");

  if (!user) {
    throw new UserServiceError("User not found", 404);
  }

  return user;
};

module.exports = {
  UserServiceError,
  getUserProfile,
};
