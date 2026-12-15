
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'

function Orders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        setLoading(true)
        setError('')

        const response = await api.get('/orders/my-orders')

        setOrders(response.data.orders || [])
      } catch (error) {
        setError(
          error.response?.data?.message ||
          'Unable to load your orders.'
        )
      } finally {
        setLoading(false)
      }
    }

    fetchOrders()
  }, [])

  if (loading) {
    return (
      <div className="text-center py-20 text-gray-500">
        Loading your orders...
      </div>
    )
  }

  if (error) {
    return (
      <div className="text-center py-20">
        <p className="text-red-600">{error}</p>
      </div>
    )
  }

  return (
    <div className="max-w-6xl mx-auto px-6 py-12">

      <h1 className="text-3xl font-bold mb-2">
        My Orders
      </h1>

      <p className="text-gray-500 mb-8">
        View and track your purchases.
      </p>

      {orders.length === 0 ? (
        <div className="text-center py-16 border rounded-xl">
          <h2 className="text-xl font-semibold">
            No orders yet
          </h2>

          <p className="text-gray-500 mt-2">
            Your purchases will appear here.
          </p>

          <Link
            to="/products"
            className="inline-block mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
          >
            Browse Products
          </Link>
        </div>
      ) : (

        <div className="space-y-5">

          {orders.map((order) => (

            <div
              key={order._id}
              className="bg-white border border-gray-200 rounded-xl p-6"
            >

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">

                <div>
                  <p className="font-bold text-lg">
                    Order #{order._id}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    Placed on{' '}
                    {new Date(order.createdAt).toLocaleDateString('en-IN')}
                  </p>

                  <p className="text-sm text-gray-500 mt-1">
                    {order.orderItems.reduce(
                      (sum, item) => sum + item.quantity,
                      0
                    )} items
                  </p>
                </div>

                <div>
                  <p className="text-xl font-bold">
                    ₹{order.totalPrice.toLocaleString('en-IN')}
                  </p>

                  <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold ${
                    order.orderStatus === 'DELIVERED'
                      ? 'bg-green-100 text-green-700'
                      : order.orderStatus === 'PENDING'
                      ? 'bg-yellow-100 text-yellow-700'
                      : order.orderStatus === 'CANCELLED'
                      ? 'bg-red-100 text-red-700'
                      : 'bg-blue-100 text-blue-700'
                  }`}>
                    {order.orderStatus}
                  </span>
                </div>

                <Link
                  to={`/orders/${order._id}`}
                  className="text-blue-600 font-medium hover:underline"
                >
                  View Details →
                </Link>

              </div>

            </div>

          ))}

        </div>
      )}

    </div>
  )
}

export default Orders
