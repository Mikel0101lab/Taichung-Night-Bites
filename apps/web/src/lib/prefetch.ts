/**
 * Prefetch a page before it is opened (Update 3): its lazy code and the API
 * answers it will ask for, so the page arrives with content instead of a
 * skeleton. Called by components/AppLink.tsx on hover (with a short intent
 * delay), keyboard focus and pointer down.
 *
 * The API paths below must match what each page passes to useApi. Explore's
 * path comes from the same function the page uses (explorePath).
 */
import { api, qs } from './api';
import { prefetchPath } from './apiCache';
import { explorePath, readFilters, readPage } from './useExploreState';
import { loadAccount, loadAdmin, loadCompare, loadDish, loadMenuItem, loadOwner, loadPlan, loadStall } from './routeChunks';

let userId: number | null = null;

/** Kept in step by lib/auth.tsx: some pages ask for answers per account (`?u=`). */
export function setPrefetchUser(id: number | null) {
  userId = id;
}

const positiveId = (v: string | undefined) => (v && /^[1-9]\d*$/.test(v) ? Number(v) : 0);

/** The API paths a page will load first. Empty for pages that are not prefetched. */
export function apiPathsFor(pathname: string, search: string, uid: number | null): string[] {
  const sp = new URLSearchParams(search);
  if (pathname === '/') return ['/markets', '/top-bites', '/top-dishes'];
  if (pathname === '/explore') return ['/markets', '/ingredients', explorePath(readFilters(sp), readPage(sp))];
  if (pathname === '/compare') {
    const market = sp.get('market') ?? '';
    const dish = sp.get('dish') ?? '';
    const paths = ['/markets', `/compare/dishes${qs({ market })}`];
    if (positiveId(dish)) paths.push(`/compare/dishes/${dish}${qs({ market })}`);
    return paths;
  }
  let m = /^\/dishes\/(\d+)\/?$/.exec(pathname);
  if (m) {
    const market = sp.get('market') ?? '';
    return [`/dishes/${positiveId(m[1])}${market ? `?market=${market}` : ''}`];
  }
  m = /^\/stalls\/(\d+)\/?$/.exec(pathname);
  if (m) return [`/stalls/${positiveId(m[1])}`];
  m = /^\/menu-items\/(\d+)\/?$/.exec(pathname);
  if (m) {
    const id = positiveId(m[1]);
    const u = uid ?? 0;
    return [`/menu-items/${id}?u=${u}`, `/menu-items/${id}/reviews?page=1&u=${u}`];
  }
  if (uid !== null && pathname.startsWith('/admin')) return adminPaths(pathname);
  if (uid !== null && pathname.startsWith('/owner')) return ownerPaths(pathname, sp);
  return [];
}

/** Admin tabs: what each section loads first (pages/admin/AdminApp.tsx). */
function adminPaths(pathname: string): string[] {
  const section = pathname.replace(/^\/admin\/?/, '').replace(/\/$/, '');
  switch (section) {
    case '':
      return ['/admin/summary'];
    case 'applications':
      return [`/admin/applications${qs({ status: 'pending' })}`];
    case 'markets':
      return ['/admin/markets'];
    case 'stalls':
      return ['/admin/markets', '/admin/stalls', '/admin/users'];
    case 'dishes':
      return ['/admin/dishes', '/admin/ingredients'];
    case 'ingredients':
      return ['/admin/ingredients'];
    case 'menu-items':
      return ['/admin/markets', '/admin/dishes', '/admin/menu-items'];
    case 'reviews':
      return ['/admin/markets', `/admin/reviews${qs({ q: '', market: '', rating: '', page: 1 })}`];
    case 'users':
      return ['/admin/users'];
    case 'invitations':
      return ['/admin/invitations'];
    default:
      return [];
  }
}

/** Stall Owner tabs (pages/owner/OwnerApp.tsx). */
function ownerPaths(pathname: string, sp: URLSearchParams): string[] {
  if (pathname === '/owner' || pathname === '/owner/') return ['/owner/overview'];
  if (pathname === '/owner/stalls' || pathname === '/owner/applications') return ['/owner/stalls'];
  if (pathname === '/owner/menu' || pathname === '/owner/photos') {
    const stall = positiveId(sp.get('stall') ?? undefined);
    return stall ? ['/owner/stalls', `/owner/stalls/${stall}/menu-items`] : ['/owner/stalls'];
  }
  const m = /^\/owner\/(?:menu|photos)\/(\d+)\/?$/.exec(pathname);
  if (m) return [`/owner/menu-items/${positiveId(m[1])}`];
  const s = /^\/owner\/stalls\/(\d+)\/?$/.exec(pathname);
  if (s) return [`/owner/stalls/${positiveId(s[1])}`, '/markets'];
  return [];
}

/** Start loading everything `href` needs. Resolves when the data is cached (or failed); never throws. */
export function prefetchRoute(href: string): Promise<void> {
  let url: URL;
  try {
    url = new URL(href, window.location.origin);
  } catch {
    return Promise.resolve();
  }
  if (url.origin !== window.location.origin) return Promise.resolve();
  const { pathname, search } = url;
  const code = pathname.startsWith('/compare')
    ? loadCompare
    : pathname.startsWith('/admin')
      ? loadAdmin
      : pathname.startsWith('/owner')
        ? loadOwner
        : pathname.startsWith('/stalls/')
          ? loadStall
          : pathname.startsWith('/dishes/')
            ? loadDish
            : pathname.startsWith('/menu-items/')
              ? loadMenuItem
              : pathname === '/plan'
                ? loadPlan
                : /^\/(account|signin|register)$/.test(pathname)
                  ? loadAccount
                  : null;
  if (code) void (code() as Promise<unknown>).catch(() => undefined);
  const paths = apiPathsFor(pathname, search, userId);
  return Promise.all(paths.map((p) => prefetchPath(p, (signal) => api(p, { signal })))).then(() => undefined);
}
