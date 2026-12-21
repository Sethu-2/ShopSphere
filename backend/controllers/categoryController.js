const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");

// Only one level of hierarchy is supported: main category -> subcategory.
const validateParentCategory = async (parentCategoryId, currentCategoryId = null) => {
  if (parentCategoryId === null || parentCategoryId === undefined || parentCategoryId === "") {
    return { valid: true, parentCategory: null };
  }

  if (!mongoose.isValidObjectId(parentCategoryId)) {
    return { valid: false, message: "Invalid parent category ID" };
  }

  if (currentCategoryId && String(parentCategoryId) === String(currentCategoryId)) {
    return { valid: false, message: "A category cannot be its own parent" };
  }

  const parent = await Category.findById(parentCategoryId);

  if (!parent) {
    return { valid: false, message: "Parent category not found" };
  }

  if (parent.parentCategory) {
    return { valid: false, message: "Subcategories cannot have their own subcategories" };
  }

  return { valid: true, parentCategory: parent._id };
};

// Create a category or subcategory (Admin only).
const createCategory = async (req, res) => {
  try {
    const { name, description, image, parentCategory } = req.body;

    const parentCheck = await validateParentCategory(parentCategory);
    if (!parentCheck.valid) {
      return res.status(400).json({ message: parentCheck.message });
    }

    const category = await Category.create({
      name,
      description,
      image,
      parentCategory: parentCheck.parentCategory,
    });

    return res.status(201).json({
      message: "Category created successfully",
      category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Category already exists" });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Get categories. Use ?parentCategory=<id> to retrieve a parent's children.
// Use ?type=main for main categories or ?type=sub for subcategories.
const getAllCategories = async (req, res) => {
  try {
    const filter = {};

    if (req.query.parentCategory) {
      if (!mongoose.isValidObjectId(req.query.parentCategory)) {
        return res.status(400).json({ message: "Invalid parent category ID" });
      }
      filter.parentCategory = req.query.parentCategory;
    } else if (req.query.type === "main") {
      filter.parentCategory = null;
    } else if (req.query.type === "sub") {
      filter.parentCategory = { $ne: null };
    }

    const categories = await Category.find(filter)
      .populate("parentCategory", "name")
      .sort({ name: 1 });

    return res.status(200).json({
      count: categories.length,
      categories,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Get one category with its parent and direct subcategories.
const getSingleCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }

    const category = await Category.findById(req.params.id)
      .populate("parentCategory", "name");

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    const subcategories = await Category.find({ parentCategory: category._id })
      .sort({ name: 1 });

    return res.status(200).json({ category, subcategories });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// Update category fields, including its parent relationship.
const updateCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    const { name, description, image, isActive, parentCategory } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (image !== undefined) updates.image = image;
    if (isActive !== undefined) updates.isActive = isActive;

    if (parentCategory !== undefined) {
      const parentCheck = await validateParentCategory(parentCategory, category._id);
      if (!parentCheck.valid) {
        return res.status(400).json({ message: parentCheck.message });
      }

      // A category with children must remain a main category.
      const hasChildren = await Category.exists({ parentCategory: category._id });
      if (hasChildren && parentCheck.parentCategory) {
        return res.status(400).json({
          message: "A main category with subcategories cannot become a subcategory",
        });
      }

      updates.parentCategory = parentCheck.parentCategory;
    }

    Object.assign(category, updates);
    await category.save();

    return res.status(200).json({
      message: "Category updated successfully",
      category,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Category name already exists" });
    }

    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

// A category cannot be deleted while products or subcategories reference it.
const deleteCategory = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid category ID" });
    }

    const category = await Category.findById(req.params.id);

    if (!category) {
      return res.status(404).json({ message: "Category not found" });
    }

    const [productsExist, childrenExist] = await Promise.all([
      Product.exists({ category: category._id }),
      Category.exists({ parentCategory: category._id }),
    ]);

    if (productsExist) {
      return res.status(400).json({
        message: "Cannot delete category. Products are assigned to it.",
      });
    }

    if (childrenExist) {
      return res.status(400).json({
        message: "Cannot delete category. Subcategories are assigned to it.",
      });
    }

    await Category.findByIdAndDelete(category._id);

    return res.status(200).json({ message: "Category deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};

module.exports = {
  createCategory,
  getAllCategories,
  getSingleCategory,
  updateCategory,
  deleteCategory,
};
