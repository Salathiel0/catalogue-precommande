// Protection des routes selon la connexion et le rôle
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { t } from '../../texts';
import { useAuth } from '../../context/AuthContext';

export const homeFor = (user) => (user?.role === 'ADMIN' ? '/admin/dashboard' : '/catalog');

export function FullPageLoader() {
  return (
    <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', color: 'var(--brand)' }} role="status" aria-label={t('common.loading')}>
      <Loader2 size={36} className="spin" />
    </div>
  );
}

// role = "CLIENT" | "ADMIN" : un admin est renvoyé vers son dashboard, un client vers le catalogue
export function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}

// Pages /login et /register : inutiles si on est déjà connecté
export function GuestRoute() {
  const { user, loading } = useAuth();
  if (loading) return <FullPageLoader />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return <Outlet />;
}
