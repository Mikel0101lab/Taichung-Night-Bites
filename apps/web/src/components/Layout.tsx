import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import * as Dialog from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { Menu, UserRound, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { EASE, Wordmark } from './ui';

const NAV = [
  { to: '/explore', label: 'Explore Food' },
  { to: '/markets', label: 'Markets' },
  { to: '/compare', label: 'Compare Prices' },
];

function DesktopNav({ dark }: { dark: boolean }) {
  const { pathname } = useLocation();
  return (
    <ul className="hidden items-center gap-1 md:flex">
      {NAV.map((item) => {
        const active = pathname.startsWith(item.to);
        return (
          <li key={item.to} className="relative">
            <NavLink
              to={item.to}
              className={`relative block rounded-lg px-3.5 py-2 text-[0.96rem] font-semibold transition-colors duration-200 ${
                dark ? (active ? 'text-paper' : 'text-paper/80 hover:text-paper') : active ? 'text-ink' : 'text-muted hover:text-ink'
              }`}
            >
              {item.label}
              {active && (
                <motion.span
                  layoutId="nav-underline"
                  className={`absolute right-3 -bottom-0.5 left-3 h-[3px] rounded-full ${dark ? 'bg-lantern' : 'bg-ember'}`}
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

function AccountLink({ dark }: { dark: boolean }) {
  const { user, ready } = useAuth();
  if (!ready) return <span className="h-11 w-24" aria-hidden="true" />;
  return user ? (
    <div className="hidden items-center gap-2 md:flex">
      {user.role === 'admin' && (
        <Link to="/admin" className={`btn btn-sm ${dark ? 'btn-ghost-light' : 'btn-secondary'}`}>
          Admin
        </Link>
      )}
      <Link to="/account" className={`btn btn-sm ${dark ? 'btn-ghost-light' : 'btn-secondary'}`}>
        <UserRound size={16} aria-hidden="true" /> {user.nickname}
      </Link>
    </div>
  ) : (
    <Link to="/signin" className={`btn btn-sm hidden md:inline-flex ${dark ? 'btn-ghost-light' : 'btn-primary'}`}>
      Sign in
    </Link>
  );
}

function MobileMenu({ dark }: { dark: boolean }) {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  const links = [
    { to: '/', label: 'Home' },
    ...NAV,
    ...(user ? [{ to: '/account', label: `Account (${user.nickname})` }] : [{ to: '/signin', label: 'Sign in' }, { to: '/register', label: 'Create account' }]),
    ...(user?.role === 'admin' ? [{ to: '/admin', label: 'Admin' }] : []),
  ];
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        className={`flex h-11 w-11 items-center justify-center rounded-xl md:hidden ${dark ? 'text-paper hover:bg-paper/10' : 'text-ink hover:bg-paper-deep'}`}
        aria-label="Open menu"
      >
        <Menu size={24} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-ink/50" />
        <Dialog.Content className="sheet-right safe-bottom fixed inset-y-0 right-0 z-50 flex w-[min(86vw,360px)] flex-col bg-ink p-5 text-paper">
        <div className="flex items-center justify-between">
          <Dialog.Title className="font-display text-xl">Menu</Dialog.Title>
          <Dialog.Close className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-paper/10" aria-label="Close menu">
            <X size={22} />
          </Dialog.Close>
        </div>
        <Dialog.Description className="sr-only">Site navigation</Dialog.Description>
        <nav className="mt-6" aria-label="Mobile">
          <ul className="space-y-1">
            {links.map((l) => (
              <li key={l.to}>
                <NavLink
                  to={l.to}
                  end={l.to === '/'}
                  className={({ isActive }) =>
                    `flex min-h-12 items-center rounded-xl px-4 font-display text-xl ${isActive ? 'bg-paper/10 text-lantern' : 'hover:bg-paper/5'}`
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
  const { pathname } = useLocation();
  const dark = pathname === '/';
  return (
    <header className={dark ? 'absolute inset-x-0 top-0 z-40' : 'sticky top-0 z-40 border-b border-line bg-paper/92 backdrop-blur-md on-light'}>
      <nav aria-label="Main" className="container-page flex h-[72px] items-center justify-between gap-4">
        <Link to="/" aria-label="Taichung Night Bites, home" className="rounded-lg">
          <Wordmark light={dark} />
        </Link>
        <DesktopNav dark={dark} />
        <div className="flex items-center gap-2">
          <AccountLink dark={dark} />
          <MobileMenu dark={dark} />
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-20 bg-ink text-paper/80">
      <div className="container-page grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Wordmark light />
          <p className="mt-4 max-w-sm text-[0.95rem]">
            A night-market food guide for people new to Taichung, built as a college database final project.
          </p>
          <p className="mt-4 max-w-sm text-sm text-paper/65">
            Demonstration data: stall names, users, reviews, and prices are fictional. Market details are approximate and unverified —
            check before you go.
          </p>
        </div>
        <div>
          <h2 className="font-sans text-sm font-bold tracking-[0.14em] text-paper uppercase">Explore</h2>
          <ul className="mt-3 space-y-2 text-[0.95rem]">
            {NAV.map((n) => (
              <li key={n.to}>
                <Link className="hover:text-paper hover:underline" to={n.to}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-sm font-bold tracking-[0.14em] text-paper uppercase">Image credits</h2>
          <p className="mt-3 text-[0.95rem]">
            All artwork is original illustration generated for this project. No photographs of real stalls are shown. See docs/DESIGN.md for the
            asset manifest.
          </p>
        </div>
      </div>
      <div className="border-t border-paper/10">
        <p className="container-page py-5 text-sm text-paper/55">© {new Date().getFullYear()} Taichung Night Bites · Student project</p>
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
