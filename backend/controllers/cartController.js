
const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const calculateCartTotals = require("../utils/cartUtils");

// Add product to cart
const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    // Validate product ID
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    // Validate quantity
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Quantity must be a positive integer",
      });
    }

    // Check whether product exists
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Get authenticated user's ID
    const userId = req.user.userId;

    // Find user's existing cart
    let cart = await Cart.findOne({ user: userId });

    // Find whether product already exists in cart
    const existingItem = cart
      ? cart.items.find(
          (item) => item.product.toString() === productId
        )
      : null;

    // Calculate requested total quantity
    const requestedQuantity = existingItem
      ? existingItem.quantity + quantity
      : quantity;

    // Check available stock
    if (requestedQuantity > product.stock) {
      return res.status(400).json({
        message: "Insufficient stock available",
      });
    }

    // Create cart if user doesn't have one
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

    // Save cart
    await cart.save();

    // Populate product details
    await cart.populate(
      "items.product",
      "name price images stock brand"
    );

    // Calculate cart totals
    const cartSummary = calculateCartTotals(cart);

    return res.status(200).json({
      message: "Product added to cart successfully",
      cartId: cart._id,
      user: cart.user,
      ...cartSummary,
    });

  } catch (error) {
    return res.status(500).json({
      message: "Error adding product to cart",
      error: error.message,
    });
  }
};


// Get logged-in user's cart
const getCart = async (req, res) => {
  try {
    // Get authenticated user's ID
    const userId = req.user.userId;

    // Find user's cart and populate product details
    const cart = await Cart.findOne({ user: userId }).populate(
      "items.product",
      "name price images stock brand"
    );

    // Handle empty cart
    if (!cart) {
      return res.status(200).json({
        message: "Your cart is empty",
        items: [],
        subtotal: 0,
        total: 0,
      });
    }

    // Calculate cart totals
    const cartSummary = calculateCartTotals(cart);

    return res.status(200).json({
      message: "Cart retrieved successfully",
      cartId: cart._id,
      user: cart.user,
      ...cartSummary,
    });

  } catch (error) {
    return res.status(500).json({
      message: "Error retrieving cart",
      error: error.message,
    });
  }
};


// Update quantity of an existing cart item
const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    // Validate product ID
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    // Validate quantity
    if (!Number.isInteger(quantity) || quantity < 1) {
      return res.status(400).json({
        message: "Quantity must be a positive integer",
      });
    }

    // Get authenticated user's ID
    const userId = req.user.userId;

    // Find user's cart
    const cart = await Cart.findOne({ user: userId });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found",
      });
    }

    // Find product in cart
    const cartItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (!cartItem) {
      return res.status(404).json({
        message: "Product not found in cart",
      });
    }

    // Check whether product exists in database
    const product = await Product.findById(productId);

    if (!product) {
      return res.status(404).json({
        message: "Product not found",
      });
    }

    // Check available stock
    if (quantity > product.stock) {
      return res.status(400).json({
        message: "Insufficient stock available",
        availableStock: product.stock,
      });
    }

    // Update quantity
    cartItem.quantity = quantity;

    // Save updated cart
    await cart.save();

    // Populate product details
    await cart.populate(
      "items.product",
      "name price images stock brand"
    );

    // Calculate cart totals
    const cartSummary = calculateCartTotals(cart);

    return res.status(200).json({
      message: "Cart item quantity updated successfully",
      cartId: cart._id,
      user: cart.user,
      ...cartSummary,
    });

  } catch (error) {
    return res.status(500).json({
      message: "Error updating cart item quantity",
      error: error.message,
    });
  }
};


// Remove a product from the user's cart
const removeCartItem = async (req, res) => {
  try {
    const { productId } = req.params;

    // Validate product ID
    if (!mongoose.Types.ObjectId.isValid(productId)) {
      return res.status(400).json({
        message: "Invalid product ID",
      });
    }

    // Get authenticated user's ID
    const userId = req.user.userId;

    // Find user's cart
    const cart = await Cart.findOne({ user: userId });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found",
      });
    }

    // Check whether product exists in cart
    const existingItem = cart.items.find(
      (item) => item.product.toString() === productId
    );

    if (!existingItem) {
      return res.status(404).json({
        message: "Product not found in cart",
      });
    }

    // Remove product from cart
    cart.items = cart.items.filter(
      (item) => item.product.toString() !== productId
    );

    // Save updated cart
    await cart.save();

    // Populate remaining product details
    await cart.populate(
      "items.product",
      "name price images stock brand"
    );

    // Calculate cart totals
    const cartSummary = calculateCartTotals(cart);

    return res.status(200).json({
      message: "Product removed from cart successfully",
      cartId: cart._id,
      user: cart.user,
      ...cartSummary,
    });

  } catch (error) {
    return res.status(500).json({
      message: "Error removing product from cart",
      error: error.message,
    });
  }
};



 // Clear all products from the user's cart
const clearCart = async (req, res) => {
  try {
    // Get authenticated user's ID
    const userId = req.user.userId;

    // Find user's cart
    const cart = await Cart.findOne({ user: userId });

    if (!cart) {
      return res.status(404).json({
        message: "Cart not found",
      });
    }

    // Remove all items from cart
    cart.items = [];

    // Save updated cart
    await cart.save();

    return res.status(200).json({
      message: "Cart cleared successfully",
      cartId: cart._id,
      user: cart.user,
      items: [],
      subtotal: 0,
      total: 0,
    });

  } catch (error) {
    return res.status(500).json({
      message: "Error clearing cart",
      error: error.message,
    });
  }
};


// Export controllers
module.exports = {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
