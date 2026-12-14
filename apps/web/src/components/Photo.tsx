import { useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Camera, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { mediaUrl } from '../content/assets';

/**
 * Listing images resolve in a fixed order:
 *   1. the stall owner's own cover photo (served from /api/media);
 *   2. a curated reference photo of the same canonical dish, labelled
 *      "Reference photo" so it never passes as the stall's own picture;
 *   3. the neutral "Photo coming soon" placeholder (also used if a file fails).
 */
export function PhotoComingSoon({ compact = false, label = 'Photo coming soon' }: { compact?: boolean; label?: string }) {
  return (
    <div className="photo-placeholder" role="img" aria-label={label}>
      <Camera size={compact ? 20 : 28} aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </div>
  );
}

/** Static reference photo shipped with the site (see docs/MEDIA_SOURCES.csv). */
export function refPhotoUrl(base: string, size: 'thumb' | 'full' = 'thumb') {
  return `/images/dishes/${base}-${size === 'full' ? 1200 : 480}.webp`;
}

export const REF_PHOTO_NOTE = 'Reference photo of this dish, not taken at this stall';

/**
 * How a reference photo is marked: "full" is the "Reference photo" badge; "short" is a small
 * "Ref. photo" tag for thumbnails of 72 px and up (screen readers still hear "Reference photo");
 * "none" leaves only the tooltip, for pictures too small for a tag.
 */
export type RefLabel = 'full' | 'short' | 'none';

export function ListingPhoto({
  coverKey,
  refPhoto,
  refCredit,
  alt,
  size = 'thumb',
  priority = false,
  compact = false,
  refLabel = compact ? 'none' : 'full',
  className = '',
}: {
  coverKey: string | null | undefined;
  refPhoto?: string | null;
  /** Creator and licence, e.g. "Photo: Jane Doe, CC BY-SA 4.0". */
  refCredit?: string | null;
  alt: string;
  size?: 'thumb' | 'full';
  priority?: boolean;
  compact?: boolean;
  refLabel?: RefLabel;
  className?: string;
}) {
  const [failed, setFailed] = useState<'none' | 'cover' | 'ref'>('none');
  useEffect(() => setFailed('none'), [coverKey, refPhoto]);
  const imgClass = `photo-img h-full w-full object-cover ${className}`;
  if (coverKey && failed === 'none')
    return (
      <img
        src={mediaUrl(coverKey, size)}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFailed('cover')}
        className={imgClass}
      />
    );
  if (refPhoto && failed !== 'ref')
    return (
      <span className="relative block h-full w-full" title={refCredit ? `${REF_PHOTO_NOTE}. ${refCredit}` : REF_PHOTO_NOTE}>
        <img
          src={refPhotoUrl(refPhoto, size)}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed('ref')}
          className={imgClass}
        />
        {refLabel !== 'none' && (
          // Both wordings are in the page; CSS shows the short one on small pictures (and on phone stall rows).
          <span className={refLabel === 'short' ? 'ref-badge ref-badge-short' : 'ref-badge'}>
            <span className="ref-badge-full">Reference photo</span>
            <span className="ref-badge-abbr" aria-hidden="true">
              Ref. photo
            </span>
          </span>
        )}
      </span>
    );
  return <PhotoComingSoon compact={compact} />;
}

export interface GalleryImage {
  image_id: number;
  storage_key: string;
  alt_text: string | null;
  width: number;
  height: number;
}

/** Cover + thumbnails, opening a keyboard-accessible lightbox. */
export function Gallery({
  images,
  name,
  reference,
}: {
  images: GalleryImage[];
  name: string;
  /** Shown only when the stall has no photos of its own. */
  reference?: { base: string; alt: string; width: number; height: number; credit: string | null; source: string | null } | null;
}) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const count = images.length;
  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count]);
  useEffect(() => setIndex(0), [images]);

  if (!count && reference) {
    return (
      <figure>
        <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-line bg-raised">
          <ListingPhoto coverKey={null} refPhoto={reference.base} refCredit={reference.credit} alt={reference.alt} size="full" priority />
        </div>
        <figcaption className="mt-2 text-xs text-muted">
          Reference photo of this dish. {name.split(' at ').pop()} has not added its own photo yet, so this shows what the dish usually looks like,
          not this stall's serving.
          {reference.credit && (
            <>
              {' '}
              {reference.credit}
              {reference.source && (
                <>
                  {' · '}
                  <a className="link" href={reference.source} target="_blank" rel="noopener noreferrer">
                    Source
                  </a>
                </>
              )}
              .
            </>
          )}
        </figcaption>
      </figure>
    );
  }
  if (!count) {
    return (
      <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] border border-line">
        <PhotoComingSoon label="Photo coming soon — the stall has not uploaded one yet" />
      </div>
    );
  }
  const current = images[Math.min(index, count - 1)];
  const altFor = (img: GalleryImage, i: number) => img.alt_text || `${name}, photo ${i + 1} of ${count}`;

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-[20px] border border-line bg-raised"
        aria-label={`Open photo ${index + 1} of ${count} full size`}
      >
        <img
          key={current.storage_key}
          src={mediaUrl(current.storage_key)}
          alt={altFor(current, index)}
          className="anim-fade h-full w-full object-cover transition-transform duration-(--dur-control) group-hover:scale-[1.02]"
          decoding="async"
        />
        <span className="chip absolute right-3 bottom-3 bg-night/75 text-on-night">
          <Expand size={14} aria-hidden="true" /> {count > 1 ? `${index + 1} / ${count}` : 'View'}
        </span>
      </button>

      {count > 1 && (
        <ul className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Photos">
          {images.map((img, i) => (
            <li key={img.image_id}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${count}`}
                aria-current={i === index ? 'true' : undefined}
                className={`block aspect-square w-full overflow-hidden rounded-xl border-2 transition-colors ${
                  i === index ? 'border-accent' : 'border-transparent hover:border-line-strong'
                }`}
              >
                <img src={mediaUrl(img.storage_key, 'thumb')} alt="" loading="lazy" className="h-full w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog.Root open={open} onOpenChange={setOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay fixed inset-0 z-50 bg-night/90" />
          <Dialog.Content
            className="on-night fixed inset-0 z-50 flex flex-col p-3 text-on-night outline-none sm:p-6"
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') go(1);
              if (e.key === 'ArrowLeft') go(-1);
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="truncate text-base font-semibold">
                {name} <span className="font-normal text-on-night/70">· {index + 1} of {count}</span>
              </Dialog.Title>
              <Dialog.Close className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-on-night/10" aria-label="Close photo viewer">
                <X size={22} />
              </Dialog.Close>
            </div>
            <Dialog.Description className="sr-only">Use the left and right arrow keys to move between photos.</Dialog.Description>
            <div className="relative flex min-h-0 flex-1 items-center justify-center py-3">
              <img
                key={current.storage_key}
                src={mediaUrl(current.storage_key)}
                alt={altFor(current, index)}
                className="anim-fade max-h-full max-w-full rounded-xl object-contain"
              />
              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => go(-1)}
                    className="absolute top-1/2 left-0 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-night/60 hover:bg-night/80"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft size={26} />
                  </button>
                  <button
                    type="button"
                    onClick={() => go(1)}
                    className="absolute top-1/2 right-0 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full bg-night/60 hover:bg-night/80"
                    aria-label="Next photo"
                  >
                    <ChevronRight size={26} />
                  </button>
                </>
              )}
            </div>
            {current.alt_text && <p className="text-center text-sm text-on-night/80">{current.alt_text}</p>}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
