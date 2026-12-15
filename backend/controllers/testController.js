const testController = (req, res) => {
    res.status(200).json({
        success: true,
        message: "ShopSphere backend connected successfully",
    });
};

module.exports = testController;