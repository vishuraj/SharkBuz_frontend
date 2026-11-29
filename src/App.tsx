import { lazy, Suspense } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { RequireAuth, Shell } from './components/Layout';
import { Empty, Loading } from './components/ui';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductPage from './pages/ProductPage';
import { ForgotPage, LoginPage, RegisterPage, ResetPage } from './pages/AuthPages';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import PayPage from './pages/PayPage';
import { OrderDetailPage, OrdersPage } from './pages/OrderPages';
import AccountPage from './pages/AccountPage';
import { AboutPage, HelpPage } from './pages/InfoPages';

// Heavy, role-specific bundles are code-split.
const StudioPage = lazy(() => import('./pages/StudioPage'));
const AdminApp = lazy(() => import('./admin/AdminApp'));

const STAFF = ['ADMIN', 'CATALOGUE_MANAGER', 'ARTWORK_OPERATOR', 'PRODUCTION_MANAGER', 'PRINT_PARTNER', 'QC_OPERATOR',
  'SUPPORT_AGENT', 'FINANCE_OPERATOR', 'SYSTEM_ADMIN'] as const;

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<Shell><HomePage /></Shell>} />
        <Route path="/shop" element={<Shell><ShopPage /></Shell>} />
        <Route path="/product/:slug" element={<Shell><ProductPage /></Shell>} />
        <Route path="/studio/:slug" element={<Shell bare><StudioPage /></Shell>} />
        <Route path="/cart" element={<Shell><CartPage /></Shell>} />
        <Route path="/checkout" element={<Shell><RequireAuth><CheckoutPage /></RequireAuth></Shell>} />
        <Route path="/pay/:ref" element={<PayPage />} />
        <Route path="/orders" element={<Shell><RequireAuth><OrdersPage /></RequireAuth></Shell>} />
        <Route path="/orders/:orderNumber" element={<Shell><RequireAuth><OrderDetailPage /></RequireAuth></Shell>} />
        <Route path="/account/*" element={<Shell><RequireAuth><AccountPage /></RequireAuth></Shell>} />
        <Route path="/login" element={<Shell bare><LoginPage /></Shell>} />
        <Route path="/register" element={<Shell bare><RegisterPage /></Shell>} />
        <Route path="/forgot-password" element={<Shell bare><ForgotPage /></Shell>} />
        <Route path="/reset-password" element={<Shell bare><ResetPage /></Shell>} />
        <Route path="/help" element={<Shell><HelpPage /></Shell>} />
        <Route path="/about" element={<Shell><AboutPage /></Shell>} />
        <Route path="/admin/*" element={<Shell bare><RequireAuth roles={[...STAFF]}><AdminApp /></RequireAuth></Shell>} />
        <Route path="*" element={<Shell><div className="container"><Empty title="Page not found" text="The page you're looking for doesn't exist."
          action={<Link className="btn btn-primary" to="/">Back to home</Link>} /></div></Shell>} />
      </Routes>
    </Suspense>
  );
}
