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
export function formatDate(utc: string): string {
  const d = new Date(utc.replace(' ', 'T') + 'Z');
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
