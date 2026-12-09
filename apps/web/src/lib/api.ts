/**
 * Small fetch wrapper for the /api backend.
 * - Sends cookies (same origin) and the CSRF header on writes.
 * - Turns error responses into ApiError with the server's friendly message.
 * - Never pretends a failed save succeeded.
 */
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
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') headers['X-CSRF-Token'] = await csrfToken();

  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers,
      credentials: 'same-origin',
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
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
  return body as T;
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
