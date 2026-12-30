const AppError = require("../utils/AppError");

const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("Access denied. You do not have permission.", 403, "FORBIDDEN"));
    }
    return next();
  };
};

module.exports = authorizeRoles;
