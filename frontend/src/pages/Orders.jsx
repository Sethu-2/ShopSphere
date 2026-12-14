
import { Link } from 'react-router-dom'

const sampleOrders = [
  {
    _id: 'ORD001',
    createdAt: '2026-12-10',
    total: 109997,
    status: 'CONFIRMED',
    items: 3,
  },
  {
    _id: 'ORD002',
    createdAt: '2026-12-08',
    total: 14999,
    status: 'PENDING',
    items: 1,
  },
  {
    _id: 'ORD003',
    createdAt: '2026-12-05',
    total: 79999,
    status: 'DELIVERED',
    items: 1,
  },
]

function Orders() {
  return (
    <div className="max-w-6xl mx-auto px-6 py-12">

      <h1 className="text-3xl font-bold mb-2">
        My Orders
      </h1>

      <p className="text-gray-500 mb-8">
        View and track your purchases.
      </p>

      <div className="space-y-5">

        {sampleOrders.map((order) => (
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
                  Placed on {order.createdAt}
                </p>

                <p className="text-sm text-gray-500 mt-1">
                  {order.items} items
                </p>
              </div>

              <div>
                <p className="text-xl font-bold">
                  ₹{order.total.toLocaleString('en-IN')}
                </p>

                <span className={`inline-block mt-2 px-3 py-1 rounded-full text-xs font-semibold ${
                  order.status === 'DELIVERED'
                    ? 'bg-green-100 text-green-700'
                    : order.status === 'PENDING'
                    ? 'bg-yellow-100 text-yellow-700'
                    : 'bg-blue-100 text-blue-700'
                }`}>
                  {order.status}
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
    </div>
  )
}

export default Orders
