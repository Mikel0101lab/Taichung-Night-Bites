import { useCallback, useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Camera, ChevronLeft, ChevronRight, Expand, X } from 'lucide-react';
import { mediaUrl } from '../content/assets';

/**
 * Real listing photos (uploaded by stall owners) or an honest placeholder.
 * No illustration or stock image ever stands in for a real dish here.
 */
export function PhotoComingSoon({ compact = false, label = 'Photo coming soon' }: { compact?: boolean; label?: string }) {
  return (
    <div className="photo-placeholder" role="img" aria-label={label}>
      <Camera size={compact ? 20 : 28} aria-hidden="true" />
      {!compact && <span>{label}</span>}
    </div>
  );
}

export function ListingPhoto({
  coverKey,
  alt,
  size = 'thumb',
  priority = false,
  compact = false,
  className = '',
}: {
  coverKey: string | null | undefined;
  alt: string;
  size?: 'thumb' | 'full';
  priority?: boolean;
  compact?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [coverKey]);
  if (!coverKey || failed) return <PhotoComingSoon compact={compact} />;
  return (
    <img
      src={mediaUrl(coverKey, size)}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}

export interface GalleryImage {
  image_id: number;
  storage_key: string;
  alt_text: string | null;
  width: number;
  height: number;
}

/** Cover + thumbnails, opening a keyboard-accessible lightbox. */
export function Gallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const count = images.length;
  const go = useCallback((delta: number) => setIndex((i) => (i + delta + count) % count), [count]);
  useEffect(() => setIndex(0), [images]);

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
          src={mediaUrl(current.storage_key)}
          alt={altFor(current, index)}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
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
