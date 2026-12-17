/**
 * In-memory cache for API GET responses (Update 3).
 *
 * - Going back to a page or tab shows its last data at once, and useApi
 *   refreshes it quietly in the background: no skeleton flash, and page
 *   transitions and Back/Forward scroll restore land on real content.
 * - Requests in flight are shared. Two components (or StrictMode's double
 *   mount) asking for the same path make one request, and one of them
 *   leaving never aborts it for the others.
 * - A successful write marks every entry stale (still shown, always
 *   refreshed). Signing in or out clears everything, because /me, /owner
 *   and /admin answers depend on who is signed in. Errors are never cached.
 * - Bounded: the least recently used entries are dropped first.
 *
 * Plain TypeScript with no React or DOM imports, so it is unit-tested in Node.
 */

export interface CacheEntry<T = unknown> {
  data: T;
  /** JSON text of `data`, used to tell whether a refresh changed anything. */
  body: string;
  /** When it was stored (ms since epoch). */
  at: number;
  /** True after a write somewhere in the app: still shown, but always refreshed. */
  stale: boolean;
}

export const MAX_ENTRIES = 80;
/** A non-stale entry younger than this is shown without asking the server again. */
export const FRESH_MS = 5_000;

const entries = new Map<string, CacheEntry>();

interface Flight {
  promise: Promise<unknown>;
  controller: AbortController;
  users: number;
  settled: boolean;
}
const flights = new Map<string, Flight>();

/** Bumped by clearApiCache(): answers to requests from before never enter the new cache. */
let generation = 0;
/** Bumped by every write: an answer to a request that started before a write is stored as stale. */
let writes = 0;

/** Read an entry and mark it as the most recently used. */
export function readCache<T>(path: string): CacheEntry<T> | null {
  const entry = entries.get(path);
  if (!entry) return null;
  entries.delete(path);
  entries.set(path, entry);
  return entry as CacheEntry<T>;
}

export function writeCache<T>(path: string, data: T, stale = false): CacheEntry<T> {
  const entry: CacheEntry<T> = { data, body: JSON.stringify(data), at: Date.now(), stale };
  entries.delete(path);
  entries.set(path, entry);
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
  return entry;
}

export function isFresh(entry: CacheEntry | null, now = Date.now()): boolean {
  return !!entry && !entry.stale && now - entry.at < FRESH_MS;
}

/** Called after every successful write (POST, PUT, PATCH, DELETE, upload). */
export function markAllStale() {
  writes += 1;
  for (const entry of entries.values()) entry.stale = true;
}

/** Called on sign-in, sign-out, register and when the signed-in account changes. */
export function clearApiCache() {
  generation += 1;
  writes += 1;
  entries.clear();
  // Requests already on their way finish for whoever is waiting, but they are
  // no longer shared with new requests and their answers are not stored.
  flights.clear();
}

export function cacheSize() {
  return entries.size;
}

/**
 * Fetch `path` once for everyone who asks while the request is running.
 * `signal` belongs to one caller: aborting it rejects that caller with an
 * AbortError, and the request itself is cancelled only when nobody is left.
 */
export function fetchShared<T>(path: string, fetcher: (signal: AbortSignal) => Promise<T>, signal?: AbortSignal): Promise<T> {
  let flight = flights.get(path);
  if (!flight) {
    const controller = new AbortController();
    const startedIn = generation;
    const writesAtStart = writes;
    const created: Flight = { promise: Promise.resolve(), controller, users: 0, settled: false };
    created.promise = fetcher(controller.signal)
      .then((data) => {
        if (startedIn === generation) writeCache(path, data, writesAtStart !== writes);
        return data;
      })
      .finally(() => {
        created.settled = true;
        if (flights.get(path) === created) flights.delete(path);
      });
    // A request nobody waits for any more must not report an unhandled rejection.
    created.promise.catch(() => undefined);
    flights.set(path, created);
    flight = created;
  }

  const f = flight;
  f.users += 1;
  return new Promise<T>((resolve, reject) => {
    let done = false;
    const leave = () => {
      if (done) return;
      done = true;
      f.users -= 1;
      // Decide on the next tick: StrictMode's remount, or a quick Back, picks the request up again.
      setTimeout(() => {
        if (f.users <= 0 && !f.settled) {
          f.controller.abort();
          if (flights.get(path) === f) flights.delete(path);
        }
      }, 0);
      reject(new DOMException('The request was cancelled.', 'AbortError'));
    };
    if (signal?.aborted) {
      leave();
      return;
    }
    signal?.addEventListener('abort', leave, { once: true });
    f.promise.then(
      (data) => {
        if (done) return;
        done = true;
        f.users -= 1;
        signal?.removeEventListener('abort', leave);
        resolve(data as T);
      },
      (error) => {
        if (done) return;
        done = true;
        f.users -= 1;
        signal?.removeEventListener('abort', leave);
        reject(error);
      },
    );
  });
}

/** Load `path` into the cache unless a fresh copy is there already. Never throws. */
export function prefetchPath<T>(path: string, fetcher: (signal: AbortSignal) => Promise<T>): Promise<void> {
  if (isFresh(entries.get(path) ?? null)) return Promise.resolve();
  return fetchShared(path, fetcher).then(
    () => undefined,
    () => undefined,
  );
}
