
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../services/api'

function OrderDetails() {
  const { id } = useParams()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchOrder = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get(`/orders/${id}`)

        setOrder(response.data.order)
      } catch (error) {
        setError(
          error.response?.data?.message ||
          'Unable to load order details.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchOrder()
  }, [id])

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500">
        Loading order details...
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold">
          Order Not Found
        </h2>

        <p className="text-gray-500 mt-2">
          {error || 'This order does not exist.'}
        </p>

        <Link
          to="/orders"
          className="text-blue-600 mt-4 inline-block"
        >
          Back to Orders
        </Link>
      </div>
    )
  }

  const address = order.shippingAddress

  return (
    <div className="max-w-5xl mx-auto px-6 py-12">

      <Link to="/orders" className="text-blue-600">
        ← Back to Orders
      </Link>

      <h1 className="text-3xl font-bold mt-6 mb-2">
        Order Details
      </h1>

      <p className="text-gray-500 mb-8">
        Order #{order._id}
      </p>

      {/* Order Information */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">

        <h2 className="font-bold text-xl mb-5">
          Order Information
        </h2>

        <div className="space-y-3">

          <p>
            <span className="text-gray-500">Order Status:</span>{' '}
            <span className="font-semibold">
              {order.orderStatus}
            </span>
          </p>

          <p>
            <span className="text-gray-500">Payment Method:</span>{' '}
            {order.paymentMethod}
          </p>

          <p>
            <span className="text-gray-500">Payment Status:</span>{' '}
            {order.paymentStatus}
          </p>

          <p>
            <span className="text-gray-500">Order Date:</span>{' '}
            {new Date(order.createdAt).toLocaleDateString('en-IN')}
          </p>

        </div>

      </div>

      {/* Shipping Address */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 mb-6">

        <h2 className="font-bold text-xl mb-4">
          Shipping Address
        </h2>

        <p className="font-medium">{address.fullName}</p>
        <p className="text-gray-600">{address.phone}</p>
        <p className="text-gray-600">{address.address}</p>
        <p className="text-gray-600">
          {address.city}, {address.state} - {address.postalCode}
        </p>
        <p className="text-gray-600">{address.country}</p>

      </div>

      {/* Ordered Products */}
      <div className="bg-white border border-gray-200 rounded-xl p-6">

        <h2 className="font-bold text-xl mb-5">
          Ordered Products
        </h2>

        {order.orderItems.map((item, index) => (

          <div
            key={item.product || index}
            className="flex items-center justify-between gap-4 border-b py-4 last:border-b-0"
          >

            <div className="flex items-center gap-4">

              {item.image && (
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-20 h-20 object-contain bg-gray-50 rounded-lg"
                />
              )}

              <div>
                <p className="font-medium">{item.name}</p>

                <p className="text-sm text-gray-500">
                  Quantity: {item.quantity}
                </p>

                <p className="text-sm text-gray-500">
                  ₹{item.price.toLocaleString('en-IN')} each
                </p>
              </div>

            </div>

            <p className="font-semibold whitespace-nowrap">
              ₹{(item.price * item.quantity).toLocaleString('en-IN')}
            </p>

          </div>

        ))}

        <div className="border-t pt-5 mt-3 space-y-3">

          <div className="flex justify-between text-gray-600">
            <span>Items Price</span>
            <span>₹{order.itemsPrice.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between text-gray-600">
            <span>Shipping</span>
            <span>₹{order.shippingPrice.toLocaleString('en-IN')}</span>
          </div>

          <div className="flex justify-between text-gray-600">
            <span>Tax</span>
            <span>₹{order.taxPrice.toLocaleString('en-IN')}</span>
          </div>

          <div className="border-t pt-4 flex justify-between text-xl font-bold">
            <span>Order Total</span>
            <span>
              ₹{order.totalPrice.toLocaleString('en-IN')}
            </span>
          </div>

        </div>

      </div>

    </div>
  )
}

export default OrderDetails
