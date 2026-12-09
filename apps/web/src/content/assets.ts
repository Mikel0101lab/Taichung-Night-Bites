/**
 * Asset manifest — keyed by entity type and stable database id.
 * The schema has no photo columns, so images live here instead.
 *
 * Today every entry uses an ORIGINAL code-generated illustration
 * (components/Art.tsx). To add a licensed photo:
 *   1. Put an optimized file in apps/web/public/images/ (e.g. 1600px webp).
 *   2. Fill in `photo`, `width`, `height`, `credit`, `license`, `sourceUrl`.
 *   3. Set `illustrative: true` if the photo is generic (not this exact stall).
 * Records without an entry (e.g. created later by an admin) automatically
 * fall back to the generated illustration.
 * The same table is documented in docs/DESIGN.md.
 */
export interface AssetEntry {
  photo?: string;
  width?: number;
  height?: number;
  alt: string;
  credit: string;
  license: string;
  sourceUrl?: string;
  /** True when the image is generic and does not show this exact stall/dish listing. */
  illustrative: boolean;
}

const ILLUSTRATION = {
  credit: 'Original illustration generated in code for this project',
  license: 'Project-owned (same license as the repository)',
  illustrative: true,
};

export const heroAsset: AssetEntry = {
  ...ILLUSTRATION,
  alt: 'Illustrated night-market street with red lanterns and food stalls',
};

export const marketAssets: Record<number, AssetEntry> = {
  1: { ...ILLUSTRATION, alt: 'Illustrated evening street scene used for Tunghai Night Market' },
  2: { ...ILLUSTRATION, alt: 'Illustrated busy neon street scene used for Fengjia Night Market' },
  3: { ...ILLUSTRATION, alt: 'Illustrated street scene used for Yizhong Street Night Market' },
};

/** Dish photos: none yet. Every dish uses a generated plate illustration. */
export const dishAssets: Record<number, AssetEntry> = {};

export function dishAsset(dishId: number, dishName: string): AssetEntry {
  return dishAssets[dishId] ?? { ...ILLUSTRATION, alt: `Illustration representing ${dishName}` };
}
