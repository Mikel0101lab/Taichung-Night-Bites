import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/fraunces';
import '@fontsource-variable/dm-sans';
import './styles.css';
import { AuthProvider } from './lib/auth';
import { Layout } from './components/Layout';
import { PageSkeleton } from './components/ui';
import Home from './pages/Home';
import Explore from './pages/Explore';
import { MarketDetail, Markets } from './pages/Markets';
import StallDetail from './pages/StallDetail';
import DishDetail from './pages/DishDetail';
import MenuItemDetail from './pages/MenuItemDetail';
import Compare from './pages/Compare';
import { Account, Register, SignIn } from './pages/Account';
import NotFound from './pages/NotFound';

// Admin code is loaded only when an admin opens /admin.
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": transforms are skipped when the OS asks for less motion. */}
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="explore" element={<Explore />} />
              <Route path="markets" element={<Markets />} />
              <Route path="markets/:marketId" element={<MarketDetail />} />
              <Route path="stalls/:stallId" element={<StallDetail />} />
              <Route path="dishes/:dishId" element={<DishDetail />} />
              <Route path="menu-items/:menuItemId" element={<MenuItemDetail />} />
              <Route path="compare" element={<Compare />} />
              <Route path="signin" element={<SignIn />} />
              <Route path="register" element={<Register />} />
              <Route path="account" element={<Account />} />
              <Route
                path="admin/*"
                element={
                  <Suspense fallback={<PageSkeleton />}>
                    <AdminApp />
                  </Suspense>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </MotionConfig>
  </StrictMode>,
);
