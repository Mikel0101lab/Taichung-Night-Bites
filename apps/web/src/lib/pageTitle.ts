import { useEffect } from 'react';
import { useLocation } from 'react-router';

/**
 * Browser tab titles (Update 3). Layout gives every section a title
 * ("Food · Taichung Night Bites"); a page that knows a better name (a dish,
 * a stall) calls usePageTitle once its data has loaded. Effects run child
 * first, so the page marks the path as titled and Layout leaves it alone.
 */
const BASE = 'Taichung Night Bites';
let titledPath: string | null = null;

const compose = (label: string | null) => (label ? `${label} · ${BASE}` : BASE);

export function sectionLabel(pathname: string): string | null {
  if (pathname === '/') return null;
  if (pathname.startsWith('/explore')) return 'Food';
  if (pathname.startsWith('/compare')) return 'Price Comparison';
  if (pathname.startsWith('/plan')) return 'Snack plan';
  if (pathname.startsWith('/dishes')) return 'Dish';
  if (pathname.startsWith('/menu-items')) return 'Menu item';
  if (pathname.startsWith('/stalls')) return 'Stall';
  if (pathname.startsWith('/account')) return 'Your account';
  if (pathname.startsWith('/signin')) return 'Sign in';
  if (pathname.startsWith('/register')) return 'Create account';
  if (pathname.startsWith('/owner')) return 'Stall Owner';
  if (pathname.startsWith('/admin')) return 'Admin';
  return 'Page not found';
}

/** Used by Layout on every path change. */
export function useSectionTitle(pathname: string) {
  useEffect(() => {
    if (titledPath !== pathname) document.title = compose(sectionLabel(pathname));
  }, [pathname]);
}

/** A page's own title, e.g. the dish name. Pass null while it is loading. */
export function usePageTitle(label: string | null | undefined) {
  const { pathname } = useLocation();
  useEffect(() => {
    if (!label) return;
    titledPath = pathname;
    document.title = compose(label);
    return () => {
      if (titledPath === pathname) titledPath = null;
    };
  }, [label, pathname]);
}
