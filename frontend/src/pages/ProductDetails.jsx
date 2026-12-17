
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
import PageState from "../components/ui/PageState";
import ProductImage from "../components/ui/ProductImage";
import DataList from "../components/ui/DataList";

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
        return <PageState kind="loading" message="Loading product details..." />;
    }

    // Error or product not found state.
    if (error || !product) {
        return (
            <PageState
                title="Product not found"
                message={error || "This product does not exist."}
                action={
                    <Link to="/products" className="btn btn-secondary">
                        Back to products
                    </Link>
                }
            />
        );
    }

    const inStock = product.stock > 0;

    const facts = [
        { label: "Brand", value: product.brand },
        ...(product.category?.name
            ? [{ label: "Category", value: product.category.name }]
            : []),
        {
            label: "Availability",
            value: inStock
                ? `${product.stock} in stock`
                : "Out of stock",
        },
    ];

    // Product details page.
    return (
        <div className="page">

            <Link
                to="/products"
                className="mb-6 inline-flex items-center gap-2 text-sm text-muted hover:text-ink"
            >
                <ArrowLeft size={16} aria-hidden="true" />
                Back to products
            </Link>

            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-12">

                {/* Product Image */}
                <div className="panel p-3">
                    <ProductImage
                        src={product.images?.[0]}
                        alt={product.name}
                        className="aspect-square"
                        padding="p-8"
                    />
                </div>

                {/* Product Information */}
                <div>

                    <h1 className="text-3xl font-semibold">
                        {product.name}
                    </h1>

                    {/* Ratings */}
                    <p className="mt-3 flex items-center gap-2 text-sm text-muted">
                        {product.numReviews > 0 ? (
                            <>
                                <Star
                                    size={16}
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

                    {/* Price */}
                    <p className="figure mt-6 text-3xl font-semibold">
                        ₹{product.price.toLocaleString("en-IN")}
                    </p>

                    {/* Add to Cart */}
                    <div className="mt-6">

                        <button
                            type="button"
                            onClick={handleAddToCart}
                            disabled={adding || !inStock}
                            className="btn btn-primary btn-lg w-full sm:w-64"
                        >
                            <ShoppingCart size={18} aria-hidden="true" />

                            {adding
                                ? "Adding..."
                                : "Add to cart"}
                        </button>

                        <p aria-live="polite" className="mt-3 text-sm text-muted">
                            {cartMessage}
                            {cartMessage && isAuthenticated && (
                                <>
                                    {" "}
                                    <Link to="/cart" className="btn btn-text">
                                        View cart
                                    </Link>
                                </>
                            )}
                        </p>

                    </div>

                    {/* Facts */}
                    <DataList
                        items={facts}
                        className="mt-6 border-t border-line"
                    />

                    {/* Description */}
                    {product.description && (
                        <div className="mt-6">

                            <h2 className="mb-2 text-base font-semibold">
                                Description
                            </h2>

                            <p className="leading-relaxed text-muted">
                                {product.description}
                            </p>

                        </div>
                    )}

                </div>

            </div>
        </div>
    );
}

export default ProductDetails;
