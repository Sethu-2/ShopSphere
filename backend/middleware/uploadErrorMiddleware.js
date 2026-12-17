const multer = require("multer");

const uploadErrorMiddleware = (err, req, res, next) => {
    // Handle Multer-specific errors
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return res.status(400).json({
                message: "Each image must be smaller than 5 MB",
            });
        }

        if (err.code === "LIMIT_FILE_COUNT") {
            return res.status(400).json({
                message: "You can upload a maximum of 5 images",
            });
        }

        return res.status(400).json({
            message: err.message,
        });
    }

    // Handle unsupported image formats
    if (
        err.message ===
        "Only JPEG, PNG and WebP images are allowed"
    ) {
        return res.status(400).json({
            message: err.message,
        });
    }

    // Pass unrelated errors to Express's default error handler
    next(err);
};

module.exports = uploadErrorMiddleware;