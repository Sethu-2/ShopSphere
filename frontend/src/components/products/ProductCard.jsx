
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Star, ShoppingCart } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";

function ProductCard({ product }) {
    const { token, isAuthenticated } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const [adding, setAdding] = useState(false);
    const [message, setMessage] = useState("");

    const handleAddToCart = async () => {
        if (!isAuthenticated) {
            navigate("/login", {
                state: { from: location },
            });
            return;
        }

        try {
            setAdding(true);
            setMessage("");

            const response = await api.post(
                "/cart",
                {
                    productId: product._id,
                    quantity: 1,
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setMessage(response.data.message);
        } catch (error) {
            setMessage(
                error.response?.data?.message ||
                "Unable to add product to cart."
            );
        } finally {
            setAdding(false);
        }
    };

    return (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">

            <Link to={`/products/${product._id}`}>
                <div className="h-56 bg-gray-100 p-4">
                    <img
                        src={product.images?.[0] || "/placeholder.png"}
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
                        ₹{product.price.toLocaleString("en-IN")}
                    </p>

                    <span className={`text-xs font-medium ${
                        product.stock > 0 ? "text-green-600" : "text-red-600"
                    }`}>
                        {product.stock > 0 ? "In Stock" : "Out of Stock"}
                    </span>
                </div>

                {message && (
                    <p className="text-sm text-gray-600 mt-3">
                        {message}
                    </p>
                )}

                <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={adding || product.stock <= 0}
                    className="w-full flex items-center justify-center gap-2 mt-4 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <ShoppingCart size={17} />
                    {adding ? "Adding..." : "Add to Cart"}
                </button>

                <Link
                    to={`/products/${product._id}`}
                    className="block text-center mt-3 border border-gray-300 text-gray-900 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                >
                    View Details
                </Link>

            </div>
        </div>
    );
}

export default ProductCard;
