
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import api from '../services/api'
import PageState from '../components/ui/PageState'
import StatusBadge from '../components/ui/StatusBadge'
import DataList from '../components/ui/DataList'
import ProductImage from '../components/ui/ProductImage'

function OrderDetails() {
  const { id } = useParams()

  const [order, setOrder] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')
  const [cancelSuccess, setCancelSuccess] = useState('')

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

  const handleCancelOrder = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this order?'
    )

    if (!confirmed) return

    try {
      setCancelling(true)
      setCancelError('')
      setCancelSuccess('')

      const response = await api.put(`/orders/${id}/cancel`)

      setOrder(response.data.order)

      setCancelSuccess(
        response.data.message || 'Order cancelled successfully.'
      )
    } catch (error) {
      setCancelError(
        error.response?.data?.message ||
        'Unable to cancel your order. Please try again.'
      )
    } finally {
      setCancelling(false)
    }
  }

  if (loading) {
    return <PageState kind="loading" message="Loading order details..." />
  }

  if (error || !order) {
    return (
      <PageState
        title="Order not found"
        message={error || 'This order does not exist.'}
        action={
          <Link to="/orders" className="btn btn-secondary">
            Back to orders
          </Link>
        }
      />
    )
  }

  const address = order.shippingAddress

  // Match the cancellation rules enforced by the backend.
  const cancellableStatuses = [
    'PENDING',
    'CONFIRMED',
    'PROCESSING',
  ]

  const canCancelOrder =
    cancellableStatuses.includes(order.orderStatus) &&
    !order.isPaid &&
    order.paymentStatus !== 'PAID'

  return (
    <div className="page page-narrow">

      <Link
        to="/orders"
        className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to orders
      </Link>

      <h1 className="text-3xl font-semibold">
        Order details
      </h1>

      <p className="mt-2 break-all font-mono text-sm text-muted">
        {order._id}
      </p>

      <div className="mt-8 space-y-6">

        {/* Order Information */}
        <section className="panel p-5 sm:p-6">

          <h2 className="text-lg font-semibold">
            Order information
          </h2>

          <DataList
            className="mt-2"
            items={[
              {
                label: 'Order status',
                value: <StatusBadge status={order.orderStatus} />,
              },
              { label: 'Payment method', value: order.paymentMethod },
              {
                label: 'Payment status',
                value: <StatusBadge status={order.paymentStatus} />,
              },
              {
                label: 'Order date',
                value: new Date(order.createdAt).toLocaleDateString('en-IN'),
              },
            ]}
          />

          {/* Cancellation Feedback */}
          {cancelError && (
            <div
              role="alert"
              className="mt-4 rounded-[6px] border border-danger/30 bg-danger-tint p-3 text-sm text-danger"
            >
              {cancelError}
            </div>
          )}

          {cancelSuccess && (
            <div
              role="status"
              className="mt-4 rounded-[6px] border border-success/30 bg-success-tint p-3 text-sm text-success"
            >
              {cancelSuccess}
            </div>
          )}

          {/* Cancel Order Button */}
          {canCancelOrder && (
            <div className="mt-6 border-t border-line pt-5">

              <button
                type="button"
                onClick={handleCancelOrder}
                disabled={cancelling}
                className="btn border border-danger/40 bg-surface text-danger hover:bg-danger-tint"
              >
                {cancelling ? 'Cancelling...' : 'Cancel Order'}
              </button>

              <p className="mt-2 text-xs text-muted">
                You can cancel this order while it is eligible for cancellation.
              </p>

            </div>
          )}

        </section>

        {/* Shipping Address */}
        <section className="panel p-5 sm:p-6">

          <h2 className="mb-3 text-lg font-semibold">
            Shipping address
          </h2>

          <address className="space-y-0.5 text-sm not-italic text-muted">
            <p className="font-medium text-ink">{address.fullName}</p>
            <p>{address.phone}</p>
            <p>{address.address}</p>
            <p>
              {address.city}, {address.state} - {address.postalCode}
            </p>
            <p>{address.country}</p>
          </address>

        </section>

        {/* Ordered Products */}
        <section className="panel p-5 sm:p-6">

          <h2 className="text-lg font-semibold">
            Items
          </h2>

          <ul className="divide-y divide-line">

            {order.orderItems.map((item, index) => (

              <li
                key={item.product || index}
                className="flex items-center justify-between gap-4 py-4"
              >

                <div className="flex min-w-0 items-center gap-4">

                  <ProductImage
                    src={item.image}
                    alt={item.name}
                    className="h-16 w-16 shrink-0"
                    padding="p-1.5"
                  />

                  <div className="min-w-0">
                    <p className="font-medium">{item.name}</p>

                    <p className="figure text-sm text-muted">
                      {item.quantity} × ₹{item.price.toLocaleString('en-IN')}
                    </p>
                  </div>

                </div>

                <p className="figure whitespace-nowrap font-semibold">
                  ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                </p>

              </li>

            ))}

          </ul>

          <DataList
            className="border-t border-line"
            items={[
              {
                label: 'Items price',
                value: `₹${order.itemsPrice.toLocaleString('en-IN')}`,
              },
              {
                label: 'Shipping',
                value: `₹${order.shippingPrice.toLocaleString('en-IN')}`,
              },
              {
                label: 'Tax',
                value: `₹${order.taxPrice.toLocaleString('en-IN')}`,
              },
              {
                label: 'Order total',
                value: `₹${order.totalPrice.toLocaleString('en-IN')}`,
                strong: true,
              },
            ]}
          />

        </section>

      </div>

    </div>
  )
}

export default OrderDetails
