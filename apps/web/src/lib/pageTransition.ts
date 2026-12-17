/**
 * Direction for page transitions (Update 3). Sets `<html data-nav-dir>` to
 * forward, back or deeper just before React Router starts a View
 * Transition, and styles.css slides the pages accordingly:
 * - Main nav order (Home → Food → Price Comparison → Snack plan) and the
 *   order of the Admin / Stall Owner side-nav tabs: forward slides left,
 *   back slides right.
 * - Browser Back/Forward use the history index.
 * - Anything else (opening a dish, a stall, your account) rises from below.
 *
 * Installed once at module level in main.tsx, before RouterProvider
 * subscribes, so the attribute is set before the old page is captured.
 * React Router's own `viewTransitionOpts` is not used for direction: it
 * swaps current/next on Back navigations.
 */

interface RouterLike {
  state: { location: { pathname: string } };
  subscribe: (fn: (state: { location: { pathname: string }; navigation: { state: string }; historyAction: string }) => void) => () => void;
}

const NAV_ORDER = ['/', '/explore', '/compare', '/plan'];

function navIndex(pathname: string) {
  return NAV_ORDER.indexOf(pathname);
}

/** The position of `pathname` among the area tabs on screen (Admin or Stall Owner side nav). */
function areaIndex(pathname: string) {
  const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-area-nav] a[href]'));
  let best = -1;
  let bestLength = -1;
  links.forEach((a, i) => {
    const href = a.getAttribute('href') ?? '';
    if ((pathname === href || pathname.startsWith(`${href}/`)) && href.length > bestLength) {
      best = i;
      bestLength = href.length;
    }
  });
  return best;
}

const area = (pathname: string) => (pathname.startsWith('/admin') ? 'admin' : pathname.startsWith('/owner') ? 'owner' : null);

function historyIndex(fallback: number) {
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' ? idx : fallback;
}

export function directionFor(from: string, to: string): 'forward' | 'back' | 'deeper' {
  const a = navIndex(from);
  const b = navIndex(to);
  if (a >= 0 && b >= 0) return b > a ? 'forward' : 'back';
  if (area(from) && area(from) === area(to)) {
    const i = areaIndex(from);
    const j = areaIndex(to);
    if (i >= 0 && j >= 0 && i !== j) return j > i ? 'forward' : 'back';
  }
  return 'deeper';
}

/**
 * Safety net: a View Transition only starts once the browser draws a frame.
 * Where no frames are drawn while the page still counts as visible (a
 * window covered by another, an embedded preview pane), the page would not
 * change at all. If the browser has not started the page update within
 * `limitMs`, skip the animation: the update then runs at once, without
 * waiting for a frame. An update that has started (a slow page render) is
 * left alone, so its animation still plays.
 */
export function installTransitionWatchdog(limitMs = 500) {
  type Update = () => unknown;
  type Transition = { skipTransition: () => void; ready: Promise<unknown>; updateCallbackDone: Promise<unknown> };
  type Start = (arg?: Update | { update?: Update; types?: string[] }) => Transition;
  const doc = document as unknown as { startViewTransition?: Start };
  const original = doc.startViewTransition?.bind(document);
  if (!original) return;
  doc.startViewTransition = (arg) => {
    let started = false;
    const mark = (fn?: Update) =>
      fn
        ? () => {
            started = true;
            return fn();
          }
        : undefined;
    const wrapped = typeof arg === 'function' ? mark(arg) : arg ? { ...arg, update: mark(arg.update) } : arg;
    const transition = original(wrapped);
    // A skipped transition rejects `ready`. Nothing waits on it here, so keep the console quiet.
    transition.ready.catch(() => undefined);
    const timer = window.setTimeout(() => {
      if (!started) transition.skipTransition();
    }, limitMs);
    const clear = () => window.clearTimeout(timer);
    transition.updateCallbackDone.then(clear, clear);
    return transition;
  };
}

export function installNavDirection(router: RouterLike) {
  const html = document.documentElement;
  let lastPath = router.state.location.pathname;
  let lastIdx = historyIndex(0);
  router.subscribe((state) => {
    if (state.navigation.state !== 'idle') return;
    const path = state.location.pathname;
    const idx = historyIndex(lastIdx);
    if (path !== lastPath) {
      html.dataset.navDir = state.historyAction === 'POP' ? (idx < lastIdx ? 'back' : 'forward') : directionFor(lastPath, path);
    }
    lastPath = path;
    lastIdx = idx;
  });
}
