
import { Link, useParams } from 'react-router-dom'
import { Star, ArrowLeft } from 'lucide-react'
import products from '../data/products'

function ProductDetails() {
  const { id } = useParams()

  const product = products.find(
    (item) => item._id === id
  )

  if (!product) {
    return (
      <div className="text-center py-20">
        <h2 className="text-2xl font-bold">
          Product Not Found
        </h2>

        <Link
          to="/products"
          className="text-blue-600 mt-4 inline-block"
        >
          Back to Products
        </Link>
      </div>
    )
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">

      <Link
        to="/products"
        className="inline-flex items-center gap-2 text-gray-600 hover:text-blue-600 mb-8"
      >
        <ArrowLeft size={18} />
        Back to Products
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-12">

        <div className="bg-white rounded-xl border border-gray-200 p-8">
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full h-96 object-contain"
          />
        </div>

        <div>

          <p className="text-sm text-gray-500">
            {product.brand} / {product.category}
          </p>

          <h1 className="text-3xl font-bold text-gray-900 mt-3">
            {product.name}
          </h1>

          <div className="flex items-center gap-2 mt-4">
            <Star
              size={18}
              className="fill-yellow-400 text-yellow-400"
            />

            <span className="text-gray-600">
              {product.ratings} ({product.numReviews} reviews)
            </span>
          </div>

          <p className="text-3xl font-bold mt-6">
            ₹{product.price.toLocaleString('en-IN')}
          </p>

          <p className={`mt-4 font-medium ${
            product.stock > 0 ? 'text-green-600' : 'text-red-600'
          }`}>
            {product.stock > 0
              ? `${product.stock} units available`
              : 'Currently out of stock'}
          </p>

          <div className="border-t border-gray-200 mt-6 pt-6">
            <h2 className="font-semibold text-lg mb-3">
              Product Description
            </h2>

            <p className="text-gray-600 leading-relaxed">
              {product.description}
            </p>
          </div>

        </div>

      </div>
    </div>
  )
}

export default ProductDetails
