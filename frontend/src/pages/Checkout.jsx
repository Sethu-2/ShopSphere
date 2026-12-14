
import { useState } from 'react'
import { Link } from 'react-router-dom'
import products from '../data/products'

function Checkout() {
  const [shippingAddress, setShippingAddress] = useState({
    fullName: '',
    phone: '',
    address: '',
    city: '',
    state: '',
    postalCode: '',
    country: 'India',
  })

  const [paymentMethod, setPaymentMethod] = useState('COD')

  // Temporary order summary for frontend development
  const checkoutItems = [
    { product: products[0], quantity: 1 },
    { product: products[2], quantity: 2 },
  ]

  const total = checkoutItems.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  )

  const handleChange = (e) => {
    const { name, value } = e.target

    setShippingAddress((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()

    const orderData = {
      shippingAddress,
      paymentMethod,
      items: checkoutItems,
      total,
    }

    console.log('Checkout data:', orderData)
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">

      <h1 className="text-3xl font-bold mb-8">
        Checkout
      </h1>

      <form onSubmit={handleSubmit}>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

          {/* Shipping Address */}
          <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-6">

            <h2 className="text-xl font-bold mb-6">
              Shipping Address
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

              <div>
                <label className="block text-sm font-medium mb-2">
                  Full Name
                </label>

                <input
                  type="text"
                  name="fullName"
                  value={shippingAddress.fullName}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="Enter full name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Phone Number
                </label>

                <input
                  type="tel"
                  name="phone"
                  value={shippingAddress.phone}
                  onChange={handleChange}
                  required
                  pattern="[0-9]{10}"
                  title="Enter a valid 10-digit phone number"
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="10-digit mobile number"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-2">
                  Address
                </label>

                <textarea
                  name="address"
                  value={shippingAddress.address}
                  onChange={handleChange}
                  required
                  rows={3}
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="House number, street, area"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  City
                </label>

                <input
                  type="text"
                  name="city"
                  value={shippingAddress.city}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="City"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  State
                </label>

                <input
                  type="text"
                  name="state"
                  value={shippingAddress.state}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="State"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  PIN Code
                </label>

                <input
                  type="text"
                  name="postalCode"
                  value={shippingAddress.postalCode}
                  onChange={handleChange}
                  required
                  pattern="[0-9]{6}"
                  title="Enter a valid 6-digit PIN code"
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                  placeholder="6-digit PIN code"
                />
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Country
                </label>

                <input
                  type="text"
                  name="country"
                  value={shippingAddress.country}
                  onChange={handleChange}
                  required
                  className="w-full border border-gray-300 rounded-lg px-4 py-3"
                />
              </div>

            </div>

            {/* Payment Method */}
            <div className="border-t border-gray-200 mt-8 pt-6">

              <h2 className="text-xl font-bold mb-5">
                Payment Method
              </h2>

              <div className="space-y-4">

                <label className="flex items-center gap-3 border rounded-lg p-4 cursor-pointer">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />

                  <div>
                    <p className="font-medium">
                      Cash on Delivery
                    </p>
                    <p className="text-sm text-gray-500">
                      Pay when your order arrives.
                    </p>
                  </div>
                </label>

                <label className="flex items-center gap-3 border rounded-lg p-4 cursor-pointer">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="ONLINE"
                    checked={paymentMethod === 'ONLINE'}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />

                  <div>
                    <p className="font-medium">
                      Online Payment
                    </p>
                    <p className="text-sm text-gray-500">
                      Pay using an online payment gateway.
                    </p>
                  </div>
                </label>

              </div>
            </div>

          </div>

          {/* Order Summary */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 h-fit">

            <h2 className="text-xl font-bold mb-5">
              Order Summary
            </h2>

            {checkoutItems.map((item) => (
              <div
                key={item.product._id}
                className="flex justify-between gap-3 mb-4 text-sm"
              >
                <span className="text-gray-600">
                  {item.product.name} × {item.quantity}
                </span>

                <span className="font-medium whitespace-nowrap">
                  ₹{(item.product.price * item.quantity).toLocaleString('en-IN')}
                </span>
              </div>
            ))}

            <div className="border-t pt-4 flex justify-between font-bold text-lg">
              <span>Total</span>

              <span>
                ₹{total.toLocaleString('en-IN')}
              </span>
            </div>

            <button
              type="submit"
              className="w-full bg-blue-600 text-white py-3 rounded-lg mt-6 hover:bg-blue-700 font-semibold"
            >
              Place Order
            </button>

            <Link
              to="/cart"
              className="block text-center text-blue-600 mt-4 text-sm"
            >
              Back to Cart
            </Link>

          </div>

        </div>
      </form>
    </div>
  )
}

export default Checkout
