const AppError = require("../utils/AppError");

const admin = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    return next();
  }

  return next(new AppError("Access denied. Admin privileges required", 403, "FORBIDDEN"));
};

module.exports = admin;
