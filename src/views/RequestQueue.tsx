import { useState } from 'react';
import { AgeBadge, RequestFlags, StatusBadge } from '../components/Badges';
import { NewRequestForm } from '../components/NewRequestForm';
import { ageInDays } from '../domain/dates';
import { ALL, NO_REQUEST_FILTERS, evaluatorName, queueRows, type RequestFilters } from '../domain/selectors';
import { DECIDING_TEAMS, REQUEST_STATUSES } from '../domain/types';
import { truncate } from '../format';
import { href, navigate } from '../router';
import { useStore } from '../store/AppStore';

export function RequestQueue({ evaluatorId }: { evaluatorId?: string }) {
  const { state, now, notify } = useStore();
  const [filters, setFilters] = useState<RequestFilters>({ ...NO_REQUEST_FILTERS, evaluatorId: evaluatorId ?? ALL });
  const [creating, setCreating] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  const rows = queueRows(state, filters);
  const filtered = filters.status !== ALL || filters.team !== ALL || filters.evaluatorId !== ALL;
  const set = <K extends keyof RequestFilters>(key: K, value: RequestFilters[K]) => setFilters({ ...filters, [key]: value });

  return (
    <section>
      <div className="view-header">
        <h1>Request queue</h1>
        {!creating && (
          <button type="button" className="primary" onClick={() => setCreating(true)}>
            + New request
          </button>
        )}
      </div>

      {creating && (
        <NewRequestForm
          defaultEvaluatorId={filters.evaluatorId === ALL ? undefined : filters.evaluatorId}
          onCancel={() => setCreating(false)}
          onCreated={(id) => {
            setCreating(false);
            setHighlight(id);
            notify('ok', 'Request created and logged.');
          }}
        />
      )}

      <div className="filters">
        <label>
          Status
          <select value={filters.status} onChange={(e) => set('status', e.target.value as RequestFilters['status'])}>
            <option value={ALL}>All statuses</option>
            {REQUEST_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Deciding team
          <select value={filters.team} onChange={(e) => set('team', e.target.value as RequestFilters['team'])}>
            <option value={ALL}>All teams</option>
            {DECIDING_TEAMS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Evaluator
          <select value={filters.evaluatorId} onChange={(e) => set('evaluatorId', e.target.value)}>
            <option value={ALL}>All evaluators</option>
            {state.evaluators.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </label>
        {filtered && (
          <button type="button" className="link-button" onClick={() => setFilters(NO_REQUEST_FILTERS)}>
            Clear filters
          </button>
        )}
        <span className="muted result-count">
          Showing {rows.length} of {state.requests.length}
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="empty">No requests match these filters.</p>
      ) : (
        <div className="table-wrap">
          <table className="queue">
            <thead>
              <tr>
                <th>Evaluator</th>
                <th>Category</th>
                <th>Description</th>
                <th>Deciding team</th>
                <th>Owner</th>
                <th>Status</th>
                <th>Age</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className={`clickable${r.id === highlight ? ' highlight' : ''}`}
                  onClick={() => navigate({ name: 'request', id: r.id })}
                >
                  <td>{evaluatorName(state, r.evaluatorId)}</td>
                  <td>
                    {r.category}
                    {r.requestedTier && <span className="muted"> → {r.requestedTier}</span>}
                  </td>
                  <td>
                    <a href={href({ name: 'request', id: r.id })} title={r.description} onClick={(e) => e.stopPropagation()}>
                      {truncate(r.description, 60)}
                    </a>
                    <div className="row-flags">
                      <RequestFlags request={r} now={now} />
                    </div>
                  </td>
                  <td>{r.decidingTeam}</td>
                  <td>{r.owner}</td>
                  <td>
                    <StatusBadge status={r.status} />
                  </td>
                  <td>
                    <AgeBadge days={ageInDays(r, now)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
