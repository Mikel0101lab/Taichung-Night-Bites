import { describe, expect, it } from 'vitest';
import { describeDays, hoursState, parseOpenDays } from './hours';

// Taipei is UTC+8 with no daylight saving time.
const taipei = (iso: string) => new Date(`${iso}+08:00`);

describe('hoursState (Asia/Taipei)', () => {
  it('handles same-day hours', () => {
    expect(hoursState('15:00:00', '23:30:00', 'Daily', taipei('2026-12-07T15:00:00'))).toBe('open');
    expect(hoursState('15:00:00', '23:30:00', 'Daily', taipei('2026-12-07T23:30:00'))).toBe('closed');
    expect(hoursState('15:00:00', '23:30:00', 'Daily', taipei('2026-12-07T10:00:00'))).toBe('closed');
  });

  it('handles schedules that cross midnight', () => {
    expect(hoursState('16:00:00', '01:00:00', 'Daily', taipei('2026-12-07T00:30:00'))).toBe('open');
    expect(hoursState('16:00:00', '01:00:00', 'Daily', taipei('2026-12-07T01:00:00'))).toBe('closed');
    expect(hoursState('17:00:00', '00:00:00', 'Daily', taipei('2026-12-07T23:59:00'))).toBe('open');
  });

  it('assigns after-midnight time to the previous opening day', () => {
    // 2026-12-07 is a Monday. Market opens Tue–Sun only.
    const days = 'Tue,Wed,Thu,Fri,Sat,Sun';
    expect(hoursState('16:00:00', '01:00:00', days, taipei('2026-12-07T00:30:00'))).toBe('open'); // Sunday's session
    expect(hoursState('16:00:00', '01:00:00', days, taipei('2026-12-07T18:00:00'))).toBe('closed'); // Monday closed
    expect(hoursState('16:00:00', '01:00:00', days, taipei('2026-12-08T00:30:00'))).toBe('closed'); // Monday's (none)
  });

  it('uses Taipei time regardless of the viewer time zone', () => {
    // 10:00 UTC = 18:00 in Taipei.
    expect(hoursState('17:00:00', '23:00:00', 'Daily', new Date('2026-12-07T10:00:00Z'))).toBe('open');
  });

  it('returns unknown for missing or unreadable data', () => {
    expect(hoursState(null, '23:00:00', 'Daily')).toBe('unknown');
    expect(hoursState('17:00:00', '23:00:00', null)).toBe('unknown');
    expect(hoursState('17:00:00', '23:00:00', 'weekends-ish')).toBe('unknown');
  });
});

describe('open days', () => {
  it('parses Daily and day lists', () => {
    expect(parseOpenDays('Daily')?.size).toBe(7);
    expect([...(parseOpenDays('Mon, Wed')?.values() ?? [])]).toEqual([1, 3]);
    expect(describeDays('Sat,Sun')).toBe('Sat, Sun');
    expect(describeDays('Daily')).toBe('Every day');
  });
});
