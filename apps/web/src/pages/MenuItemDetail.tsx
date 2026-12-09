import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router';
import { CheckCircle2, PenLine, Trash2 } from 'lucide-react';
import {
  Breadcrumbs,
  ConfirmDialog,
  DishMedia,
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
import { useApi } from '../lib/useApi';
import { categoryLabel, formatDate, formatNT, formatRating, plural } from '../lib/format';
import type { Category, Ingredient, Review } from '../lib/types';

interface ItemData {
  item: {
    menu_item_id: number;
    price_ntd: number;
    dish_id: number;
    dish_name: string;
    description: string | null;
    category: Category;
    stall_id: number;
    stall_name: string;
    location_note: string | null;
    market_id: number;
    market_name: string;
  };
  ingredients: Ingredient[];
  summary: { avg_rating: number | null; review_count: number };
  distribution: { rating: number; count: number }[];
  myReview: Review | null;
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
  const location = useLocation();
  const [editing, setEditing] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const returnTo = encodeURIComponent(`${location.pathname}#review`);
  const { item, myReview } = data;

  const saved = (message: string) => {
    setEditing(false);
    setSuccess(message);
    onChanged();
  };

  if (!ready) return null;
  if (!user) {
    return (
      <div className="card p-6">
        <h3 className="text-2xl">Tried {item.dish_name} at {item.stall_name}?</h3>
        <p className="mt-2 text-muted">Sign in to rate this stall’s version. Browsing reviews never needs an account.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link to={`/signin?returnTo=${returnTo}`} className="btn btn-primary">
            Sign in to review
          </Link>
          <Link to={`/register?returnTo=${returnTo}`} className="btn btn-secondary">
            Create account
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {success && (
        <div key={success} role="status" className="anim-fade-up mb-4 flex items-center gap-3 rounded-2xl bg-[#e6f2ec] p-4 font-semibold text-jade">
          <span className="anim-pop inline-flex">
            <CheckCircle2 size={24} aria-hidden="true" />
          </span>
          {success}
        </div>
      )}
      {myReview && !editing ? (
        <div className="card p-6">
          <p className="text-sm font-semibold tracking-[0.12em] text-ember uppercase">Your review</p>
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
          title={myReview ? 'Edit your review' : `Rate ${item.dish_name} at ${item.stall_name}`}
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
    if (location.hash === '#review' && detail.data) {
      document.getElementById('review')?.scrollIntoView({ block: 'start' });
    }
  }, [location.hash, detail.data]);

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
          { label: item.market_name, to: `/markets/${item.market_id}` },
          { label: item.stall_name, to: `/stalls/${item.stall_id}` },
          { label: item.dish_name },
        ]}
      />
      <div className="grid gap-8 pt-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-[24px] bg-ink">
            <DishMedia dishId={item.dish_id} dishName={item.dish_name} category={item.category} priority />
          </div>
          <p className="mt-2 text-xs text-muted">Illustration — not a photo of this stall’s food.</p>
        </div>
        <div>
          <span className="chip">{categoryLabel(item.category)}</span>
          <h1 className="mt-3 text-4xl md:text-5xl" tabIndex={-1} data-page-heading>
            {item.dish_name} <span className="text-muted">at</span> {item.stall_name}
          </h1>
          <p className="mt-3 text-muted">
            <Link className="link" to={`/stalls/${item.stall_id}`}>
              {item.stall_name}
            </Link>{' '}
            ·{' '}
            <Link className="link" to={`/markets/${item.market_id}`}>
              {item.market_name}
            </Link>
            {item.location_note ? ` · ${item.location_note}` : ''}
          </p>
          <p className="tabular mt-5 font-display text-5xl">{formatNT(item.price_ntd)}</p>
          <p className="text-sm text-muted">This stall’s price</p>

          <h2 className="mt-6 font-sans text-sm font-bold tracking-[0.12em] uppercase">About the dish</h2>
          <p className="mt-1">{item.description ?? 'No description recorded.'}</p>
          <p className="mt-3 text-sm text-muted">
            Recorded ingredients:{' '}
            {ingredients.length ? ingredients.map((i) => i.ingredient_name).join(', ') : <strong className="text-ink">Ingredients unknown</strong>}. Recipes may vary by
            stall.
          </p>
          <Link to={`/dishes/${item.dish_id}`} className="link mt-4 inline-block">
            Compare {item.dish_name} at other stalls
          </Link>
        </div>
      </div>

      <section className="mt-14 grid gap-8 lg:grid-cols-[1fr_1.15fr] lg:gap-12" aria-labelledby="reviews-title">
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
                  <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-paper-deep" aria-hidden="true">
                    <span className="block h-full rounded-full bg-[#d9822b]" style={{ width: `${(d.count / maxCount) * 100}%` }} />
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
            <div className="rounded-[20px] border border-dashed border-line bg-cream/60 p-8 text-center">
              <p className="font-display text-2xl">No reviews yet</p>
              <p className="mt-1 text-muted">Be the first to rate {item.dish_name} at {item.stall_name}.</p>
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
