
import { Link, useParams } from 'react-router-dom'

const sampleOrders = [
  {
    _id: 'ORD001',
    status: 'CONFIRMED',
    total: 109997,
    paymentMethod: 'COD',
    items: [
      { name: 'Samsung Galaxy S25', price: 79999, quantity: 1 },
      { name: 'Sony Wireless Headphones', price: 14999, quantity: 2 },
    ],
    shippingAddress: 'Hyderabad, Telangana, India',
  },
]

function OrderDetails() {
  const { id } = useParams()

  const order = sampleOrders.find((item) => item._id === id)

  if (!order) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold">
          Order Not Found
        </h2>

        <Link to="/orders" className="text-blue-600 mt-4 inline-block">
          Back to Orders
        </Link>
      </div>
    )
  }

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

      <div className="bg-white border rounded-xl p-6 mb-6">

        <h2 className="font-bold text-xl mb-4">
          Order Information
        </h2>

        <p className="mb-2">
          Status: <span className="font-semibold">{order.status}</span>
        </p>

        <p className="mb-2">
          Payment Method: {order.paymentMethod}
        </p>

        <p>
          Shipping Address: {order.shippingAddress}
        </p>

      </div>

      <div className="bg-white border rounded-xl p-6">

        <h2 className="font-bold text-xl mb-5">
          Ordered Products
        </h2>

        {order.items.map((item, index) => (
          <div
            key={index}
            className="flex justify-between border-b py-4 last:border-b-0"
          >
            <div>
              <p className="font-medium">{item.name}</p>
              <p className="text-sm text-gray-500">
                Quantity: {item.quantity}
              </p>
            </div>

            <p className="font-semibold">
              ₹{(item.price * item.quantity).toLocaleString('en-IN')}
            </p>
          </div>
        ))}

        <div className="border-t pt-5 mt-3 flex justify-between text-xl font-bold">
          <span>Order Total</span>
          <span>₹{order.total.toLocaleString('en-IN')}</span>
        </div>

      </div>
    </div>
  )
}

export default OrderDetails
