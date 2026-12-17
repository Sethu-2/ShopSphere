
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import PageState from '../components/ui/PageState'
import StatusBadge from '../components/ui/StatusBadge'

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
    return <PageState kind="loading" message="Loading your orders..." />
  }

  if (error) {
    return (
      <PageState
        kind="error"
        title="Could not load your orders"
        message={error}
      />
    )
  }

  return (
    <div className="page page-narrow">

      <h1 className="text-3xl font-semibold">
        Orders
      </h1>

      {orders.length === 0 ? (
        <PageState
          title="No orders yet"
          message="Your purchases will appear here."
          action={
            <Link to="/products" className="btn btn-primary">
              Browse products
            </Link>
          }
        />
      ) : (

        <ul className="panel mt-8 divide-y divide-line">

          {orders.map((order) => {
            const itemCount = order.orderItems.reduce(
              (sum, item) => sum + item.quantity,
              0
            )

            return (
              <li key={order._id}>

                <Link
                  to={`/orders/${order._id}`}
                  className="flex flex-col gap-3 p-5 transition-colors hover:bg-paper sm:flex-row sm:items-center sm:justify-between"
                >

                  <div>
                    <p className="font-mono text-sm font-medium">
                      #{order._id.slice(-8).toUpperCase()}
                    </p>

                    <p className="figure mt-1 text-sm text-muted">
                      {new Date(order.createdAt).toLocaleDateString('en-IN')}
                      {' · '}
                      {itemCount} {itemCount === 1 ? 'item' : 'items'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <StatusBadge status={order.orderStatus} />

                    <p className="figure font-semibold">
                      ₹{order.totalPrice.toLocaleString('en-IN')}
                    </p>
                  </div>

                </Link>

              </li>
            )
          })}

        </ul>
      )}

    </div>
  )
}

export default Orders
