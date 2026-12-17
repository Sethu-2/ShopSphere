
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Star, ShoppingCart } from "lucide-react";
import ProductImage from "../ui/ProductImage";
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

    const inStock = product.stock > 0;

    return (
        <article className="panel flex h-full flex-col overflow-hidden transition-colors hover:border-[#b9b5aa]">

            <Link
                to={`/products/${product._id}`}
                aria-label={product.name}
                className="block p-3 pb-0"
            >
                <ProductImage
                    src={product.images?.[0]}
                    alt={product.name}
                    className="aspect-square"
                />
            </Link>

            <div className="flex flex-1 flex-col p-4">

                <p className="font-mono text-xs text-muted">
                    {product.brand}
                </p>

                <Link to={`/products/${product._id}`}>
                    <h3 className="mt-1 text-base font-medium text-ink hover:text-accent">
                        {product.name}
                    </h3>
                </Link>

                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
                    {product.numReviews > 0 ? (
                        <>
                            <Star
                                size={14}
                                aria-hidden="true"
                                className="fill-ink text-ink"
                            />
                            <span className="figure">
                                {product.ratings} · {product.numReviews}{" "}
                                {product.numReviews === 1 ? "review" : "reviews"}
                            </span>
                        </>
                    ) : (
                        "No reviews yet"
                    )}
                </p>

                <div className="mt-auto flex items-baseline justify-between gap-3 pt-4">
                    <p className="figure text-lg font-semibold text-ink">
                        ₹{product.price.toLocaleString("en-IN")}
                    </p>

                    <span className={`inline-flex items-center gap-1.5 text-xs ${
                        inStock ? "text-success" : "text-danger"
                    }`}>
                        <span
                            aria-hidden="true"
                            className={`h-1.5 w-1.5 rounded-full ${
                                inStock ? "bg-success" : "bg-danger"
                            }`}
                        />
                        {inStock ? "In stock" : "Out of stock"}
                    </span>
                </div>

                <button
                    type="button"
                    onClick={handleAddToCart}
                    disabled={adding || !inStock}
                    className="btn btn-primary mt-4 w-full"
                >
                    <ShoppingCart size={16} aria-hidden="true" />
                    {adding ? "Adding..." : "Add to cart"}
                </button>

                <p
                    aria-live="polite"
                    className={`text-xs text-muted ${message ? "mt-2" : ""}`}
                >
                    {message}
                </p>

            </div>
        </article>
    );
}

export default ProductCard;
