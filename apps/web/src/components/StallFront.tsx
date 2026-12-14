import type { ReactNode } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { Link } from './AppLink';
import { StallBanner } from './StallSign';
import { directionsUrl } from '../content/site';
import type { Market } from '../lib/types';

export interface StallFrontInfo {
  stall_id: number;
  stall_name: string;
  location_note: string | null;
  description: string | null;
  market_id: number;
  market_name: string;
}

/**
 * The stall front (Update 3): the stall's own awning, lanterns and hanging
 * sign across the top, then a signboard card with its name, market, spot and
 * a Directions link. The stall page uses it as its header; owners see the
 * same thing as "Preview your stall" (preview: the name is not the page's
 * main heading there, and links stay out of the tab order).
 */
export function StallFrontHeader({
  stall,
  market,
  aside,
  preview = false,
  signName,
}: {
  stall: StallFrontInfo;
  /** The name the awning colours and sign letters come from, when it should lag behind typing (preview). */
  signName?: string;
  market?: Pick<Market, 'address' | 'address_zh'> | null;
  /** Shown beside the signboard on wide screens (contact details). */
  aside?: ReactNode;
  preview?: boolean;
}) {
  const address = market?.address_zh || market?.address;
  return (
    <header className={`stall-front ${preview ? 'stall-front-preview' : ''}`}>
      <StallBanner stallId={stall.stall_id} name={signName ?? stall.stall_name} className="stall-front-banner" />
      <div className="stall-front-body">
        <div className="stall-front-sign">
          <p className="text-sm font-semibold tracking-[0.12em] text-accent uppercase">
            Stall ·{' '}
            {preview ? (
              stall.market_name
            ) : (
              <Link to={`/explore?market=${stall.market_id}`} className="hover:underline">
                {stall.market_name}
              </Link>
            )}
          </p>
          {preview ? (
            <p className="stall-front-name">{stall.stall_name}</p>
          ) : (
            <h1 className="stall-front-name" tabIndex={-1} data-page-heading>
              {stall.stall_name}
            </h1>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted">
            <MapPin size={17} className="shrink-0 text-accent" aria-hidden="true" />
            <span>{stall.location_note || `Inside ${stall.market_name}`}</span>
            {address && !preview && (
              <a href={directionsUrl(address)} target="_blank" rel="noopener noreferrer" className="link inline-flex items-center gap-1 font-semibold">
                <Navigation size={14} aria-hidden="true" /> Directions
                <span className="sr-only"> to {stall.market_name} (opens Google Maps in a new tab)</span>
              </a>
            )}
          </p>
          {stall.description && <p className="mt-3 max-w-2xl text-[1.05rem] text-muted">{stall.description}</p>}
        </div>
        {aside}
      </div>
    </header>
  );
}
