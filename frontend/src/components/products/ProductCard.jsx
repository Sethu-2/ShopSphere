
import { Link } from 'react-router-dom'
import { Star } from 'lucide-react'

function ProductCard({ product }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">

      <Link to={`/products/${product._id}`}>
        <div className="h-56 bg-gray-100 p-4">
          <img
            src={product.images[0]}
            alt={product.name}
            className="w-full h-full object-contain"
          />
        </div>
      </Link>

      <div className="p-4">

        <p className="text-sm text-gray-500">
          {product.brand}
        </p>

        <Link to={`/products/${product._id}`}>
          <h3 className="font-semibold text-gray-900 mt-1 hover:text-blue-600">
            {product.name}
          </h3>
        </Link>

        <div className="flex items-center gap-1 mt-2">
          <Star size={16} className="fill-yellow-400 text-yellow-400" />
          <span className="text-sm text-gray-600">
            {product.ratings} ({product.numReviews} reviews)
          </span>
        </div>

        <div className="flex items-center justify-between mt-4">
          <p className="text-xl font-bold text-gray-900">
            ₹{product.price.toLocaleString('en-IN')}
          </p>

          <span className={`text-xs font-medium ${
            product.stock > 0 ? 'text-green-600' : 'text-red-600'
          }`}>
            {product.stock > 0 ? 'In Stock' : 'Out of Stock'}
          </span>
        </div>

        <Link
          to={`/products/${product._id}`}
          className="block text-center mt-4 bg-gray-900 text-white py-2 rounded-lg hover:bg-gray-700 transition-colors"
        >
          View Details
        </Link>

      </div>
    </div>
  )
}

export default ProductCard
