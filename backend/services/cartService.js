
const mongoose = require("mongoose");

const Cart = require("../models/Cart");
const Product = require("../models/Product");
const calculateCartTotals = require("../utils/cartUtils");

// Custom error for cart-related business failures
class CartServiceError extends Error {
  constructor(message, statusCode, details = {}) {
    super(message);
    this.name = "CartServiceError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

// Validate MongoDB product ID
const validateProductId = (productId) => {
  if (!mongoose.Types.ObjectId.isValid(productId)) {
    throw new CartServiceError("Invalid product ID", 400);
  }
};

// Validate requested quantity
const validateQuantity = (quantity) => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new CartServiceError(
      "Quantity must be a positive integer",
      400
    );
  }
};

// Populate product information and calculate totals
const buildCartSummary = async (cart) => {
  await cart.populate(
    "items.product",
    "name price images stock brand"
  );

  return {
    cart,
    summary: calculateCartTotals(cart),
  };
};

// Add product to cart
const addToCart = async (userId, productId, quantity = 1) => {
  validateProductId(productId);
  validateQuantity(quantity);

  const product = await Product.findById(productId);

  if (!product) {
    throw new CartServiceError("Product not found", 404);
  }

  let cart = await Cart.findOne({ user: userId });

  const existingItem = cart
    ? cart.items.find(
        (item) => item.product.toString() === productId
      )
    : null;

  const requestedQuantity = existingItem
    ? existingItem.quantity + quantity
    : quantity;

  if (requestedQuantity > product.stock) {
    throw new CartServiceError(
      "Insufficient stock available",
      400
    );
  }

  if (!cart) {
    cart = new Cart({
      user: userId,
      items: [
        {
          product: productId,
          quantity,
        },
      ],
    });
  } else if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cart.items.push({
      product: productId,
      quantity,
    });
  }

  await cart.save();

  return buildCartSummary(cart);
};

// Get logged-in user's cart
const getCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId }).populate(
    "items.product",
    "name price images stock brand"
  );

  if (!cart) {
    return null;
  }

  return {
    cart,
    summary: calculateCartTotals(cart),
  };
};

// Update existing cart item quantity
const updateCartItem = async (userId, productId, quantity) => {
  validateProductId(productId);
  validateQuantity(quantity);

  const cart = await Cart.findOne({ user: userId });

  if (!cart) {
    throw new CartServiceError("Cart not found", 404);
  }

  const cartItem = cart.items.find(
    (item) => item.product.toString() === productId
  );

  if (!cartItem) {
    throw new CartServiceError(
      "Product not found in cart",
      404
    );
  }

  const product = await Product.findById(productId);

  if (!product) {
    throw new CartServiceError("Product not found", 404);
  }

  if (quantity > product.stock) {
    throw new CartServiceError(
      "Insufficient stock available",
      400,
      {
        availableStock: product.stock,
      }
    );
  }

  cartItem.quantity = quantity;

  await cart.save();

  return buildCartSummary(cart);
};

// Remove product from cart
const removeCartItem = async (userId, productId) => {
  validateProductId(productId);

  const cart = await Cart.findOne({ user: userId });

  if (!cart) {
    throw new CartServiceError("Cart not found", 404);
  }

  const existingItem = cart.items.find(
    (item) => item.product.toString() === productId
  );

  if (!existingItem) {
    throw new CartServiceError(
      "Product not found in cart",
      404
    );
  }

  cart.items = cart.items.filter(
    (item) => item.product.toString() !== productId
  );

  await cart.save();

  return buildCartSummary(cart);
};

// Clear all products from cart
const clearCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId });

  if (!cart) {
    throw new CartServiceError("Cart not found", 404);
  }

  cart.items = [];

  await cart.save();

  return cart;
};

module.exports = {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
