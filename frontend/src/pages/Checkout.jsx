import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import PageState from '../components/ui/PageState'
import Field from '../components/ui/Field'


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
        color: "#0B5D4B",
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
    return <PageState kind="loading" message="Loading checkout..." />
  }

  if (!cart?.items?.length) {
    return (
      <PageState
        kind={error ? 'error' : 'empty'}
        title="Your cart is empty"
        message={error || 'Add products to your cart before proceeding to checkout.'}
        action={
          <Link to="/products" className="btn btn-primary">
            Browse products
          </Link>
        }
      />
    )
  }

  const total = cart.total ?? cart.subtotal ?? 0

  const paymentOptions = [
    {
      value: 'COD',
      title: 'Cash on delivery',
      text: 'Pay when your order arrives.',
    },
    {
      value: 'ONLINE',
      title: 'Online payment',
      text: 'Pay now through Razorpay.',
    },
  ]

  return (
    <div className="page">
      <h1 className="mb-8 text-3xl font-semibold">
        Checkout
      </h1>

      {error && (
        <div
          role="alert"
          className="mb-6 rounded-[6px] border border-danger/30 bg-danger-tint p-4 text-sm text-danger"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">

          <div className="space-y-6 lg:col-span-2">

            {/* Shipping Address */}
            <section className="panel p-5 sm:p-6">
              <h2 className="mb-5 text-lg font-semibold">
                Shipping address
              </h2>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field
                  label="Full name"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  value={shippingAddress.fullName}
                  onChange={handleChange}
                  required
                />

                <Field
                  label="Phone number"
                  name="phone"
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="numeric"
                  value={shippingAddress.phone}
                  onChange={handleChange}
                  required
                  pattern="[0-9]{10}"
                  title="Enter a valid 10-digit phone number"
                  placeholder="10-digit mobile number"
                />

                <Field
                  as="textarea"
                  className="md:col-span-2"
                  label="Address"
                  name="address"
                  autoComplete="street-address"
                  value={shippingAddress.address}
                  onChange={handleChange}
                  required
                  rows={3}
                  placeholder="House number, street, area"
                />

                <Field
                  label="City"
                  name="city"
                  type="text"
                  autoComplete="address-level2"
                  value={shippingAddress.city}
                  onChange={handleChange}
                  required
                />

                <Field
                  label="State"
                  name="state"
                  type="text"
                  autoComplete="address-level1"
                  value={shippingAddress.state}
                  onChange={handleChange}
                  required
                />

                <Field
                  label="PIN code"
                  name="postalCode"
                  type="text"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  value={shippingAddress.postalCode}
                  onChange={handleChange}
                  required
                  pattern="[0-9]{6}"
                  title="Enter a valid 6-digit PIN code"
                  placeholder="6-digit PIN code"
                />

                <Field
                  label="Country"
                  name="country"
                  type="text"
                  autoComplete="country-name"
                  value={shippingAddress.country}
                  onChange={handleChange}
                  required
                />
              </div>
            </section>

            {/* Payment Method */}
            <fieldset className="panel p-5 sm:p-6">
              <legend className="sr-only">Payment method</legend>

              <h2 className="mb-5 text-lg font-semibold" aria-hidden="true">
                Payment method
              </h2>

              <div className="space-y-3">
                {paymentOptions.map((option) => (
                  <label
                    key={option.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-[6px] border p-4 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
                      paymentMethod === option.value
                        ? 'border-accent bg-accent-tint'
                        : 'border-[#b9b5aa] hover:bg-paper'
                    }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={option.value}
                      checked={paymentMethod === option.value}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="mt-1 h-4 w-4 accent-accent"
                    />

                    <span>
                      <span className="block font-medium">{option.title}</span>
                      <span className="block text-sm text-muted">
                        {option.text}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>

          {/* Order Summary */}
          <aside className="panel h-fit p-5 sm:p-6 lg:sticky lg:top-24">
            <h2 className="mb-2 text-lg font-semibold">
              Order summary
            </h2>

            <ul className="divide-y divide-line">
              {cart.items.map((item) => (
                <li
                  key={item.product._id}
                  className="flex justify-between gap-4 py-3 text-sm"
                >
                  <span className="min-w-0 text-muted">
                    {item.product.name}
                    <span className="figure"> × {item.quantity}</span>
                  </span>

                  <span className="figure whitespace-nowrap font-medium">
                    ₹{formatPrice(
                      item.itemTotal ??
                      item.product.price * item.quantity
                    )}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex justify-between border-t border-line pt-4 font-semibold">
              <span>Total</span>
              <span className="figure">₹{formatPrice(total)}</span>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-primary btn-lg mt-6 w-full"
            >
              {submitting ? 'Placing order...' : 'Place order'}
            </button>

            <Link
              to="/cart"
              className="btn btn-text mt-4 block text-center text-sm"
            >
              Back to cart
            </Link>
          </aside>
        </div>
      </form>
    </div>
  )
}

export default Checkout
