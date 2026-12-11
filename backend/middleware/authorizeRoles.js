
const authorizeRoles = (...roles) => {
  return (req, res, next) => {

    // Check whether user's role is allowed
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Access denied. You do not have permission.",
      });
    }

    // Allow access
    next();
  };
};

module.exports = authorizeRoles;
