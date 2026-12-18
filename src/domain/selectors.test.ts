import { describe, expect, it } from 'vitest';
import { parseHash, href } from '../router';
import { NOW } from '../test/fixtures';
import { isDecided } from './dates';
import { createDemoState } from './seed';
import { ALL, NO_REQUEST_FILTERS, logRows, openRequestCount, queueRows, requestLog, tierSummary } from './selectors';

const state = createDemoState(NOW);
const okarra = state.evaluators.find((e) => e.applicantType === 'Individual')!;

describe('Request queue (REQUIREMENTS 4.2)', () => {
  it('lists all 10 requests, undecided first, oldest first within each group', () => {
    const rows = queueRows(state, NO_REQUEST_FILTERS);
    expect(rows).toHaveLength(10);
    const firstDecided = rows.findIndex(isDecided);
    expect(rows.slice(firstDecided).every(isDecided)).toBe(true);
    const open = rows.slice(0, firstDecided);
    expect(open.map((r) => r.openedAt)).toEqual([...open.map((r) => r.openedAt)].sort());
    expect(open[0].openedAt).toBe(
      state.requests.filter((r) => !isDecided(r)).map((r) => r.openedAt).sort()[0],
    );
  });

  it('filters by status, team and evaluator, alone and together', () => {
    const byStatus = queueRows(state, { ...NO_REQUEST_FILTERS, status: 'Open' });
    expect(byStatus.length).toBeGreaterThan(0);
    expect(byStatus.every((r) => r.status === 'Open')).toBe(true);

    const byTeam = queueRows(state, { ...NO_REQUEST_FILTERS, team: 'Security' });
    expect(byTeam.every((r) => r.decidingTeam === 'Security')).toBe(true);

    const byEvaluator = queueRows(state, { ...NO_REQUEST_FILTERS, evaluatorId: okarra.id });
    expect(byEvaluator.every((r) => r.evaluatorId === okarra.id)).toBe(true);

    const together = queueRows(state, { status: 'Open', team: 'Research', evaluatorId: okarra.id });
    expect(together).toEqual(
      state.requests.filter((r) => r.status === 'Open' && r.decidingTeam === 'Research' && r.evaluatorId === okarra.id),
    );
    expect(queueRows(state, { status: 'Denied', team: 'Policy', evaluatorId: ALL })).toEqual([]);
  });
});

describe('Decision log (REQUIREMENTS 4.4)', () => {
  it('lists all entries newest first', () => {
    const rows = logRows(state, { evaluatorId: ALL, kind: ALL });
    expect(rows).toHaveLength(state.log.length);
    expect(rows.map((r) => r.timestamp)).toEqual([...state.log.map((l) => l.timestamp)].sort().reverse());
  });

  it('filters by evaluator and kind', () => {
    const rows = logRows(state, { evaluatorId: okarra.id, kind: 'Stage change' });
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.evaluatorId === okarra.id && r.kind === 'Stage change')).toBe(true);
  });

  it("gives one request's history", () => {
    const req = state.requests.find((r) => r.status === 'Approved with conditions')!;
    expect(requestLog(state, req.id).map((l) => l.kind)).toEqual(['Status change', 'Request created']);
  });
});

describe('Card helpers', () => {
  it('counts undecided requests per evaluator', () => {
    const expected = state.requests.filter((r) => r.evaluatorId === okarra.id && !isDecided(r)).length;
    expect(openRequestCount(state, okarra.id)).toBe(expected);
  });

  it('summarises tiers', () => {
    expect(tierSummary({ tier: null, interimTier: 'Tier 1' })).toBe('Interim Tier 1');
    expect(tierSummary({ tier: 'Tier 1', interimTier: null })).toBe('Tier 1');
    expect(tierSummary({ tier: null, interimTier: null })).toBe('No tier');
  });
});

describe('Hash routes', () => {
  it('round-trips every route', () => {
    for (const route of [
      { name: 'home' },
      { name: 'board' },
      { name: 'queue' },
      { name: 'queue', evaluatorId: 'ev-1' },
      { name: 'request', id: 'req-1' },
      { name: 'newEvaluator' },
      { name: 'evaluator', id: 'ev-1' },
      { name: 'log' },
      { name: 'tiers' },
    ] as const) {
      expect(parseHash(href(route))).toEqual(route.name === 'queue' && !('evaluatorId' in route) ? { name: 'queue', evaluatorId: undefined } : route);
    }
    // The app opens on Home when there is no link or an unknown one.
    expect(parseHash('')).toEqual({ name: 'home' });
    expect(parseHash('#/nonsense')).toEqual({ name: 'home' });
  });
});
