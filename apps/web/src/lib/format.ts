const ntd = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 });

/** NT$80 / NT$72.5 — averages keep one decimal, never silently rounded to an integer. */
export function formatNT(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return `NT$${ntd.format(value)}`;
}

export function formatRating(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  return (Math.round(value * 10) / 10).toFixed(1);
}

export function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

/** "1 stall", "2 stalls", or the empty wording for a market with none (Compare). */
export function stallCountLabel(n: number, inMarket: boolean) {
  if (n === 0) return inMarket ? 'No stalls in this market' : 'No stalls';
  return plural(n, 'stall');
}

/** DATETIME values are stored in UTC as "YYYY-MM-DD HH:MM:SS". */
/** A time from the API, stored in UTC ("2026-11-15 12:26:00"), as a Date. Full ISO times work too. */
export function parseUtc(utc: string): Date {
  const iso = utc.trim().replace(' ', 'T');
  return new Date(/(Z|[+-]\d\d:?\d\d)$/i.test(iso) ? iso : `${iso}Z`);
}

export function formatDate(utc: string): string {
  const d = parseUtc(utc);
  if (Number.isNaN(d.getTime())) return utc;
  return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'Asia/Taipei' });
}

export function formatTime(t: string | null): string {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

export const categoryLabel = (c: string) => c.charAt(0).toUpperCase() + c.slice(1);

const RELATIVE = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
/** "today", "yesterday", "3 days ago", "2 weeks ago", "5 months ago"; a year or more (or a future time) as a full date. */
export function relativeDate(utc: string, now = Date.now()): string {
  const diff = now - parseUtc(utc).getTime();
  // Up to an hour "in the future" is just a clock that runs a little ahead: today.
  const days = Math.max(0, Math.floor(diff / 86_400_000));
  if (!Number.isFinite(diff) || diff < -3_600_000 || days >= 365) return formatDate(utc);
  if (days < 7) return RELATIVE.format(-days, 'day');
  if (days < 30) return RELATIVE.format(-Math.floor(days / 7), 'week');
  return RELATIVE.format(-Math.floor(days / 30), 'month');
}

/** "Nov 2026", in Taipei time. */
export function monthYear(utc: string): string {
  const d = parseUtc(utc);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-US', { month: 'short', year: 'numeric', timeZone: 'Asia/Taipei' });
}
