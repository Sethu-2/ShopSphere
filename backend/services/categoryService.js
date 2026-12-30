
const mongoose = require("mongoose");

const Category = require("../models/Category");
const Product = require("../models/Product");

// Create a business error with an HTTP-compatible status.
class CategoryServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "CategoryServiceError";
    this.statusCode = statusCode;
  }
}

// Validate the parent category relationship.
// Only one hierarchy level is supported.
const validateParentCategory = async (
  parentCategoryId,
  currentCategoryId = null
) => {
  if (
    parentCategoryId === null ||
    parentCategoryId === undefined ||
    parentCategoryId === ""
  ) {
    return null;
  }

  if (!mongoose.isValidObjectId(parentCategoryId)) {
    throw new CategoryServiceError(
      "Invalid parent category ID",
      400
    );
  }

  if (
    currentCategoryId &&
    String(parentCategoryId) === String(currentCategoryId)
  ) {
    throw new CategoryServiceError(
      "A category cannot be its own parent",
      400
    );
  }

  const parent = await Category.findById(parentCategoryId);

  if (!parent) {
    throw new CategoryServiceError(
      "Parent category not found",
      400
    );
  }

  if (parent.parentCategory) {
    throw new CategoryServiceError(
      "Subcategories cannot have their own subcategories",
      400
    );
  }

  return parent._id;
};

// Create category or subcategory.
const createCategory = async (categoryData) => {
  const {
    name,
    description,
    image,
    parentCategory,
  } = categoryData;

  const validatedParent = await validateParentCategory(
    parentCategory
  );

  return Category.create({
    name,
    description,
    image,
    parentCategory: validatedParent,
  });
};

// Retrieve categories with optional filters.
const getAllCategories = async (filters) => {
  const { parentCategory, type } = filters;

  const query = {};

  if (parentCategory) {
    if (!mongoose.isValidObjectId(parentCategory)) {
      throw new CategoryServiceError(
        "Invalid parent category ID",
        400
      );
    }

    query.parentCategory = parentCategory;
  } else if (type === "main") {
    query.parentCategory = null;
  } else if (type === "sub") {
    query.parentCategory = { $ne: null };
  }

  const categories = await Category.find(query)
    .populate("parentCategory", "name")
    .sort({ name: 1 });

  return categories;
};

// Retrieve one category and its direct subcategories.
const getSingleCategory = async (categoryId) => {
  if (!mongoose.isValidObjectId(categoryId)) {
    throw new CategoryServiceError(
      "Invalid category ID",
      400
    );
  }

  const category = await Category.findById(categoryId)
    .populate("parentCategory", "name");

  if (!category) {
    throw new CategoryServiceError(
      "Category not found",
      404
    );
  }

  const subcategories = await Category.find({
    parentCategory: category._id,
  }).sort({ name: 1 });

  return {
    category,
    subcategories,
  };
};

// Update category and validate hierarchy changes.
const updateCategory = async (categoryId, updates) => {
  if (!mongoose.isValidObjectId(categoryId)) {
    throw new CategoryServiceError(
      "Invalid category ID",
      400
    );
  }

  const category = await Category.findById(categoryId);

  if (!category) {
    throw new CategoryServiceError(
      "Category not found",
      404
    );
  }

  const {
    name,
    description,
    image,
    isActive,
    parentCategory,
  } = updates;

  const updateData = {};

  if (name !== undefined) updateData.name = name;
  if (description !== undefined) {
    updateData.description = description;
  }
  if (image !== undefined) updateData.image = image;
  if (isActive !== undefined) updateData.isActive = isActive;

  if (parentCategory !== undefined) {
    const validatedParent = await validateParentCategory(
      parentCategory,
      category._id
    );

    // A category with children must remain a main category.
    const hasChildren = await Category.exists({
      parentCategory: category._id,
    });

    if (hasChildren && validatedParent) {
      throw new CategoryServiceError(
        "A main category with subcategories cannot become a subcategory",
        400
      );
    }

    updateData.parentCategory = validatedParent;
  }

  Object.assign(category, updateData);

  await category.save();

  return category;
};

// Prevent deleting categories referenced by products or children.
const deleteCategory = async (categoryId) => {
  if (!mongoose.isValidObjectId(categoryId)) {
    throw new CategoryServiceError(
      "Invalid category ID",
      400
    );
  }

  const category = await Category.findById(categoryId);

  if (!category) {
    throw new CategoryServiceError(
      "Category not found",
      404
    );
  }

  const [productsExist, childrenExist] = await Promise.all([
    Product.exists({ category: category._id }),
    Category.exists({ parentCategory: category._id }),
  ]);

  if (productsExist) {
    throw new CategoryServiceError(
      "Cannot delete category. Products are assigned to it.",
      400
    );
  }

  if (childrenExist) {
    throw new CategoryServiceError(
      "Cannot delete category. Subcategories are assigned to it.",
      400
    );
  }

  await Category.findByIdAndDelete(category._id);
};

module.exports = {
  createCategory,
  getAllCategories,
  getSingleCategory,
  updateCategory,
  deleteCategory,
};
