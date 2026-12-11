import { useCallback, useEffect, useMemo, useState } from 'react';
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

/**
 * URL-backed Explore state. Typing (search, min and max price) is debounced
 * by 300 ms; the debounced value is applied on top of the LATEST filters, so
 * clicking a market or category while typing never loses either change.
 */
export function useExploreState(markets?: Market[]) {
  const [sp, setSp] = useSearchParams();
  const applied = useMemo(() => readFilters(sp), [sp]);
  const page = Math.min(1000, Math.max(1, Number(sp.get('page') ?? 1) || 1)); // the API's page range

  const apply = useCallback(
    (f: Filters, nextPage = 1, replace = false) => setSp(toParams(f, nextPage), { replace }),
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
    const t = window.setTimeout(() => apply({ ...applied, q: query, min, max }), 300);
    return () => window.clearTimeout(t);
  }, [query, min, max, applied, apply]);

  // A market id that does not exist falls back to All Markets (replacing the bad URL).
  useEffect(() => {
    if (!markets?.length || !applied.market) return;
    if (!markets.some((m) => String(m.market_id) === applied.market)) apply({ ...applied, market: '' }, page, true);
  }, [markets, applied, apply, page]);

  const set = useCallback((patch: Partial<Filters>) => apply({ ...applied, q: query, min, max, ...patch }), [apply, applied, query, min, max]);

  const path = `/dishes${qs({
    q: applied.q,
    market: applied.market,
    category: applied.category,
    min: applied.min,
    max: applied.max,
    exclude: applied.exclude.join(','),
    sort: applied.sort,
    page,
    pageSize: PAGE_SIZE,
  })}`;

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
    setPage: (p: number) => apply({ ...applied, q: query, min, max }, p),
    toggleExclude: (id: string) =>
      set({ exclude: applied.exclude.includes(id) ? applied.exclude.filter((x) => x !== id) : [...applied.exclude, id] }),
    clearAll: () => apply({ ...DEFAULTS }),
    /** Filters other than the search text and sort that are active. */
    activeCount: [applied.market, applied.category, applied.min, applied.max].filter(Boolean).length + applied.exclude.length,
  };
}
