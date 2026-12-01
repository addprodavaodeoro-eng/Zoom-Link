import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ReactNode } from 'react';

interface ProtectedAdminRouteProps {
  children: ReactNode;
  allowDuringPasswordChange?: boolean;
}

export function ProtectedAdminRoute({
  children,
  allowDuringPasswordChange = false,
}: ProtectedAdminRouteProps) {
  const { user, loading, isAdmin, mustChangePassword } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#07152F] text-white flex flex-col items-center justify-center p-6">
        <Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin mb-3" aria-hidden="true" />
        <p className="text-sm text-[#AFC5E9]">Verifying administrator session…</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (mustChangePassword && !allowDuringPasswordChange) {
    return <Navigate to="/admin/change-password" replace />;
  }

  return <>{children}</>;
}
