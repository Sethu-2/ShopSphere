
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import PageState from "../components/ui/PageState";

function AdminRoute() {
    const { user, isAuthenticated, loading } = useAuth();

    if (loading) {
        return <PageState kind="loading" message="Loading..." />;
    }

    if (!isAuthenticated) {
        return <Navigate to="/login" replace />;
    }

    if (user?.role !== "admin")  {
        return <Navigate to="/" replace />;
    }

    return <Outlet />;
}

export default AdminRoute;
