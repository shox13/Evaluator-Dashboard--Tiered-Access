import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { ActionResult, AppState } from '../domain/types';
import { browserStore, loadState, resetState, saveState, type KeyValueStore } from './storage';

export interface Notice {
  kind: 'ok' | 'error';
  text: string;
}

interface Store {
  state: AppState;
  /** The current time, refreshed every minute and after every change. */
  now: Date;
  /** Runs an action against the latest state; saves and re-renders only if it succeeds. */
  run<T>(action: (state: AppState, now: Date) => ActionResult<T>): ActionResult<T>;
  reset(): void;
  notice: Notice | null;
  notify(kind: Notice['kind'], text: string): void;
  /** False when the browser blocks storage, so changes last only until the page closes. */
  persistent: boolean;
}

const defaultStorage = browserStore();

const StoreContext = createContext<Store | null>(null);

export function AppStoreProvider({
  children,
  storage = defaultStorage.store,
  persistent = defaultStorage.persistent,
}: {
  children: ReactNode;
  storage?: KeyValueStore;
  persistent?: boolean;
}) {
  const [state, setState] = useState<AppState>(() => loadState(storage));
  const stateRef = useRef(state);
  const [now, setNow] = useState(() => new Date());
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const commit = useCallback(
    (next: AppState, time: Date) => {
      stateRef.current = next;
      saveState(storage, next);
      setState(next);
      setNow(time);
    },
    [storage],
  );

  const run = useCallback(
    <T,>(action: (state: AppState, now: Date) => ActionResult<T>): ActionResult<T> => {
      const time = new Date();
      const result = action(stateRef.current, time);
      if (result.ok) commit(result.state, time);
      return result;
    },
    [commit],
  );

  const reset = useCallback(() => {
    const time = new Date();
    const fresh = resetState(storage, time);
    stateRef.current = fresh;
    setState(fresh);
    setNow(time);
  }, [storage]);

  const notify = useCallback((kind: Notice['kind'], text: string) => setNotice({ kind, text }), []);

  const value = useMemo(
    () => ({ state, now, run, reset, notice, notify, persistent }),
    [state, now, run, reset, notice, notify, persistent],
  );
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside AppStoreProvider');
  return store;
}
