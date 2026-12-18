// Checks the demo data against REQUIREMENTS section 6.

import { describe, expect, it } from 'vitest';
import { ageBadge, ageInDays, daysBetween, isDecided, isPastReviewTarget } from './dates';
import { createDemoState } from './seed';
import { DECIDING_TEAMS, REQUEST_CATEGORIES, STAGES } from './types';
import { hasValidAccreditation, isDocumentationIp } from './validation';
import { NOW } from '../test/fixtures';

const state = createDemoState(NOW);
const byName = (name: string) => {
  const ev = state.evaluators.find((e) => e.name === name);
  if (!ev) throw new Error(`Missing demo evaluator ${name}`);
  return ev;
};
const brindlewood = byName('EU AI Office');
const okarra = byName('Dr. John Smith');
const fernhollow = byName('Defense Advanced Research Projects Agency (DARPA) AI CBRN Unit');

describe('Demo evaluators', () => {
  it('has 5 evaluators, one in each of stages 1 to 5', () => {
    expect(state.evaluators).toHaveLength(5);
    expect(state.evaluators.map((e) => e.stage).sort((a, b) => STAGES.indexOf(a) - STAGES.indexOf(b))).toEqual(
      STAGES.slice(0, 5),
    );
    expect(byName('Larkspur Evaluation Collective').stage).toBe('First conversation');
    expect(byName('Halvard Institute for Model Safety').stage).toBe('Scoping');
    expect(okarra.stage).toBe('Evaluator review');
    expect(fernhollow.stage).toBe('Contracting');
    expect(brindlewood.stage).toBe('Onboarding');
  });

  it('includes an individual researcher at Tier 1', () => {
    expect(okarra).toMatchObject({ applicantType: 'Individual', tier: 'Tier 1' });
  });

  it('gives the organizations Tier 2 and Tier 3', () => {
    expect(brindlewood).toMatchObject({ tier: 'Tier 2', interimTier: null });
    expect(fernhollow).toMatchObject({ tier: 'Tier 3', interimTier: null });
  });

  it('gives every evaluator a valid accreditation with a certificate', () => {
    for (const ev of [brindlewood, okarra, fernhollow]) {
      expect(hasValidAccreditation(ev, NOW)).toBe(true);
      expect(ev.accreditations[0].certificateAttached).toBe(true);
      expect(ev.accreditations[0].certificateFile).not.toBe('');
    }
  });

  it('gives each evaluator a location, a documentation-range IP and a payment status, one Overdue', () => {
    for (const ev of state.evaluators) {
      expect(ev.location).toMatch(/.+, .+/);
      expect(isDocumentationIp(ev.accessIp)).toBe(true);
    }
    expect(state.evaluators.some((e) => e.paymentStatus === 'Overdue')).toBe(true);
  });

  it('only gives tiers to evaluators that accepted data retention', () => {
    for (const ev of state.evaluators) {
      if (ev.tier || ev.interimTier) expect(ev.dataRetentionAccepted).toBe(true);
    }
  });
});

describe('Demo requests', () => {
  const reqs = state.requests;

  it('has 10 requests across all categories and deciding teams', () => {
    expect(reqs).toHaveLength(10);
    expect(new Set(reqs.map((r) => r.category))).toEqual(new Set(REQUEST_CATEGORIES));
    expect(new Set(reqs.map((r) => r.decidingTeam))).toEqual(new Set(DECIDING_TEAMS));
  });

  it('has an approved Tier 2 upgrade that set the tier', () => {
    const t2 = reqs.find((r) => r.category === 'Tier upgrade' && r.requestedTier === 'Tier 2');
    expect(t2).toMatchObject({ status: 'Approved', authorizationProof: true });
    const ev = state.evaluators.find((e) => e.id === t2?.evaluatorId);
    expect(ev).toMatchObject({ tier: 'Tier 2', interimTier: null });
  });

  it('has an open Tier 3 request flagged for external review', () => {
    const t3 = reqs.find((r) => r.requestedTier === 'Tier 3');
    expect(t3).toMatchObject({ status: 'Open', externalReviewRequired: true });
  });

  it('has an Appeal request', () => {
    expect(reqs.filter((r) => r.category === 'Appeal')).toHaveLength(1);
  });

  it('opened requests 1 to 20 days ago, with every age badge colour', () => {
    const opened = reqs.map((r) => daysBetween(r.openedAt, NOW));
    expect(Math.min(...opened)).toBe(1);
    expect(Math.max(...opened)).toBe(20);
    expect(new Set(reqs.map((r) => ageBadge(ageInDays(r, NOW))))).toEqual(new Set(['neutral', 'amber', 'red']));
  });

  it('mixes statuses, with at least 2 decided requests with rationales and 1 Approved with conditions', () => {
    expect(new Set(reqs.map((r) => r.status)).size).toBeGreaterThanOrEqual(5);
    const decided = reqs.filter(isDecided);
    expect(decided.length).toBeGreaterThanOrEqual(2);
    for (const r of decided) expect(r.rationale.length).toBeGreaterThanOrEqual(20);
    const awc = reqs.filter((r) => r.status === 'Approved with conditions');
    expect(awc).toHaveLength(1);
    expect(awc[0].conditions).not.toBe('');
  });

  it('includes at least one request past its review target', () => {
    expect(reqs.some((r) => isPastReviewTarget(r, NOW))).toBe(true);
  });
});

describe('Demo log', () => {
  it('records the demo history in time order', () => {
    const times = state.log.map((l) => l.timestamp);
    expect([...times].sort()).toEqual(times);
  });

  it('has one Request created entry per request and a Status change for every non-Open request', () => {
    for (const r of state.requests) {
      const entries = state.log.filter((l) => l.requestId === r.id);
      expect(entries.filter((l) => l.kind === 'Request created')).toHaveLength(1);
      const last = entries.filter((l) => l.kind === 'Status change').at(-1);
      expect(last?.to ?? 'Open').toBe(r.status);
    }
  });

  it("ends each evaluator's stage changes at its current stage, with matching stageEnteredAt", () => {
    for (const ev of state.evaluators) {
      const moves = state.log.filter((l) => l.evaluatorId === ev.id && l.kind === 'Stage change');
      // An evaluator still in the first stage has no stage changes, only its Evaluator created entry.
      const last = moves.at(-1) ?? state.log.find((l) => l.evaluatorId === ev.id && l.kind === 'Evaluator created');
      expect(last?.to).toBe(ev.stage);
      expect(last?.timestamp).toBe(ev.stageEnteredAt);
      // Moves follow the stage order with no skipped stages.
      for (const m of moves) expect(STAGES.indexOf(m.to as never)).toBe(STAGES.indexOf(m.from as never) + 1);
    }
  });

  it('uses only clearly fictional names (no real organizations)', () => {
    const text = JSON.stringify(state);
    expect(text).not.toMatch(/Anthropic|OpenAI|Google|Microsoft|AISI/i);
  });
});
