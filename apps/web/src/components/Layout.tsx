import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { Mail, MapPin, Menu, Navigation, Phone, ShoppingBasket, UserRound, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { ThemeToggle } from '../lib/theme';
import { useApi } from '../lib/useApi';
import type { Market } from '../lib/types';
import { BRAND_LINE, MARKET_ADDRESSES, ROLE_LABEL, contact, directionsUrl } from '../content/site';
import { EASE, Wordmark } from './ui';

const NAV = [
  { to: '/explore', label: 'Explore Food' },
  { to: '/markets', label: 'Markets' },
  { to: '/compare', label: 'Compare Prices' },
];

function DesktopNav() {
  const { pathname } = useLocation();
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {NAV.map((item) => {
        const active = pathname.startsWith(item.to);
        return (
          <li key={item.to} className="relative">
            <NavLink
              to={item.to}
              className={`relative block rounded-lg px-3 py-2 text-[0.95rem] font-semibold transition-colors duration-200 ${
                active ? 'text-fg' : 'text-muted hover:text-fg'
              }`}
            >
              {item.label}
              {active && (
                <motion.span
                  layoutId="nav-underline"
                  className="absolute right-3 -bottom-0.5 left-3 h-[3px] rounded-full bg-accent"
                  transition={{ duration: 0.22, ease: EASE }}
                />
              )}
            </NavLink>
          </li>
        );
      })}
    </ul>
  );
}

/** Who the visitor is right now: Guest, User, Store owner, or Admin. */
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
  return (
    <NavLink
      to="/plan"
      className={({ isActive }) => `icon-btn relative ${isActive ? 'bg-raised' : ''}`}
      aria-label={count ? `Snack plan, ${count} ${count === 1 ? 'item' : 'items'}` : 'Snack plan'}
      title="Snack plan"
    >
      <ShoppingBasket size={21} aria-hidden="true" />
      {count > 0 && (
        <span
          key={count}
          className="anim-pop tabular absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[0.7rem] font-bold text-on-accent"
          aria-hidden="true"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </NavLink>
  );
}

function AccountLink() {
  const { user, ready } = useAuth();
  if (!ready) return <span className="hidden h-9 w-24 md:block" aria-hidden="true" />;
  return user ? (
    <div className="hidden items-center gap-2 md:flex">
      {user.role === 'owner' && (
        <Link to="/owner" className="btn btn-sm btn-secondary">
          Owner area
        </Link>
      )}
      {user.role === 'admin' && (
        <Link to="/admin" className="btn btn-sm btn-secondary">
          Admin
        </Link>
      )}
      <Link to="/account" className="btn btn-sm btn-secondary max-w-[11rem]">
        <UserRound size={16} aria-hidden="true" /> <span className="truncate">{user.nickname}</span>
      </Link>
    </div>
  ) : (
    <Link to="/signin" className="btn btn-sm btn-primary hidden md:inline-flex">
      Sign in
    </Link>
  );
}

function MobileMenu() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const links = [
    { to: '/', label: 'Home' },
    ...NAV,
    { to: '/plan', label: 'Snack plan' },
    ...(user?.role === 'owner' ? [{ to: '/owner', label: 'Owner area' }] : []),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
    ...(user ? [{ to: '/account', label: `Account (${user.nickname})` }] : [{ to: '/signin', label: 'Sign in' }, { to: '/register', label: 'Create account' }]),
  ];
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="icon-btn lg:hidden" aria-label="Open menu">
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
                    className={({ isActive }) =>
                      `flex min-h-12 items-center rounded-xl px-4 text-lg font-semibold ${isActive ? 'bg-accent-soft text-accent' : 'hover:bg-raised'}`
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
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-md">
      <nav aria-label="Main" className="container-page flex h-[68px] items-center justify-between gap-3">
        <Link to="/" aria-label="Taichung Night Bites, home" className="min-w-0 shrink rounded-lg">
          <Wordmark />
        </Link>
        <DesktopNav />
        <div className="flex items-center gap-1 sm:gap-2">
          <RoleBadge className="hidden sm:inline-flex" />
          <ThemeToggle />
          <PlanLink />
          <AccountLink />
          <MobileMenu />
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  const { data } = useApi<{ markets: Market[] }>('/markets');
  const markets = data?.markets?.length ? data.markets : MARKET_ADDRESSES;
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="container-page grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.3fr_1.6fr_0.8fr_1fr]">
        <div>
          <Wordmark />
          <p className="mt-4 max-w-sm text-[0.95rem] text-muted">{BRAND_LINE}</p>
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-[0.12em] uppercase">The markets</h2>
          <ul className="mt-3 space-y-4 text-[0.95rem]">
            {markets.map((m) => (
              <li key={m.market_id}>
                <Link to={`/markets/${m.market_id}`} className="font-semibold hover:text-accent hover:underline">
                  {m.name}
                </Link>
                {m.address && (
                  <p className="mt-0.5 flex gap-1.5 text-sm text-muted">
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
                    className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline"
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
          <h2 className="text-sm font-bold tracking-[0.12em] uppercase">Explore</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem]">
            {[...NAV, { to: '/plan', label: 'Snack plan' }, { to: '/credits', label: 'Credits' }].map((n) => (
              <li key={n.to}>
                <Link className="text-muted hover:text-fg hover:underline" to={n.to}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-bold tracking-[0.12em] uppercase">Contact</h2>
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
            <p className="mt-3 inline-block rounded-lg bg-raised px-2.5 py-1.5 text-xs font-semibold text-muted">
              Preview contact details — not in service yet.
            </p>
          )}
        </div>
      </div>
      <div className="border-t border-line">
        <div className="container-page flex flex-col gap-2 py-5 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Taichung Night Bites</p>
          <p>
            Stall listings, prices, and reviews in this preview are sample data.{' '}
            <Link to="/credits" className="font-semibold text-fg hover:underline">
              Photo &amp; source credits
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}

/** Scroll to top and move focus to the page heading after navigation. */
function RouteFocus() {
  const { pathname } = useLocation();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo(0, 0);
    const t = window.setTimeout(() => {
      const heading = document.querySelector<HTMLElement>('[data-page-heading]') ?? document.getElementById('main');
      heading?.focus({ preventScroll: true });
    }, 60);
    return () => window.clearTimeout(t);
  }, [pathname]);
  return null;
}

export function Layout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <RouteFocus />
      <main id="main" tabIndex={-1} key={pathname} className="anim-page flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
