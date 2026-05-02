import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../state/AuthContext";

export default function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return null; // Replace with a spinner if you want a loading state.
  if (!user) return <Navigate to="/auth" replace state={{ from: location.pathname }} />;

  return children;
}