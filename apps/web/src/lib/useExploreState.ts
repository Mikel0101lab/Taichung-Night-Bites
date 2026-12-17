import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { qs } from './api';
import { CATEGORIES, type Market } from './types';

/** Every Explore Food filter lives in the URL: refresh, shared links and Back/Forward keep it. */
export interface Filters {
  q: string;
  market: string;
  category: string;
  min: string;
  max: string;
  exclude: string[]; // ingredient ids to leave out
  sort: string;
}

export const DEFAULTS: Filters = { q: '', market: '', category: '', min: '', max: '', exclude: [], sort: 'rating' };
export const PAGE_SIZE = 20; // four rows of five
export const SORTS = [
  { value: 'rating', label: 'Highest rated' },
  { value: 'price_asc', label: 'Average price: low to high' },
  { value: 'price_desc', label: 'Average price: high to low' },
  { value: 'name', label: 'Name (A–Z)' },
];

// Hand-edited links never reach the API with a value it refuses (400); an
// unknown market id is reset by the hook once the market list has loaded.
const money = (v: string | null) => (v && v.trim() && Number(v) >= 0 && Number(v) <= 100000 ? v : '');

export function readFilters(sp: URLSearchParams): Filters {
  const market = sp.get('market') ?? '';
  const category = sp.get('category') ?? '';
  const sort = sp.get('sort') ?? '';
  return {
    q: (sp.get('q') ?? '').slice(0, 80),
    market: /^[1-9]\d*$/.test(market) ? market : '',
    category: (CATEGORIES as readonly string[]).includes(category) ? category : '',
    min: money(sp.get('min')),
    max: money(sp.get('max')),
    exclude: (sp.get('exclude') ?? '').split(',').filter(Boolean),
    sort: SORTS.some((o) => o.value === sort) ? sort : 'rating',
  };
}

export function toParams(f: Filters, page = 1) {
  const next = new URLSearchParams();
  if (f.q.trim()) next.set('q', f.q.trim());
  if (f.market) next.set('market', f.market);
  if (f.category) next.set('category', f.category);
  if (f.min) next.set('min', f.min);
  if (f.max) next.set('max', f.max);
  if (f.exclude.length) next.set('exclude', f.exclude.join(','));
  if (f.sort !== 'rating') next.set('sort', f.sort);
  if (page > 1) next.set('page', String(page));
  return next;
}

/** The API path for a set of filters. Shared with lib/prefetch.ts, so prefetched answers use the same cache key. */
export function explorePath(f: Filters, page: number) {
  return `/dishes${qs({
    q: f.q,
    market: f.market,
    category: f.category,
    min: f.min,
    max: f.max,
    exclude: f.exclude.join(','),
    sort: f.sort,
    page,
    pageSize: PAGE_SIZE,
  })}`;
}

/** The page number in the URL, clamped to the API's range. */
export function readPage(sp: URLSearchParams) {
  return Math.min(1000, Math.max(1, Number(sp.get('page') ?? 1) || 1));
}

/**
 * URL-backed Explore state. Typing (search, min and max price) is debounced
 * by 300 ms; the debounced value is applied on top of the LATEST filters, so
 * clicking a market or category while typing never loses either change.
 * "Latest" means the last filters asked for, not the URL: with the data
 * router a click's new address can land a moment later, and building on the
 * URL then would undo that click.
 */
export function useExploreState(markets?: Market[]) {
  const [sp, setSp] = useSearchParams();
  const applied = useMemo(() => readFilters(sp), [sp]);
  const page = readPage(sp);

  // The filters most recently asked for; the URL catches up (and Back/Forward resets it).
  const latest = useRef(applied);
  useEffect(() => {
    latest.current = applied;
  }, [applied]);

  // Filter changes never jump to the top of the page (Update 3: ScrollRestoration resets scroll on every other navigation).
  const apply = useCallback(
    (f: Filters, nextPage = 1, replace = false) => {
      latest.current = f;
      setSp(toParams(f, nextPage), { replace, preventScrollReset: true });
    },
    [setSp],
  );

  const [query, setQuery] = useState(applied.q);
  const [min, setMin] = useState(applied.min);
  const [max, setMax] = useState(applied.max);
  // Back/Forward or a link changed the URL: show its values in the inputs.
  useEffect(() => setQuery(applied.q), [applied.q]);
  useEffect(() => setMin(applied.min), [applied.min]);
  useEffect(() => setMax(applied.max), [applied.max]);

  useEffect(() => {
    if (query === applied.q && min === applied.min && max === applied.max) return;
    const t = window.setTimeout(() => {
      const base = latest.current;
      if (query === base.q && min === base.min && max === base.max) return; // already asked for
      apply({ ...base, q: query, min, max });
    }, 300);
    return () => window.clearTimeout(t);
  }, [query, min, max, applied, apply]);

  // A market id that does not exist falls back to All Markets (replacing the bad URL).
  useEffect(() => {
    if (!markets?.length || !applied.market) return;
    if (!markets.some((m) => String(m.market_id) === applied.market)) apply({ ...applied, market: '' }, page, true);
  }, [markets, applied, apply, page]);

  const set = useCallback((patch: Partial<Filters>) => apply({ ...latest.current, q: query, min, max, ...patch }), [apply, query, min, max]);

  const path = explorePath(applied, page);

  return {
    applied,
    page,
    path,
    query,
    setQuery,
    min,
    setMin,
    max,
    setMax,
    set,
    setPage: (p: number) => apply({ ...latest.current, q: query, min, max }, p),
    toggleExclude: (id: string) => {
      const now = latest.current.exclude;
      set({ exclude: now.includes(id) ? now.filter((x) => x !== id) : [...now, id] });
    },
    clearAll: () => apply({ ...DEFAULTS }),
    /** Filters other than the search text and sort that are active. */
    activeCount: [applied.market, applied.category, applied.min, applied.max].filter(Boolean).length + applied.exclude.length,
  };
}
