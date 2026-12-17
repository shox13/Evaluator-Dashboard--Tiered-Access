// One describe block per rule in REQUIREMENTS section 5.

import { describe, expect, it } from 'vitest';
import * as actions from './actions';
import {
  addAccreditation,
  assignTier,
  createRequest,
  launchNewModel,
  moveStage,
  updateEvaluator,
  updateRequest,
  type NewRequestInput,
} from './actions';
import { ageInDays, daysInStage, isPastReviewTarget } from './dates';
import type { AppState } from './types';
import {
  NOW,
  VALID_ACCREDITATION,
  dateOnly,
  daysAgo,
  evaluatorOf,
  fixture,
  must,
  mustFail,
  requestOf,
} from '../test/fixtures';

const RATIONALE = 'Reviewed against the tier policy and approved.'; // >= 20 characters

function openRequest(state: AppState, input: Partial<NewRequestInput> & { evaluatorId: string }, when = daysAgo(3)) {
  return must(
    createRequest(
      state,
      {
        category: 'Information',
        description: 'Question about the evaluation scope.',
        decidingTeam: 'Research',
        owner: 'Test Owner',
        ...input,
      },
      when,
    ),
  );
}

describe('Rule 1: decisions and escalations need a rationale of at least 20 characters', () => {
  const { state, org } = fixture();
  const { state: s, value: req } = openRequest(state, { evaluatorId: org });

  it.each(['Approved', 'Approved with conditions', 'Denied', 'Escalated'] as const)(
    'rejects %s with no rationale and does not save',
    (status) => {
      const error = mustFail(updateRequest(s, req, { status, conditions: 'Some conditions' }, NOW));
      expect(error).toMatch(/rationale of at least 20 characters/);
      expect(requestOf(s, req).status).toBe('Open');
    },
  );

  it('rejects a 19-character rationale and accepts a 20-character one', () => {
    mustFail(updateRequest(s, req, { status: 'Denied', rationale: 'x'.repeat(19) }, NOW));
    const ok = must(updateRequest(s, req, { status: 'Denied', rationale: 'x'.repeat(20) }, NOW));
    expect(requestOf(ok.state, req).status).toBe('Denied');
  });

  it('does not count surrounding whitespace', () => {
    mustFail(updateRequest(s, req, { status: 'Denied', rationale: `   ${'x'.repeat(19)}   ` }, NOW));
  });

  it('does not require a rationale for Open or In review', () => {
    must(updateRequest(s, req, { status: 'In review' }, NOW));
  });
});

describe('Rule 2: Approved with conditions also requires conditions', () => {
  const { state, org } = fixture();
  const { state: s, value: req } = openRequest(state, { evaluatorId: org });

  it('rejects missing or blank conditions', () => {
    for (const conditions of ['', '   ']) {
      const error = mustFail(
        updateRequest(s, req, { status: 'Approved with conditions', rationale: RATIONALE, conditions }, NOW),
      );
      expect(error).toMatch(/Conditions are required/);
    }
  });

  it('accepts it with conditions', () => {
    const r = must(
      updateRequest(s, req, { status: 'Approved with conditions', rationale: RATIONALE, conditions: 'Weekly check-in.' }, NOW),
    );
    expect(requestOf(r.state, req).conditions).toBe('Weekly check-in.');
  });
});

describe('Rule 3: decided statuses fill decidedAt; Open or In review clears it', () => {
  const { state, org } = fixture();
  const { state: s, value: req } = openRequest(state, { evaluatorId: org });

  it('fills decidedAt for Approved, Approved with conditions and Denied', () => {
    for (const status of ['Approved', 'Approved with conditions', 'Denied'] as const) {
      const r = must(updateRequest(s, req, { status, rationale: RATIONALE, conditions: 'c' }, NOW));
      expect(requestOf(r.state, req).decidedAt).toBe(NOW.toISOString());
    }
  });

  it('clears decidedAt when moved back to Open or In review', () => {
    const decided = must(updateRequest(s, req, { status: 'Denied', rationale: RATIONALE }, daysAgo(1))).state;
    for (const status of ['Open', 'In review'] as const) {
      const r = must(updateRequest(decided, req, { status }, NOW));
      expect(requestOf(r.state, req).decidedAt).toBeNull();
    }
  });

  it('does not fill decidedAt for Escalated', () => {
    const r = must(updateRequest(s, req, { status: 'Escalated', rationale: RATIONALE }, NOW));
    expect(requestOf(r.state, req).decidedAt).toBeNull();
  });

  it('keeps the original decidedAt when other fields of a decided request are edited', () => {
    const decided = must(updateRequest(s, req, { status: 'Denied', rationale: RATIONALE }, daysAgo(2))).state;
    const r = must(updateRequest(decided, req, { owner: 'New Owner' }, NOW));
    expect(requestOf(r.state, req).decidedAt).toBe(daysAgo(2).toISOString());
  });
});

describe('Rule 4: age in days runs to decidedAt, or to today if undecided', () => {
  it('counts to today while undecided', () => {
    expect(ageInDays({ openedAt: daysAgo(7).toISOString(), decidedAt: null }, NOW)).toBe(7);
  });

  it('counts to decidedAt once decided', () => {
    const { state, org } = fixture();
    const { state: s, value: req } = openRequest(state, { evaluatorId: org }, daysAgo(12));
    const decided = must(updateRequest(s, req, { status: 'Denied', rationale: RATIONALE }, daysAgo(4))).state;
    expect(ageInDays(requestOf(decided, req), NOW)).toBe(8);
  });

  it('is 0 on the day the request is opened', () => {
    expect(ageInDays({ openedAt: NOW.toISOString(), decidedAt: null }, NOW)).toBe(0);
  });
});

describe('Rule 5: days in stage runs from stageEnteredAt to today', () => {
  it('counts days since the stage was entered, and resets on a stage change', () => {
    const { state, org } = fixture();
    expect(daysInStage(evaluatorOf(state, org), NOW)).toBe(30);
    const moved = must(moveStage(state, org, 'Scoping', daysAgo(2))).state;
    expect(daysInStage(evaluatorOf(moved, org), NOW)).toBe(2);
    const movedToday = must(moveStage(moved, org, 'Evaluator review', NOW)).state;
    expect(daysInStage(evaluatorOf(movedToday, org), NOW)).toBe(0);
  });
});

describe('Rule 6: each stage change, request creation and status change writes one log entry', () => {
  const { state, org } = fixture();

  it('logs a stage change with from and to', () => {
    const r = must(moveStage(state, org, 'Scoping', NOW));
    const added = r.state.log.slice(state.log.length);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ kind: 'Stage change', evaluatorId: org, from: 'First conversation', to: 'Scoping' });
  });

  it('logs request creation', () => {
    const r = openRequest(state, { evaluatorId: org });
    const added = r.state.log.slice(state.log.length);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ kind: 'Request created', requestId: r.value, to: 'Open' });
  });

  it('logs a status change and copies the rationale', () => {
    const { state: s, value: req } = openRequest(state, { evaluatorId: org });
    const r = must(updateRequest(s, req, { status: 'Denied', rationale: RATIONALE }, NOW));
    const added = r.state.log.slice(s.log.length);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ kind: 'Status change', from: 'Open', to: 'Denied', rationale: RATIONALE });
  });

  it('does not log edits that leave the status unchanged', () => {
    const { state: s, value: req } = openRequest(state, { evaluatorId: org });
    const r = must(updateRequest(s, req, { owner: 'Someone Else' }, NOW));
    expect(r.state.log).toHaveLength(s.log.length);
  });

  it('rejects a move to the stage the evaluator is already in', () => {
    mustFail(moveStage(state, org, 'First conversation', NOW));
  });
});

describe('Rule 7: evaluators and log entries cannot be deleted', () => {
  it('offers no delete or remove action', () => {
    const names = Object.keys(actions);
    expect(names.filter((n) => /delete|remove/i.test(n))).toEqual([]);
  });

  it('only ever appends to the log and keeps every evaluator', () => {
    const { state, org } = fixture();
    let s = state;
    const steps = [
      (x: AppState) => must(moveStage(x, org, 'Scoping', NOW)).state,
      (x: AppState) => openRequest(x, { evaluatorId: org }).state,
      (x: AppState) => must(assignTier(x, org, 'Tier 1', NOW)).state,
      (x: AppState) => must(launchNewModel(x, NOW)).state,
    ];
    for (const step of steps) {
      const next = step(s);
      expect(next.log.slice(0, s.log.length)).toEqual(s.log);
      expect(next.evaluators.map((e) => e.id)).toEqual(s.evaluators.map((e) => e.id));
      s = next;
    }
  });
});

describe('Rule 8: no tier without accepted data retention', () => {
  it('rejects assigning a tier and does not save', () => {
    const { state, org } = fixture();
    const noRetention = must(updateEvaluator(state, org, { dataRetentionAccepted: false }, NOW)).state;
    const error = mustFail(assignTier(noRetention, org, 'Tier 1', NOW));
    expect(error).toMatch(/Data retention has not been accepted/);
    expect(evaluatorOf(noRetention, org).tier).toBeNull();
  });

  it('allows the tier once data retention is accepted', () => {
    const { state, org } = fixture();
    const r = must(assignTier(state, org, 'Tier 1', NOW));
    expect(evaluatorOf(r.state, org).tier).toBe('Tier 1');
    expect(r.state.log.at(-1)).toMatchObject({ kind: 'Tier change', from: 'None', to: 'Tier 1' });
  });

  it('does not give an interim tier without data retention', () => {
    const { state, org } = fixture();
    const noRetention = must(updateEvaluator(state, org, { dataRetentionAccepted: false }, NOW)).state;
    const error = mustFail(
      createRequest(
        noRetention,
        {
          evaluatorId: org,
          category: 'Tier upgrade',
          requestedTier: 'Tier 2',
          justification: 'Needs pre-release snapshots.',
          description: 'Upgrade',
          decidingTeam: 'Security',
          owner: 'Owner',
        },
        NOW,
      ),
    );
    expect(error).toMatch(/Data retention/);
  });

  it('does not let data retention be withdrawn while a tier is held', () => {
    const { state, org } = fixture();
    const tiered = must(assignTier(state, org, 'Tier 1', NOW)).state;
    mustFail(updateEvaluator(tiered, org, { dataRetentionAccepted: false }, NOW));
  });
});

describe('Rule 9: individuals can hold Tier 1 only', () => {
  const { state, indiv } = fixture();

  it('allows Tier 1 for an individual', () => {
    must(assignTier(state, indiv, 'Tier 1', NOW));
  });

  it.each(['Tier 2', 'Tier 3'] as const)('rejects assigning %s to an individual', (tier) => {
    expect(mustFail(assignTier(state, indiv, tier, NOW))).toMatch(/Individuals can hold Tier 1 only/);
  });

  it.each(['Tier 2', 'Tier 3'] as const)('rejects a %s upgrade request from an individual', (tier) => {
    const error = mustFail(
      createRequest(
        state,
        {
          evaluatorId: indiv,
          category: 'Tier upgrade',
          requestedTier: tier,
          justification: 'Wants more access.',
          description: 'Upgrade',
          decidingTeam: 'Security',
          owner: 'Owner',
        },
        NOW,
      ),
    );
    expect(error).toMatch(/Individuals can hold Tier 1 only/);
    expect(error).toContain(tier);
  });

  it('rejects changing a Tier 2 organization into an individual', () => {
    const { state: s, org } = fixture();
    const tier2 = must(assignTier(s, org, 'Tier 2', NOW)).state;
    mustFail(updateEvaluator(tier2, org, { applicantType: 'Individual' }, NOW));
  });
});

describe('Rule 10: Tier upgrades need requestedTier and justification, and authorization proof to be approved', () => {
  const { state, org } = fixture();
  const base: NewRequestInput = {
    evaluatorId: org,
    category: 'Tier upgrade',
    requestedTier: 'Tier 2',
    justification: 'Tier 1 blocks the authorized red-team tests.',
    description: 'Upgrade to Tier 2',
    decidingTeam: 'Security',
    owner: 'Owner',
  };

  it('rejects a missing requested tier', () => {
    expect(mustFail(createRequest(state, { ...base, requestedTier: null }, NOW))).toMatch(/requested tier/);
  });

  it('rejects a missing justification', () => {
    expect(mustFail(createRequest(state, { ...base, justification: ' ' }, NOW))).toMatch(/justification/);
  });

  it('cannot be approved until authorizationProof is true', () => {
    const { state: s, value: req } = must(createRequest(state, base, daysAgo(2)));
    const error = mustFail(updateRequest(s, req, { status: 'Approved', rationale: RATIONALE }, NOW));
    expect(error).toMatch(/Authorization proof/);
    must(updateRequest(s, req, { status: 'Approved', rationale: RATIONALE, authorizationProof: true }, NOW));
  });

  it('can still be denied without authorization proof', () => {
    const { state: s, value: req } = must(createRequest(state, base, daysAgo(2)));
    must(updateRequest(s, req, { status: 'Denied', rationale: RATIONALE }, NOW));
  });
});

describe('Rule 11: interim Tier 1 while a Tier 2 or 3 upgrade is open; approval sets the tier', () => {
  const upgrade = (evaluatorId: string, requestedTier: 'Tier 2' | 'Tier 3'): NewRequestInput => ({
    evaluatorId,
    category: 'Tier upgrade',
    requestedTier,
    justification: 'Needs more than the current tier allows.',
    description: `Upgrade to ${requestedTier}`,
    decidingTeam: 'Security',
    owner: 'Owner',
  });

  it.each(['Tier 2', 'Tier 3'] as const)('gives interim Tier 1 when a %s upgrade opens for an untiered evaluator', (tier) => {
    const { state, org } = fixture();
    const r = must(createRequest(state, upgrade(org, tier), NOW));
    expect(evaluatorOf(r.state, org)).toMatchObject({ tier: null, interimTier: 'Tier 1' });
    expect(r.state.log.slice(-2).map((l) => l.kind)).toEqual(['Request created', 'Tier change']);
  });

  it('gives no interim tier to an evaluator that already holds a tier', () => {
    const { state, org } = fixture();
    const tiered = must(assignTier(state, org, 'Tier 1', NOW)).state;
    const r = must(createRequest(tiered, upgrade(org, 'Tier 2'), NOW));
    expect(evaluatorOf(r.state, org)).toMatchObject({ tier: 'Tier 1', interimTier: null });
  });

  it('approval sets the requested tier and clears the interim tier', () => {
    const { state, org } = fixture();
    const { state: s, value: req } = must(createRequest(state, upgrade(org, 'Tier 2'), daysAgo(5)));
    const r = must(updateRequest(s, req, { status: 'Approved', rationale: RATIONALE, authorizationProof: true }, NOW));
    expect(evaluatorOf(r.state, org)).toMatchObject({ tier: 'Tier 2', interimTier: null });
    expect(r.state.log.at(-1)).toMatchObject({ kind: 'Tier change', from: 'None', to: 'Tier 2', requestId: req });
  });

  it('approval with conditions also sets the tier', () => {
    const { state, org } = fixture();
    const { state: s, value: req } = must(createRequest(state, upgrade(org, 'Tier 2'), daysAgo(5)));
    const r = must(
      updateRequest(
        s,
        req,
        { status: 'Approved with conditions', rationale: RATIONALE, conditions: 'Quarterly audit.', authorizationProof: true },
        NOW,
      ),
    );
    expect(evaluatorOf(r.state, org).tier).toBe('Tier 2');
  });

  it('rejects an upgrade to a tier the evaluator already holds', () => {
    const { state, org } = fixture();
    const tier2 = must(assignTier(state, org, 'Tier 2', NOW)).state;
    expect(mustFail(createRequest(tier2, upgrade(org, 'Tier 2'), NOW))).toMatch(/already holds/);
  });
});

describe('Rule 12: Tier 3 requests require external review', () => {
  const { state, org } = fixture();
  const input = (requestedTier: 'Tier 2' | 'Tier 3'): NewRequestInput => ({
    evaluatorId: org,
    category: 'Tier upgrade',
    requestedTier,
    justification: 'Needs more access.',
    description: 'Upgrade',
    decidingTeam: 'Policy',
    owner: 'Owner',
  });

  it('sets externalReviewRequired for Tier 3 only', () => {
    const t3 = must(createRequest(state, input('Tier 3'), NOW));
    expect(requestOf(t3.state, t3.value).externalReviewRequired).toBe(true);
    const t2 = must(createRequest(state, input('Tier 2'), NOW));
    expect(requestOf(t2.state, t2.value).externalReviewRequired).toBe(false);
  });

  it('updates the flag when the requested tier is edited', () => {
    const { state: s, value: req } = must(createRequest(state, input('Tier 2'), NOW));
    const r = must(updateRequest(s, req, { requestedTier: 'Tier 3' }, NOW));
    expect(requestOf(r.state, req).externalReviewRequired).toBe(true);
  });
});

describe('Rule 13: requests past reviewDueAt are flagged', () => {
  it('sets reviewDueAt to openedAt plus the tier target (5, 21 or 45 days)', () => {
    const { state, org } = fixture();
    const opened = daysAgo(50);
    for (const [tier, days] of [['Tier 2', 21], ['Tier 3', 45]] as const) {
      const r = must(
        createRequest(
          state,
          {
            evaluatorId: org,
            category: 'Tier upgrade',
            requestedTier: tier,
            justification: 'j',
            description: 'd',
            decidingTeam: 'Policy',
            owner: 'o',
          },
          opened,
        ),
      );
      expect(requestOf(r.state, r.value).reviewDueAt).toBe(daysAgo(50 - days).toISOString());
    }
  });

  it("uses the evaluator's tier for other requests, falling back to Tier 1", () => {
    const { state, org } = fixture();
    const untiered = openRequest(state, { evaluatorId: org }, daysAgo(10));
    expect(requestOf(untiered.state, untiered.value).reviewDueAt).toBe(daysAgo(5).toISOString());

    const tier2 = must(assignTier(state, org, 'Tier 2', daysAgo(20))).state;
    const r = openRequest(tier2, { evaluatorId: org }, daysAgo(10));
    expect(requestOf(r.state, r.value).reviewDueAt).toBe(addDaysIso(daysAgo(10), 21));
  });

  it('is past target only when undecided and the due date has passed', () => {
    const due = (n: number) => daysAgo(n).toISOString();
    expect(isPastReviewTarget({ status: 'Open', reviewDueAt: due(1) }, NOW)).toBe(true);
    expect(isPastReviewTarget({ status: 'Escalated', reviewDueAt: due(3) }, NOW)).toBe(true);
    expect(isPastReviewTarget({ status: 'Open', reviewDueAt: due(0) }, NOW)).toBe(false);
    expect(isPastReviewTarget({ status: 'Open', reviewDueAt: due(-2) }, NOW)).toBe(false);
    expect(isPastReviewTarget({ status: 'Denied', reviewDueAt: due(10) }, NOW)).toBe(false);
  });
});

function addDaysIso(d: Date, n: number): string {
  const x = new Date(d.getTime());
  x.setDate(x.getDate() + n);
  return x.toISOString();
}

describe('Rule 14: "New model launched" flags every evaluator with a tier', () => {
  it('flags current and interim tier holders only, with one log entry each', () => {
    const { state, org, indiv, bare } = fixture();
    let s = must(assignTier(state, indiv, 'Tier 1', NOW)).state;
    s = must(
      createRequest(
        s,
        {
          evaluatorId: org,
          category: 'Tier upgrade',
          requestedTier: 'Tier 2',
          justification: 'j',
          description: 'd',
          decidingTeam: 'Security',
          owner: 'o',
        },
        NOW,
      ),
    ).state; // org now holds interim Tier 1

    const r = must(launchNewModel(s, NOW));
    expect(r.value).toBe(2);
    expect(evaluatorOf(r.state, indiv).needsModelReReview).toBe(true);
    expect(evaluatorOf(r.state, org).needsModelReReview).toBe(true);
    expect(evaluatorOf(r.state, bare).needsModelReReview).toBe(false);
    const added = r.state.log.slice(s.log.length);
    expect(added.map((l) => l.kind)).toEqual(['Model re-review', 'Model re-review']);
    expect(new Set(added.map((l) => l.evaluatorId))).toEqual(new Set([org, indiv]));
  });

  it('keeps each evaluator at its tier', () => {
    const { state, indiv } = fixture();
    const s = must(assignTier(state, indiv, 'Tier 1', NOW)).state;
    expect(evaluatorOf(must(launchNewModel(s, NOW)).state, indiv).tier).toBe('Tier 1');
  });
});

describe('Rule 15: a valid accreditation is needed before any model access', () => {
  /** An organization with data retention accepted but the given accreditations only. */
  function unaccredited() {
    const { state, bare } = fixture();
    const s = must(updateEvaluator(state, bare, { dataRetentionAccepted: true }, NOW)).state;
    return { state: s, id: bare };
  }

  function modelAccessRequest(state: AppState, evaluatorId: string) {
    return openRequest(state, { evaluatorId, category: 'Model access', description: 'API access' });
  }

  it('blocks a tier, Active access and Model access approval, naming what is missing', () => {
    const { state, id } = unaccredited();
    expect(mustFail(assignTier(state, id, 'Tier 1', NOW))).toMatch(/No accreditation held/);
    expect(mustFail(moveStage(state, id, 'Active access', NOW))).toMatch(/Active access.*No accreditation held/);
    const { state: s, value: req } = modelAccessRequest(state, id);
    expect(mustFail(updateRequest(s, req, { status: 'Approved', rationale: RATIONALE }, NOW))).toMatch(
      /Model access.*No accreditation held/,
    );
  });

  it('blocks the interim tier: a Tier 2 or 3 upgrade request is rejected (PLAN.md decision 3)', () => {
    const { state, id } = unaccredited();
    const error = mustFail(
      createRequest(
        state,
        {
          evaluatorId: id,
          category: 'Tier upgrade',
          requestedTier: 'Tier 2',
          justification: 'j',
          description: 'd',
          decidingTeam: 'Security',
          owner: 'o',
        },
        NOW,
      ),
    );
    expect(error).toMatch(/No accreditation held/);
    expect(state.requests).toHaveLength(0);
  });

  it('still allows other approvals, and moves to other stages', () => {
    const { state, id } = unaccredited();
    must(moveStage(state, id, 'Scoping', NOW));
    const { state: s, value: req } = openRequest(state, { evaluatorId: id, category: 'Information' });
    must(updateRequest(s, req, { status: 'Approved', rationale: RATIONALE }, NOW));
  });

  it('does not count an accreditation with no certificate file', () => {
    const { state, id } = unaccredited();
    const s = must(addAccreditation(state, id, { ...VALID_ACCREDITATION, certificateFile: '' }, NOW)).state;
    expect(mustFail(assignTier(s, id, 'Tier 1', NOW))).toMatch(/missing certificate file/);
  });

  it('does not count an expired accreditation', () => {
    const { state, id } = unaccredited();
    const s = must(
      addAccreditation(state, id, { ...VALID_ACCREDITATION, issuedAt: dateOnly(-400), expiresAt: dateOnly(-1) }, NOW),
    ).state;
    expect(mustFail(assignTier(s, id, 'Tier 1', NOW))).toMatch(/expired on/);
  });

  it('counts an accreditation that expires today or has no expiry date', () => {
    for (const expiresAt of [dateOnly(0), null]) {
      const { state, id } = unaccredited();
      const s = must(addAccreditation(state, id, { ...VALID_ACCREDITATION, expiresAt }, NOW)).state;
      must(assignTier(s, id, 'Tier 1', NOW));
    }
  });

  it('requires body, certificate number and issue date on the record itself', () => {
    const { state, id } = unaccredited();
    mustFail(addAccreditation(state, id, { ...VALID_ACCREDITATION, body: '' }, NOW));
    mustFail(addAccreditation(state, id, { ...VALID_ACCREDITATION, certificateNumber: ' ' }, NOW));
    mustFail(addAccreditation(state, id, { ...VALID_ACCREDITATION, issuedAt: '' }, NOW));
    mustFail(addAccreditation(state, id, { ...VALID_ACCREDITATION, expiresAt: dateOnly(-200) }, NOW));
  });

  it('adding a valid accreditation with a certificate file lifts all three blocks', () => {
    const { state, id } = unaccredited();
    const { state: s, value: req } = modelAccessRequest(state, id);
    const added = must(addAccreditation(s, id, VALID_ACCREDITATION, NOW));
    expect(evaluatorOf(added.state, id).accreditations[0]).toMatchObject({
      certificateFile: 'certificate.pdf',
      certificateAttached: true,
    });
    expect(added.state.log.at(-1)?.kind).toBe('Accreditation added');

    must(assignTier(added.state, id, 'Tier 1', NOW));
    must(moveStage(added.state, id, 'Active access', NOW));
    must(updateRequest(added.state, req, { status: 'Approved', rationale: RATIONALE }, NOW));
  });
});
