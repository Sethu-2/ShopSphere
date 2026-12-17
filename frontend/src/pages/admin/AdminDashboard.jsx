import {
  Package,
  Tags,
  ShoppingBag,
} from "lucide-react";

function AdminDashboard() {
  // None of these admin pages exist in the frontend yet, so they are shown
  // as clearly marked "Coming later" entries instead of links.
  const adminSections = [
    {
      title: "Manage products",
      description: "Create, update and delete products.",
      icon: Package,
    },
    {
      title: "Manage categories",
      description: "Manage your product categories.",
      icon: Tags,
    },
    {
      title: "Manage orders",
      description: "View and manage customer orders.",
      icon: ShoppingBag,
    },
  ];

  return (
    <div className="page page-narrow">
      <h1 className="text-3xl font-semibold">
        Admin dashboard
      </h1>

      <p className="mt-2 text-sm text-muted">
        Store management tools will appear here as they are built.
      </p>

      <ul className="panel mt-8 divide-y divide-line">
        {adminSections.map((section) => {
          const Icon = section.icon;

          return (
            <li
              key={section.title}
              className="flex items-start gap-4 p-5"
            >
              <Icon
                size={20}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-muted"
              />

              <div className="min-w-0 flex-1">
                <h2 className="font-medium">
                  {section.title}
                </h2>

                <p className="mt-0.5 text-sm text-muted">
                  {section.description}
                </p>
              </div>

              <span className="shrink-0 rounded-[4px] bg-well px-2 py-1 text-xs font-medium text-muted">
                Coming later
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default AdminDashboard;
