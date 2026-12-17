// Persists the whole app state as one JSON object in localStorage (see PLAN.md).

import { SCHEMA_VERSION, STORAGE_KEY } from '../config';
import { toDateOnly } from '../domain/dates';
import { createDemoState } from '../domain/seed';
import type { AppState } from '../domain/types';

/** The subset of the Storage API we use, so tests can pass an in-memory store. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function memoryStore(): KeyValueStore {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

/**
 * The browser's localStorage if it can be used. Some browsers block it (for example for
 * pages opened in certain ways from disk, or in strict privacy modes); then data is kept
 * in memory only and `persistent` is false, so the UI can warn that changes won't be saved.
 */
export function browserStore(): { store: KeyValueStore; persistent: boolean } {
  try {
    const ls = window.localStorage;
    const probe = `${STORAGE_KEY}:probe`;
    ls.setItem(probe, '1');
    ls.removeItem(probe);
    return { store: ls, persistent: true };
  } catch {
    return { store: memoryStore(), persistent: false };
  }
}

function isAppState(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<AppState>;
  return (
    v.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(v.evaluators) &&
    Array.isArray(v.requests) &&
    Array.isArray(v.log)
  );
}

export function saveState(store: KeyValueStore, state: AppState): void {
  store.setItem(STORAGE_KEY, JSON.stringify(state));
}

/** Loads saved data; if it is missing, unreadable or an older version, loads and saves the demo data. */
export function loadState(store: KeyValueStore, now: Date = new Date()): AppState {
  const raw = store.getItem(STORAGE_KEY);
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (isAppState(parsed)) return parsed;
    } catch {
      // fall through to demo data
    }
  }
  return resetState(store, now);
}

/** Replaces all saved data with fresh demo data. */
export function resetState(store: KeyValueStore, now: Date = new Date()): AppState {
  const state = createDemoState(now);
  saveState(store, state);
  return state;
}

/** All evaluators, requests and log entries as pretty-printed JSON. */
export function exportJson(state: AppState, now: Date = new Date()): string {
  return JSON.stringify({ exportedAt: now.toISOString(), ...state }, null, 2);
}

export function exportFileName(now: Date = new Date()): string {
  return `evaluator-program-${toDateOnly(now)}.json`;
}
