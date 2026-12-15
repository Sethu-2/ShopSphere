
import { useEffect, useState } from "react";
import ProductCard from "../components/products/ProductCard";
import api from "../services/api";

function Products() {
    const [search, setSearch] = useState("");
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchProducts = async () => {
            try {
                setLoading(true);
                setError("");

                const response = await api.get("/products", {
                    params: {
                        search,
                        page: 1,
                        limit: 100,
                    },
                });

                setProducts(response.data.products);
            } catch (error) {
                setError(
                    error.response?.data?.message ||
                    "Unable to load products. Please try again."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchProducts();
    }, [search]);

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

            {loading ? (
                <p className="text-center text-gray-500 py-12">
                    Loading products...
                </p>
            ) : error ? (
                <p className="text-center text-red-600 py-12">
                    {error}
                </p>
            ) : products.length === 0 ? (
                <p className="text-center text-gray-500 py-12">
                    No products found.
                </p>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                    {products.map((product) => (
                        <ProductCard
                            key={product._id}
                            product={product}
                        />
                    ))}
                </div>
            )}

        </div>
    );
}

export default Products;
