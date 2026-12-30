
const cartService = require("../services/cartService");

// Handle cart service errors consistently
const handleCartError = (res, error, fallbackMessage) => {
  if (error.statusCode) {
    return res.status(error.statusCode).json({
      message: error.message,
      ...error.details,
    });
  }

  return res.status(500).json({
    message: fallbackMessage,
    error: error.message,
  });
};

// Add product to cart
const addToCart = async (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;

    const result = await cartService.addToCart(
      req.user.userId,
      productId,
      quantity
    );

    const { cart, summary } = result;

    return res.status(200).json({
      message: "Product added to cart successfully",
      cartId: cart._id,
      user: cart.user,
      ...summary,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Error adding product to cart"
    );
  }
};

// Get logged-in user's cart
const getCart = async (req, res) => {
  try {
    const result = await cartService.getCart(
      req.user.userId
    );

    if (!result) {
      return res.status(200).json({
        message: "Your cart is empty",
        items: [],
        subtotal: 0,
        total: 0,
      });
    }

    const { cart, summary } = result;

    return res.status(200).json({
      message: "Cart retrieved successfully",
      cartId: cart._id,
      user: cart.user,
      ...summary,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Error retrieving cart"
    );
  }
};

// Update quantity of an existing cart item
const updateCartItem = async (req, res) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;

    const result = await cartService.updateCartItem(
      req.user.userId,
      productId,
      quantity
    );

    const { cart, summary } = result;

    return res.status(200).json({
      message: "Cart item quantity updated successfully",
      cartId: cart._id,
      user: cart.user,
      ...summary,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Error updating cart item quantity"
    );
  }
};

// Remove a product from the user's cart
const removeCartItem = async (req, res) => {
  try {
    const { productId } = req.params;

    const result = await cartService.removeCartItem(
      req.user.userId,
      productId
    );

    const { cart, summary } = result;

    return res.status(200).json({
      message: "Product removed from cart successfully",
      cartId: cart._id,
      user: cart.user,
      ...summary,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Error removing product from cart"
    );
  }
};

// Clear all products from the user's cart
const clearCart = async (req, res) => {
  try {
    const cart = await cartService.clearCart(
      req.user.userId
    );

    return res.status(200).json({
      message: "Cart cleared successfully",
      cartId: cart._id,
      user: cart.user,
      items: [],
      subtotal: 0,
      total: 0,
    });
  } catch (error) {
    return handleCartError(
      res,
      error,
      "Error clearing cart"
    );
  }
};

module.exports = {
  addToCart,
  getCart,
  updateCartItem,
  removeCartItem,
  clearCart,
};
