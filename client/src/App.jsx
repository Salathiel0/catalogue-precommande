// Routes de l'application
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import ClientLayout from './components/layout/ClientLayout';
import { FullPageLoader, GuestRoute, ProtectedRoute } from './components/layout/RouteGuards';
import ScrollToTop from './components/layout/ScrollToTop';
import PublicLayout from './components/layout/PublicChrome';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Catalog from './pages/Catalog';
import ArticleDetail from './pages/ArticleDetail';
import Cart from './pages/Cart';
import OrderConfirmation from './pages/OrderConfirmation';
import MyOrders from './pages/MyOrders';
import Profile from './pages/Profile';
import Notifications from './pages/Notifications';
import NotFound from './pages/NotFound';
// L'espace admin (et les graphiques) n'est téléchargé que par l'administrateur : les clients sur mobile restent légers
const AdminLayout = lazy(() => import('./components/layout/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const Articles = lazy(() => import('./pages/admin/Articles'));
const Categories = lazy(() => import('./pages/admin/Categories'));
const About = lazy(() => import('./pages/About')); // contient la carte (Leaflet) : chargée à la demande
const Orders = lazy(() => import('./pages/admin/Orders'));
const Clients = lazy(() => import('./pages/admin/Clients'));
const Shop = lazy(() => import('./pages/admin/Shop'));

// « À propos » est public : un client connecté le voit dans son espace (avec son menu), un visiteur dans la mise en page publique
function AboutLayout() {
  const { user } = useAuth();
  return user?.role === 'CLIENT' ? <ClientLayout /> : <PublicLayout />;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<FullPageLoader />}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route element={<AboutLayout />}>
          <Route path="/about" element={<About />} />        </Route>

        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Espace client (rôle CLIENT) */}
        <Route element={<ProtectedRoute role="CLIENT" />}>
          <Route element={<ClientLayout />}>
            <Route path="/catalog" element={<Catalog />} />
            <Route path="/catalog/:id" element={<ArticleDetail />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/order-confirmation/:id" element={<OrderConfirmation />} />
            <Route path="/my-orders" element={<MyOrders />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/notifications" element={<Notifications />} />
          </Route>
        </Route>

        {/* Espace admin (rôle ADMIN) */}
        <Route element={<ProtectedRoute role="ADMIN" />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="articles" element={<Articles />} />
            <Route path="categories" element={<Categories />} />
            <Route path="orders" element={<Orders />} />
            <Route path="clients" element={<Clients />} />
            <Route path="shop" element={<Shop />} />
            <Route path="notifications" element={<Notifications />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
      </Suspense>
    </>
  );
}
