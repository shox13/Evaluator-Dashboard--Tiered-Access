import type { Tier } from './domain/types';

/**
 * Request age badge thresholds (REQUIREMENTS 4.2):
 * neutral under AMBER_FROM days, amber from AMBER_FROM to RED_ABOVE days, red over RED_ABOVE days.
 */
export const AGE_BADGE_THRESHOLDS = {
  AMBER_FROM: 5,
  RED_ABOVE: 10,
} as const;

/** Target review time in days for each tier (REQUIREMENTS 3.2). */
export const TIER_REVIEW_DAYS: Record<Tier, number> = {
  'Tier 1': 5,
  'Tier 2': 21,
  'Tier 3': 45,
};

/** Minimum rationale length for a decision or escalation (rule 1). */
export const MIN_RATIONALE_LENGTH = 20;

export const STORAGE_KEY = 'evaluator-program-tracker';
export const SCHEMA_VERSION = 1;
