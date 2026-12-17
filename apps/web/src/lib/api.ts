/**
 * Small fetch wrapper for the /api backend.
 * - Sends cookies (same origin) and the CSRF header on writes.
 * - Turns error responses into ApiError with the server's friendly message.
 * - Never pretends a failed save succeeded.
 * - A successful write marks the read cache stale (lib/apiCache.ts), so
 *   pages show cached data at once but always ask the server again.
 */
import { markAllStale } from './apiCache';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = 'error',
    public fields: Record<string, string[] | undefined> = {},
    public details?: any,
  ) {
    super(message);
  }
}

const CSRF_COOKIE = 'tnb_csrf';

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : null;
}

async function csrfToken(force = false): Promise<string> {
  const existing = readCookie(CSRF_COOKIE);
  if (existing && !force) return existing;
  const res = await fetch('/api/auth/csrf', { credentials: 'same-origin' });
  const body = await res.json();
  return body.csrfToken as string;
}

interface Options {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function api<T>(path: string, opts: Options = {}, retried = false): Promise<T> {
  const method = opts.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  // FormData (photo uploads) sets its own multipart Content-Type.
  const isForm = typeof FormData !== 'undefined' && opts.body instanceof FormData;
  if (opts.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = await csrfToken();

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: opts.body === undefined ? undefined : isForm ? (opts.body as FormData) : JSON.stringify(opts.body),
      signal: opts.signal,
    });
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw err;
    throw new ApiError(0, 'We could not reach the server. Check your connection and try again.', 'network');
  }

  let body: any = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = null;
    }
  }

  if (!res.ok) {
    const e = body?.error ?? {};
    if (e.code === 'csrf' && !retried) {
      await csrfToken(true);
      return api<T>(path, opts, true);
    }
    const fallback = res.status >= 500 ? 'The server had a problem. Please try again.' : 'The request could not be completed.';
    throw new ApiError(res.status, e.message ?? fallback, e.code, e.fields ?? {}, e.details);
  }
  if (method !== 'GET') markAllStale();
  return body as T;
}

/**
 * Upload a FormData body with real progress (fetch cannot report upload
 * progress). Same CSRF and error handling as api(). Aborting through
 * `signal` rejects with a DOMException named "AbortError".
 */
export async function uploadWithProgress<T>(
  path: string,
  body: FormData,
  opts: { onProgress?: (fraction: number) => void; signal?: AbortSignal } = {},
  retried = false,
): Promise<T> {
  const token = await csrfToken(retried);
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api${path}`);
    xhr.withCredentials = true;
    xhr.setRequestHeader('Accept', 'application/json');
    xhr.setRequestHeader('X-CSRF-Token', token);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total > 0) opts.onProgress?.(e.loaded / e.total);
    };
    const onAbort = () => xhr.abort();
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    const done = () => opts.signal?.removeEventListener('abort', onAbort);
    xhr.onabort = () => {
      done();
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };
    xhr.onerror = () => {
      done();
      reject(new ApiError(0, 'We could not reach the server. Check your connection and try again.', 'network'));
    };
    xhr.onload = () => {
      done();
      let parsed: any = null;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        parsed = null;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        markAllStale();
        resolve(parsed as T);
        return;
      }
      const e = parsed?.error ?? {};
      if (e.code === 'csrf' && !retried) {
        uploadWithProgress<T>(path, body, opts, true).then(resolve, reject);
        return;
      }
      const fallback = xhr.status >= 500 ? 'The server had a problem. Please try again.' : 'The upload could not be completed.';
      reject(new ApiError(xhr.status, e.message ?? fallback, e.code, e.fields ?? {}, e.details));
    };
    if (opts.signal?.aborted) {
      reject(new DOMException('Upload cancelled', 'AbortError'));
      return;
    }
    xhr.send(body);
  });
}

/** Build a query string, skipping empty values. */
export function qs(params: Record<string, string | number | undefined | null | false>) {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '' && v !== false) s.set(k, String(v));
  }
  const str = s.toString();
  return str ? `?${str}` : '';
}
