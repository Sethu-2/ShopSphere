import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import ProductCard from "../components/products/ProductCard";
import PageState from "../components/ui/PageState";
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
        <div className="page">

            <div className="mb-8 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div>
                    <h1 className="text-3xl font-semibold">
                        Products
                    </h1>

                    <p className="mt-2 text-sm text-muted" aria-live="polite">
                        {!loading && !error
                            ? `${products.length} ${
                                  products.length === 1 ? "product" : "products"
                              }${search ? ` matching "${search}"` : ""}`
                            : "\u00A0"}
                    </p>
                </div>

                <div className="relative w-full md:w-80">
                    <Search
                        size={18}
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
                    />

                    <input
                        type="search"
                        aria-label="Search products"
                        placeholder="Search products"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="input pl-10"
                    />
                </div>
            </div>

            {loading && products.length === 0 ? (
                <PageState kind="loading" message="Loading products..." />
            ) : error ? (
                <PageState
                    kind="error"
                    title="Could not load products"
                    message={error}
                />
            ) : products.length === 0 ? (
                <PageState
                    title="No products found"
                    message={
                        search
                            ? "Try a different search term."
                            : "There are no products to show yet."
                    }
                />
            ) : (
                <div
                    className={`grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 sm:gap-6 lg:grid-cols-4 ${
                        loading ? "opacity-60" : ""
                    }`}
                >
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
