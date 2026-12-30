const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");

const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(new AppError("Not authorized, no token provided", 401, "AUTH_TOKEN_MISSING"));
  }

  const token = authHeader.split(" ")[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).select("-password");

    if (!user) {
      return next(new AppError("User no longer exists", 401, "AUTH_USER_NOT_FOUND"));
    }

    req.user = {
      userId: user._id,
      role: user.role,
    };

    return next();
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError || error instanceof jwt.JsonWebTokenError) {
      return next(new AppError("Not authorized, invalid or expired token", 401, "AUTH_TOKEN_INVALID"));
    }
    return next(error);
  }
};

module.exports = protect;
