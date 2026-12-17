import { AGE_BADGE_THRESHOLDS, TIER_REVIEW_DAYS } from '../config';
import { DECIDED_STATUSES, type AccessRequest, type Evaluator, type Tier } from './types';

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** Parses an ISO datetime, or a date-only string (YYYY-MM-DD) as local midnight. */
export function parseDate(value: string | Date): Date {
  if (value instanceof Date) return value;
  const m = DATE_ONLY.exec(value);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(value);
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Whole calendar days from `from` to `to` in local time (negative if `to` is earlier). */
export function daysBetween(from: string | Date, to: string | Date): number {
  const a = startOfLocalDay(parseDate(from));
  const b = startOfLocalDay(parseDate(to));
  // Round to absorb the hour lost or gained on daylight-saving days.
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

/** Same local time of day, `days` calendar days later (or earlier if negative). */
export function addDays(date: string | Date, days: number): Date {
  const d = new Date(parseDate(date).getTime());
  d.setDate(d.getDate() + days);
  return d;
}

/** YYYY-MM-DD in local time. */
export function toDateOnly(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDecided(request: Pick<AccessRequest, 'status'>): boolean {
  return DECIDED_STATUSES.includes(request.status);
}

/** Rule 4: days from openedAt to decidedAt, or to today if undecided. */
export function ageInDays(request: Pick<AccessRequest, 'openedAt' | 'decidedAt'>, now: Date): number {
  return daysBetween(request.openedAt, request.decidedAt ?? now);
}

/** Rule 5: days from stageEnteredAt to today. */
export function daysInStage(evaluator: Pick<Evaluator, 'stageEnteredAt'>, now: Date): number {
  return daysBetween(evaluator.stageEnteredAt, now);
}

export type AgeBadge = 'neutral' | 'amber' | 'red';

/** Neutral under 5 days, amber at 5 to 10 days, red over 10 days (thresholds in config.ts). */
export function ageBadge(ageDays: number): AgeBadge {
  if (ageDays > AGE_BADGE_THRESHOLDS.RED_ABOVE) return 'red';
  if (ageDays >= AGE_BADGE_THRESHOLDS.AMBER_FROM) return 'amber';
  return 'neutral';
}

/**
 * The tier whose target review time applies to a request: the requested tier for a
 * Tier upgrade; otherwise the evaluator's current tier, then interim tier, then Tier 1.
 */
export function reviewTierFor(
  request: Pick<AccessRequest, 'category' | 'requestedTier'>,
  evaluator: Pick<Evaluator, 'tier' | 'interimTier'>,
): Tier {
  if (request.category === 'Tier upgrade' && request.requestedTier) return request.requestedTier;
  return evaluator.tier ?? evaluator.interimTier ?? 'Tier 1';
}

/** openedAt plus the tier's target review time. */
export function computeReviewDueAt(openedAt: string, tier: Tier): string {
  return addDays(openedAt, TIER_REVIEW_DAYS[tier]).toISOString();
}

/** Rule 13: an undecided request whose review target date has passed. */
export function isPastReviewTarget(
  request: Pick<AccessRequest, 'status' | 'reviewDueAt'>,
  now: Date,
): boolean {
  return !isDecided(request) && daysBetween(request.reviewDueAt, now) > 0;
}
