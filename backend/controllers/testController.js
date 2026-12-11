
const testController = (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to ShopSphere API!"
    });
};

module.exports = testController;
