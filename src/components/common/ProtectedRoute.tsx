import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';

interface ProtectedRouteProps {
    children: ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
    const status = useAuthStore((state) => state.status);
    const location = useLocation();

    if (status === 'idle' || status === 'loading') {
        return <div className="min-h-[40vh]" />;
    }

    if (status !== 'authenticated') {
        return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
    }

    return <>{children}</>;
};
