import { useEffect, useRef, type Ref } from 'react';
import {
  Link as RouterLink,
  NavLink as RouterNavLink,
  useLocation,
  useResolvedPath,
  type LinkProps,
  type NavLinkProps,
  type To,
} from 'react-router';
import { prefetchRoute } from '../lib/prefetch';

/** How long the pointer has to rest on a link before its page is prefetched. */
const HOVER_INTENT_MS = 80;

/**
 * Shared by Link and NavLink:
 * - `viewTransition` is on only when the page path changes. Links that only
 *   change `?filters` or `#hash` stay instant, and a caller can always pass
 *   `viewTransition={false}` (the ☰ drawer does, so its closing panel never
 *   appears in the transition snapshots).
 * - The target page's code and data are prefetched on hover (after a short
 *   intent delay), keyboard focus and pointer down.
 */
function useAppLink(to: To, explicit: boolean | undefined, relative: LinkProps['relative']) {
  const location = useLocation();
  const resolved = useResolvedPath(to, { relative });
  const href = `${resolved.pathname}${resolved.search}`;
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const prefetchSoon = (delay: number) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void prefetchRoute(href), delay);
  };
  const cancel = () => window.clearTimeout(timer.current);
  return { viewTransition: explicit ?? resolved.pathname !== location.pathname, prefetchSoon, cancel };
}

export function Link({ to, viewTransition, relative, onPointerEnter, onPointerLeave, onPointerDown, onFocus, ...rest }: LinkProps) {
  const app = useAppLink(to, viewTransition, relative);
  return (
    <RouterLink
      to={to}
      relative={relative}
      viewTransition={app.viewTransition}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType === 'mouse') app.prefetchSoon(HOVER_INTENT_MS);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        app.cancel();
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        app.prefetchSoon(0);
      }}
      onFocus={(e) => {
        onFocus?.(e);
        app.prefetchSoon(0);
      }}
      {...rest}
    />
  );
}

export function NavLink({ to, viewTransition, relative, onPointerEnter, onPointerLeave, onPointerDown, onFocus, ...rest }: NavLinkProps & { ref?: Ref<HTMLAnchorElement> }) {
  const app = useAppLink(to, viewTransition, relative);
  return (
    <RouterNavLink
      to={to}
      relative={relative}
      viewTransition={app.viewTransition}
      onPointerEnter={(e) => {
        onPointerEnter?.(e);
        if (e.pointerType === 'mouse') app.prefetchSoon(HOVER_INTENT_MS);
      }}
      onPointerLeave={(e) => {
        onPointerLeave?.(e);
        app.cancel();
      }}
      onPointerDown={(e) => {
        onPointerDown?.(e);
        app.prefetchSoon(0);
      }}
      onFocus={(e) => {
        onFocus?.(e);
        app.prefetchSoon(0);
      }}
      {...rest}
    />
  );
}
