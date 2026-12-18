import { describe, expect, it } from 'vitest';
import { STORAGE_KEY } from '../config';
import { moveStage } from '../domain/actions';
import { NOW, must } from '../test/fixtures';
import {
  browserStore,
  exportFileName,
  exportJson,
  loadState,
  resetState,
  saveState,
  type KeyValueStore,
} from './storage';

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('storage', () => {
  it('loads the demo data on first run and saves it', () => {
    const store = memoryStore();
    const state = loadState(store, NOW);
    expect(state.evaluators).toHaveLength(3);
    expect(state.requests).toHaveLength(10);
    expect(store.data.has(STORAGE_KEY)).toBe(true);
  });

  it('keeps changes across a reload', () => {
    const store = memoryStore();
    const state = loadState(store, NOW);
    const ev = state.evaluators.find((e) => e.stage === 'Active access')!;
    const changed = must(moveStage(state, ev.id, 'Report review', NOW)).state;
    saveState(store, changed);
    const reloaded = loadState(store, NOW);
    expect(reloaded).toEqual(changed);
    expect(reloaded.evaluators.find((e) => e.id === ev.id)?.stage).toBe('Report review');
  });

  it('falls back to demo data when saved data is unreadable or an old version', () => {
    for (const raw of ['not json', JSON.stringify({ schemaVersion: 0, evaluators: [], requests: [], log: [] })]) {
      const store = memoryStore();
      store.setItem(STORAGE_KEY, raw);
      expect(loadState(store, NOW).evaluators).toHaveLength(3);
    }
  });

  it('reset replaces changes with fresh demo data', () => {
    const store = memoryStore();
    const state = loadState(store, NOW);
    saveState(store, { ...state, evaluators: [] });
    const reset = resetState(store, NOW);
    expect(reset.evaluators).toHaveLength(3);
    expect(loadState(store, NOW).evaluators).toHaveLength(3);
  });

  it('falls back to in-memory storage when browser storage is unavailable', () => {
    // There is no window.localStorage in the Node test environment.
    const { store, persistent } = browserStore();
    expect(persistent).toBe(false);
    expect(loadState(store, NOW).evaluators).toHaveLength(3);
  });

  it('exports evaluators, requests and log entries as JSON', () => {
    const state = loadState(memoryStore(), NOW);
    const parsed = JSON.parse(exportJson(state, NOW));
    expect(parsed.evaluators).toHaveLength(3);
    expect(parsed.requests).toHaveLength(10);
    expect(parsed.log.length).toBe(state.log.length);
    expect(exportFileName(NOW)).toBe('evaluator-program-2026-12-17.json');
  });
});
