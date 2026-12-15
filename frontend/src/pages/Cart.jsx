
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Trash2, Minus, Plus, ShoppingBag } from "lucide-react";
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
        return (
            <div className="text-center py-20 text-gray-500">
                Loading your cart...
            </div>
        );
    }

    if (error && cart.items.length === 0) {
        return (
            <div className="max-w-7xl mx-auto px-6 py-20 text-center">
                <p className="text-red-600 mb-5">{error}</p>

                <button
                    type="button"
                    onClick={fetchCart}
                    className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
                >
                    Try Again
                </button>
            </div>
        );
    }

    if (cart.items.length === 0) {
        return (
            <div className="max-w-7xl mx-auto px-6 py-20 text-center">
                <ShoppingBag size={56} className="mx-auto text-gray-400" />

                <h1 className="text-2xl font-bold mt-5">
                    Your cart is empty
                </h1>

                <p className="text-gray-500 mt-2">
                    Add some products to get started.
                </p>

                <Link
                    to="/products"
                    className="inline-block mt-6 bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700"
                >
                    Browse Products
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-6 py-10">

            <h1 className="text-3xl font-bold mb-8">
                Shopping Cart
            </h1>

            {error && (
                <p className="text-red-600 mb-5">{error}</p>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

                {/* Cart Items */}
                <div className="lg:col-span-2 space-y-5">

                    {cart.items.map((item) => {
                        const product = item.product;

                        // Skip an item if its product is no longer available.
                        if (!product) return null;

                        const isBusy = busyItem === product._id;

                        return (
                            <div
                                key={product._id}
                                className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col sm:flex-row gap-5"
                            >

                                <img
                                    src={product.images?.[0] || "/placeholder.png"}
                                    alt={product.name}
                                    className="w-full sm:w-32 h-32 object-contain bg-gray-50 rounded-lg"
                                />

                                <div className="flex-1">

                                    <h2 className="font-semibold text-lg">
                                        {product.name}
                                    </h2>

                                    <p className="text-gray-500 text-sm mt-1">
                                        {product.brand}
                                    </p>

                                    <p className="font-bold text-lg mt-3">
                                        ₹{product.price.toLocaleString("en-IN")}
                                    </p>

                                    <div className="flex items-center gap-4 mt-4">

                                        <div className="flex items-center border rounded-lg">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    updateQuantity(
                                                        product._id,
                                                        item.quantity - 1
                                                    )
                                                }
                                                disabled={item.quantity <= 1 || isBusy}
                                                className="p-2 disabled:opacity-40"
                                            >
                                                <Minus size={16} />
                                            </button>

                                            <span className="px-3">
                                                {item.quantity}
                                            </span>

                                            <button
                                                type="button"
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
                                                className="p-2 disabled:opacity-40"
                                            >
                                                <Plus size={16} />
                                            </button>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={() => removeItem(product._id)}
                                            disabled={isBusy}
                                            className="flex items-center gap-1 text-red-600 text-sm hover:text-red-800 disabled:opacity-40"
                                        >
                                            <Trash2 size={16} />
                                            Remove
                                        </button>

                                    </div>
                                </div>

                                <div className="font-bold text-lg">
                                    ₹{item.itemTotal.toLocaleString("en-IN")}
                                </div>

                            </div>
                        );
                    })}

                </div>

                {/* Order Summary */}
                <div className="bg-white border border-gray-200 rounded-xl p-6 h-fit">

                    <h2 className="text-xl font-bold mb-5">
                        Order Summary
                    </h2>

                    <div className="flex justify-between text-gray-600 mb-3">
                        <span>Subtotal</span>
                        <span>
                            ₹{cart.subtotal.toLocaleString("en-IN")}
                        </span>
                    </div>

                    <div className="flex justify-between text-gray-600 mb-4">
                        <span>Shipping</span>
                        <span>Calculated at checkout</span>
                    </div>

                    <div className="border-t pt-4 flex justify-between font-bold text-lg">
                        <span>Total</span>
                        <span>
                            ₹{cart.total.toLocaleString("en-IN")}
                        </span>
                    </div>

                    <Link
                        to="/checkout"
                        className="block text-center bg-blue-600 text-white py-3 rounded-lg mt-6 hover:bg-blue-700"
                    >
                        Proceed to Checkout
                    </Link>

                    <Link
                        to="/products"
                        className="block text-center text-blue-600 mt-4 text-sm"
                    >
                        Continue Shopping
                    </Link>

                </div>
            </div>
        </div>
    );
}

export default Cart;
