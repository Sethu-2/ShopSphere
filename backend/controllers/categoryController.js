
const categoryService = require("../services/categoryService");

// Handle category service and database errors.
const handleCategoryError = (res, error) => {
  if (error.code === 11000) {
    return res.status(409).json({
      message: "Category already exists",
    });
  }

  if (error.statusCode) {
    return res.status(error.statusCode).json({
      message: error.message,
    });
  }

  return res.status(500).json({
    message: "Server error",
    error: error.message,
  });
};

// Create category or subcategory.
const createCategory = async (req, res) => {
  try {
    const category = await categoryService.createCategory(
      req.body
    );

    return res.status(201).json({
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    return handleCategoryError(res, error);
  }
};

// Get all categories.
const getAllCategories = async (req, res) => {
  try {
    const categories = await categoryService.getAllCategories(
      req.query
    );

    return res.status(200).json({
      count: categories.length,
      categories,
    });
  } catch (error) {
    return handleCategoryError(res, error);
  }
};

// Get one category with its subcategories.
const getSingleCategory = async (req, res) => {
  try {
    const result = await categoryService.getSingleCategory(
      req.params.id
    );

    return res.status(200).json(result);
  } catch (error) {
    return handleCategoryError(res, error);
  }
};

// Update category.
const updateCategory = async (req, res) => {
  try {
    const category = await categoryService.updateCategory(
      req.params.id,
      req.body
    );

    return res.status(200).json({
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    return handleCategoryError(res, error);
  }
};

// Delete category.
const deleteCategory = async (req, res) => {
  try {
    await categoryService.deleteCategory(req.params.id);

    return res.status(200).json({
      message: "Category deleted successfully",
    });
  } catch (error) {
    return handleCategoryError(res, error);
  }
};

module.exports = {
  createCategory,
  getAllCategories,
  getSingleCategory,
  updateCategory,
  deleteCategory,
};
