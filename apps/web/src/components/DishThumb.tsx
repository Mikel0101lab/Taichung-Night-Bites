import { DishArt } from './DishArt';
import { ListingPhoto, type RefLabel } from './Photo';

/**
 * A dish picture for the dish, stall and listing pages and the panels
 * (Update 3): the photo (the stall's own, else the reference photo) with the
 * dish's cartoon as a round sticker in the corner; with no photo, the
 * cartoon on its plate. Size it with the className (width/height or aspect).
 */
export function DishThumb({
  coverKey,
  refPhoto,
  refCredit,
  illustrationKey,
  category,
  alt,
  size = 'thumb',
  sticker = true,
  priority = false,
  compact = true,
  refLabel,
  className = '',
}: {
  coverKey?: string | null;
  refPhoto?: string | null;
  refCredit?: string | null;
  illustrationKey?: string | null;
  category?: string | null;
  alt: string;
  size?: 'thumb' | 'full';
  sticker?: boolean;
  priority?: boolean;
  /** Hide the "Reference photo" badge (small thumbnails), unless refLabel asks for one. */
  compact?: boolean;
  /** "short" puts a small "Ref. photo" tag in the top corner, clear of the sticker (72 px and up). */
  refLabel?: RefLabel;
  className?: string;
}) {
  if (!coverKey && !refPhoto)
    return (
      // An empty alt means the picture is decoration (the name is printed next to it).
      <span className={`dish-thumb dish-thumb-poster ${className}`} role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
        <DishArt illustrationKey={illustrationKey} category={category} eager={priority} />
      </span>
    );
  return (
    <span className={`dish-thumb ${className}`}>
      <span className="dish-thumb-photo">
        <ListingPhoto
          coverKey={coverKey}
          refPhoto={refPhoto}
          refCredit={refCredit}
          alt={alt}
          size={size}
          priority={priority}
          compact={compact}
          refLabel={refLabel}
        />
      </span>
      {sticker && (
        <span className="dish-sticker" aria-hidden="true">
          <DishArt illustrationKey={illustrationKey} category={category} eager={priority} />
        </span>
      )}
    </span>
  );
}

/**
 * The dish page hero (master prompt, Task 2): the same cartoon as the dish's
 * card on Home and Food, large and centred on a warm plate with a soft
 * spotlight. No photo, no "Reference photo" badge and no credit here: the
 * real photos belong to the stall cards under "Where to get it". Used for
 * every dish, so a dish never falls back to a photo in its hero.
 */
export function DishHeroArt({ name, illustrationKey, category, className = '' }: { name: string; illustrationKey?: string | null; category?: string | null; className?: string }) {
  return (
    <div className={`dish-hero-art ${className}`} role="img" aria-label={`Illustration of ${name}`}>
      <DishArt illustrationKey={illustrationKey} category={category} eager />
    </div>
  );
}
