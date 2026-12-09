import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, api } from './api';

interface State<T> {
  data: T | null;
  error: ApiError | null;
  loading: boolean;
}

/**
 * Load JSON from the API. When `path` changes, the previous request is
 * aborted so a slow, stale response can never overwrite newer results.
 * Pass null to skip loading.
 */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ data: null, error: null, loading: path !== null });
  const [nonce, setNonce] = useState(0);
  const latest = useRef(0);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    const requestId = ++latest.current;
    setState((s) => ({ data: s.data, error: null, loading: true }));
    api<T>(path, { signal: controller.signal })
      .then((data) => {
        if (requestId === latest.current) setState({ data, error: null, loading: false });
      })
      .catch((error) => {
        if (error?.name === 'AbortError' || requestId !== latest.current) return;
        setState((s) => ({ data: s.data, error, loading: false }));
      });
    return () => controller.abort();
  }, [path, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}
