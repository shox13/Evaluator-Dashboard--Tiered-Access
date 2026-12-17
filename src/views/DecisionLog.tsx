import { useState } from 'react';
import { LogTable } from '../components/LogTable';
import { ALL, logRows, type LogFilters } from '../domain/selectors';
import { LOG_KINDS } from '../domain/types';
import { useStore } from '../store/AppStore';

export function DecisionLog() {
  const { state } = useStore();
  const [filters, setFilters] = useState<LogFilters>({ evaluatorId: ALL, kind: ALL });
  const rows = logRows(state, filters);
  const filtered = filters.evaluatorId !== ALL || filters.kind !== ALL;

  return (
    <section>
      <div className="view-header">
        <h1>Decision log</h1>
      </div>
      <p className="muted">Written automatically for every change. Entries cannot be edited or deleted.</p>
      <div className="filters">
        <label>
          Evaluator
          <select value={filters.evaluatorId} onChange={(e) => setFilters({ ...filters, evaluatorId: e.target.value })}>
            <option value={ALL}>All evaluators</option>
            {state.evaluators.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kind
          <select
            value={filters.kind}
            onChange={(e) => setFilters({ ...filters, kind: e.target.value as LogFilters['kind'] })}
          >
            <option value={ALL}>All kinds</option>
            {LOG_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {filtered && (
          <button type="button" className="link-button" onClick={() => setFilters({ evaluatorId: ALL, kind: ALL })}>
            Clear filters
          </button>
        )}
        <span className="muted result-count">
          Showing {rows.length} of {state.log.length}
        </span>
      </div>
      <LogTable entries={rows} empty="No log entries match these filters." />
    </section>
  );
}
