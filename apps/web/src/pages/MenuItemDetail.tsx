import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useParams } from 'react-router';
import { Link } from '../components/AppLink';
import { CheckCircle2, PenLine, Store } from 'lucide-react';
import { AddToPlanButton } from '../components/AddToPlan';
import { useRequireAuth } from '../components/AuthPrompt';
import { Avatar } from '../components/Avatar';
import { AnimatedHeight } from '../components/controls/AnimatedHeight';
import { DishArt } from '../components/DishArt';
import { Gallery, type GalleryImage } from '../components/Photo';
import { REVIEW_MESSAGES, ReviewForm, type ReviewOutcome } from '../components/ReviewForm';
import { Breadcrumbs, ErrorState, PageSkeleton, Pagination, Stars } from '../components/ui';
import { useAuth } from '../lib/auth';
import { takePendingAction } from '../lib/cart';
import { usePageTitle } from '../lib/pageTitle';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatDate, formatNT, formatRating, parseUtc, plural, relativeDate } from '../lib/format';
import type { Category, Ingredient, Review } from '../lib/types';

interface ItemData {
  item: {
    menu_item_id: number;
    price_ntd: number;
    is_available: number;
    item_name: string;
    listing_description: string | null;
    dish_id: number;
    dish_name: string;
    description: string | null;
    category: Category;
    illustration_key: string | null;
    stall_id: number;
    stall_name: string;
    location_note: string | null;
    market_id: number;
    market_name: string;
    ref_photo: string | null;
    ref_alt: string | null;
    ref_width: number | null;
    ref_height: number | null;
    ref_credit: string | null;
    ref_source: string | null;
  };
  ingredients: Ingredient[];
  images: GalleryImage[];
  summary: { avg_rating: number | null; review_count: number };
  distribution: { rating: number; count: number }[];
  myReview: Review | null;
  isOwnStall: boolean;
}

const STAR_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
/** The word for an average: 4.5 and up is Excellent, 3.5 Very good, and so on. */
const verdict = (avg: number) => STAR_WORDS[Math.min(5, Math.max(1, Math.round(avg)))];

/**
 * The rating scoreboard (Update 3): the big average with its word, then one
 * bar per star level that grows in (5 stars first) and glides when a new
 * review changes it. With no reviews: the dish's cartoon and an invitation.
 */
function ScoreBoard({ data }: { data: ItemData }) {
  const { item, summary, distribution } = data;
  if (!summary.review_count || summary.avg_rating == null) {
    return (
      <div className="score-board score-empty">
        <span className="score-empty-art" aria-hidden="true">
          <DishArt illustrationKey={item.illustration_key} category={item.category} />
        </span>
        <div>
          <p className="text-xl font-bold">No reviews yet</p>
          <p className="mt-1 text-sm text-muted">
            Be the first to rate {item.item_name} at {item.stall_name}.
          </p>
        </div>
      </div>
    );
  }
  const avg = summary.avg_rating;
  const total = summary.review_count;
  const rows = [5, 4, 3, 2, 1].map((rating) => ({ rating, count: distribution.find((d) => d.rating === rating)?.count ?? 0 }));
  return (
    <div className="score-board">
      <div className="score-main">
        <span className="score-num tabular" aria-hidden="true">
          {formatRating(avg)}
        </span>
        <span className="grid gap-1" aria-hidden="true">
          <Stars value={avg} size={20} />
          <span className="score-verdict">{verdict(avg)}</span>
          <span className="text-sm text-muted">from {plural(total, 'review')}</span>
        </span>
        <span className="sr-only">
          Average rating {formatRating(avg)} out of 5 ({verdict(avg).toLowerCase()}) from {plural(total, 'review')}.
        </span>
      </div>
      <ul className="score-bars" aria-label="Rating distribution">
        {rows.map((d, i) => (
          <li key={d.rating}>
            <span className="tabular w-12 shrink-0">{d.rating} star</span>
            <span className="score-track" aria-hidden="true">
              <span className="score-fill anim-grow-x" style={{ width: `${(d.count / total) * 100}%`, animationDelay: `${i * 70}ms` }} />
            </span>
            <span className="tabular w-8 shrink-0 text-right text-muted">{d.count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Your review of this listing, or the form to write one (Update 3). Your
 * review and its edit form take turns in one box that eases to the new
 * height, so the page never jumps. A saved review shows at once, before the
 * page's data reloads. A link to #review opens the editor straight away.
 */
function ReviewArea({ data, onChanged }: { data: ItemData; onChanged: () => void }) {
  const { user, ready } = useAuth();
  const requireAuth = useRequireAuth();
  const { item, isOwnStall } = data;
  const [editing, setEditing] = useState(() => window.location.hash === '#review');
  const [opened, setOpened] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  // The review you just saved (or null once deleted) until the page data catches up.
  const [local, setLocal] = useState<Review | null | undefined>(undefined);
  useEffect(() => setLocal(undefined), [data.myReview]);
  const myReview = local === undefined ? data.myReview : local;

  const focusAfter = useRef<'banner' | 'edit' | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusAfter.current === 'edit') editButton.current?.focus({ preventScroll: true });
    if (focusAfter.current === 'edit') focusAfter.current = null;
  }, [editing]);
  // Runs while the old form is removed, so focus lands here before anything else claims it.
  const bannerRef = (el: HTMLDivElement | null) => {
    if (!el || focusAfter.current !== 'banner') return;
    focusAfter.current = null;
    el.focus({ preventScroll: true });
  };

  const done = (outcome: ReviewOutcome, review: Review | null) => {
    setLocal(outcome === 'deleted' ? null : outcome === 'duplicate' ? undefined : review);
    setEditing(false);
    setOpened(false);
    setSuccess(REVIEW_MESSAGES[outcome]);
    focusAfter.current = 'banner';
    onChanged();
  };
  const startEditing = () => {
    setSuccess(null);
    setOpened(true);
    setEditing(true);
  };
  const cancelEditing = () => {
    focusAfter.current = 'edit';
    setOpened(false);
    setEditing(false);
  };

  if (!ready) return null;
  if (!user) {
    return (
      <div className="card p-6">
        <h3 className="text-2xl">Tried {item.item_name} at {item.stall_name}?</h3>
        <p className="mt-2 text-muted">Share how this stall’s version tasted. Reading reviews never needs an account.</p>
        <button
          type="button"
          className="btn btn-primary mt-4"
          onClick={() => requireAuth('review', { type: 'review', menuItemId: item.menu_item_id })}
        >
          <PenLine size={16} aria-hidden="true" /> Write a review
        </button>
      </div>
    );
  }
  if (isOwnStall) {
    return (
      <div className="card flex gap-3 p-6">
        <Store size={22} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
        <div>
          <h3 className="text-xl">This is your stall</h3>
          <p className="mt-1 text-muted">Owners can’t review their own listings, so ratings stay independent. You can manage this item in the Stall Owner area.</p>
          <Link to="/owner" className="link mt-2 inline-block">
            Open the Stall Owner area
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {success && (
        <div
          key={success}
          ref={bannerRef}
          tabIndex={-1}
          role="status"
          className="anim-fade-up mb-4 flex items-center gap-3 rounded-2xl bg-accent-soft p-4 font-semibold text-accent outline-none"
        >
          <span className="anim-pop inline-flex">
            <CheckCircle2 size={24} aria-hidden="true" />
          </span>
          {success}
        </div>
      )}
      <AnimatedHeight>
        {myReview && !editing ? (
          <div key={`view-${myReview.review_id}`} className="review-swap card p-6">
            <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">Your review</p>
            <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <Stars value={myReview.rating} size={20} />
              <span className="font-semibold">
                {myReview.rating}/5 · {STAR_WORDS[myReview.rating]}
              </span>
              <span className="text-sm text-muted">· {formatDate(myReview.created_at)}</span>
            </div>
            {myReview.comment ? (
              <p className="mt-2 whitespace-pre-line">{myReview.comment}</p>
            ) : (
              <p className="mt-2 text-sm text-muted italic">Rating only, no comment.</p>
            )}
            <button ref={editButton} type="button" className="btn btn-secondary mt-4" onClick={startEditing}>
              <PenLine size={16} aria-hidden="true" /> Edit your review
            </button>
          </div>
        ) : (
          <div key={myReview ? `edit-${myReview.review_id}` : 'new'} className="review-swap card p-6">
            <ReviewForm
              menuItemId={item.menu_item_id}
              existing={myReview}
              onDone={done}
              autoFocus={opened}
              title={myReview ? 'Edit your review' : `Rate ${item.item_name} at ${item.stall_name}`}
              cancel={
                myReview ? (
                  <button type="button" className="btn btn-quiet" onClick={cancelEditing}>
                    Cancel
                  </button>
                ) : null
              }
            />
          </div>
        )}
      </AnimatedHeight>
    </div>
  );
}

export default function MenuItemDetail() {
  const { menuItemId } = useParams();
  const id = Number(menuItemId) || 0;
  const { user } = useAuth();
  const detail = useApi<ItemData>(`/menu-items/${id}?u=${user?.user_id ?? 0}`);
  usePageTitle(detail.data ? `${detail.data.item.item_name} at ${detail.data.item.stall_name}` : null);
  const [page, setPage] = useState(1);
  const reviews = useApi<{ reviews: Review[]; total: number; pageSize: number }>(`/menu-items/${id}/reviews?page=${page}&u=${user?.user_id ?? 0}`);
  const location = useLocation();

  // Before the first paint with content, so the page never shows the top first and then jumps.
  const hasData = !!detail.data;
  useLayoutEffect(() => {
    if (!hasData) return;
    // Back from signing in to write a review: go straight to the form.
    const resumeReview = !!user && takePendingAction('review', id);
    if (location.hash === '#review' || resumeReview) {
      const el = document.getElementById('review');
      el?.scrollIntoView({ block: 'start' });
      if (resumeReview) window.setTimeout(() => el?.querySelector<HTMLElement>('input[type="radio"]')?.focus({ preventScroll: true }), 80);
    }
  }, [location.hash, hasData, user, id]);

  if (detail.error) return <div className="container-page"><ErrorState error={detail.error} onRetry={detail.reload} /></div>;
  if (detail.loading && !detail.data) return <PageSkeleton />;
  const data = detail.data!;
  const { item, ingredients } = data;
  const refresh = () => {
    detail.reload();
    reviews.reload();
  };

  return (
    <div className="container-page">
      <Breadcrumbs
        items={[
          { label: item.market_name, to: `/explore?market=${item.market_id}` },
          { label: item.stall_name, to: `/stalls/${item.stall_id}` },
          { label: item.item_name },
        ]}
      />
      {/* data-plan-source: "Add to plan" tosses this listing's photo into the header basket. */}
      <div className="grid gap-8 pt-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12 [&>*]:min-w-0" data-plan-source>
        <div>
          <Gallery
            images={data.images}
            name={`${item.item_name} at ${item.stall_name}`}
            reference={
              item.ref_photo
                ? {
                    base: item.ref_photo,
                    alt: item.ref_alt ?? item.dish_name,
                    width: item.ref_width ?? 1200,
                    height: item.ref_height ?? 900,
                    credit: item.ref_credit,
                    source: item.ref_source,
                  }
                : null
            }
          />
          {data.images.length > 0 && <p className="mt-2 text-xs text-muted">Photos uploaded by {item.stall_name}.</p>}
        </div>
        <div>
          <span className="chip">{categoryLabel(item.category)}</span>
          <h1 className="mt-3 text-4xl md:text-5xl" tabIndex={-1} data-page-heading>
            {item.item_name} <span className="text-muted">at</span> {item.stall_name}
          </h1>
          <p className="mt-3 text-muted">
            <Link className="link" to={`/stalls/${item.stall_id}`}>
              {item.stall_name}
            </Link>{' '}
            ·{' '}
            <Link className="link" to={`/explore?market=${item.market_id}`}>
              {item.market_name}
            </Link>
            {item.location_note ? ` · ${item.location_note}` : ''}
          </p>
          <p className="tabular mt-5 text-5xl font-bold">{formatNT(item.price_ntd)}</p>
          <p className="text-sm text-muted">This stall’s price</p>
          <div className="mt-5">
            <AddToPlanButton menuItemId={item.menu_item_id} itemName={item.item_name} available={!!item.is_available} />
          </div>

          {item.listing_description && (
            <>
              <h2 className="mt-7 text-sm font-bold tracking-[0.12em] uppercase">From the stall</h2>
              <p className="mt-1">{item.listing_description}</p>
            </>
          )}
          <h2 className="mt-6 text-sm font-bold tracking-[0.12em] uppercase">About the dish</h2>
          <p className="mt-1">{item.description ?? 'No description recorded.'}</p>
          <p className="mt-3 text-sm text-muted">
            Recorded ingredients:{' '}
            {ingredients.length ? ingredients.map((i) => i.ingredient_name).join(', ') : <strong className="text-fg">Ingredients unknown</strong>}. Recipes may vary by
            stall.
          </p>
          <Link to={`/dishes/${item.dish_id}`} className="link mt-4 inline-block">
            Compare {item.dish_name} at other stalls
          </Link>
        </div>
      </div>

      <section className="mt-14 grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12 [&>*]:min-w-0" aria-labelledby="reviews-title">
        <div>
          <h2 id="reviews-title" className="text-3xl">
            Reviews of this stall’s version
          </h2>
          <div className="mt-4">
            <ScoreBoard data={data} />
          </div>
          <div id="review" className="mt-8 scroll-mt-[calc(var(--header-h)+16px)]">
            <ReviewArea data={data} onChanged={refresh} />
          </div>
        </div>

        <div>
          {reviews.error ? (
            <ErrorState error={reviews.error} onRetry={reviews.reload} title="Reviews could not load" />
          ) : !reviews.data ? (
            <p className="text-muted" role="status">
              Loading reviews…
            </p>
          ) : reviews.data.total === 0 ? (
            <div className="review-empty">
              <p className="text-lg font-bold">The review wall is empty</p>
              <p className="mt-1 text-muted">Reviews of {item.item_name} at {item.stall_name} will appear here, newest first.</p>
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">{plural(reviews.data.total, 'review')} · newest first</p>
              {/* A new page of reviews comes in one card after another; your own review is highlighted. */}
              <ul key={page} className="stagger space-y-4">
                {reviews.data.reviews.map((r, i) => (
                  <li key={r.review_id} className={`review-card card p-5 ${r.is_mine ? 'review-mine' : ''}`} style={{ '--i': i } as CSSProperties}>
                    <div className="flex items-start gap-3">
                      <Avatar name={r.nickname ?? '?'} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <p className="font-semibold">
                            {r.nickname}
                            {r.is_mine ? <span className="chip chip-accent ml-2">You</span> : null}
                          </p>
                          <time className="text-sm text-muted" dateTime={parseUtc(r.created_at).toISOString()} title={formatDate(r.created_at)}>
                            {relativeDate(r.created_at)}
                          </time>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Stars value={r.rating} />
                          <span className="sr-only">{r.rating} out of 5 stars</span>
                          <span className="rating-word" data-level={r.rating} aria-hidden="true">
                            {STAR_WORDS[r.rating]}
                          </span>
                        </div>
                        {r.comment ? <p className="mt-2 whitespace-pre-line">{r.comment}</p> : <p className="mt-2 text-sm text-muted italic">Rating only, no comment.</p>}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
              <Pagination page={page} total={reviews.data.total} pageSize={reviews.data.pageSize} onPage={setPage} />
            </>
          )}
        </div>
      </section>
    </div>
  );
}
