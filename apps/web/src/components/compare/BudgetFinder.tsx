import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { Wallet } from 'lucide-react';
import { Link } from '../AppLink';
import { AnimatedNumber } from '../controls/AnimatedNumber';
import { SegmentedControl } from '../controls/SegmentedControl';
import { categoryEmblemUrl, hasOwnArt, posterUrl } from '../DishArt';
import { EmptyState, ErrorState, Skeleton } from '../ui';
import { qs } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { categoryLabel, formatNT, plural } from '../../lib/format';
import type { Category, Market } from '../../lib/types';

interface BudgetDish {
  dish_id: number;
  dish_name: string;
  category: Category;
  illustration_key: string | null;
  avg_price: number;
  min_price: number;
  max_price: number;
  listing_count: number;
}

/** The slider's ends. The number boxes accept any amount; the slider shows up to NT$400. */
const LOWEST = 0;
const HIGHEST = 400;
const STEP = 5;
const PRESETS = [
  { label: 'Under NT$50', min: 0, max: 50 },
  { label: 'NT$50–100', min: 50, max: 100 },
  { label: 'NT$100–200', min: 100, max: 200 },
  { label: 'NT$200–400', min: 200, max: 400 },
];
/** Slider moves settle this long before the results follow. */
const SLIDE_SETTLE_MS = 250;

/** "Yizhong Street Night Market" → "Yizhong", so four market buttons fit a phone. */
const short = (name: string) => name.replace(' Night Market', '').replace(' Street', '');
const clamp = (n: number) => Math.min(HIGHEST, Math.max(LOWEST, n));
const toNumber = (s: string, fallback: number) => (s.trim() === '' || !Number.isFinite(Number(s)) ? fallback : Number(s));

/**
 * Two handles on one track (Update 3): the lowest and the highest average
 * price. Each handle is a real range input (keyboard: arrow keys, Page Up/Down,
 * Home/End); what you see is drawn on top of them, so quick picks can glide
 * the handles while dragging follows the pointer exactly.
 */
function PriceRange({ low, high, onChange, onCommit }: { low: number; high: number; onChange: (low: number, high: number) => void; onCommit: () => void }) {
  const [dragging, setDragging] = useState(false);
  const lo = clamp(Math.min(low, high));
  const hi = clamp(Math.max(low, high));
  const p = (n: number) => (n - LOWEST) / (HIGHEST - LOWEST);
  const end = () => {
    if (!dragging) return;
    setDragging(false);
    onCommit();
  };
  const handle = { onPointerDown: () => setDragging(true), onPointerUp: end, onPointerCancel: end, onBlur: end };
  return (
    <div
      className="range2"
      style={{ '--lo': p(lo), '--hi': p(hi) } as CSSProperties}
      data-dragging={dragging || undefined}
      data-close={p(hi) - p(lo) < 0.22 || undefined}
      data-lo-top={lo > (HIGHEST - LOWEST) * 0.8 || undefined}
    >
      <span className="range2-track" aria-hidden="true">
        <span className="range2-fill" />
      </span>
      <input
        type="range"
        className="range2-input range2-lo"
        min={LOWEST}
        max={HIGHEST}
        step={STEP}
        value={lo}
        aria-label="Lowest average price"
        aria-valuetext={formatNT(lo)}
        onChange={(e) => onChange(Math.min(Number(e.target.value), hi - STEP), hi)}
        {...handle}
      />
      <input
        type="range"
        className="range2-input range2-hi"
        min={LOWEST}
        max={HIGHEST}
        step={STEP}
        value={hi}
        aria-label="Highest average price"
        aria-valuetext={formatNT(hi)}
        onChange={(e) => onChange(lo, Math.max(Number(e.target.value), lo + STEP))}
        {...handle}
      />
      <span className="range2-thumb range2-thumb-lo" aria-hidden="true">
        <span className="range2-bubble tabular">{formatNT(lo)}</span>
      </span>
      <span className="range2-thumb range2-thumb-hi" aria-hidden="true">
        <span className="range2-bubble tabular">
          {formatNT(hi)}
          {high > HIGHEST ? '+' : ''}
        </span>
      </span>
    </div>
  );
}

/**
 * "Dishes within your budget" (Update 3): quick picks, a two-handle slider and
 * the exact amounts, the market as sliding buttons, and results that follow
 * at once: the count rolls, the old cards dip while the next set loads, then
 * the new cards fall in one by one. URL params bmin, bmax and bmarket, as before.
 */
export function BudgetFinder({ markets }: { markets: Market[] }) {
  const [sp, setSp] = useSearchParams();
  const applied = { min: sp.get('bmin') ?? '40', max: sp.get('bmax') ?? '70', market: sp.get('bmarket') ?? '' };
  const [draft, setDraft] = useState(applied);
  // Back/Forward or a link changed the address: show its values.
  useEffect(() => setDraft(applied), [applied.min, applied.max, applied.market]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data, error, loading, reload } = useApi<{ dishes: BudgetDish[]; min: number; max: number }>(
    `/compare/budget${qs({ min: applied.min || 0, max: applied.max || 100000, market: applied.market })}`,
  );
  const scope = markets.find((m) => String(m.market_id) === applied.market)?.name ?? 'all markets';
  const settle = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  const apply = (next: { min: string; max: string; market: string }) => {
    window.clearTimeout(settle.current);
    const params = new URLSearchParams(sp);
    params.set('bmin', String(toNumber(next.min, 0)));
    params.set('bmax', String(toNumber(next.max, 0)));
    if (next.market) params.set('bmarket', next.market);
    else params.delete('bmarket');
    setSp(params, { replace: true, preventScrollReset: true });
  };
  // The typed amounts apply on Enter or when you leave the box (never half-typed).
  const submit = (e: FormEvent) => {
    e.preventDefault();
    apply(draft);
  };
  const leaveBox = () => {
    if (draft.min !== applied.min || draft.max !== applied.max) apply(draft);
  };
  const slide = (low: number, high: number) => {
    const next = { ...draft, min: String(low), max: String(high) };
    setDraft(next);
    window.clearTimeout(settle.current);
    settle.current = window.setTimeout(() => apply(next), SLIDE_SETTLE_MS);
  };
  const low = toNumber(draft.min, 0);
  const high = toNumber(draft.max, HIGHEST);
  const preset = PRESETS.find((x) => x.min === toNumber(applied.min, -1) && x.max === toNumber(applied.max, -1));

  return (
    <section id="budget" className="mt-20 scroll-mt-24" aria-labelledby="budget-title">
      <div className="flex items-center gap-2">
        <Wallet className="text-accent" size={24} aria-hidden="true" />
        <h2 id="budget-title" className="section-title">
          Dishes within your budget
        </h2>
      </div>
      <p className="mt-2 max-w-2xl text-muted">
        A separate view: dishes whose <strong className="text-fg">average price</strong> across stalls falls inside your range (inclusive). A dish can qualify
        even if one stall is above your budget.
      </p>

      <form onSubmit={submit} className="budget-panel card mt-5 grid gap-5 p-4 sm:p-5 md:p-6" aria-label="Budget">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Quick picks">
          {PRESETS.map((x) => (
            <button
              key={x.label}
              type="button"
              className="budget-preset"
              aria-pressed={preset === x}
              onClick={() => {
                const next = { ...draft, min: String(x.min), max: String(x.max) };
                setDraft(next);
                apply(next);
              }}
            >
              {x.label}
            </button>
          ))}
        </div>

        <PriceRange low={low} high={high} onChange={slide} onCommit={() => apply({ ...draft })} />

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[1fr_1fr_2fr] sm:items-end">
          <div>
            <label htmlFor="bmin" className="field-label">
              Minimum (NT$)
            </label>
            <input
              id="bmin"
              className="input tabular"
              type="number"
              min={0}
              inputMode="numeric"
              value={draft.min}
              onChange={(e) => setDraft({ ...draft, min: e.target.value })}
              onBlur={leaveBox}
            />
          </div>
          <div>
            <label htmlFor="bmax" className="field-label">
              Maximum (NT$)
            </label>
            <input
              id="bmax"
              className="input tabular"
              type="number"
              min={0}
              inputMode="numeric"
              value={draft.max}
              onChange={(e) => setDraft({ ...draft, max: e.target.value })}
              onBlur={leaveBox}
            />
          </div>
          {markets.length > 0 && (
            <SegmentedControl
              label="Market scope"
              hideLabel={false}
              name="bmarket"
              options={[{ value: '', label: 'All', ariaLabel: 'All markets' }, ...markets.map((m) => ({ value: String(m.market_id), label: short(m.name), ariaLabel: m.name }))]}
              value={draft.market}
              className="col-span-2 min-w-0 sm:col-span-1"
              onChange={(market) => {
                const next = { ...draft, market };
                setDraft(next);
                apply(next);
              }}
            />
          )}
        </div>
        {/* Enter in a number box applies the amounts. */}
        <button type="submit" className="sr-only" tabIndex={-1}>
          Apply the amounts
        </button>
      </form>

      <div className="mt-6">
        {error ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <Skeleton className="h-48" />
        ) : data.dishes.length === 0 ? (
          <EmptyState title="Nothing in that range">Try widening the range or choosing all markets.</EmptyState>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted" role="status">
              <AnimatedNumber value={data.dishes.length} /> {data.dishes.length === 1 ? 'dish' : 'dishes'} with an average price from {formatNT(data.min)} to{' '}
              {formatNT(data.max)} · {scope}
            </p>
            <ul
              key={`${applied.market}-${data.dishes.map((d) => d.dish_id).join('.')}`}
              className={`budget-grid cascade ${loading ? 'cascade-waiting' : ''}`}
              aria-busy={loading}
              aria-label={`Dishes from ${formatNT(data.min)} to ${formatNT(data.max)}`}
            >
              {data.dishes.map((d, i) => (
                <li key={d.dish_id} style={{ '--i': i } as CSSProperties}>
                  <Link to={`/dishes/${d.dish_id}${applied.market ? `?market=${applied.market}` : ''}`} className="budget-card">
                    <span className="budget-thumb" aria-hidden="true">
                      <img src={hasOwnArt(d.illustration_key) ? posterUrl(d.illustration_key!) : categoryEmblemUrl(d.category)} alt="" width={56} height={56} loading="lazy" decoding="async" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block leading-snug font-semibold">{d.dish_name}</span>
                      <span className="block text-sm text-muted">
                        {categoryLabel(d.category)} · {plural(d.listing_count, 'listing')}
                      </span>
                      <span className="tabular block text-xs text-muted">
                        Stalls: {formatNT(d.min_price)}–{d.max_price}
                      </span>
                    </span>
                    <span className="budget-avg tabular">
                      <span className="block text-xs font-semibold text-muted">avg</span>
                      {formatNT(d.avg_price)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
