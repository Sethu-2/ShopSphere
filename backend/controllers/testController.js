const { sendSuccess } = require("../utils/apiResponse");

const testController = (req, res) => {
  return sendSuccess(res, 200, "ShopSphere backend connected successfully", {
    success: true,
  });
};

module.exports = testController;
