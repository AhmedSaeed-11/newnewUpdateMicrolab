import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../state/AuthContext";
import { isAdminEmail } from "../lib/adminConfig";

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null;
  if (!user) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  }

  if (!isAdminEmail(user.email || "")) {
    return <Navigate to="/" replace />;
  }

  return children;
}
