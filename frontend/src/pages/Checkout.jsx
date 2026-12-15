import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'


// Load Razorpay Checkout SDK dynamically
const loadRazorpay = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement("script");

    script.src = "https://checkout.razorpay.com/v1/checkout.js";

    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);

    document.body.appendChild(script);
  });
};



function Checkout() {
  const navigate = useNavigate()
  const { token } = useAuth()

  const [cart, setCart] = useState(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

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

  // Fetch the logged-in user's cart
  useEffect(() => {
    const fetchCart = async () => {
      try {
        const response = await api.get('/cart', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        })

        setCart(response.data)
      } catch (err) {
        setError(
          err.response?.data?.message || 'Unable to load your cart.'
        )
      } finally {
        setLoading(false)
      }
    }

    if (token) {
      fetchCart()
    } else {
      setError('Please log in to continue checkout.')
      setLoading(false)
    }
  }, [token])

  const handleChange = (e) => {
    const { name, value } = e.target

    setShippingAddress((prev) => ({
      ...prev,
      [name]: value,
    }))
  }


const handleSubmit = async (e) => {
  e.preventDefault();
  setError("");

  if (!cart?.items?.length) {
    setError("Your cart is empty.");
    return;
  }

  let createdOrderId = null;

  try {
    setSubmitting(true);

    // Step 1: Create ShopSphere order
    const response = await api.post("/orders/checkout", {
      shippingAddress,
      paymentMethod,
    });

    const createdOrder = response.data.order;
    createdOrderId = createdOrder._id;

    // Step 2: COD does not require Razorpay
    if (paymentMethod === "COD") {
      navigate(`/orders/${createdOrder._id}`);
      return;
    }

    // Step 3: Load Razorpay SDK
    const isLoaded = await loadRazorpay();

    if (!isLoaded) {
      throw new Error("Unable to load Razorpay Checkout.");
    }

    // Step 4: Create Razorpay order through backend
    const paymentResponse = await api.post(
      "/payments/create-order",
      {
        orderId: createdOrder._id,
      }
    );

    const paymentOrder = paymentResponse.data;

    // Step 5: Configure Razorpay Checkout
    const options = {
      key: paymentOrder.keyId,

      amount: paymentOrder.amount,
      currency: paymentOrder.currency,

      name: "ShopSphere",
      description: "Order Payment",

      order_id: paymentOrder.razorpayOrderId,

      prefill: {
        name: shippingAddress.fullName,
        contact: shippingAddress.phone,
      },

      theme: {
        color: "#2563eb",
      },

      // Step 6: Verify successful payment
      handler: async function (paymentResult) {
        try {
          await api.post("/payments/verify-payment", {
            razorpay_order_id:
              paymentResult.razorpay_order_id,

            razorpay_payment_id:
              paymentResult.razorpay_payment_id,

            razorpay_signature:
              paymentResult.razorpay_signature,
          });

          navigate(`/orders/${createdOrder._id}`);
        } catch (err) {
          console.error("Payment verification error:", err);

          setError(
            "Payment verification could not be completed. " +
            "Please check your order status before trying again."
          );

          navigate(`/orders/${createdOrder._id}`);
        } finally {
          setSubmitting(false);
        }
      },

      // Handle closing the Razorpay window
      modal: {
        ondismiss: function () {
          setSubmitting(false);
          navigate(`/orders/${createdOrder._id}`);
        },
      },
    };

    // Step 7: Open Razorpay Checkout
    const razorpay = new window.Razorpay(options);

    // Handle payment failure
    razorpay.on("payment.failed", async function (failure) {
      try {
        await api.post("/payments/failure", {
          razorpay_order_id:
            failure.error.metadata?.order_id ||
            paymentOrder.razorpayOrderId,
        });
      } catch (err) {
        console.error("Failed to record payment failure:", err);
      }

      setSubmitting(false);
      navigate(`/orders/${createdOrder._id}`);
    });

    razorpay.open();

  } catch (err) {
    console.error("Checkout error:", err);

    setError(
      err.response?.data?.message ||
      err.message ||
      "Unable to process checkout."
    );

    // An order may already exist if payment initialization failed.
    // Avoid submitting checkout again and creating a duplicate order.
    if (createdOrderId) {
      navigate(`/orders/${createdOrderId}`);
    }

    setSubmitting(false);
  }
};


  const formatPrice = (price) =>
    Number(price || 0).toLocaleString('en-IN')

  if (loading) {
    return (
      <div className="text-center py-20">
        Loading checkout...
      </div>
    )
  }

  if (!cart?.items?.length) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-20 text-center">
        <h1 className="text-2xl font-bold mb-3">
          Your cart is empty
        </h1>

        <p className="text-gray-500 mb-6">
          Add products to your cart before proceeding to checkout.
        </p>

        <Link
          to="/products"
          className="inline-block bg-blue-600 text-white px-6 py-3 rounded-lg"
        >
          Browse Products
        </Link>

        {error && (
          <p className="text-red-600 mt-4">{error}</p>
        )}
      </div>
    )
  }

  const total = cart.total ?? cart.subtotal ?? 0

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <h1 className="text-3xl font-bold mb-8">
        Checkout
      </h1>

      {error && (
        <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-4 mb-6">
          {error}
        </div>
      )}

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
                    <p className="font-medium">Cash on Delivery</p>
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
                    <p className="font-medium">Online Payment</p>
                    <p className="text-sm text-gray-500">
                      Continue with online payment.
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

            {cart.items.map((item) => (
              <div
                key={item.product._id}
                className="flex justify-between gap-3 mb-4 text-sm"
              >
                <span className="text-gray-600">
                  {item.product.name} × {item.quantity}
                </span>

                <span className="font-medium whitespace-nowrap">
                  ₹{formatPrice(
                    item.itemTotal ??
                    item.product.price * item.quantity
                  )}
                </span>
              </div>
            ))}

            <div className="border-t pt-4 flex justify-between font-bold text-lg">
              <span>Total</span>
              <span>₹{formatPrice(total)}</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-blue-600 text-white py-3 rounded-lg mt-6 hover:bg-blue-700 font-semibold disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {submitting ? 'Placing Order...' : 'Place Order'}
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