
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Laptop,
  Smartphone,
  Headphones,
  Watch,
  Truck,
  ShieldCheck,
  Headset,
} from "lucide-react";

const categories = [
  { name: "Mobiles", icon: Smartphone },
  { name: "Laptops", icon: Laptop },
  { name: "Audio", icon: Headphones },
  { name: "Wearables", icon: Watch },
];

const featuredProducts = [
  {
    name: "Samsung Galaxy S25",
    category: "Smartphone",
    price: "₹79,999",
    initials: "S25",
    background: "bg-blue-100",
  },
  {
    name: "Apple MacBook Air",
    category: "Laptop",
    price: "₹99,999",
    initials: "Mac",
    background: "bg-gray-200",
  },
  {
    name: "Sony Wireless Headphones",
    category: "Audio",
    price: "₹14,999",
    initials: "Sony",
    background: "bg-orange-100",
  },
];

function Home() {
  return (
    <div className="bg-white">
      {/* Hero Section */}
      <section className="bg-gray-900 text-white">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-20 md:grid-cols-2 md:px-8 md:py-28">
          <div>
            <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-blue-400">
              Welcome to ShopSphere
            </p>

            <h1 className="text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
              Everything you need,
              <span className="text-blue-400"> all in one place.</span>
            </h1>

            <p className="mt-6 max-w-lg text-gray-300">
              Discover quality electronics, compare products, and enjoy a
              simple shopping experience.
            </p>

            <Link
              to="/products"
              className="mt-8 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white transition hover:bg-blue-700"
            >
              Explore Products
              <ArrowRight size={18} />
            </Link>
          </div>

          <div className="flex min-h-64 items-center justify-center rounded-2xl bg-gray-800 p-8 sm:min-h-80">
            <div className="text-center">
              <Smartphone size={90} className="mx-auto text-blue-400" />
              <p className="mt-5 text-xl font-semibold">
                Discover your next favourite
              </p>
              <p className="mt-2 text-sm text-gray-400">
                Shop smarter with ShopSphere
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-7xl px-5 py-16 md:px-8">
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
            Shop by Category
          </h2>
          <p className="mt-2 text-gray-500">
            Find what you're looking for.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {categories.map((category) => {
            const Icon = category.icon;

            return (
              <Link
                key={category.name}
                to="/products"
                className="rounded-xl border border-gray-200 p-6 text-center transition hover:border-blue-500 hover:shadow-md"
              >
                <Icon size={34} className="mx-auto text-blue-600" />
                <h3 className="mt-4 font-semibold text-gray-800">
                  {category.name}
                </h3>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Featured Products */}
      <section className="bg-gray-50">
        <div className="mx-auto max-w-7xl px-5 py-16 md:px-8">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900 sm:text-3xl">
                Featured Products
              </h2>
              <p className="mt-2 text-gray-500">
                A few picks from our collection.
              </p>
            </div>

            <Link
              to="/products"
              className="hidden items-center gap-1 font-semibold text-blue-600 hover:text-blue-800 sm:inline-flex"
            >
              View all <ArrowRight size={17} />
            </Link>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredProducts.map((product) => (
              <div
                key={product.name}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white"
              >
                <div
                  className={`flex h-48 items-center justify-center ${product.background}`}
                >
                  <span className="text-4xl font-bold text-gray-700">
                    {product.initials}
                  </span>
                </div>

                <div className="p-5">
                  <p className="text-sm text-gray-500">{product.category}</p>
                  <h3 className="mt-1 text-lg font-semibold text-gray-900">
                    {product.name}
                  </h3>
                  <p className="mt-3 text-xl font-bold text-gray-900">
                    {product.price}
                  </p>
                  <Link
                    to="/products"
                    className="mt-4 inline-flex w-full justify-center rounded-lg border border-blue-600 px-4 py-2 font-medium text-blue-600 transition hover:bg-blue-600 hover:text-white"
                  >
                    Explore
                  </Link>
                </div>
              </div>
            ))}
          </div>

          <Link
            to="/products"
            className="mt-8 inline-flex items-center gap-2 font-semibold text-blue-600 sm:hidden"
          >
            View all products <ArrowRight size={17} />
          </Link>
        </div>
      </section>

      {/* Benefits */}
      <section className="mx-auto grid max-w-7xl gap-8 px-5 py-16 sm:grid-cols-2 md:px-8 lg:grid-cols-3">
        <div className="flex items-start gap-4">
          <Truck className="shrink-0 text-blue-600" size={30} />
          <div>
            <h3 className="font-semibold text-gray-900">Reliable Delivery</h3>
            <p className="mt-1 text-sm text-gray-500">
              A convenient shopping and delivery experience.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <ShieldCheck className="shrink-0 text-blue-600" size={30} />
          <div>
            <h3 className="font-semibold text-gray-900">Secure Shopping</h3>
            <p className="mt-1 text-sm text-gray-500">
              Your account and shopping experience matter to us.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-4">
          <Headset className="shrink-0 text-blue-600" size={30} />
          <div>
            <h3 className="font-semibold text-gray-900">Customer Support</h3>
            <p className="mt-1 text-sm text-gray-500">
              Help when you need it.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
