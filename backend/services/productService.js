
const mongoose = require("mongoose");

const Product = require("../models/Product");
const Category = require("../models/Category");
const uploadToCloudinary = require("../utils/uploadToCloudinary");

// Business error for product operations.
class ProductServiceError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = "ProductServiceError";
    this.statusCode = statusCode;
  }
}

// Convert request images into an array.
const parseImages = (images) => {
  if (!images) return [];

  if (Array.isArray(images)) {
    return images;
  }

  if (typeof images === "string") {
    try {
      const parsedImages = JSON.parse(images);

      return Array.isArray(parsedImages)
        ? parsedImages
        : [images];
    } catch {
      return [images];
    }
  }

  return [];
};

// Upload selected files to Cloudinary.
const uploadProductImages = async (files = []) => {
  const uploadedImages = await Promise.all(
    files.map((file) => uploadToCloudinary(file.buffer))
  );

  // Product schema stores image URLs as strings.
  return uploadedImages.map((image) => image.url);
};

// Validate that the category exists and is active.
const validateCategory = async (categoryId) => {
  if (!mongoose.Types.ObjectId.isValid(categoryId)) {
    throw new ProductServiceError(
      "Invalid category ID",
      400
    );
  }

  const existingCategory = await Category.findOne({
    _id: categoryId,
    isActive: true,
  });

  if (!existingCategory) {
    throw new ProductServiceError(
      "Category not found or inactive",
      404
    );
  }
};

// Create product.
const createProduct = async (productData, files = []) => {
  const {
    name,
    description,
    price,
    category,
    brand,
    stock,
    images,
    isFeatured,
  } = productData;

  await validateCategory(category);

  const uploadedImageUrls = await uploadProductImages(files);
  const existingImageUrls = parseImages(images);

  const product = await Product.create({
    name,
    description,
    price,
    category,
    brand,
    stock,
    images: [
      ...existingImageUrls,
      ...uploadedImageUrls,
    ],
    isFeatured,
  });

  return product;
};

// Build search, filtering and sorting options.
const buildProductQuery = (filters) => {
  const {
    search,
    category,
    minPrice,
    maxPrice,
    sort,
  } = filters;

  const query = {};

  // Search product name or brand.
  if (search) {
    query.$or = [
      {
        name: {
          $regex: search,
          $options: "i",
        },
      },
      {
        brand: {
          $regex: search,
          $options: "i",
        },
      },
    ];
  }

  // Category filter.
  if (category) {
    if (!mongoose.Types.ObjectId.isValid(category)) {
      throw new ProductServiceError(
        "Invalid category ID",
        400
      );
    }

    query.category = category;
  }

  // Price range filter.
  if (
    minPrice !== undefined ||
    maxPrice !== undefined
  ) {
    const min =
      minPrice !== undefined ? Number(minPrice) : 0;

    const max =
      maxPrice !== undefined ? Number(maxPrice) : Infinity;

    if (
      !Number.isFinite(min) ||
      !Number.isFinite(max) ||
      min < 0 ||
      max < 0 ||
      min > max
    ) {
      throw new ProductServiceError(
        "Invalid price range",
        400
      );
    }

    query.price = {};

    if (minPrice !== undefined) {
      query.price.$gte = min;
    }

    if (maxPrice !== undefined) {
      query.price.$lte = max;
    }
  }

  // Sorting options.
  const sortOptions = {};

  if (sort === "price_asc") {
    sortOptions.price = 1;
  } else if (sort === "price_desc") {
    sortOptions.price = -1;
  } else if (sort === "newest") {
    sortOptions.createdAt = -1;
  } else if (sort === "oldest") {
    sortOptions.createdAt = 1;
  }

  return {
    query,
    sortOptions,
  };
};

// Get products with filters and pagination.
const getAllProducts = async (filters) => {
  const {
    page = 1,
    limit = 10,
  } = filters;

  const currentPage = Number(page);
  const productsPerPage = Number(limit);

  if (
    !Number.isInteger(currentPage) ||
    !Number.isInteger(productsPerPage) ||
    currentPage < 1 ||
    productsPerPage < 1 ||
    productsPerPage > 100
  ) {
    throw new ProductServiceError(
      "Invalid pagination parameters",
      400
    );
  }

  const { query, sortOptions } =
    buildProductQuery(filters);

  const skip = (currentPage - 1) * productsPerPage;

  const [products, totalProducts] = await Promise.all([
    Product.find(query)
      .populate("category", "name")
      .sort(sortOptions)
      .skip(skip)
      .limit(productsPerPage),

    Product.countDocuments(query),
  ]);

  const totalPages = Math.ceil(
    totalProducts / productsPerPage
  );

  return {
    currentPage,
    totalPages,
    totalProducts,
    productsPerPage,
    count: products.length,
    products,
  };
};

// Get one product.
const getProductById = async (productId) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ProductServiceError(
      "Invalid product ID",
      400
    );
  }

  const product = await Product.findById(productId)
    .populate("category", "name");

  if (!product) {
    throw new ProductServiceError(
      "Product not found",
      404
    );
  }

  return product;
};

// Update product.
const updateProduct = async (
  productId,
  productData,
  files = []
) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ProductServiceError(
      "Invalid product ID",
      400
    );
  }

  const product = await Product.findById(productId);

  if (!product) {
    throw new ProductServiceError(
      "Product not found",
      404
    );
  }

  // Validate category only when supplied.
  if (productData.category !== undefined) {
    await validateCategory(productData.category);
  }

  // Preserve existing update fields and image URLs.
  const updates = { ...productData };

  if (updates.images !== undefined) {
    updates.images = parseImages(updates.images);
  }

  // Upload newly selected images.
  const uploadedImageUrls = await uploadProductImages(files);

  if (uploadedImageUrls.length > 0) {
    const currentImages =
      updates.images !== undefined
        ? updates.images
        : product.images;

    updates.images = [
      ...currentImages,
      ...uploadedImageUrls,
    ];
  }

  const updatedProduct = await Product.findByIdAndUpdate(
    productId,
    { $set: updates },
    {
      new: true,
      runValidators: true,
    }
  ).populate("category", "name");

  return updatedProduct;
};

// Delete product.
const deleteProduct = async (productId) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new ProductServiceError(
      "Invalid product ID",
      400
    );
  }

  const product = await Product.findByIdAndDelete(productId);

  if (!product) {
    throw new ProductServiceError(
      "Product not found",
      404
    );
  }

  return product;
};

module.exports = {
  createProduct,
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
};
