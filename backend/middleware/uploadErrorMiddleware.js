const AppError = require("../utils/AppError");

const uploadErrorMiddleware = (err, req, res, next) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return next(new AppError("Each image must be smaller than 5 MB", 400, "UPLOAD_FILE_TOO_LARGE"));
  }

  if (err?.code === "LIMIT_FILE_COUNT" || err?.code === "LIMIT_UNEXPECTED_FILE") {
    return next(new AppError("You can upload a maximum of 5 images", 400, "UPLOAD_LIMIT_EXCEEDED"));
  }

  if (err?.message === "Only JPEG, PNG and WebP images are allowed") {
    return next(new AppError(err.message, 400, "INVALID_IMAGE_TYPE"));
  }

  return next(err);
};

module.exports = uploadErrorMiddleware;
