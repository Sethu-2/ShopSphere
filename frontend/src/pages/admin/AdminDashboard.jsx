
import { Link } from "react-router-dom";
import {
  Package,
  Tags,
  ShoppingBag,
} from "lucide-react";

function AdminDashboard() {
  const adminSections = [
    {
      title: "Manage Products",
      description: "Create, update and delete products.",
      path: "/admin/products",
      icon: Package,
    },
    {
      title: "Manage Categories",
      description: "Manage your product categories.",
      path: "/admin/categories",
      icon: Tags,
    },
    {
      title: "Manage Orders",
      description: "View and manage customer orders.",
      path: "/admin/orders",
      icon: ShoppingBag,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-10">
      <h1 className="text-3xl font-bold mb-2">
        Admin Dashboard
      </h1>

      <p className="text-gray-500 mb-8">
        Manage your ShopSphere store.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {adminSections.map((section) => {
          const Icon = section.icon;

          return (
            <Link
              key={section.title}
              to={section.path}
              className="border rounded-xl p-6 hover:shadow-md transition"
            >
              <Icon size={30} className="text-blue-600 mb-4" />

              <h2 className="text-lg font-semibold mb-2">
                {section.title}
              </h2>

              <p className="text-gray-500 text-sm">
                {section.description}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default AdminDashboard;
