// Keep response construction consistent while allowing existing API contracts
// to retain their current message and payload fields.
const sendSuccess = (res, statusCode, message, data = {}) => {
  return res.status(statusCode).json({
    message,
    ...data,
  });
};

const sendError = (res, statusCode, message, details = {}) => {
  return res.status(statusCode).json({
    message,
    ...details,
  });
};

module.exports = {
  sendSuccess,
  sendError,
};
