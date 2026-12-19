import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { PageLoader } from "./UI";

export function ProtectedRoute() {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  return <Outlet />;
}

// Strict single-vendor ONE ADMIN guard (`user.role === "admin"`)
export function AdminRoute() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }
  if (!isAdmin) {
    return <Navigate to="/account" replace />;
  }
  return <Outlet />;
}

export function GuestOnlyRoute() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();
  const from = location.state?.from;
  if (loading) return <PageLoader />;
  if (isAuthenticated) {
    return <Navigate to={from || (isAdmin ? "/admin" : "/account")} replace />;
  }
  return <Outlet />;
}
