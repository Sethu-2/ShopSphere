import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import api from "../services/api";
import ProductImage from "../components/ui/ProductImage";

const orderingFacts = [
  {
    title: "Cash on delivery",
    text: "Choose to pay when your order arrives.",
  },
  {
    title: "Online payment",
    text: "Pay at checkout through Razorpay.",
  },
  {
    title: "Order history",
    text: "Follow the status of every order from your account.",
  },
];

function Home() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Load a few real products from the existing products API.
  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const response = await api.get("/products", {
          params: { page: 1, limit: 4 },
        });

        setProducts(response.data.products || []);
      } catch {
        // The hero and the rest of the page still work without products.
        setProducts([]);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  const hasProducts = products.length > 0;

  return (
    <div>
      {/* Hero */}
      <section className="bg-accent text-white">
        <div
          className={`mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20 ${
            hasProducts || loading ? "lg:grid-cols-5 lg:items-center" : ""
          }`}
        >
          <div className="lg:col-span-2">
            <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">
              Phones, laptops, audio and wearables.
            </h1>

            <p className="mt-5 max-w-md text-base text-white/80">
              Browse the catalogue and pay online or on delivery.
            </p>

            <Link
              to="/products"
              className="btn btn-secondary btn-lg mt-8 border-transparent"
            >
              Browse products
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>

          {(loading || hasProducts) && (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:col-span-3">
              {loading
                ? Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="h-52 animate-pulse rounded-[8px] bg-white/10 sm:h-64"
                      aria-hidden="true"
                    />
                  ))
                : products.map((product) => (
                    <Link
                      key={product._id}
                      to={`/products/${product._id}`}
                      className="group rounded-[8px] bg-surface p-3 text-ink transition-colors hover:bg-paper"
                    >
                      <ProductImage
                        src={product.images?.[0]}
                        alt={product.name}
                        className="aspect-[4/3]"
                      />

                      <p className="mt-3 truncate font-mono text-xs text-muted">
                        {product.brand}
                      </p>
                      <p className="truncate text-sm font-medium group-hover:text-accent">
                        {product.name}
                      </p>
                      <p className="figure mt-1 text-sm font-semibold">
                        ₹{Number(product.price).toLocaleString("en-IN")}
                      </p>
                    </Link>
                  ))}
            </div>
          )}
        </div>
      </section>

      {/* How ordering works */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-semibold sm:text-3xl">
            Ordering with ShopSphere
          </h2>

          <Link
            to="/products"
            className="btn btn-text hidden items-center gap-1 sm:inline-flex"
          >
            All products
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <dl className="mt-8 grid border-t border-line sm:grid-cols-3 sm:gap-8">
          {orderingFacts.map((fact) => (
            <div
              key={fact.title}
              className="border-b border-line py-5 sm:border-b-0 sm:pt-6"
            >
              <dt className="font-medium text-ink">{fact.title}</dt>
              <dd className="mt-1 text-sm text-muted">{fact.text}</dd>
            </div>
          ))}
        </dl>

        <Link
          to="/products"
          className="btn btn-text mt-6 inline-flex items-center gap-1 sm:hidden"
        >
          All products
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}

export default Home;
