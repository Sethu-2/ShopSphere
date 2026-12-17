
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import PageState from "../components/ui/PageState";

function ProtectedRoute() {
    const { isAuthenticated, loading } = useAuth();
    const location = useLocation();

    // Wait until the saved session has been checked.
    if (loading) {
        return <PageState kind="loading" message="Loading..." />;
    }

    // Redirect unauthenticated users to login.
    if (!isAuthenticated) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    return <Outlet />;
}

export default ProtectedRoute;
