import { StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { Navigate, Route, ScrollRestoration, createBrowserRouter, createRoutesFromElements, useParams, useRouteError } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { MotionConfig } from 'motion/react';
import '@fontsource-variable/dm-sans';
import '@fontsource-variable/bricolage-grotesque/standard.css';
import './styles.css';
import { AuthProvider } from './lib/auth';
import { CartProvider } from './lib/cart';
import { ThemeProvider } from './lib/theme';
import { installNavDirection, installTransitionWatchdog } from './lib/pageTransition';
import { loadAccount, loadAdmin, loadCompare, loadDish, loadMenuItem, loadOwner, loadPlan, loadStall } from './lib/routeChunks';
import { Layout } from './components/Layout';
import { AuthPromptProvider } from './components/AuthPrompt';
import { ToastProvider } from './components/Toast';
import { ErrorState, PageSkeleton } from './components/ui';
import Home from './pages/Home';
import Explore from './pages/Explore';
import NotFound from './pages/NotFound';

/** Old per-market pages now open Explore Food with that market selected. */
function MarketRedirect() {
  const { marketId } = useParams();
  const id = Number(marketId);
  return <Navigate replace to={Number.isInteger(id) && id > 0 ? `/explore?market=${id}` : '/explore'} />;
}

/**
 * Where ScrollRestoration files a page's scroll position. A page reached
 * inside the site has its own history key. A page loaded from the address
 * bar, a bookmark or a reload has none (React Router calls it "default"), so
 * it is filed by address: with one shared slot, a freshly opened page could
 * start at another page's scroll position.
 */
const SCROLL_STORE = 'react-router-scroll-positions';
const scrollKey = (location: { key: string; pathname: string; search: string }) =>
  location.key === 'default' ? `${location.pathname}${location.search}` : location.key;

/** A new visit to an address starts at the top; only Reload and Back/Forward return to where you were. */
function forgetScrollOnNewVisit() {
  try {
    const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    if (!entry || entry.type !== 'navigate') return;
    const saved = JSON.parse(sessionStorage.getItem(SCROLL_STORE) ?? '{}') as Record<string, number>;
    const here = `${window.location.pathname}${window.location.search}`;
    if (!(here in saved) && !('default' in saved)) return;
    delete saved[here];
    delete saved.default;
    sessionStorage.setItem(SCROLL_STORE, JSON.stringify(saved));
  } catch {
    // Storage unavailable (private mode): nothing was saved either.
  }
}

/** The site frame. ScrollRestoration puts Back/Forward and Reload where you were and starts new pages at the top. */
function Root() {
  return (
    <AuthPromptProvider>
      <Layout />
      <ScrollRestoration getKey={scrollKey} storageKey={SCROLL_STORE} />
    </AuthPromptProvider>
  );
}

/** A page that crashed, or code that failed to download: shown inside the site frame. */
function RouteError() {
  const error = useRouteError();
  const message = error instanceof Error ? error : new Error('Something went wrong while opening this page.');
  return (
    <div className="container-page">
      <ErrorState error={message} title="This page could not be opened" onRetry={() => window.location.reload()} />
    </div>
  );
}

/**
 * Price Comparison, the role areas, and (Update 3) the detail, plan and account pages load only when someone opens them.
 * With `lazy`, a navigation waits for the code (prefetched on hover) and
 * then transitions; the skeleton only shows when the site is opened
 * directly on one of these pages.
 */
const page = (load: () => Promise<{ default: ComponentType }>) => async () => ({ Component: (await load()).default });
const authRoute = async () => ({ Component: (await loadAccount()).AuthRoute });

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Root />}>
      <Route errorElement={<RouteError />}>
        <Route index element={<Home />} />
        <Route path="explore" element={<Explore />} />
        <Route path="markets" element={<Navigate replace to="/explore" />} />
        <Route path="markets/:marketId" element={<MarketRedirect />} />
        <Route path="stalls/:stallId" lazy={page(loadStall)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="dishes/:dishId" lazy={page(loadDish)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="menu-items/:menuItemId" lazy={page(loadMenuItem)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="compare" lazy={page(loadCompare)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="plan" lazy={page(loadPlan)} hydrateFallbackElement={<PageSkeleton />} />
        {/* One component for both, so switching between them animates instead of reloading. */}
        <Route path="signin" lazy={authRoute} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="register" lazy={authRoute} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="account" lazy={async () => ({ Component: (await loadAccount()).Account })} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="owner/*" lazy={page(loadOwner)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="admin/*" lazy={page(loadAdmin)} hydrateFallbackElement={<PageSkeleton />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Route>,
  ),
);

// Before RouterProvider subscribes: the slide direction must be set before the old page is captured.
installNavDirection(router);
installTransitionWatchdog();
forgetScrollOnNewVisit();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* reducedMotion="user": transforms are skipped when the OS asks for less motion. */}
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <AuthProvider>
          <CartProvider>
            <ToastProvider>
              <RouterProvider router={router} />
            </ToastProvider>
          </CartProvider>
        </AuthProvider>
      </ThemeProvider>
    </MotionConfig>
  </StrictMode>,
);
