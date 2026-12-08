import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { Loading } from '../../components/Feedback';

export function RequireAuth() {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading label="Checking your account" />;
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export function RequireAdmin() {
  const { user, profile, loading } = useAuth();
  if (loading) return <Loading label="Checking admin access" />;
  if (!user) return <Navigate to="/login" replace />;
  return profile?.role === 'admin' ? <Outlet /> : <Navigate to="/" replace />;
}
