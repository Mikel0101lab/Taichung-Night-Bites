/**
 * Asset manifest for fixed site images (docs/DESIGN.md and docs/SOURCES.md
 * carry the same table).
 *
 * Market photos: supplied by the project owner in the upgrade brief
 * (Taichung_Night_Bites_Upgrade_Prompt, images 3–5). No licence is asserted
 * here; the owner is responsible for the right to publish them. Files are
 * re-encoded to WebP at their original size (never upscaled).
 *
 * Dish imagery has two separate sources and they are never mixed:
 *  - Home page only: original cartoon illustrations (components/DishArt.tsx),
 *    clearly decorative.
 *  - Everywhere else: real photos uploaded by stall owners (served by
 *    /api/media/...) or a "Photo coming soon" placeholder. No stock or
 *    generated image ever stands in for a real listing.
 */
export interface PhotoAsset {
  src: string;
  width: number;
  height: number;
  alt: string;
  credit: string;
}

const SUPPLIED = 'Photo supplied by the site owner';

export const marketPhotos: Record<number, PhotoAsset> = {
  1: {
    src: '/images/markets/tunghai.webp',
    width: 676,
    height: 507,
    alt: 'A narrow evening lane at Tunghai Night Market lined with lit food-stall signs and people walking between the stalls',
    credit: SUPPLIED,
  },
  2: {
    src: '/images/markets/fengjia.webp',
    width: 547,
    height: 365,
    alt: 'Crowds under the illuminated Fengjia Night Market entrance arch, with neon shop signs on both sides of the street',
    credit: SUPPLIED,
  },
  3: {
    src: '/images/markets/yizhong.webp',
    width: 1024,
    height: 683,
    alt: 'Yizhong Street at night with a bright drink shop, yellow awnings, and snack stalls along the road',
    credit: SUPPLIED,
  },
};

/** The home hero uses the Fengjia photo (the widest street scene). */
export const heroPhoto: PhotoAsset = marketPhotos[2];

export function marketPhoto(marketId: number): PhotoAsset | null {
  return marketPhotos[marketId] ?? null;
}

/** URL for an uploaded listing photo. The server checks visibility. */
export function mediaUrl(key: string, size: 'full' | 'thumb' = 'full') {
  return `/api/media/${key}${size === 'thumb' ? '?size=thumb' : ''}`;
}
