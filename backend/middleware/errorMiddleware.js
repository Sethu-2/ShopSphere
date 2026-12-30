const mongoose = require("mongoose");
const multer = require("multer");
const AppError = require("../utils/AppError");
const { sendError } = require("../utils/apiResponse");

const normalizeError = (error) => {
  if (error instanceof AppError) return error;

  // Multer upload errors
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return new AppError("Each image must be smaller than 5 MB", 400, "UPLOAD_FILE_TOO_LARGE");
    }
    if (error.code === "LIMIT_FILE_COUNT" || error.code === "LIMIT_UNEXPECTED_FILE") {
      return new AppError("You can upload a maximum of 5 images", 400, "UPLOAD_LIMIT_EXCEEDED");
    }
    return new AppError(error.message, 400, "UPLOAD_ERROR");
  }

  if (error.message === "Only JPEG, PNG and WebP images are allowed") {
    return new AppError(error.message, 400, "INVALID_IMAGE_TYPE");
  }

  // Mongoose errors
  if (error instanceof mongoose.Error.ValidationError) {
    const details = Object.values(error.errors).map((item) => ({
      field: item.path,
      message: item.message,
    }));
    return new AppError("Validation failed", 400, "VALIDATION_ERROR", { errors: details });
  }

  if (error instanceof mongoose.Error.CastError) {
    return new AppError("Invalid resource identifier", 400, "INVALID_ID");
  }

  if (error?.code === 11000) {
    return new AppError("A record with this value already exists", 409, "DUPLICATE_RESOURCE");
  }

  // JSON parser errors
  if (error?.type === "entity.parse.failed") {
    return new AppError("Invalid JSON request body", 400, "INVALID_JSON");
  }

  return new AppError("Internal server error", 500, "INTERNAL_SERVER_ERROR");
};

const errorMiddleware = (error, req, res, next) => {
  if (res.headersSent) return next(error);

  const normalized = normalizeError(error);

  if (normalized.statusCode >= 500) {
    console.error("Unhandled API error:", error);
  }

  const details = {
    ...(normalized.code ? { code: normalized.code } : {}),
    ...(normalized.details || {}),
  };

  // Do not expose stack traces, database messages, provider payloads or secrets.
  return sendError(res, normalized.statusCode, normalized.message, details);
};

module.exports = errorMiddleware;
