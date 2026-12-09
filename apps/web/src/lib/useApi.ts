import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from './api';

interface State<T> {
  data: T | null;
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

/**
 * Load JSON from the API. When `path` changes, the previous request is
 * aborted so a slow, stale response can never overwrite newer results.
 * Pass null to skip loading.
 *
 * With `refreshMs`, the hook also polls quietly: no loading flash, no
 * request while one is already running or while the tab is hidden, and
 * the state only changes when the response actually differs.
 */
export function useApi<T>(path: string | null, opts: Options = {}) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: path !== null });
  const [nonce, setNonce] = useState(0);
  const latest = useRef(0);
  const inFlight = useRef(false);
  const quiet = useRef(false);
  const lastBody = useRef<string | null>(null);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    const requestId = ++latest.current;
    const isQuiet = quiet.current;
    quiet.current = false;
    inFlight.current = true;
    if (!isQuiet) setState((s) => ({ data: s.data, error: null, loading: true }));
    api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (requestId !== latest.current) return;
        const body = JSON.stringify(data);
        if (isQuiet && body === lastBody.current) return; // nothing changed: keep the same objects
        lastBody.current = body;
        setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || requestId !== latest.current) return;
        // A failed background check keeps the last good data on screen.
        setState((s) => (isQuiet && s.data ? s : { data: s.data, error, loading: false }));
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
      quiet.current = true;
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

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
