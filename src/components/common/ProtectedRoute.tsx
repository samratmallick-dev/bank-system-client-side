import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/auth-context";
import type { UserRole } from "@/types/auth";

export function ProtectedRoute({ role }: { role?: UserRole }) {
  const { status, role: currentRole, refreshIdentity } = useAuth();
  const location = useLocation();

  useEffect(() => {
    if (status === "authenticated" && role && currentRole === null) {
      void refreshIdentity();
    }
  }, [status, role, currentRole, refreshIdentity]);

  if (
    status === "loading" ||
    (status === "authenticated" && role && currentRole === null)
  ) {
    return (
      <div className="main" aria-busy="true">
        <span className="skeleton" style={{ width: "30%" }} />
        <span className="skeleton" style={{ width: "60%" }} />
      </div>
    );
  }

  if (status === "anonymous") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && currentRole !== role) {
    return (
      <Navigate to={currentRole === "ADMIN" ? "/admin" : "/app"} replace />
    );
  }

  return <Outlet />;
}
