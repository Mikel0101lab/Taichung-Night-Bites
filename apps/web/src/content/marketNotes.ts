/**
 * Verification status of each market's stored facts (address, hours,
 * transport, payment). Kept outside the database because the slides'
 * schema has no column for it. See docs/SOURCES.md.
 *
 * While `verified` is false, the UI labels hours as "unverified" and
 * never shows an "Open now" claim.
 */
export interface MarketNote {
  verified: boolean;
  checked: string | null; // ISO date the facts were last checked
  localName?: string; // Traditional Chinese name, shown as a secondary label
}

export const marketNotes: Record<number, MarketNote> = {
  1: { verified: false, checked: null, localName: '東海夜市' },
  2: { verified: false, checked: null, localName: '逢甲夜市' },
  3: { verified: false, checked: null, localName: '一中街夜市' },
};

export const noteFor = (marketId: number): MarketNote => marketNotes[marketId] ?? { verified: false, checked: null };
