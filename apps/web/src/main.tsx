import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import './styles.css';
import { AuthProvider } from './lib/auth';
import { CartProvider } from './lib/cart';
import { ThemeProvider } from './lib/theme';
import { Layout } from './components/Layout';
import { AuthPromptProvider } from './components/AuthPrompt';
import { ToastProvider } from './components/Toast';
import { PageSkeleton } from './components/ui';
import Home from './pages/Home';
import Explore from './pages/Explore';
import StallDetail from './pages/StallDetail';
import DishDetail from './pages/DishDetail';
import MenuItemDetail from './pages/MenuItemDetail';
import Plan from './pages/Plan';
import { Account, Register, SignIn } from './pages/Account';
import NotFound from './pages/NotFound';

/** Old per-market pages now open Explore Food with that market selected. */
function MarketRedirect() {
  const { marketId } = useParams();
  const id = Number(marketId);
  return <Navigate replace to={Number.isInteger(id) && id > 0 ? `/explore?market=${id}` : '/explore'} />;
}

// Role areas, and Price Comparison with its dropdowns and cards, are loaded only when someone opens them.
const AdminApp = lazy(() => import('./pages/admin/AdminApp'));
const OwnerApp = lazy(() => import('./pages/owner/OwnerApp'));
const Compare = lazy(() => import('./pages/Compare'));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": transforms are skipped when the OS asks for less motion. */}
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <ToastProvider>
              <BrowserRouter>
                <AuthPromptProvider>
                  <Routes>
                    <Route element={<Layout />}>
                      <Route index element={<Home />} />
                      <Route path="explore" element={<Explore />} />
                      <Route path="markets" element={<Navigate replace to="/explore" />} />
                      <Route path="markets/:marketId" element={<MarketRedirect />} />
                      <Route path="stalls/:stallId" element={<StallDetail />} />
                      <Route path="dishes/:dishId" element={<DishDetail />} />
                      <Route path="menu-items/:menuItemId" element={<MenuItemDetail />} />
                      <Route
                        path="compare"
                        element={
                          <Suspense fallback={<PageSkeleton />}>
                            <Compare />
                          </Suspense>
                        }
                      />
                      <Route path="plan" element={<Plan />} />
                      <Route path="signin" element={<SignIn />} />
                      <Route path="register" element={<Register />} />
                      <Route path="account" element={<Account />} />
                      <Route
                        path="owner/*"
                        element={
                          <Suspense fallback={<PageSkeleton />}>
                            <OwnerApp />
                          </Suspense>
                        }
                      />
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
                </AuthPromptProvider>
              </BrowserRouter>
            </ToastProvider>
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  </StrictMode>,
);
