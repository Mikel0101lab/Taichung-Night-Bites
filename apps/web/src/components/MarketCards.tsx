import { useEffect, useId, useRef, useState } from 'react';
import { Link } from './AppLink';
import { Bus, Check, ChevronRight, CreditCard, Info, MapPin, Navigation, X } from 'lucide-react';
import { MarketHours } from './ui';
import { posterUrl } from './DishArt';
import { noteFor } from '../content/marketNotes';
import { directionsUrl } from '../content/site';
import { plural } from '../lib/format';
import type { Market } from '../lib/types';

/** Stable slug for each market (matched by name, the market rows' unique key). */
function marketSlug(m?: Pick<Market, 'name'> | null) {
  const n = (m?.name ?? '').toLowerCase();
  return n.includes('tunghai') ? 'tunghai' : n.includes('fengjia') ? 'fengjia' : n.includes('yizhong') ? 'yizhong' : 'all';
}

/** Owner-supplied market photos (docs/SOURCES.md) and their pixel sizes. */
const MARKET_PHOTOS: Record<string, [number, number]> = { tunghai: [676, 507], fengjia: [547, 365], yizhong: [1024, 683] };

/** The market's real photo; All Markets keeps its poster emblem. */
export function marketArt(m?: Pick<Market, 'name'> | null) {
  const slug = marketSlug(m);
  return MARKET_PHOTOS[slug] ? `/images/markets/${slug}.webp` : posterUrl('market-all');
}

/** Market photo: fades in once decoded; if it fails, the market's poster scene takes its place. */
function MarketPhoto({ market, lazy }: { market: Market; lazy: boolean }) {
  const slug = marketSlug(market);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [w, h] = MARKET_PHOTOS[slug] ?? [480, 300];
  return (
    <img
      ref={(img) => {
        if (img?.complete && img.naturalWidth) setLoaded(true);
      }}
      className="market-art"
      src={failed ? posterUrl(`market-${slug}`) : marketArt(market)}
      alt=""
      width={w}
      height={h}
      loading={lazy ? 'lazy' : undefined}
      decoding="async"
      data-loaded={loaded || undefined}
      onLoad={() => setLoaded(true)}
      onError={() => setFailed(true)}
    />
  );
}

export const shortName = (m: Market) => m.name.replace(' Night Market', '');

/* ------------------------------------------------------------------ Home */

/**
 * Home: each market is a link that opens Explore Food with that market selected.
 * Update 3 (spotlight): the card under the pointer grows a little and lifts,
 * its photo zooms and the arrow slides, while the other markets dim.
 */
export function MarketBento({ markets }: { markets: Market[] }) {
  return (
    <ul className="spotlight grid gap-4 md:grid-cols-[1.35fr_1fr] md:grid-rows-2">
      {markets.map((m, i) => (
        <li key={m.market_id} className={`spotlight-item ${i === 0 ? 'md:row-span-2' : ''}`}>
          <MarketLinkCard market={m} big={i === 0} />
        </li>
      ))}
    </ul>
  );
}

function MarketLinkCard({ market: m, big }: { market: Market; big: boolean }) {
  const local = noteFor(m.market_id).localName;
  const height = big ? 'min-h-[300px] md:min-h-full' : 'min-h-[200px]';
  return (
    <Link to={`/explore?market=${m.market_id}`} className={`market-card flex h-full flex-col justify-end p-5 md:p-6 ${height}`}>
      <MarketPhoto market={m} lazy />
      <span className="text-sm text-[#efe2d4]">
        <span lang="zh-Hant">{local}</span>
        {m.district && <> in {m.district}</>}
      </span>
      <span className={`market-name mt-1 block ${big ? 'text-[2.2rem]' : 'text-[1.6rem]'}`}>{m.name}</span>
      <span className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-[#efe2d4]">
        <span className="tabular">
          {plural(m.stall_count ?? 0, 'stall')}, {plural(m.listing_count ?? 0, 'listing')}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-[#f7eee5]">
          Browse the food <ChevronRight size={16} className="market-arrow" aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

/* --------------------------------------------------------------- Explore */

/**
 * Explore Food: All Markets plus one card per market. The big button selects
 * the market (filters in place); the separate Visiting guide button opens the
 * market's guide for keyboard and touch. On a mouse, hovering the card shows
 * the same guide as an overlay, so neighbouring cards never move.
 */
export function MarketPicker({
  markets,
  selected,
  onSelect,
}: {
  markets: Market[];
  selected: string;
  onSelect: (marketId: string) => void;
}) {
  return (
    <ul className="spotlight grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Markets">
      <li className="market-slot spotlight-item relative">
        <div className="market-card market-card-pick flex h-full min-h-[136px] flex-col justify-end p-4" data-selected={selected === ''}>
          <img className="market-art !object-contain !bg-plate" src={posterUrl('market-all')} alt="" width={240} height={240} data-loaded />
          <button type="button" className="market-select" aria-pressed={selected === ''} onClick={() => onSelect('')}>
            <span className="sr-only">Show food from all markets</span>
          </button>
          <span className="pointer-events-none relative flex items-center gap-2">
            {selected === '' && <SelectedMark />}
            <span className="market-name text-[1.25rem]">All Markets</span>
          </span>
        </div>
      </li>
      {markets.map((m) => (
        <MarketPickerCard key={m.market_id} market={m} selected={selected === String(m.market_id)} onSelect={onSelect} />
      ))}
    </ul>
  );
}

function SelectedMark() {
  return (
    <span className="choice-mark !h-6 !w-6 !bg-[#f2aa86] !text-[#2b1a12]" aria-hidden="true">
      <Check size={14} strokeWidth={3} />
    </span>
  );
}

function MarketPickerCard({
  market: m,
  selected,
  onSelect,
}: {
  market: Market;
  selected: boolean;
  onSelect: (marketId: string) => void;
}) {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const panelId = useId();
  const slot = useRef<HTMLLIElement>(null);
  const fineHover = useFineHover();
  const open = pinned || (fineHover && hovered);

  useEffect(() => {
    if (!pinned) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPinned(false);
    const onDown = (e: PointerEvent) => !slot.current?.contains(e.target as Node) && setPinned(false);
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [pinned]);

  return (
    <li
      ref={slot}
      className={`market-slot spotlight-item relative ${open ? 'z-30' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="market-card market-card-pick flex h-full min-h-[136px] flex-col justify-between gap-3 p-4" data-selected={selected}>
        <MarketPhoto market={m} lazy={false} />
        <button type="button" className="market-select" aria-pressed={selected} onClick={() => onSelect(selected ? '' : String(m.market_id))}>
          <span className="sr-only">{selected ? `${m.name} selected. Show all markets` : `Show food from ${m.name}`}</span>
        </button>
        <span className="relative z-[2] flex justify-end">
          <button
            type="button"
            className="market-guide-btn"
            aria-expanded={open}
            aria-controls={panelId}
            onClick={() => setPinned((p) => !p)}
          >
            <Info size={15} aria-hidden="true" /> Visiting guide
          </button>
        </span>
        <span className="pointer-events-none relative flex items-center gap-2">
          {selected && <SelectedMark />}
          <span className="market-name text-[1.25rem]">{shortName(m)}</span>
        </span>
      </div>
      {open && (
        <div id={panelId} className="market-guide" role="region" aria-label={`${m.name} visiting guide`}>
          <MarketGuide market={m} onClose={pinned ? () => setPinned(false) : undefined} />
        </div>
      )}
    </li>
  );
}

/** True on devices with a precise pointer that can hover (not touch screens). */
function useFineHover() {
  const query = '(hover: hover) and (pointer: fine)';
  const [fine, setFine] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches);
  useEffect(() => {
    const mq = window.matchMedia?.(query);
    if (!mq) return;
    const on = () => setFine(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return fine;
}

/** The market's visiting guide: hours, where, getting there, paying. */
export function MarketGuide({ market: m, onClose }: { market: Market; onClose?: () => void }) {
  const verified = noteFor(m.market_id).verified;
  return (
    <div className="grid gap-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="font-display text-lg font-semibold leading-tight">First visit to {shortName(m)}?</p>
        {onClose && (
          <button type="button" className="icon-btn -mt-2 -mr-2 h-9 w-9" aria-label="Close visiting guide" onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        )}
      </div>
      <MarketHours market={m} />
      {m.address && (
        <div className="flex gap-2">
          <MapPin size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-fg">Where</p>
            <p className="text-muted">
              {m.address}
              {m.address_zh && (
                <span lang="zh-Hant" className="block">
                  {m.address_zh}
                </span>
              )}
            </p>
            <a
              href={directionsUrl(m.address_zh || m.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-8 items-center gap-1 font-semibold text-accent hover:underline"
            >
              <Navigation size={14} aria-hidden="true" /> Directions
              <span className="sr-only"> to {m.name} (opens Google Maps in a new tab)</span>
            </a>
          </div>
        </div>
      )}
      {m.transport_info && (
        <div className="flex gap-2">
          <Bus size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-fg">Getting there</p>
            <p className="text-muted">{m.transport_info}</p>
          </div>
        </div>
      )}
      {m.payment_info && (
        <div className="flex gap-2">
          <CreditCard size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-fg">Paying</p>
            <p className="text-muted">{m.payment_info}</p>
          </div>
        </div>
      )}
      {!verified && <p className="text-xs text-muted">Hours, transport, and payment details are approximate. Check a current source before visiting.</p>}
    </div>
  );
}
