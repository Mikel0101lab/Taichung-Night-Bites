/**
 * Public site copy and contact details.
 *
 * The contact details below are FICTIONAL preview values (reserved
 * .example domain, a 0000 number). They are shown as plain text, never as
 * mailto:/tel: links, with a "Preview contact details" note. Set
 * VITE_CONTACT_EMAIL / VITE_CONTACT_PHONE before a public launch to show
 * real, clickable details.
 */
export const BRAND_LINE =
  'Find your next favorite bite in Taichung. Explore the markets, compare menus, and build a snack plan that fits your budget.';

const envEmail = (import.meta.env.VITE_CONTACT_EMAIL as string | undefined)?.trim();
const envPhone = (import.meta.env.VITE_CONTACT_PHONE as string | undefined)?.trim();

export const contact = {
  email: envEmail || 'hello@taichungnightbites.example',
  phone: envPhone || '+886 4 0000 0000',
  isPreview: !envEmail && !envPhone,
};

/**
 * Street-area addresses (official Taichung tourism listings; see
 * docs/SOURCES.md). Used as the footer fallback when the API is
 * unreachable; market pages always read the database.
 */
export const MARKET_ADDRESSES = [
  { market_id: 1, name: 'Tunghai Night Market', address: 'Xinxing Road, Longjing District, Taichung City, Taiwan', address_zh: '臺中市龍井區新興路' },
  { market_id: 2, name: 'Fengjia Night Market', address: 'Wenhua Road, Xitun District, Taichung City, Taiwan', address_zh: '臺中市西屯區文華路' },
  { market_id: 3, name: 'Yizhong Street Night Market', address: 'Yizhong Street, North District, Taichung City, Taiwan', address_zh: '臺中市北區一中街' },
];

/** Google Maps directions to a street address (opens in a new tab). */
export function directionsUrl(address: string) {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;
}

export const ROLE_LABEL = { guest: 'Guest', user: 'User', owner: 'Stall Owner', admin: 'Admin' } as const;
