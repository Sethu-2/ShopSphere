import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, ShoppingCart, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

function Navbar() {
    const { user, isAuthenticated, logout } = useAuth();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);

    const closeMenu = () => setMenuOpen(false);

    const linkStyle = ({ isActive }) =>
        `block py-2 text-sm transition-colors md:py-1 ${
            isActive
                ? "font-medium text-accent md:border-b-2 md:border-accent"
                : "text-muted hover:text-ink md:border-b-2 md:border-transparent"
        }`;

    const handleLogout = () => {
        closeMenu();
        logout();
        navigate("/");
    };

    const links = (
        <>
            <NavLink to="/" end className={linkStyle} onClick={closeMenu}>
                Home
            </NavLink>

            <NavLink to="/products" className={linkStyle} onClick={closeMenu}>
                Products
            </NavLink>

            {isAuthenticated && (
                <NavLink to="/orders" className={linkStyle} onClick={closeMenu}>
                    Orders
                </NavLink>
            )}

            {isAuthenticated && user?.role === "admin" && (
                <NavLink to="/admin" className={linkStyle} onClick={closeMenu}>
                    Admin
                </NavLink>
            )}
        </>
    );

    return (
        <header className="sticky top-0 z-20 border-b border-line bg-surface">
            <nav
                aria-label="Main"
                className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8"
            >
                {/* Wordmark */}
                <Link
                    to="/"
                    onClick={closeMenu}
                    className="text-lg font-semibold tracking-tight text-ink"
                >
                    ShopSphere
                </Link>

                {/* Desktop links */}
                <div className="hidden items-center gap-6 md:flex">{links}</div>

                {/* Right-hand actions */}
                <div className="flex items-center gap-1 sm:gap-3">
                    <NavLink
                        to="/cart"
                        onClick={closeMenu}
                        aria-label="Cart"
                        className={({ isActive }) =>
                            `flex items-center gap-2 rounded-[6px] p-2 text-sm ${
                                isActive
                                    ? "font-medium text-accent"
                                    : "text-muted hover:text-ink"
                            }`
                        }
                    >
                        <ShoppingCart size={20} aria-hidden="true" />
                        <span className="hidden sm:inline">Cart</span>
                    </NavLink>

                    <div className="hidden items-center gap-3 md:flex">
                        {isAuthenticated ? (
                            <>
                                <NavLink
                                    to="/profile"
                                    className={({ isActive }) =>
                                        `max-w-[10rem] truncate text-sm ${
                                            isActive
                                                ? "font-medium text-accent"
                                                : "text-ink hover:text-accent"
                                        }`
                                    }
                                >
                                    {user?.name}
                                </NavLink>

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="btn btn-secondary"
                                >
                                    Log out
                                </button>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="btn btn-secondary">
                                    Log in
                                </Link>

                                <Link to="/register" className="btn btn-primary">
                                    Register
                                </Link>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        className="rounded-[6px] p-2 text-ink hover:bg-well md:hidden"
                        aria-label={menuOpen ? "Close menu" : "Open menu"}
                        aria-expanded={menuOpen}
                        aria-controls="mobile-menu"
                        onClick={() => setMenuOpen((open) => !open)}
                    >
                        {menuOpen ? <X size={22} /> : <Menu size={22} />}
                    </button>
                </div>
            </nav>

            {/* Mobile menu */}
            {menuOpen && (
                <div
                    id="mobile-menu"
                    className="border-t border-line bg-surface px-4 pb-4 pt-2 md:hidden"
                >
                    <div className="divide-y divide-line">{links}</div>

                    <div className="mt-3 border-t border-line pt-4">
                        {isAuthenticated ? (
                            <div className="flex items-center justify-between gap-3">
                                <NavLink
                                    to="/profile"
                                    onClick={closeMenu}
                                    className="min-w-0 truncate text-sm font-medium text-ink"
                                >
                                    {user?.name}
                                </NavLink>

                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="btn btn-secondary"
                                >
                                    Log out
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3">
                                <Link
                                    to="/login"
                                    onClick={closeMenu}
                                    className="btn btn-secondary"
                                >
                                    Log in
                                </Link>

                                <Link
                                    to="/register"
                                    onClick={closeMenu}
                                    className="btn btn-primary"
                                >
                                    Register
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </header>
    );
}

export default Navbar;
