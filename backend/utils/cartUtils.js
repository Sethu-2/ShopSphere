
// Calculate cart item totals and overall pricing
const calculateCartTotals = (cart) => {
  // Calculate individual item totals
  const items = cart.items.map((item) => {
    const itemTotal = Number(
      (item.product.price * item.quantity).toFixed(2)
    );

    return {
      product: item.product,
      quantity: item.quantity,
      itemTotal,
    };
  });

  // Calculate subtotal
  const subtotal = Number(
    items.reduce((sum, item) => sum + item.itemTotal, 0).toFixed(2)
  );

  // Currently, total equals subtotal
  const total = subtotal;

  return {
    items,
    subtotal,
    total,
  };
};

module.exports = calculateCartTotals;
