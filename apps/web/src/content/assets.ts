/**
 * Asset manifest for fixed site images (docs/DESIGN.md, docs/SOURCES.md and
 * docs/MEDIA_SOURCES.csv carry the provenance).
 *
 * Market photos: supplied by the project owner in the upgrade brief
 * (Taichung_Night_Bites_Upgrade_Prompt, images 3–5). No licence is asserted
 * here; the owner is responsible for the right to publish them. Files are
 * re-encoded to WebP at their original size (never upscaled).
 *
 * Illustrations (Update 2): two original flat cartoons drawn as SVG in
 * tools/illustrations/draw.py and rendered to WebP. Decorative only (empty
 * alt): the home hero and the sign-in / sign-up panel.
 *
 * Dish imagery resolves per listing (components/Photo.tsx): the stall
 * owner's own photo, else a curated reference photo of the same dish that is
 * labelled "Reference photo" with its credit, else "Photo coming soon".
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

export interface Illustration {
  src: string;
  srcSet: string;
  width: number;
  height: number;
}

const ILL = '/images/illustrations';

/** Home hero: a 2.2:1 street scene with a calm left side for the heading. */
export const heroIllustration = {
  wide: {
    src: `${ILL}/night-market-hero-1600.webp`,
    srcSet: `${ILL}/night-market-hero-1200.webp 1200w, ${ILL}/night-market-hero-1600.webp 1600w, ${ILL}/night-market-hero-2400.webp 2400w`,
    width: 1600,
    height: 727,
  },
  /** Portrait crop of the same drawing for narrow screens. */
  narrow: {
    srcSet: `${ILL}/night-market-hero-mobile-600.webp 600w, ${ILL}/night-market-hero-mobile-900.webp 900w`,
  },
};

/** Sign-in / sign-up panel: a stall vendor handing over a bubble tea. */
export const reviewPanelIllustration: Illustration = {
  src: `${ILL}/night-market-review-panel-1000.webp`,
  srcSet: `${ILL}/night-market-review-panel-700.webp 700w, ${ILL}/night-market-review-panel-1000.webp 1000w`,
  width: 1000,
  height: 1150,
};

export function marketPhoto(marketId: number): PhotoAsset | null {
  return marketPhotos[marketId] ?? null;
}

/** URL for an uploaded listing photo. The server checks visibility. */
export function mediaUrl(key: string, size: 'full' | 'thumb' = 'full') {
  return `/api/media/${key}${size === 'thumb' ? '?size=thumb' : ''}`;
}
