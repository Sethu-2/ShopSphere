
import { useEffect, useState } from "react";
import {
    Link,
    useParams,
    useNavigate,
    useLocation,
} from "react-router-dom";
import {
    Star,
    ArrowLeft,
    ShoppingCart,
} from "lucide-react";

import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function ProductDetails() {
    const { id } = useParams();

    const { isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const [adding, setAdding] = useState(false);
    const [cartMessage, setCartMessage] = useState("");

    // Fetch product details from the backend.
    useEffect(() => {
        const fetchProduct = async () => {
            try {
                setLoading(true);
                setError("");
                setProduct(null);

                const response = await api.get(`/products/${id}`);

                setProduct(response.data.product);
            } catch (error) {
                setError(
                    error.response?.data?.message ||
                    "Unable to load product details."
                );
            } finally {
                setLoading(false);
            }
        };

        fetchProduct();
    }, [id]);

    // Add product to the authenticated user's cart.
    const handleAddToCart = async () => {
        if (!isAuthenticated) {
            navigate("/login", {
                state: { from: location },
            });
            return;
        }

        try {
            setAdding(true);
            setCartMessage("");

            const response = await api.post("/cart", {
                productId: product._id,
                quantity: 1,
            });

            setCartMessage(
                response.data.message || "Product added to cart successfully."
            );
        } catch (error) {
            setCartMessage(
                error.response?.data?.message ||
                "Unable to add product to cart."
            );
        } finally {
            setAdding(false);
        }
    };

    // Loading state.
    if (loading) {
        return (
            <div className="text-center py-20 text-gray-500">
                Loading product details...
            </div>
        );
    }

    // Error or product not found state.
    if (error || !product) {
        return (
            <div className="text-center py-20">
                <h2 className="text-2xl font-bold">
                    Product Not Found
                </h2>

                <p className="text-gray-500 mt-2">
                    {error || "This product does not exist."}
                </p>

                <Link
                    to="/products"
                    className="text-blue-600 mt-4 inline-block"
                >
                    Back to Products
                </Link>
            </div>
        );
    }

    // Product details page.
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

                {/* Product Image */}
                <div className="bg-white rounded-xl border border-gray-200 p-8">
                    <img
                        src={product.images?.[0] || "/placeholder.png"}
                        alt={product.name}
                        className="w-full h-96 object-contain"
                    />
                </div>

                {/* Product Information */}
                <div>

                    <p className="text-sm text-gray-500">
                        {product.brand} / {product.category?.name}
                    </p>

                    <h1 className="text-3xl font-bold text-gray-900 mt-3">
                        {product.name}
                    </h1>

                    {/* Ratings */}
                    <div className="flex items-center gap-2 mt-4">
                        <Star
                            size={18}
                            className="fill-yellow-400 text-yellow-400"
                        />

                        <span className="text-gray-600">
                            {product.ratings || 0} (
                            {product.numReviews || 0} reviews)
                        </span>
                    </div>

                    {/* Price */}
                    <p className="text-3xl font-bold mt-6">
                        ₹{product.price.toLocaleString("en-IN")}
                    </p>

                    {/* Stock Status */}
                    <p
                        className={`mt-4 font-medium ${
                            product.stock > 0
                                ? "text-green-600"
                                : "text-red-600"
                        }`}
                    >
                        {product.stock > 0
                            ? `${product.stock} units available`
                            : "Currently out of stock"}
                    </p>

                    {/* Add to Cart */}
                    <div className="mt-8">

                        {cartMessage && (
                            <p className="text-sm text-gray-600 mb-3">
                                {cartMessage}
                            </p>
                        )}

                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={adding || product.stock <= 0}
                            className="flex items-center justify-center gap-2 w-full md:w-64 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <ShoppingCart size={18} />

                            {adding
                                ? "Adding..."
                                : "Add to Cart"}
                        </button>

                    </div>

                    {/* Description */}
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
    );
}

export default ProductDetails;
