import { Link, useParams } from 'react-router';
import { Mail, MapPin, Phone } from 'lucide-react';
import { AddToPlanButton } from '../components/AddToPlan';
import { ListingPhoto } from '../components/Photo';
import { Breadcrumbs, EmptyState, ErrorState, PageSkeleton, RatingSummary } from '../components/ui';
import { useApi } from '../lib/useApi';
import { categoryLabel, formatNT } from '../lib/format';
import type { MenuItemPreview } from '../lib/types';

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
  };
  menuItems: MenuItemPreview[];
}

export default function StallDetail() {
  const { stallId } = useParams();
  const { data, error, loading, reload } = useApi<StallData>(`/stalls/${Number(stallId) || 0}`);
  if (error)
    return (
      <div className="container-page">
        <ErrorState error={error} onRetry={reload} />
      </div>
    );
  if (loading && !data) return <PageSkeleton />;
  const { stall, menuItems } = data!;

  return (
    <div className="container-page">
      <Breadcrumbs items={[{ label: 'Food', to: '/explore' }, { label: stall.market_name, to: `/explore?market=${stall.market_id}` }, { label: stall.stall_name }]} />
      <header className="grid gap-6 pt-8 pb-8 lg:grid-cols-[1fr_320px] lg:items-end">
        <div>
          <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">Stall</p>
          <h1 className="mt-2 text-4xl md:text-5xl" tabIndex={-1} data-page-heading>
            {stall.stall_name}
          </h1>
          <p className="mt-3 flex flex-wrap items-center gap-x-2 text-muted">
            <MapPin size={17} aria-hidden="true" />
            <Link to={`/explore?market=${stall.market_id}`} className="link">
              {stall.market_name}
            </Link>
            {stall.location_note && <span>· {stall.location_note}</span>}
          </p>
          {stall.description && <p className="mt-4 max-w-2xl text-lg text-muted">{stall.description}</p>}
        </div>
        {(stall.public_phone || stall.public_email) && (
          <div className="card p-5 text-[0.95rem]">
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
        )}
      </header>

      <h2 className="text-3xl">Menu</h2>
      <p className="mt-1 text-sm text-muted">Each item shows this stall’s own price, photos, and reviews of this stall’s version.</p>
      {menuItems.length === 0 ? (
        <div className="mt-5">
          <EmptyState title="No menu items yet" />
        </div>
      ) : (
        <ul className="mt-5 grid gap-5 md:grid-cols-2">
          {menuItems.map((mi) => {
            const available = !!mi.is_available;
            return (
              <li key={mi.menu_item_id}>
                <article className="card relative flex h-full gap-4 overflow-hidden p-4 sm:p-5">
                  <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl sm:h-32 sm:w-32">
                    <ListingPhoto coverKey={mi.cover_key} refPhoto={mi.ref_photo} refCredit={mi.ref_credit} alt={mi.cover_alt || mi.item_name} compact />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl">
                        <Link to={`/menu-items/${mi.menu_item_id}`} className="hover:text-accent hover:underline">
                          {mi.item_name}
                        </Link>
                      </h3>
                      <span className="tabular text-xl font-semibold">{formatNT(mi.price_ntd)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <span className="chip">{categoryLabel(mi.category)}</span>
                    </div>
                    {mi.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{mi.description}</p>}
                    <div className="mt-2">
                      <RatingSummary avg={mi.avg_rating} count={mi.review_count} scope="this stall" />
                    </div>
                    <div className="mt-auto pt-3">
                      <AddToPlanButton menuItemId={mi.menu_item_id} itemName={mi.item_name} available={available} small />
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
