import { describe, expect, it } from 'vitest';
import { formatDate, monthYear, parseUtc, relativeDate } from './format';

describe('API times (stored in UTC)', () => {
  it('reads "YYYY-MM-DD HH:MM:SS" as UTC, and full ISO times as given', () => {
    expect(parseUtc('2026-11-15 12:26:00').toISOString()).toBe('2026-11-15T12:26:00.000Z');
    expect(parseUtc('2026-11-15T12:26:00.000Z').toISOString()).toBe('2026-11-15T12:26:00.000Z');
    expect(parseUtc('2026-11-15T20:26:00+08:00').toISOString()).toBe('2026-11-15T12:26:00.000Z');
  });

  it('shows dates in Taipei time', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan in Taipei (UTC+8).
    expect(formatDate('2026-12-31 20:00:00')).toBe('Jan 1, 2027');
    expect(monthYear('2026-12-31 20:00:00')).toBe('Jan 2027');
    expect(formatDate('not a date')).toBe('not a date');
  });

  it('says how long ago, then falls back to the full date', () => {
    const now = Date.parse('2026-12-12T12:00:00Z');
    expect(relativeDate('2026-12-12 09:00:00', now)).toBe('today');
    expect(relativeDate('2026-12-11 09:00:00', now)).toBe('yesterday');
    expect(relativeDate('2026-12-08 12:00:00', now)).toBe('4 days ago');
    expect(relativeDate('2026-11-28 12:00:00', now)).toBe('2 weeks ago');
    expect(relativeDate('2026-09-01 12:00:00', now)).toBe('3 months ago');
    expect(relativeDate('2025-06-01 12:00:00', now)).toBe('Jun 1, 2025');
    // A server clock a little ahead still reads "today"; a day ahead shows the date.
    expect(relativeDate('2026-12-12 12:30:00', now)).toBe('today');
    expect(relativeDate('2026-12-13 12:00:00', now)).toBe('Dec 13, 2026');
  });
});
