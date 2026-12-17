import { describe, expect, it } from 'vitest';
import { AGE_BADGE_THRESHOLDS } from '../config';
import { addDays, ageBadge, daysBetween, parseDate } from './dates';

describe('daysBetween', () => {
  it('counts calendar days, ignoring the time of day', () => {
    expect(daysBetween(new Date(2026, 0, 1, 23, 59), new Date(2026, 0, 2, 0, 1))).toBe(1);
    expect(daysBetween(new Date(2026, 0, 2, 0, 1), new Date(2026, 0, 2, 23, 59))).toBe(0);
  });

  it('is not thrown off by daylight-saving changes', () => {
    // Spans both the spring and autumn clock changes in most time zones that have them.
    expect(daysBetween(new Date(2026, 0, 1, 12), new Date(2026, 11, 31, 12))).toBe(364);
    expect(daysBetween(new Date(2026, 2, 1), addDays(new Date(2026, 2, 1), 60))).toBe(60);
  });

  it('reads date-only strings as local dates', () => {
    expect(parseDate('2026-03-05').getDate()).toBe(5);
    expect(daysBetween('2026-03-05', new Date(2026, 2, 5, 23))).toBe(0);
  });
});

describe('Age badge (REQUIREMENTS 4.2)', () => {
  it('uses the thresholds from config.ts', () => {
    expect(AGE_BADGE_THRESHOLDS).toEqual({ AMBER_FROM: 5, RED_ABOVE: 10 });
  });

  it.each([
    [0, 'neutral'],
    [4, 'neutral'],
    [5, 'amber'],
    [10, 'amber'],
    [11, 'red'],
    [20, 'red'],
  ] as const)('%i days is %s', (days, badge) => {
    expect(ageBadge(days)).toBe(badge);
  });
});
