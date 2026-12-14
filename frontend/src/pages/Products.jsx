
import { useState } from 'react'
import products from '../data/products'
import ProductCard from '../components/products/ProductCard'

function Products() {
  const [search, setSearch] = useState('')

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">

      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          All Products
        </h1>

        <p className="text-gray-500 mt-2">
          Explore our collection of products.
        </p>
      </div>

      <div className="mb-8">
        <input
          type="text"
          placeholder="Search products..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full md:w-96 border border-gray-300 rounded-lg px-4 py-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">

        {filteredProducts.map((product) => (
          <ProductCard
            key={product._id}
            product={product}
          />
        ))}

      </div>

      {filteredProducts.length === 0 && (
        <p className="text-center text-gray-500 py-12">
          No products found.
        </p>
      )}

    </div>
  )
}

export default Products
