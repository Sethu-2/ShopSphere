
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Trash2, Minus, Plus, ShoppingBag } from 'lucide-react'
import products from '../data/products'

function Cart() {
  // Temporary cart data for frontend development
  const [cartItems, setCartItems] = useState([
    { product: products[0], quantity: 1 },
    { product: products[2], quantity: 2 },
  ])

  const updateQuantity = (productId, change) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.product._id === productId
          ? {
              ...item,
              quantity: item.quantity + change,
            }
          : item
      )
    )
  }

  const removeItem = (productId) => {
    setCartItems((prev) =>
      prev.filter((item) => item.product._id !== productId)
    )
  }

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  )

  if (cartItems.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-6 py-20 text-center">
        <ShoppingBag size={56} className="mx-auto text-gray-400" />

        <h1 className="text-2xl font-bold mt-5">
          Your cart is empty
        </h1>

        <p className="text-gray-500 mt-2">
          Add some products to get started.
        </p>

        <Link
          to="/products"
          className="inline-block mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
        >
          Browse Products
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">

      <h1 className="text-3xl font-bold mb-8">
        Shopping Cart
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* Cart Items */}
        <div className="lg:col-span-2 space-y-5">

          {cartItems.map((item) => (
            <div
              key={item.product._id}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col sm:flex-row gap-5"
            >

              <img
                src={item.product.images[0]}
                alt={item.product.name}
                className="w-full sm:w-32 h-32 object-contain bg-gray-50 rounded-lg"
              />

              <div className="flex-1">

                <h2 className="font-semibold text-lg">
                  {item.product.name}
                </h2>

                <p className="text-gray-500 text-sm mt-1">
                  {item.product.brand}
                </p>

                <p className="font-bold text-lg mt-3">
                  ₹{item.product.price.toLocaleString('en-IN')}
                </p>

                <div className="flex items-center gap-4 mt-4">

                  <div className="flex items-center border rounded-lg">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.product._id, -1)}
                      disabled={item.quantity <= 1}
                      className="p-2 disabled:opacity-40"
                    >
                      <Minus size={16} />
                    </button>

                    <span className="px-3">
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      onClick={() => updateQuantity(item.product._id, 1)}
                      disabled={item.quantity >= item.product.stock}
                      className="p-2 disabled:opacity-40"
                    >
                      <Plus size={16} />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeItem(item.product._id)}
                    className="flex items-center gap-1 text-red-600 text-sm hover:text-red-800"
                  >
                    <Trash2 size={16} />
                    Remove
                  </button>

                </div>
              </div>

              <div className="font-bold text-lg">
                ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
              </div>

            </div>
          ))}

        </div>

        {/* Order Summary */}
        <div className="bg-white border border-gray-200 rounded-xl p-6 h-fit">

          <h2 className="text-xl font-bold mb-5">
            Order Summary
          </h2>

          <div className="flex justify-between text-gray-600 mb-3">
            <span>Subtotal</span>
            <span>₹{subtotal.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between text-gray-600 mb-4">
            <span>Shipping</span>
            <span>Calculated at checkout</span>
          </div>

          <div className="border-t pt-4 flex justify-between font-bold text-lg">
            <span>Total</span>
            <span>₹{subtotal.toLocaleString('en-IN')}</span>
          </div>

          <Link
            to="/checkout"
            className="block text-center bg-blue-600 text-white py-3 rounded-lg mt-6 hover:bg-blue-700"
          >
            Proceed to Checkout
          </Link>

          <Link
            to="/products"
            className="block text-center text-blue-600 mt-4 text-sm"
          >
            Continue Shopping
          </Link>

        </div>
      </div>
    </div>
  )
}

export default Cart
