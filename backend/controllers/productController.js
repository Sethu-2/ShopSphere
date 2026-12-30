
const productService = require("../services/productService");

// Handle product service errors.
const handleProductError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  return res.status(500).json({
    message: fallbackMessage,
    error: error.message,
  });
};

// Create product.
const createProduct = async (req, res) => {
  try {
    const product = await productService.createProduct(
      req.body,
      req.files
    );

    return res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Server error"
    );
  }
};

// Get products with filtering and pagination.
const getAllProducts = async (req, res) => {
  try {
    const result = await productService.getAllProducts(
      req.query
    );

    return res.status(200).json({
      message: "Products fetched successfully",
      ...result,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Error fetching products"
    );
  }
};

// Get one product.
const getProductById = async (req, res) => {
  try {
    const product = await productService.getProductById(
      req.params.id
    );

    return res.status(200).json({
      message: "Product fetched successfully",
      product,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Server error"
    );
  }
};

// Update product.
const updateProduct = async (req, res) => {
  try {
    const updatedProduct = await productService.updateProduct(
      req.params.id,
      req.body,
      req.files
    );

    return res.status(200).json({
      message: "Product updated successfully",
      product: updatedProduct,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Server error"
    );
  }
};

// Delete product.
const deleteProduct = async (req, res) => {
  try {
    const product = await productService.deleteProduct(
      req.params.id
    );

    return res.status(200).json({
      message: "Product deleted successfully",
      product,
    });
  } catch (error) {
    return handleProductError(
      res,
      error,
      "Server error"
    );
  }
};

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
