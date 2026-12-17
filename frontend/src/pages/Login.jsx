
import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Field from "../components/ui/Field";

function Login() {
    const [formData, setFormData] = useState({
        email: "",
        password: "",
    });

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value,
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setError("");
        setLoading(true);

        try {
            await login(formData);
            navigate(location.state?.from?.pathname || "/", {
            replace: true,
            });
            } catch (err) {
            setError(
                err.response?.data?.message ||
                "Login failed. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <h1 className="text-2xl font-semibold">
                Log in
            </h1>

            <p className="mb-6 mt-1 text-sm text-muted">
                Welcome back to ShopSphere.
            </p>

            {location.state?.message && (
                <p
                    role="status"
                    className="mb-5 rounded-[6px] bg-success-tint p-3 text-sm text-success"
                >
                    {location.state.message}
                </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
                <Field
                    label="Email address"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                    required
                />

                <Field
                    label="Password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                />

                {error && (
                    <p role="alert" className="text-sm text-danger">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={loading}
                    className="btn btn-primary btn-lg w-full"
                >
                    {loading ? "Logging in..." : "Log in"}
                </button>
            </form>

            <p className="mt-6 text-center text-sm text-muted">
                Don't have an account?{" "}
                <Link to="/register" className="btn btn-text">
                    Register
                </Link>
            </p>
        </div>
    );
}

export default Login;
