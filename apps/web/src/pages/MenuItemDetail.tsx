import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { CheckCircle2, PenLine, Store, Trash2 } from 'lucide-react';
import { AddToPlanButton } from '../components/AddToPlan';
import { useRequireAuth } from '../components/AuthPrompt';
import { Gallery, type GalleryImage } from '../components/Photo';
import {
  Breadcrumbs,
  ConfirmDialog,
  ErrorState,
  PageSkeleton,
  Pagination,
  RatingSummary,
  StarInput,
  Stars,
  StatusMessage,
  useSubmitGuard,
} from '../components/ui';
import { ApiError, api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { takePendingAction } from '../lib/cart';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatDate, formatNT, formatRating, plural } from '../lib/format';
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

function ReviewForm({
  menuItemId,
  existing,
  onSaved,
  title,
}: {
  menuItemId: number;
  existing: Review | null;
  onSaved: (message: string) => void;
  title: string;
}) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const guard = useSubmitGuard();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!rating) {
      setRatingError('Choose 1 to 5 stars.');
      return;
    }
    void guard(async () => {
      setBusy(true);
      setError(null);
      setRatingError(undefined);
      try {
        if (existing) {
          await api(`/reviews/${existing.review_id}`, { method: 'PUT', body: { rating, comment } });
          onSaved('Your review was updated.');
        } else {
          await api(`/menu-items/${menuItemId}/reviews`, { method: 'POST', body: { rating, comment } });
          onSaved('Thanks! Your review was saved.');
        }
      } catch (err) {
        const e = err as ApiError;
        if (e.code === 'duplicate') {
          onSaved('You already reviewed this item — showing your existing review.');
          return;
        }
        setError(e.message);
        if (e.fields?.rating) setRatingError(e.fields.rating[0]);
      } finally {
        setBusy(false);
      }
    });
  };

  const remove = () =>
    guard(async () => {
      if (!existing) return;
      setBusy(true);
      try {
        await api(`/reviews/${existing.review_id}`, { method: 'DELETE' });
        setConfirmDelete(false);
        onSaved('Your review was deleted.');
      } catch (err) {
        setError((err as ApiError).message);
        setConfirmDelete(false);
      } finally {
        setBusy(false);
      }
    });

  return (
    <form onSubmit={submit} className="card p-6" noValidate>
      <h3 className="text-2xl">{title}</h3>
      <div className="mt-4">
        <StarInput value={rating} onChange={setRating} disabled={busy} error={ratingError} />
      </div>
      <div className="mt-4">
        <label htmlFor="comment" className="field-label">
          Comment <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="comment"
          className="input min-h-28"
          maxLength={1000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy}
          placeholder="What stood out? Portion, flavor, wait time…"
        />
        <p className="mt-1 text-right text-xs text-muted tabular">{comment.length}/1000</p>
      </div>
      <StatusMessage kind={error ? 'error' : null}>{error}</StatusMessage>
      <div className="mt-4 flex flex-wrap gap-3">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Saving…' : existing ? 'Save changes' : 'Post review'}
        </button>
        {existing && (
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmDelete(true)} disabled={busy}>
            <Trash2 size={16} aria-hidden="true" /> Delete
          </button>
        )}
      </div>
      <ConfirmDialog open={confirmDelete} onOpenChange={setConfirmDelete} title="Delete your review?" confirmLabel="Delete review" onConfirm={remove} busy={busy}>
        This permanently removes your rating and comment for this menu item.
      </ConfirmDialog>
    </form>
  );
}

function ReviewArea({ data, onChanged }: { data: ItemData; onChanged: () => void }) {
  const { user, ready } = useAuth();
  const requireAuth = useRequireAuth();
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const { item, myReview, isOwnStall } = data;

  const saved = (message: string) => {
    setEditing(false);
    setSuccess(message);
    onChanged();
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
        <div key={success} role="status" className="anim-fade-up mb-4 flex items-center gap-3 rounded-2xl bg-accent-soft p-4 font-semibold text-accent">
          <span className="anim-pop inline-flex">
            <CheckCircle2 size={24} aria-hidden="true" />
          </span>
          {success}
        </div>
      )}
      {myReview && !editing ? (
        <div className="card p-6">
          <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">Your review</p>
          <div className="mt-2 flex items-center gap-2">
            <Stars value={myReview.rating} size={20} />
            <span className="font-semibold">{myReview.rating}/5</span>
          </div>
          {myReview.comment && <p className="mt-2 whitespace-pre-line">{myReview.comment}</p>}
          <button
            className="btn btn-secondary mt-4"
            onClick={() => {
              setSuccess(null);
              setEditing(true);
            }}
          >
            <PenLine size={16} aria-hidden="true" /> Edit your review
          </button>
        </div>
      ) : (
        <ReviewForm
          key={myReview?.review_id ?? 'new'}
          menuItemId={item.menu_item_id}
          existing={myReview}
          onSaved={saved}
          title={myReview ? 'Edit your review' : `Rate ${item.item_name} at ${item.stall_name}`}
        />
      )}
    </div>
  );
}

export default function MenuItemDetail() {
  const { menuItemId } = useParams();
  const id = Number(menuItemId) || 0;
  const { user } = useAuth();
  const detail = useApi<ItemData>(`/menu-items/${id}?u=${user?.user_id ?? 0}`);
  const [page, setPage] = useState(1);
  const reviews = useApi<{ reviews: Review[]; total: number; pageSize: number }>(`/menu-items/${id}/reviews?page=${page}&u=${user?.user_id ?? 0}`);
  const location = useLocation();

  useEffect(() => {
    if (!detail.data) return;
    // Back from signing in to write a review: go straight to the form.
    const resumeReview = !!user && takePendingAction('review', id);
    if (location.hash === '#review' || resumeReview) {
      const el = document.getElementById('review');
      el?.scrollIntoView({ block: 'start' });
      if (resumeReview) window.setTimeout(() => el?.querySelector<HTMLElement>('input[type="radio"]')?.focus(), 80);
    }
  }, [location.hash, detail.data, user, id]);

  if (detail.error) return <div className="container-page"><ErrorState error={detail.error} onRetry={detail.reload} /></div>;
  if (detail.loading && !detail.data) return <PageSkeleton />;
  const data = detail.data!;
  const { item, ingredients, summary, distribution } = data;
  const maxCount = Math.max(1, ...distribution.map((d) => d.count));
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
      <div className="grid gap-8 pt-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12 [&>*]:min-w-0">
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
          <div className="mt-3">
            <RatingSummary avg={summary.avg_rating} count={summary.review_count} />
          </div>
          {summary.review_count > 0 && (
            <ul className="mt-4 space-y-1.5" aria-label="Rating distribution">
              {distribution.map((d) => (
                <li key={d.rating} className="flex items-center gap-3 text-sm">
                  <span className="tabular w-12">{d.rating} star</span>
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                    <span className="block h-full rounded-full bg-star" style={{ width: `${(d.count / maxCount) * 100}%` }} />
                  </span>
                  <span className="tabular w-8 text-right text-muted">{d.count}</span>
                </li>
              ))}
            </ul>
          )}
          <div id="review" className="mt-8 scroll-mt-24">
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
            <div className="rounded-[20px] border border-dashed border-line bg-raised/60 p-8 text-center">
              <p className="text-2xl font-bold">No reviews yet</p>
              <p className="mt-1 text-muted">Be the first to rate {item.item_name} at {item.stall_name}.</p>
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted">{plural(reviews.data.total, 'review')} · newest first</p>
              <ul className="space-y-4">
                {reviews.data.reviews.map((r) => (
                  <li key={r.review_id} className="card p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">
                        {r.nickname}
                        {r.is_mine ? <span className="chip ml-2">You</span> : null}
                      </p>
                      <p className="text-sm text-muted">{formatDate(r.created_at)}</p>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <Stars value={r.rating} />
                      <span className="sr-only">{r.rating} out of 5 stars</span>
                      <span className="tabular text-sm font-semibold" aria-hidden="true">
                        {formatRating(r.rating)}
                      </span>
                    </div>
                    {r.comment ? <p className="mt-2 whitespace-pre-line">{r.comment}</p> : <p className="mt-2 text-sm text-muted italic">Rating only, no comment.</p>}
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
