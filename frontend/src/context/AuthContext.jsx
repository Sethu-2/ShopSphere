
import { createContext, useContext, useEffect, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [token, setToken] = useState(() => localStorage.getItem("token"));
    const [loading, setLoading] = useState(true);

    // Restore the logged-in user's session after a page refresh.
    useEffect(() => {
        const restoreSession = async () => {
            if (!token) {
                setLoading(false);
                return;
            }

            try {
               const response = await api.get("/users/profile");

                setUser(response.data.user);
            } catch (error) {
                localStorage.removeItem("token");
                setToken(null);
                setUser(null);
            } finally {
                setLoading(false);
            }
        };

        restoreSession();
    }, [token]);

    // Register a new customer.
    const register = async (userData) => {
        const response = await api.post("/auth/register", userData);
        return response.data;
    };

    // Login and save the JWT.
    const login = async (credentials) => {
        const response = await api.post("/auth/login", credentials);

        const receivedToken = response.data.token;
        const receivedUser = response.data.user;

        localStorage.setItem("token", receivedToken);
        setToken(receivedToken);
        setUser(receivedUser);

        return response.data;
    };

    // Logout the current user.
    const logout = () => {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
    };

    const value = {
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        register,
        login,
        logout,
    };

    return (
        <AuthContext.Provider value={value}>
            {children}
        </AuthContext.Provider>
    );
};

// Custom hook for accessing authentication state.
export const useAuth = () => {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
};
