import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MAX_ENTRIES,
  cacheSize,
  clearApiCache,
  fetchShared,
  isFresh,
  markAllStale,
  prefetchPath,
  readCache,
  writeCache,
} from './apiCache';

/** A fetcher whose answer the test decides, and which records abort signals. */
function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const signals: AbortSignal[] = [];
  const fetcher = vi.fn((signal: AbortSignal) => {
    signals.push(signal);
    return new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
      signal.addEventListener('abort', () => rej(new DOMException('aborted', 'AbortError')));
    });
  });
  return { fetcher, signals, resolve: (v: T) => resolve(v), reject: (e: unknown) => reject(e) };
}

const tick = () => new Promise((r) => setTimeout(r, 5));

beforeEach(() => clearApiCache());

describe('apiCache', () => {
  it('stores and reads entries, dropping the least recently used past the limit', () => {
    for (let i = 0; i < MAX_ENTRIES; i++) writeCache(`/p/${i}`, { i });
    readCache('/p/0'); // now the most recently used
    writeCache('/p/new', { i: 'new' });
    expect(cacheSize()).toBe(MAX_ENTRIES);
    expect(readCache('/p/0')).not.toBeNull();
    expect(readCache('/p/1')).toBeNull();
    expect(readCache<{ i: string }>('/p/new')?.data.i).toBe('new');
  });

  it('marks every entry stale after a write', () => {
    writeCache('/a', 1);
    expect(isFresh(readCache('/a'))).toBe(true);
    markAllStale();
    expect(readCache('/a')?.stale).toBe(true);
    expect(isFresh(readCache('/a'))).toBe(false);
  });

  it('treats old entries as not fresh', () => {
    const entry = writeCache('/a', 1);
    expect(isFresh(entry, entry.at + 60_000)).toBe(false);
  });

  it('shares one request between callers and caches the answer', async () => {
    const d = deferred<{ ok: boolean }>();
    const a = fetchShared('/x', d.fetcher);
    const b = fetchShared('/x', d.fetcher);
    expect(d.fetcher).toHaveBeenCalledTimes(1);
    d.resolve({ ok: true });
    await expect(a).resolves.toEqual({ ok: true });
    await expect(b).resolves.toEqual({ ok: true });
    expect(readCache('/x')?.body).toBe('{"ok":true}');
  });

  it('keeps the request going when only one of two callers leaves', async () => {
    const d = deferred<number>();
    const one = new AbortController();
    const a = fetchShared('/x', d.fetcher, one.signal);
    const b = fetchShared('/x', d.fetcher);
    one.abort();
    await expect(a).rejects.toMatchObject({ name: 'AbortError' });
    await tick();
    expect(d.signals[0].aborted).toBe(false);
    d.resolve(7);
    await expect(b).resolves.toBe(7);
  });

  it('cancels the request when every caller has left', async () => {
    const d = deferred<number>();
    const one = new AbortController();
    const a = fetchShared('/x', d.fetcher, one.signal);
    one.abort();
    await expect(a).rejects.toMatchObject({ name: 'AbortError' });
    await tick();
    expect(d.signals[0].aborted).toBe(true);
    expect(readCache('/x')).toBeNull();
  });

  it('lets a remount in the same tick pick the request up again (StrictMode)', async () => {
    const d = deferred<number>();
    const first = new AbortController();
    const a = fetchShared('/x', d.fetcher, first.signal);
    first.abort();
    await expect(a).rejects.toMatchObject({ name: 'AbortError' });
    const b = fetchShared('/x', d.fetcher); // same tick as the abort
    await tick();
    expect(d.fetcher).toHaveBeenCalledTimes(1);
    expect(d.signals[0].aborted).toBe(false);
    d.resolve(3);
    await expect(b).resolves.toBe(3);
  });

  it('never caches errors', async () => {
    const d = deferred<number>();
    const a = fetchShared('/x', d.fetcher);
    d.reject(new Error('boom'));
    await expect(a).rejects.toThrow('boom');
    expect(readCache('/x')).toBeNull();
  });

  it('stores an answer as stale when a write happened while it was loading', async () => {
    const d = deferred<number>();
    const a = fetchShared('/x', d.fetcher);
    markAllStale();
    d.resolve(1);
    await a;
    expect(readCache('/x')?.stale).toBe(true);
  });

  it('does not store answers to requests made before a sign-out', async () => {
    const d = deferred<string>();
    const a = fetchShared('/me/reviews', d.fetcher);
    clearApiCache();
    d.resolve('old account');
    await expect(a).resolves.toBe('old account');
    expect(readCache('/me/reviews')).toBeNull();
  });

  it('starts a new request after a sign-out instead of joining the old one', () => {
    const d = deferred<string>();
    void fetchShared('/me', d.fetcher).catch(() => undefined);
    clearApiCache();
    void fetchShared('/me', d.fetcher).catch(() => undefined);
    expect(d.fetcher).toHaveBeenCalledTimes(2);
  });

  it('prefetches only when there is no fresh copy, and never throws', async () => {
    writeCache('/fresh', 1);
    const fetcher = vi.fn(async () => 2);
    await prefetchPath('/fresh', fetcher);
    expect(fetcher).not.toHaveBeenCalled();
    await prefetchPath('/new', fetcher);
    expect(readCache('/new')?.data).toBe(2);
    await expect(prefetchPath('/bad', async () => Promise.reject(new Error('x')))).resolves.toBeUndefined();
  });
});
