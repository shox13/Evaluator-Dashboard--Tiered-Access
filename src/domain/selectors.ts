// Read-only views of the state used by the UI.

import { isDecided } from './dates';
import type {
  AccessRequest,
  AppState,
  DecidingTeam,
  Evaluator,
  LogEntry,
  LogKind,
  RequestStatus,
} from './types';

export const ALL = 'All' as const;
type OrAll<T> = T | typeof ALL;

export function evaluatorName(state: AppState, id: string): string {
  return state.evaluators.find((e) => e.id === id)?.name ?? 'Unknown evaluator';
}

/** Requests that are not yet decided (Open, In review or Escalated). */
export function openRequestCount(state: AppState, evaluatorId: string): number {
  return state.requests.filter((r) => r.evaluatorId === evaluatorId && !isDecided(r)).length;
}

export function tierSummary(ev: Pick<Evaluator, 'tier' | 'interimTier'>): string {
  if (ev.tier && ev.interimTier) return `${ev.tier} (interim ${ev.interimTier})`;
  if (ev.tier) return ev.tier;
  if (ev.interimTier) return `Interim ${ev.interimTier}`;
  return 'No tier';
}

export interface RequestFilters {
  status: OrAll<RequestStatus>;
  team: OrAll<DecidingTeam>;
  evaluatorId: OrAll<string>;
}

export const NO_REQUEST_FILTERS: RequestFilters = { status: ALL, team: ALL, evaluatorId: ALL };

/** REQUIREMENTS 4.2: filtered requests, undecided ones first, each group oldest first. */
export function queueRows(state: AppState, filters: RequestFilters): AccessRequest[] {
  return state.requests
    .filter(
      (r) =>
        (filters.status === ALL || r.status === filters.status) &&
        (filters.team === ALL || r.decidingTeam === filters.team) &&
        (filters.evaluatorId === ALL || r.evaluatorId === filters.evaluatorId),
    )
    .sort((a, b) => Number(isDecided(a)) - Number(isDecided(b)) || a.openedAt.localeCompare(b.openedAt));
}

export interface LogFilters {
  evaluatorId: OrAll<string>;
  kind: OrAll<LogKind>;
}

/** Log entries, newest first. */
export function logRows(state: AppState, filters: LogFilters): LogEntry[] {
  return state.log
    .map((entry, index) => ({ entry, index }))
    .filter(
      ({ entry }) =>
        (filters.evaluatorId === ALL || entry.evaluatorId === filters.evaluatorId) &&
        (filters.kind === ALL || entry.kind === filters.kind),
    )
    .sort((a, b) => b.entry.timestamp.localeCompare(a.entry.timestamp) || b.index - a.index)
    .map(({ entry }) => entry);
}

/** One request's log history, newest first. */
export function requestLog(state: AppState, requestId: string): LogEntry[] {
  return logRows(state, { evaluatorId: ALL, kind: ALL }).filter((l) => l.requestId === requestId);
}
