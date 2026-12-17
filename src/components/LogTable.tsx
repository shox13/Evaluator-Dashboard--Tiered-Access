import type { LogEntry } from '../domain/types';
import { evaluatorName } from '../domain/selectors';
import { formatDateTime, truncate } from '../format';
import { href } from '../router';
import { useStore } from '../store/AppStore';

export function LogTable({
  entries,
  showEvaluator = true,
  showRequest = true,
  empty = 'No log entries.',
}: {
  entries: LogEntry[];
  showEvaluator?: boolean;
  showRequest?: boolean;
  empty?: string;
}) {
  const { state } = useStore();
  if (entries.length === 0) return <p className="empty">{empty}</p>;

  return (
    <div className="table-wrap">
      <table className="log-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Kind</th>
            {showEvaluator && <th>Evaluator</th>}
            {showRequest && <th>Request</th>}
            <th>Change</th>
            <th>Rationale</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const request = entry.requestId ? state.requests.find((r) => r.id === entry.requestId) : undefined;
            return (
              <tr key={entry.id}>
                <td className="nowrap">{formatDateTime(entry.timestamp)}</td>
                <td className="nowrap">{entry.kind}</td>
                {showEvaluator && (
                  <td>
                    <a href={href({ name: 'evaluator', id: entry.evaluatorId })}>{evaluatorName(state, entry.evaluatorId)}</a>
                  </td>
                )}
                {showRequest && (
                  <td>
                    {request ? (
                      <a href={href({ name: 'request', id: request.id })} title={request.description}>
                        {request.category}: {truncate(request.description, 40)}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                )}
                <td>
                  {entry.from ? (
                    <>
                      {entry.from} <span aria-label="to">→</span> {entry.to}
                    </>
                  ) : (
                    entry.to
                  )}
                </td>
                <td className="rationale">{entry.rationale || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
