import { useState, type CSSProperties } from 'react';
import { useParams } from 'react-router';
import { Mail, Phone, Sparkles } from 'lucide-react';
import { Link } from '../components/AppLink';
import { AddToPlanButton } from '../components/AddToPlan';
import { DishArt } from '../components/DishArt';
import { DishThumb } from '../components/DishThumb';
import { StallFrontHeader } from '../components/StallFront';
import { AnimatedNumber } from '../components/controls/AnimatedNumber';
import { SegmentedControl } from '../components/controls/SegmentedControl';
import { Breadcrumbs, EmptyState, ErrorState, MarketHours, PageSkeleton, Stars } from '../components/ui';
import { usePageTitle } from '../lib/pageTitle';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT, formatRating, plural } from '../lib/format';
import { CATEGORIES, type Category, type MenuItemPreview } from '../lib/types';

interface StallData {
  stall: {
    stall_id: number;
    stall_name: string;
    location_note: string | null;
    description: string | null;
    public_phone: string | null;
    public_email: string | null;
    owner_managed: number;
    market_id: number;
    market_name: string;
    address: string | null;
    address_zh: string | null;
    open_time: string | null;
    close_time: string | null;
    open_days: string | null;
  };
  menuItems: MenuItemPreview[];
}

const VERDICT = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** The stall's best-rated item on sale: highest average, then most reviews, then cheapest. */
function signatureBite(items: MenuItemPreview[]) {
  return (
    items
      .filter((i) => i.review_count > 0 && i.avg_rating != null && !!i.is_available)
      .sort((a, b) => b.avg_rating! - a.avg_rating! || b.review_count - a.review_count || a.price_ntd - b.price_ntd)[0] ?? null
  );
}

/** Price range, overall rating, menu size and market hours, in one row of tiles. */
function StallFacts({ stall, items }: { stall: StallData['stall']; items: MenuItemPreview[] }) {
  const prices = items.map((i) => i.price_ntd);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  const reviews = items.reduce((n, i) => n + i.review_count, 0);
  // Every review of every item counts once, so this is the stall's own average.
  const avg = reviews ? items.reduce((sum, i) => sum + (i.avg_rating ?? 0) * i.review_count, 0) / reviews : null;
  const available = items.filter((i) => !!i.is_available).length;
  return (
    <dl className="stall-facts stagger">
      <div style={{ '--i': 0 } as CSSProperties}>
        <dt>Prices</dt>
        <dd className="tabular">{!items.length ? '–' : low === high ? formatNT(low) : `${formatNT(low)}–${high}`}</dd>
      </div>
      <div style={{ '--i': 1 } as CSSProperties}>
        <dt>Rating</dt>
        <dd>
          {avg == null ? (
            <span className="text-base font-semibold text-muted">No reviews yet</span>
          ) : (
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="tabular">{formatRating(avg)}</span>
              <span className="text-sm font-semibold text-muted">
                {VERDICT[Math.round(avg)]} · {plural(reviews, 'review')}
              </span>
            </span>
          )}
        </dd>
      </div>
      <div style={{ '--i': 2 } as CSSProperties}>
        <dt>On the menu</dt>
        <dd>
          <span className="tabular">
            <AnimatedNumber value={items.length} />
          </span>{' '}
          <span className="text-sm font-semibold text-muted">
            {items.length === 1 ? 'item' : 'items'}
            {available < items.length ? ` · ${available} available now` : ''}
          </span>
        </dd>
      </div>
      <div style={{ '--i': 3 } as CSSProperties}>
        <dt>Market hours</dt>
        <dd className="stall-facts-hours">
          <MarketHours market={stall} compact />
        </dd>
      </div>
    </dl>
  );
}

/**
 * The Signature bite (Update 3): the stall's best-rated item, big, on its
 * cartoon poster. Its real photo stays in its menu row below, so no photo
 * shows twice on the page.
 */
function SignatureBite({ item }: { item: MenuItemPreview }) {
  return (
    <section className="signature-bite anim-fade-up" aria-labelledby="signature-title" data-plan-source>
      <span className="signature-art" aria-hidden="true">
        <DishArt illustrationKey={item.illustration_key} category={item.category} eager />
      </span>
      <div className="min-w-0">
        <p className="signature-ribbon">
          <Sparkles size={15} aria-hidden="true" /> Signature bite
        </p>
        <h2 id="signature-title" className="mt-2 text-3xl">
          <Link to={`/menu-items/${item.menu_item_id}`} className="hover:text-accent hover:underline">
            {item.item_name}
          </Link>
        </h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <Stars value={item.avg_rating!} size={18} />
          <span className="tabular font-semibold">{formatRating(item.avg_rating!)}</span>
          <span className="text-muted">
            {VERDICT[Math.round(item.avg_rating!)]} · the stall’s best rated, from {plural(item.review_count, 'review')}
          </span>
          <span className="sr-only">Average rating {formatRating(item.avg_rating!)} out of 5.</span>
        </p>
        {item.description && <p className="mt-2 line-clamp-2 text-muted">{item.description}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="price-tag text-xl">{formatNT(item.price_ntd)}</span>
          <AddToPlanButton menuItemId={item.menu_item_id} itemName={item.item_name} available={!!item.is_available} small />
        </div>
      </div>
    </section>
  );
}

/** One line on the menu board: photo (with its cartoon sticker), name, dotted leader, paper price tag. */
function MenuRow({ item, signature }: { item: MenuItemPreview; signature: boolean }) {
  const available = !!item.is_available;
  return (
    <article className={`menu-row ${available ? '' : 'menu-row-off'}`}>
      <DishThumb
        coverKey={item.cover_key}
        refPhoto={item.ref_photo}
        refCredit={item.ref_credit}
        illustrationKey={item.illustration_key}
        category={item.category}
        alt=""
        refLabel="short"
        className="menu-row-thumb"
      />
      <div className="min-w-0 flex-1">
        <div className="menu-row-head">
          <h4 className="menu-row-name">
            <Link to={`/menu-items/${item.menu_item_id}`} className="hover:text-accent hover:underline">
              {item.item_name}
            </Link>
          </h4>
          <span className="menu-leader" aria-hidden="true" />
          <span className="price-tag">{formatNT(item.price_ntd)}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {signature && (
            <span className="chip chip-accent">
              <Sparkles size={12} aria-hidden="true" /> Signature
            </span>
          )}
          {item.review_count > 0 && item.avg_rating != null ? (
            <>
              <Stars value={item.avg_rating} size={14} />
              <span className="tabular font-semibold">{formatRating(item.avg_rating)}</span>
              <span className="text-muted">({plural(item.review_count, 'review')})</span>
              <span className="sr-only">Average rating {formatRating(item.avg_rating)} out of 5 at this stall.</span>
            </>
          ) : (
            <span className="text-muted">No reviews yet</span>
          )}
        </div>
        {item.description && <p className="mt-1.5 line-clamp-2 text-sm text-muted">{item.description}</p>}
        <div className="mt-3">
          <AddToPlanButton menuItemId={item.menu_item_id} itemName={item.item_name} available={available} small />
        </div>
      </div>
    </article>
  );
}

/**
 * The stall page as a stall front (Update 3): the awning header, a row of
 * quick facts, the Signature bite, then the menu board grouped by category,
 * with a sliding category switch when there is more than one.
 */
export default function StallDetail() {
  const { stallId } = useParams();
  const { data, error, loading, reload } = useApi<StallData>(`/stalls/${Number(stallId) || 0}`);
  usePageTitle(data?.stall.stall_name);
  const [category, setCategory] = useState<Category | ''>('');

  if (error)
    return (
      <div className="container-page">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  if (loading && !data) return <PageSkeleton />;
  const { stall, menuItems } = data!;
  const present = CATEGORIES.filter((c) => menuItems.some((i) => i.category === c));
  const shown = present.includes(category as Category) ? category : '';
  const groups = present.filter((c) => !shown || c === shown).map((c) => ({ category: c, items: menuItems.filter((i) => i.category === c) }));
  const signature = signatureBite(menuItems);
  let index = 0;

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: 'Food', to: '/explore' }, { label: stall.market_name, to: `/explore?market=${stall.market_id}` }, { label: stall.stall_name }]} />
      <div className="pt-6">
        <StallFrontHeader
          stall={stall}
          market={stall}
          aside={
            (stall.public_phone || stall.public_email) && (
              <div className="stall-contact">
                <h2 className="text-lg">Contact the stall</h2>
                <ul className="mt-2 space-y-1.5 text-muted">
                  {stall.public_phone && (
                    <li className="flex items-center gap-2">
                      <Phone size={15} aria-hidden="true" /> <span className="tabular">{stall.public_phone}</span>
                    </li>
                  )}
                  {stall.public_email && (
                    <li className="flex items-center gap-2 break-all">
                      <Mail size={15} aria-hidden="true" /> {stall.public_email}
                    </li>
                  )}
                </ul>
                <p className="mt-2 text-xs text-muted">Details provided by the stall owner.</p>
              </div>
            )
          }
        />
      </div>

      {menuItems.length > 0 && <StallFacts stall={stall} items={menuItems} />}
      {signature && <SignatureBite item={signature} />}

      <section className="mt-10" aria-labelledby="menu-title">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <div>
            <h2 id="menu-title" className="text-3xl">
              Menu
            </h2>
            <p className="mt-1 text-sm text-muted">Each item shows this stall’s own price, photos, and reviews of this stall’s version.</p>
          </div>
          {present.length > 1 && (
            <SegmentedControl
              label="Show menu items from"
              name="menu-category"
              value={shown}
              onChange={(v) => setCategory(v as Category | '')}
              options={[
                { value: '', label: 'All', count: menuItems.length, ariaLabel: 'All categories' },
                ...present.map((c) => ({ value: c, label: categoryLabel(c), count: menuItems.filter((i) => i.category === c).length })),
              ]}
              className="min-w-0 max-w-full"
            />
          )}
        </div>
        {menuItems.length === 0 ? (
          <div className="mt-5">
            <EmptyState title="No menu items yet" />
          </div>
        ) : (
          // A new category choice deals the rows in again, one after another.
          <div key={shown} className="menu-board">
            {groups.map((g) => (
              <section key={g.category} className="menu-group" aria-labelledby={`menu-${g.category.replace(' ', '-')}`}>
                <h3 id={`menu-${g.category.replace(' ', '-')}`} className="menu-group-title">
                  {categoryLabel(g.category)}
                  <span className="menu-group-count">{g.items.length}</span>
                </h3>
                <ul className="menu-list cascade">
                  {g.items.map((mi) => (
                    <li key={mi.menu_item_id} style={{ '--i': index++ } as CSSProperties}>
                      <MenuRow item={mi} signature={mi.menu_item_id === signature?.menu_item_id} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
