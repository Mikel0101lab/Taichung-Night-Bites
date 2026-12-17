import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from './api';
import { fetchShared, isFresh, readCache } from './apiCache';

interface State<T> {
  data: T | null;
  /** JSON text of `data`: a refresh that returns the same body keeps the same objects. */
  body: string | null;
  error: ApiError | null;
  loading: boolean;
}

/**
 * How often live views (Compare, the budget planner) re-check the server
 * while the tab is visible. Listings that other accounts publish, archive
 * or re-price show up within this time without a page reload.
 */
export const LIVE_REFRESH_MS = 10_000;

interface Options {
  /** Re-fetch every N ms while the tab is visible, and on focus/reconnect. */
  refreshMs?: number;
}

function stateFor<T>(path: string | null, previous?: State<T>): State<T> {
  const hit = path !== null ? readCache<T>(path) : null;
  if (hit) return { data: hit.data, body: hit.body, error: null, loading: false };
  return { data: previous?.data ?? null, body: previous?.body ?? null, error: null, loading: path !== null };
}

/**
 * Load JSON from the API. Pass null to skip loading.
 *
 * Update 3: answers are cached (lib/apiCache.ts). When `path` changes, a
 * cached answer is shown in the same render (so page transitions and
 * Back/Forward land on content) and refreshed quietly: no `loading` flag,
 * and the state only changes when the response differs. Without a cached
 * answer the previous data stays on screen with `loading` set, as before.
 * A slow, stale response can never overwrite newer results.
 *
 * With `refreshMs`, the hook also polls quietly: no request while one is
 * already running or while the tab is hidden.
 */
export function useApi<T>(path: string | null, opts: Options = {}) {
  const [state, setState] = useState<State<T>>(() => stateFor<T>(path));
  const [shownPath, setShownPath] = useState(path);
  if (shownPath !== path) {
    // Adjust state during render (React's documented pattern): the first commit for the new path already has its cached data.
    setShownPath(path);
    setState((s) => stateFor<T>(path, s));
  }

  const [nonce, setNonce] = useState(0);
  const latest = useRef(0);
  const inFlight = useRef(false);
  const polling = useRef(false); // the next run comes from the refresh timer
  const forced = useRef(false); // the next run comes from reload()

  useEffect(() => {
    if (path === null) return;
    const isPoll = polling.current;
    const isForced = forced.current;
    polling.current = false;
    forced.current = false;

    const hit = readCache<T>(path);
    if (!isPoll && !isForced && hit && isFresh(hit)) {
      // A fresh copy (prefetched on hover, or StrictMode's second run): no request needed.
      setState((s) => (s.body === hit.body && !s.loading && !s.error ? s : { data: hit.data, body: hit.body, error: null, loading: false }));
      return;
    }

    // Cached data on screen: refresh without the loading flag, so grids don't dim.
    const isQuiet = isPoll || (!!hit && !isForced);
    const controller = new AbortController();
    const requestId = ++latest.current;
    inFlight.current = true;
    if (!isQuiet) setState((s) => (s.loading && !s.error ? s : { ...s, error: null, loading: true }));
    fetchShared<T>(path, (signal) => api<T>(path, { signal }), controller.signal)
      .then((data) => {
        if (requestId !== latest.current) return;
        const body = JSON.stringify(data);
        setState((s) => {
          if (s.body === body) return s.loading || s.error ? { ...s, error: null, loading: false } : s; // nothing changed: keep the same objects
          return { data, body, error: null, loading: false };
        });
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || requestId !== latest.current) return;
        // A failed background check keeps the last good data on screen.
        setState((s) => (isQuiet && s.data ? { ...s, loading: false } : { ...s, error, loading: false }));
      })
      .finally(() => {
        if (requestId === latest.current) inFlight.current = false;
      });
    return () => controller.abort();
  }, [path, nonce]);

  const refreshMs = opts.refreshMs;
  useEffect(() => {
    if (!refreshMs || path === null) return;
    let timer: number | undefined;
    const check = () => {
      if (document.visibilityState !== 'visible' || inFlight.current) return;
      polling.current = true;
      setNonce((n) => n + 1);
    };
    const start = () => {
      window.clearInterval(timer);
      timer = document.visibilityState === 'visible' ? window.setInterval(check, refreshMs) : undefined;
    };
    const onVisibility = () => {
      start();
      if (document.visibilityState === 'visible') check();
    };
    start();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', check);
    window.addEventListener('online', check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', check);
      window.removeEventListener('online', check);
    };
  }, [refreshMs, path]);

  const reload = useCallback(() => {
    forced.current = true;
    setNonce((n) => n + 1);
  }, []);
  return { data: state.data, error: state.error, loading: state.loading, reload };
}
