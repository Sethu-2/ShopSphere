
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Minus, Plus } from "lucide-react";
import PageState from "../components/ui/PageState";
import ProductImage from "../components/ui/ProductImage";
import DataList from "../components/ui/DataList";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";

function Cart() {
    const { token } = useAuth();

    const [cart, setCart] = useState({
        items: [],
        subtotal: 0,
        total: 0,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [busyItem, setBusyItem] = useState(null);

    const fetchCart = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get("/cart", {
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            setCart(response.data);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to load your cart."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCart();
    }, [token]);

    const updateQuantity = async (productId, newQuantity) => {
        if (newQuantity < 1) return;

        try {
            setBusyItem(productId);
            setError("");

            const response = await api.put(
                `/cart/${productId}`,
                { quantity: newQuantity },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setCart(response.data);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to update product quantity."
            );
        } finally {
            setBusyItem(null);
        }
    };

    const removeItem = async (productId) => {
        try {
            setBusyItem(productId);
            setError("");

            const response = await api.delete(
                `/cart/${productId}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                    },
                }
            );

            setCart(response.data);
        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to remove product from cart."
            );
        } finally {
            setBusyItem(null);
        }
    };

    if (loading) {
        return <PageState kind="loading" message="Loading your cart..." />;
    }

    if (error && cart.items.length === 0) {
        return (
            <PageState
                kind="error"
                title="Could not load your cart"
                message={error}
                action={
                    <button
                        type="button"
                        onClick={fetchCart}
                        className="btn btn-primary"
                    >
                        Try again
                    </button>
                }
            />
        );
    }

    if (cart.items.length === 0) {
        return (
            <PageState
                title="Your cart is empty"
                message="Add some products to get started."
                action={
                    <Link to="/products" className="btn btn-primary">
                        Browse products
                    </Link>
                }
            />
        );
    }

    return (
        <div className="page">

            <h1 className="mb-8 text-3xl font-semibold">
                Cart
            </h1>

            {error && (
                <p role="alert" className="mb-5 text-sm text-danger">
                    {error}
                </p>
            )}

            <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">

                {/* Cart Items */}
                <ul className="panel divide-y divide-line lg:col-span-2">

                    {cart.items.map((item) => {
                        const product = item.product;

                        // Skip an item if its product is no longer available.
                        if (!product) return null;

                        const isBusy = busyItem === product._id;

                        return (
                            <li
                                key={product._id}
                                className="flex gap-4 p-4 sm:gap-5 sm:p-5"
                            >

                                <Link
                                    to={`/products/${product._id}`}
                                    aria-label={product.name}
                                    className="shrink-0"
                                >
                                    <ProductImage
                                        src={product.images?.[0]}
                                        alt={product.name}
                                        className="h-20 w-20 sm:h-28 sm:w-28"
                                        padding="p-2"
                                    />
                                </Link>

                                <div className="flex min-w-0 flex-1 flex-col">

                                    <div className="flex justify-between gap-4">
                                        <div className="min-w-0">
                                            <p className="font-mono text-xs text-muted">
                                                {product.brand}
                                            </p>

                                            <h2 className="mt-0.5 font-medium">
                                                <Link
                                                    to={`/products/${product._id}`}
                                                    className="hover:text-accent"
                                                >
                                                    {product.name}
                                                </Link>
                                            </h2>

                                            <p className="figure mt-1 text-sm text-muted">
                                                ₹{product.price.toLocaleString("en-IN")} each
                                            </p>
                                        </div>

                                        <p className="figure whitespace-nowrap font-semibold">
                                            ₹{item.itemTotal.toLocaleString("en-IN")}
                                        </p>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center gap-4">

                                        <div className="inline-flex items-center rounded-[6px] border border-[#b9b5aa] bg-surface">
                                            <button
                                                type="button"
                                                aria-label={`Decrease quantity of ${product.name}`}
                                                onClick={() =>
                                                    updateQuantity(
                                                        product._id,
                                                        item.quantity - 1
                                                    )
                                                }
                                                disabled={item.quantity <= 1 || isBusy}
                                                className="rounded-l-[6px] p-2.5 hover:bg-well disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Minus size={16} aria-hidden="true" />
                                            </button>

                                            <span
                                                className="figure min-w-8 text-center text-sm font-medium"
                                                aria-live="polite"
                                            >
                                                {item.quantity}
                                            </span>

                                            <button
                                                type="button"
                                                aria-label={`Increase quantity of ${product.name}`}
                                                onClick={() =>
                                                    updateQuantity(
                                                        product._id,
                                                        item.quantity + 1
                                                    )
                                                }
                                                disabled={
                                                    item.quantity >= product.stock ||
                                                    isBusy
                                                }
                                                className="rounded-r-[6px] p-2.5 hover:bg-well disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <Plus size={16} aria-hidden="true" />
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => removeItem(product._id)}
                                            disabled={isBusy}
                                            className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-danger disabled:opacity-40"
                                        >
                                            <Trash2 size={15} aria-hidden="true" />
                                            Remove
                                        </button>

                                    </div>
                                </div>

                            </li>
                        );
                    })}

                </ul>

                {/* Order Summary */}
                <aside className="panel h-fit p-5 sm:p-6 lg:sticky lg:top-24">

                    <h2 className="mb-2 text-lg font-semibold">
                        Order summary
                    </h2>

                    <DataList
                        items={[
                            {
                                label: "Subtotal",
                                value: `₹${cart.subtotal.toLocaleString("en-IN")}`,
                            },
                            {
                                label: "Shipping",
                                value: "Calculated at checkout",
                            },
                            {
                                label: "Total",
                                value: `₹${cart.total.toLocaleString("en-IN")}`,
                                strong: true,
                            },
                        ]}
                    />

                    <Link
                        to="/checkout"
                        className="btn btn-primary btn-lg mt-4 w-full"
                    >
                        Proceed to checkout
                    </Link>

                    <Link
                        to="/products"
                        className="btn btn-text mt-4 block text-center text-sm"
                    >
                        Continue shopping
                    </Link>

                </aside>
            </div>
        </div>
    );
}

export default Cart;
