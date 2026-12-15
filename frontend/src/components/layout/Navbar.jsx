
import { NavLink, useNavigate } from "react-router-dom";
import { ShoppingCart, User } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();

    const linkStyle = ({ isActive }) =>
        `transition-colors duration-200 ${
            isActive
                ? "text-blue-600 font-semibold"
                : "text-gray-600 hover:text-blue-600"
        }`;

    const handleLogout = () => {
        logout();
        navigate("/");
    };

    return (
        <nav className="bg-white shadow-sm">
            <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">

                {/* Logo */}
                <NavLink to="/" className="text-2xl font-bold text-gray-900">
                    Shop<span className="text-blue-600">Sphere</span>
                </NavLink>

                {/* Navigation links */}
                <div className="flex items-center gap-6 text-sm">

                    <NavLink to="/" className={linkStyle}>
                        Home
                    </NavLink>

                    <NavLink to="/products" className={linkStyle}>
                        Products
                    </NavLink>

                    <NavLink to="/cart" className={linkStyle}>
                        <span className="flex items-center gap-2">
                            <ShoppingCart size={18} />
                            Cart
                        </span>
                    </NavLink>

                    {isAuthenticated ? (
                        <>
                            {/* Admin Dashboard - Admin only */}
                            {user?.role === "admin" && (
                                <NavLink
                                    to="/admin"
                                    className={linkStyle}
                                >
                                    Admin Dashboard
                                </NavLink>
                            )}

                            {/* User Profile */}
                            <NavLink to="/profile" className={linkStyle}>
                                <span className="flex items-center gap-2">
                                    <User size={18} />
                                    {user?.name}
                                </span>
                            </NavLink>

                            {/* Logout */}
                            <button
                                onClick={handleLogout}
                                className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors"
                            >
                                Logout
                            </button>
                        </>
                    ) : (
                        <>
                            <NavLink to="/login" className={linkStyle}>
                                Login
                            </NavLink>

                            <NavLink
                                to="/register"
                                className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
                            >
                                Register
                            </NavLink>
                        </>
                    )}

                </div>
            </div>
        </nav>
    );
}

export default Navbar;
