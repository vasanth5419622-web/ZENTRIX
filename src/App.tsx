import { Route, Routes } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './features/auth/RouteGuards';
import { SiteShell } from './components/SiteShell';
import { Home } from './pages/Home';
import { Catalog } from './pages/Catalog';
import { ProductDetails } from './pages/ProductDetails';
import { AuthPage } from './pages/AuthPage';
import { CartPage, OrdersPage, ProfilePage, WishlistPage } from './pages/CustomerPages';
import { AdminDashboard } from './pages/AdminDashboard';
import { NotFound } from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<SiteShell />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Catalog />} />
        <Route path=":categorySlug" element={<Catalog />} />
        <Route path="products/:slug" element={<ProductDetails />} />
        <Route path="login" element={<AuthPage mode="login" />} />
        <Route path="register" element={<AuthPage mode="register" />} />
        <Route element={<RequireAuth />}>
          <Route path="cart" element={<CartPage />} />
          <Route path="wishlist" element={<WishlistPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="orders" element={<OrdersPage />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="admin" element={<AdminDashboard />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
