/**
 * Market hours status, calculated in Asia/Taipei time.
 *
 * Opening-day rule: `open_days` names the day a session STARTS. If a
 * market opens 16:00 and closes 01:00, the 00:00–01:00 part belongs to
 * the previous day's session. So on a Monday at 00:30 the market is
 * within listed hours only if SUNDAY is an opening day.
 *
 * Missing or unreadable values give "unknown" — we never guess.
 * These are LISTED market hours; individual stalls may differ.
 */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export type HoursState = 'open' | 'closed' | 'unknown';

export function parseOpenDays(openDays: string | null): Set<number> | null {
  if (!openDays) return null;
  const text = openDays.trim();
  if (/^daily$/i.test(text)) return new Set([0, 1, 2, 3, 4, 5, 6]);
  const result = new Set<number>();
  for (const raw of text.split(/[,\s]+/).filter(Boolean)) {
    const idx = DAYS.findIndex((d) => d.toLowerCase() === raw.slice(0, 3).toLowerCase());
    if (idx === -1) return null; // unreadable -> unknown
    result.add(idx);
  }
  return result.size ? result : null;
}

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

/** Weekday (0=Sun) and minutes after midnight in Taipei. */
export function taipeiClock(now: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Taipei',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    weekday: DAYS.indexOf(get('weekday') as (typeof DAYS)[number]),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
  };
}

export function hoursState(
  openTime: string | null,
  closeTime: string | null,
  openDays: string | null,
  now: Date = new Date(),
): HoursState {
  const days = parseOpenDays(openDays);
  if (!openTime || !closeTime || !days) return 'unknown';
  const open = toMinutes(openTime);
  const close = toMinutes(closeTime);
  const { weekday, minutes } = taipeiClock(now);
  const yesterday = (weekday + 6) % 7;

  if (open === close) return days.has(weekday) ? 'open' : 'closed'; // listed as 24 hours
  if (close > open) return days.has(weekday) && minutes >= open && minutes < close ? 'open' : 'closed';
  // Crosses midnight.
  if (days.has(weekday) && minutes >= open) return 'open';
  if (days.has(yesterday) && minutes < close) return 'open';
  return 'closed';
}

export function describeDays(openDays: string | null): string {
  const days = parseOpenDays(openDays);
  if (!days) return 'Opening days unknown';
  if (days.size === 7) return 'Every day';
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => days.has(d)).map((d) => DAYS[d]).join(', ');
}
