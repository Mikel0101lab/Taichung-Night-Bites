import { Link, useParams } from 'react-router';
import { MapPin } from 'lucide-react';
import { Breadcrumbs, DishMedia, EmptyState, ErrorState, PageSkeleton, RatingSummary } from '../components/ui';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT } from '../lib/format';
import type { Category } from '../lib/types';

interface StallData {
  stall: { stall_id: number; stall_name: string; location_note: string | null; market_id: number; market_name: string };
  menuItems: {
    menu_item_id: number;
    price_ntd: number;
    dish_id: number;
    dish_name: string;
    description: string | null;
    category: Category;
    avg_rating: number | null;
    review_count: number;
  }[];
}

export default function StallDetail() {
  const { stallId } = useParams();
  const { data, error, loading, reload } = useApi<StallData>(`/stalls/${Number(stallId) || 0}`);
  if (error) return <div className="container-page"><ErrorState error={error} onRetry={reload} /></div>;
  if (loading && !data) return <PageSkeleton />;
  const { stall, menuItems } = data!;

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: 'Markets', to: '/markets' }, { label: stall.market_name, to: `/markets/${stall.market_id}` }, { label: stall.stall_name }]} />
      <header className="pt-8 pb-8">
        <p className="text-sm font-semibold tracking-[0.14em] text-ember uppercase">Stall · demo listing</p>
        <h1 className="mt-2 text-4xl md:text-5xl" tabIndex={-1} data-page-heading>
          {stall.stall_name}
        </h1>
        <p className="mt-3 flex flex-wrap items-center gap-x-2 text-muted">
          <MapPin size={17} aria-hidden="true" />
          <Link to={`/markets/${stall.market_id}`} className="link">
            {stall.market_name}
          </Link>
          {stall.location_note && <span>· {stall.location_note}</span>}
        </p>
      </header>

      <h2 className="text-3xl">Menu</h2>
      <p className="mt-1 text-sm text-muted">Each item shows this stall’s own price and reviews of this stall’s version.</p>
      {menuItems.length === 0 ? (
        <div className="mt-5"><EmptyState title="No menu items yet" /></div>
      ) : (
        <ul className="mt-5 grid gap-5 md:grid-cols-2">
          {menuItems.map((mi) => (
            <li key={mi.menu_item_id}>
              <article className="card card-interactive relative flex gap-4 overflow-hidden p-4 sm:p-5">
                <div className="card-media h-28 w-28 shrink-0 overflow-hidden rounded-2xl sm:h-32 sm:w-32">
                  <DishMedia dishId={mi.dish_id} dishName={mi.dish_name} category={mi.category} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-2xl">
                      <Link to={`/menu-items/${mi.menu_item_id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
                        {mi.dish_name}
                      </Link>
                    </h3>
                    <span className="tabular text-xl font-semibold">{formatNT(mi.price_ntd)}</span>
                  </div>
                  <span className="chip mt-1 self-start">{categoryLabel(mi.category)}</span>
                  <p className="mt-2 line-clamp-2 text-sm text-muted">
                    <span className="sr-only">About the dish: </span>
                    {mi.description}
                  </p>
                  <div className="mt-auto pt-2">
                    <RatingSummary avg={mi.avg_rating} count={mi.review_count} scope="this stall" />
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
