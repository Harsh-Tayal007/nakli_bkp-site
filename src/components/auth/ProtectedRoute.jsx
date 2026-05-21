import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/useAuthStore";
import { motion } from "framer-motion";

export function ProtectedRoute({ children }) {
  const { user, isLoading, sessionChecked, checkSession } = useAuthStore();
  const location = useLocation();

  // Always attempt to restore the session when this guard mounts
  useEffect(() => {
    if (!sessionChecked) {
      checkSession();
    }
  }, [sessionChecked, checkSession]);

  // Show spinner while:
  // 1. The session check is still in flight (isLoading) OR
  // 2. We haven't finished the first check yet (sessionChecked is false)
  if (!sessionChecked || isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!user.emailVerification) {
    return <Navigate to="/verify-email" replace />;
  }

  return children ? children : <Outlet />;
}
