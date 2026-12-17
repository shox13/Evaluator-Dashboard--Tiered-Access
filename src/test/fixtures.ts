// Shared test helpers. All data here is fictional.

import { addAccreditation, createEvaluator, type NewEvaluatorInput } from '../domain/actions';
import { addDays, toDateOnly } from '../domain/dates';
import { emptyState } from '../domain/seed';
import type { ActionResult, AppState } from '../domain/types';

/** A fixed "today" so tests do not depend on the real clock. */
export const NOW = new Date(2026, 11, 17, 12, 0, 0);

export function daysAgo(n: number, base: Date = NOW): Date {
  return addDays(base, -n);
}

export function dateOnly(daysFromNow: number): string {
  return toDateOnly(addDays(NOW, daysFromNow));
}

/** Unwraps a successful result, failing the test with the error otherwise. */
export function must<T>(result: ActionResult<T>): { state: AppState; value: T } {
  if (!result.ok) throw new Error(`Expected success, got: ${result.error}`);
  return { state: result.state, value: result.value };
}

/** Unwraps a failed result, failing the test if it succeeded. */
export function mustFail(result: ActionResult<unknown>): string {
  if (result.ok) throw new Error('Expected the action to be rejected, but it succeeded.');
  return result.error;
}

export const VALID_ACCREDITATION = {
  body: 'Test Accreditation Board',
  certificateNumber: 'TAB-0001',
  certificateFile: 'certificate.pdf',
  issuedAt: dateOnly(-100),
  expiresAt: dateOnly(200),
};

function addEvaluator(
  state: AppState,
  input: Partial<NewEvaluatorInput> & Pick<NewEvaluatorInput, 'name'>,
  accredited: boolean,
): { state: AppState; value: string } {
  let r = must(
    createEvaluator(
      state,
      { applicantType: 'Organization', orgType: 'Nonprofit lab', dataRetentionAccepted: true, ...input },
      daysAgo(30),
    ),
  );
  if (accredited) {
    const id = r.value;
    r = { ...must(addAccreditation(r.state, id, VALID_ACCREDITATION, daysAgo(29))), value: id };
  }
  return r;
}

/**
 * Three evaluators:
 * - org: organization, data retention accepted, valid accreditation, no tier
 * - indiv: individual, data retention accepted, valid accreditation, no tier
 * - bare: organization, no data retention, no accreditation
 */
export function fixture() {
  let r = addEvaluator(emptyState(), { name: 'Org Evaluator' }, true);
  const org = r.value;
  r = addEvaluator(r.state, { name: 'Indiv Evaluator', applicantType: 'Individual', orgType: 'Academic group' }, true);
  const indiv = r.value;
  r = addEvaluator(r.state, { name: 'Bare Evaluator', dataRetentionAccepted: false }, false);
  const bare = r.value;
  return { state: r.state, org, indiv, bare };
}

export function evaluatorOf(state: AppState, id: string) {
  const ev = state.evaluators.find((e) => e.id === id);
  if (!ev) throw new Error(`No evaluator ${id}`);
  return ev;
}

export function requestOf(state: AppState, id: string) {
  const req = state.requests.find((r) => r.id === id);
  if (!req) throw new Error(`No request ${id}`);
  return req;
}
