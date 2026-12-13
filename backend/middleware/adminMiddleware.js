
const admin = (req, res, next) => {
  // Check whether logged-in user is an admin
  if (req.user && req.user.role === "admin") {
    return next();
  }

  return res.status(403).json({
    message: "Access denied. Admin privileges required",
  });
};

module.exports = admin;
