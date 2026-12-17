
const Product = require("../models/Product");
const Category = require("../models/Category");
const mongoose = require("mongoose");
const uploadToCloudinary = require("../utils/uploadToCloudinary");

// Convert images received through the request into an array
const parseImages = (images) => {
  if (!images) return [];

  if (Array.isArray(images)) {
    return images;
  }

  if (typeof images === "string") {
    try {
      const parsedImages = JSON.parse(images);
      return Array.isArray(parsedImages) ? parsedImages : [images];
    } catch {
      return [images];
    }
  }

  return [];
};

// Upload selected files to Cloudinary
const uploadProductImages = async (files = []) => {
  const uploadedImages = await Promise.all(
    files.map((file) => uploadToCloudinary(file.buffer))
  );

  // Keep the existing Product schema compatible: images is [String]
  return uploadedImages.map((image) => image.url);
};


// Create a new product
const createProduct = async (req, res) => {
  try {
    const {
      name,
      description,
      price,
      category,
      brand,
      stock,
      images,
      isFeatured,
    } = req.body;

    // Check whether category ID is valid
    if (!mongoose.Types.ObjectId.isValid(category)) {
      return res.status(400).json({
        message: "Invalid category ID",
      });
    }

    // Check whether category exists and is active
    const existingCategory = await Category.findOne({
      _id: category,
      isActive: true,
    });

    if (!existingCategory) {
      return res.status(404).json({
        message: "Category not found or inactive",
      });
    }

    // Upload newly selected images to Cloudinary
    const uploadedImageUrls = await uploadProductImages(req.files);

    // Keep compatibility with existing image URLs if supplied
    const existingImageUrls = parseImages(images);

    const product = await Product.create({
      name,
      description,
      price,
      category,
      brand,
      stock,
      images: [...existingImageUrls, ...uploadedImageUrls],
      isFeatured,
    });

    res.status(201).json({
      message: "Product created successfully",
      product,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// Get all products with search, category and price filtering
const getAllProducts = async (req, res) => {
  try {
    const {
      search,
      category,
      minPrice,
      maxPrice,
      page = 1,
      limit = 10,
    } = req.query;

    let query = {};

    // Search by product name or brand
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { brand: { $regex: search, $options: "i" } },
      ];
    }

    // Filter products by category ID
    if (category) {
      if (!mongoose.Types.ObjectId.isValid(category)) {
        return res.status(400).json({
          message: "Invalid category ID",
        });
      }

      query.category = category;
    }

    // Filter products by price range
    if (minPrice !== undefined || maxPrice !== undefined) {
      const min = minPrice !== undefined ? Number(minPrice) : 0;
      const max = maxPrice !== undefined ? Number(maxPrice) : Infinity;

      if (
        !Number.isFinite(min) ||
        !Number.isFinite(max) ||
        min < 0 ||
        max < 0 ||
        min > max
      ) {
        return res.status(400).json({
          message: "Invalid price range",
        });
      }

      query.price = {};

      if (minPrice !== undefined) {
        query.price.$gte = min;
      }

      if (maxPrice !== undefined) {
        query.price.$lte = max;
      }
    }

    // Sorting products
    const sort = {};

    if (req.query.sort === "price_asc") {
      sort.price = 1;
    } else if (req.query.sort === "price_desc") {
      sort.price = -1;
    } else if (req.query.sort === "newest") {
      sort.createdAt = -1;
    } else if (req.query.sort === "oldest") {
      sort.createdAt = 1;
    }

    // Pagination
    const currentPage = Number(page);
    const productsPerPage = Number(limit);

    if (
      !Number.isInteger(currentPage) ||
      !Number.isInteger(productsPerPage) ||
      currentPage < 1 ||
      productsPerPage < 1 ||
      productsPerPage > 100
    ) {
      return res.status(400).json({
        message: "Invalid pagination parameters",
      });
    }

    const skip = (currentPage - 1) * productsPerPage;

    const products = await Product.find(query)
      .populate("category", "name")
      .sort(sort)
      .skip(skip)
      .limit(productsPerPage);

    const totalProducts = await Product.countDocuments(query);
    const totalPages = Math.ceil(totalProducts / productsPerPage);

    res.status(200).json({
      message: "Products fetched successfully",
      currentPage,
      totalPages,
      totalProducts,
      productsPerPage,
      count: products.length,
      products,
    });

  } catch (error) {
    res.status(500).json({
      message: "Error fetching products",
      error: error.message,
    });
  }
};


// Get a single product by ID
const getProductById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await Product.findById(id)
      .populate("category", "name");

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.status(200).json({
      message: "Product fetched successfully",
      product,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// Update product
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Validate category if provided
    if (req.body.category !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(req.body.category)) {
        return res.status(400).json({
          message: "Invalid category ID",
        });
      }

      const existingCategory = await Category.findOne({
        _id: req.body.category,
        isActive: true,
      });

      if (!existingCategory) {
        return res.status(404).json({
          message: "Category not found or inactive",
        });
      }
    }

    // Prepare fields to update
    const updates = { ...req.body };

    // Handle image URLs supplied directly, preserving backward compatibility
    if (updates.images !== undefined) {
      updates.images = parseImages(updates.images);
    }

    // Upload any newly selected images
    const uploadedImageUrls = await uploadProductImages(req.files);

    if (uploadedImageUrls.length > 0) {
      const currentImages =
        updates.images !== undefined ? updates.images : product.images;

      updates.images = [...currentImages, ...uploadedImageUrls];
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate("category", "name");

    res.status(200).json({
      message: "Product updated successfully",
      product: updatedProduct,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


// Delete product
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    res.status(200).json({
      message: "Product deleted successfully",
      product,
    });

  } catch (error) {
    res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
};


module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
