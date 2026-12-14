import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { Link, NavLink } from './AppLink';
import { useSectionTitle } from '../lib/pageTitle';
import { motion } from 'motion/react';
import { Mail, MapPin, Menu, Navigation, Phone, ShoppingBasket, UserRound, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { ThemeToggle } from '../lib/theme';
import { useApi } from '../lib/useApi';
import type { Market } from '../lib/types';
import { BRAND_LINE, MARKET_ADDRESSES, ROLE_LABEL, contact, directionsUrl } from '../content/site';
import { Wordmark } from './ui';
import { MOTION } from '../lib/motion';

/** Main navigation. "Food" is Explore Food; dish, item and stall pages belong to it. */
const NAV = [
  { to: '/', label: 'Home', match: (p: string) => p === '/' },
  { to: '/explore', label: 'Food', match: (p: string) => /^\/(explore|dishes|menu-items|stalls)/.test(p) },
  { to: '/compare', label: 'Price Comparison', match: (p: string) => p.startsWith('/compare') },
];

function DesktopNav() {
  const { pathname } = useLocation();
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {NAV.map((item) => {
        const active = item.match(pathname);
        return (
          <li key={item.to} className="relative">
            <Link
              to={item.to}
              aria-current={active ? 'page' : undefined}
              className={`relative block rounded-full px-4 py-2.5 text-[0.98rem] font-semibold transition-colors duration-200 ${
                active ? 'text-fg' : 'text-muted hover:bg-raised hover:text-fg'
              }`}
            >
              {item.label}
              {active && (
                <motion.span
                  layoutId="nav-underline"
                  className="absolute right-4 -bottom-0.5 left-4 h-[3px] rounded-full bg-accent"
                  transition={MOTION.control}
                />
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Phones and tablets: the same three links as a second row of pills. */
function CompactNav() {
  const { pathname } = useLocation();
  return (
    <div className="border-t border-line lg:hidden">
      <ul className="container-wide flex gap-2 py-2" aria-label="Main sections">
        {NAV.map((item) => {
          const active = item.match(pathname);
          return (
            <li key={item.to}>
              <Link
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className="choice !min-h-10 !px-3.5 text-[0.92rem]"
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Who the visitor is right now: Guest, User, Stall Owner, or Admin. */
export function RoleBadge({ className = '' }: { className?: string }) {
  const { user, ready } = useAuth();
  if (!ready) return <span className={`inline-block h-6 w-14 ${className}`} aria-hidden="true" />;
  const role = user?.role ?? 'guest';
  return (
    <span
      className={`chip ${role === 'guest' ? '' : 'chip-accent'} ${className}`}
      data-testid="role-badge"
      title={user ? `Signed in as ${user.nickname}` : 'Browsing as a guest'}
    >
      <span className="sr-only">Current role: </span>
      {ROLE_LABEL[role]}
    </span>
  );
}

function PlanLink() {
  const { user } = useAuth();
  const { state } = useCart();
  const count = user ? (state?.item_count ?? 0) : 0;
  const link = useRef<HTMLAnchorElement>(null);
  // The badge keeps the old number while an added dish flies here (flyToCart sets the landing time).
  const [shown, setShown] = useState(count);
  useEffect(() => {
    if (shown === count) return;
    const wait = Number(link.current?.dataset.landingAt ?? 0) - performance.now();
    if (count > shown && wait > 0) {
      const timer = window.setTimeout(() => setShown(count), wait);
      return () => window.clearTimeout(timer);
    }
    setShown(count);
  }, [count, shown]);
  return (
    <NavLink
      ref={link}
      to="/plan"
      className={({ isActive }) => `icon-btn relative ${isActive ? 'bg-raised' : ''}`}
      data-cart-target
      // Screen readers hear the real count at once.
      aria-label={count ? `Snack plan, ${count} ${count === 1 ? 'item' : 'items'}` : 'Snack plan'}
      title="Snack plan"
    >
      <ShoppingBasket size={21} aria-hidden="true" />
      {shown > 0 && (
        <span className="cart-badge-box absolute -top-0.5 -right-0.5" aria-hidden="true">
          <span
            key={shown}
            className="cart-badge tabular flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[0.7rem] font-bold text-on-accent"
          >
            {shown > 99 ? '99+' : shown}
          </span>
        </span>
      )}
    </NavLink>
  );
}

/** Account name (or Sign in), then the Stall Owner / Admin area for those roles. */
function AccountLink() {
  const { user, ready } = useAuth();
  if (!ready) return <span className="hidden h-10 w-24 md:block" aria-hidden="true" />;
  if (!user) {
    return (
      <>
        <Link to="/signin" className="btn btn-sm btn-primary hidden md:inline-flex">
          Sign in
        </Link>
        <Link to="/signin" className="icon-btn md:hidden" aria-label="Sign in">
          <UserRound size={21} aria-hidden="true" />
        </Link>
      </>
    );
  }
  return (
    <>
      <Link to="/account" className="btn btn-sm btn-secondary hidden max-w-[11rem] md:inline-flex">
        <UserRound size={16} aria-hidden="true" /> <span className="truncate">{user.nickname}</span>
      </Link>
      <Link to="/account" className="icon-btn md:hidden" aria-label={`Account (${user.nickname})`}>
        <UserRound size={21} aria-hidden="true" />
      </Link>
      {user.role === 'owner' && (
        <Link to="/owner" className="btn btn-sm btn-secondary hidden xl:inline-flex" aria-label="Stall Owner area">
          Stall Owner
        </Link>
      )}
      {user.role === 'admin' && (
        <Link to="/admin" className="btn btn-sm btn-secondary hidden xl:inline-flex">
          Admin
        </Link>
      )}
    </>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const links = [
    ...NAV.map(({ to, label }) => ({ to, label })),
    { to: '/plan', label: 'Snack plan' },
    ...(user?.role === 'owner' ? [{ to: '/owner', label: 'Stall Owner' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
    ...(user ? [{ to: '/account', label: `Account (${user.nickname})` }] : [{ to: '/signin', label: 'Sign in' }, { to: '/register', label: 'Create account' }]),
  ];
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="icon-btn xl:hidden" aria-label="Open menu">
        <Menu size={24} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/60" />
        <Dialog.Content className="sheet-right safe-bottom fixed inset-y-0 right-0 z-50 flex w-[min(86vw,360px)] flex-col border-l border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-xl">Menu</Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close menu">
              <X size={22} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
          <div className="mt-3 flex items-center gap-2">
            <RoleBadge />
            <span className="text-sm text-muted">{user ? user.nickname : 'Browsing without an account'}</span>
          </div>
          <nav className="mt-5" aria-label="Mobile">
            <ul className="space-y-1">
              {links.map((l) => (
                <li key={l.to}>
                  <NavLink
                    to={l.to}
                    end={l.to === '/'}
                    viewTransition={false}
                    className={({ isActive }) =>
                      `flex min-h-12 items-center rounded-2xl px-4 text-lg font-semibold ${isActive ? 'bg-accent-soft text-accent' : 'hover:bg-raised'}`
                    }
                  >
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Header() {
  // A soft shadow once the page scrolls; the height never changes, so nothing jumps.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  return (
    <header
      className={`site-header sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md transition-shadow duration-200 ${
        scrolled ? 'shadow-[0_6px_18px_-12px_rgb(43_34_28/0.25)]' : ''
      }`}
    >
      <nav aria-label="Main" className="container-wide grid h-[72px] grid-cols-[1fr_auto] items-center gap-3 lg:grid-cols-[1fr_auto_1fr]">
        <Link to="/" aria-label="Taichung Night Bites, home" className="min-w-0 justify-self-start rounded-lg">
          <Wordmark />
        </Link>
        <DesktopNav />
        <div className="flex items-center gap-1 justify-self-end sm:gap-2">
          <ThemeToggle />
          <PlanLink />
          <RoleBadge className="hidden sm:inline-flex" />
          <AccountLink />
          <MobileMenu />
        </div>
      </nav>
      <CompactNav />
    </header>
  );
}

function Footer() {
  const { data } = useApi<{ markets: Market[] }>('/markets');
  const markets = data?.markets?.length ? data.markets : MARKET_ADDRESSES;
  const foodLinks = [...NAV.map(({ to, label }) => ({ to, label })), { to: '/plan', label: 'Snack plan' }];
  return (
    <footer className="mt-24 border-t border-line bg-surface">
      <div className="container-wide grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.35fr_0.75fr_1.7fr_1fr] lg:gap-12">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-xs text-[0.95rem] text-muted">{BRAND_LINE}</p>
        </div>
        <nav aria-labelledby="footer-food">
          <h2 id="footer-food" className="font-display text-lg">
            Food
          </h2>
          <ul className="mt-3 space-y-2 text-[0.95rem]">
            {foodLinks.map((n) => (
              <li key={n.to}>
                <Link className="text-muted hover:text-fg hover:underline" to={n.to}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <h2 className="font-display text-lg">Markets</h2>
          <ul className="mt-3 grid gap-5 text-[0.95rem] md:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {markets.map((m) => (
              <li key={m.market_id}>
                <Link to={`/explore?market=${m.market_id}`} className="font-semibold hover:text-accent hover:underline">
                  {m.name}
                </Link>
                {m.address && (
                  <p className="mt-1 flex gap-1.5 text-sm text-muted">
                    <MapPin size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
                    <span>
                      {m.address}
                      {m.address_zh && (
                        <span lang="zh-Hant" className="block">
                          {m.address_zh}
                        </span>
                      )}
                    </span>
                  </p>
                )}
                {m.address && (
                  <a
                    href={directionsUrl(m.address_zh || m.address)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex min-h-8 items-center gap-1 text-sm font-semibold text-accent hover:underline"
                  >
                    <Navigation size={14} aria-hidden="true" /> Directions
                    <span className="sr-only"> to {m.name} (opens Google Maps in a new tab)</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-display text-lg">Contact</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem] text-muted">
            <li className="flex items-center gap-2">
              <Mail size={16} aria-hidden="true" />
              {contact.isPreview ? (
                <span>{contact.email}</span>
              ) : (
                <a className="hover:text-fg hover:underline" href={`mailto:${contact.email}`}>
                  {contact.email}
                </a>
              )}
            </li>
            <li className="flex items-center gap-2">
              <Phone size={16} aria-hidden="true" />
              {contact.isPreview ? (
                <span className="tabular">{contact.phone}</span>
              ) : (
                <a className="tabular hover:text-fg hover:underline" href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}>
                  {contact.phone}
                </a>
              )}
            </li>
          </ul>
          {contact.isPreview && (
            <p className="mt-3 inline-block rounded-xl bg-raised px-2.5 py-1.5 text-xs font-semibold text-muted">
              Preview contact details, not in service yet.
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-wide flex flex-col gap-2 py-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Taichung Night Bites</p>
          <p>Stall listings, prices, and reviews in this preview are sample data.</p>
        </div>
      </div>
    </footer>
  );
}

/**
 * Move focus to the new page's heading after navigation, so screen readers
 * announce it. Scrolling is ScrollRestoration's job (main.tsx).
 */
function RouteFocus() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return; // first render, and StrictMode's second run
    previous.current = pathname;
    // Tab to tab inside the Admin or Stall Owner nav: focus stays on the tab that was pressed.
    const active = document.activeElement;
    if (active instanceof HTMLElement && active.isConnected && active.closest('[data-area-nav]')) return;
    const t = window.setTimeout(() => {
      const heading = document.querySelector<HTMLElement>('[data-page-heading]') ?? document.getElementById('main');
      heading?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [pathname]);
  return null;
}

/**
 * What <main> is keyed by. Admin and Stall Owner pages share one key, so
 * switching tabs keeps the area (and its side nav) mounted instead of
 * rebuilding it; sign-in and register share one too. Other pages keep
 * their own path, so each page starts fresh.
 */
function areaKey(pathname: string) {
  if (pathname.startsWith('/admin')) return 'admin';
  if (pathname.startsWith('/owner')) return 'owner';
  if (pathname === '/signin' || pathname === '/register') return 'auth';
  return pathname;
}

export function Layout() {
  const { pathname } = useLocation();
  useSectionTitle(pathname);
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <RouteFocus />
      <main id="main" tabIndex={-1} key={areaKey(pathname)} className="anim-page flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
