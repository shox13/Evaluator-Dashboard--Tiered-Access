import { useState, type FormEvent } from 'react';
import { AccreditationForm } from '../components/AccreditationForm';
import { AgeBadge, PaymentBadge, RequestFlags, StatusBadge } from '../components/Badges';
import { EvaluatorFields, evaluatorFormValues } from '../components/EvaluatorFields';
import { ErrorMessage, Field } from '../components/Fields';
import { LogTable } from '../components/LogTable';
import { assignTier, moveStage, updateEvaluator } from '../domain/actions';
import { ageInDays, daysInStage } from '../domain/dates';
import { ALL, logRows, queueRows, NO_REQUEST_FILTERS, tierSummary } from '../domain/selectors';
import { STAGES, TIERS, type Evaluator, type Stage, type Tier } from '../domain/types';
import { accreditationBlock, accreditationProblems } from '../domain/validation';
import { formatDate, plural, truncate } from '../format';
import { href } from '../router';
import { useStore } from '../store/AppStore';

export function EvaluatorDetail({ id }: { id: string }) {
  const { state, now } = useStore();
  const ev = state.evaluators.find((e) => e.id === id);
  if (!ev) {
    return (
      <section className="narrow">
        <h1>Evaluator not found</h1>
        <a href={href({ name: 'board' })}>Back to the pipeline board</a>
      </section>
    );
  }
  const block = accreditationBlock(ev, now);
  const requests = queueRows(state, { ...NO_REQUEST_FILTERS, evaluatorId: ev.id });
  const log = logRows(state, { evaluatorId: ev.id, kind: ALL });

  return (
    <section>
      <p className="breadcrumb">
        <a href={href({ name: 'board' })}>← Pipeline board</a>
      </p>
      <div className="view-header">
        <h1>{ev.name}</h1>
        <div className="header-badges">
          <span className="badge badge-plain">{ev.stage}</span>
          <span className="badge badge-plain">{tierSummary(ev)}</span>
          <PaymentBadge status={ev.paymentStatus} />
        </div>
      </div>

      {block && (
        <div className="warning" role="status">
          <strong>Model access blocked.</strong> {block} Until then this evaluator cannot get a tier, move to Active
          access, or have a Model access request approved.
        </div>
      )}
      {ev.needsModelReReview && <ReReviewBanner evaluator={ev} />}

      <div className="two-col">
        {/* Re-keyed when the facts behind its rules change, so stale errors and choices clear. */}
        <AccessPanel
          key={`${ev.id}:${ev.tier}:${ev.dataRetentionAccepted}:${ev.accreditations.length}:${ev.applicantType}`}
          evaluator={ev}
        />
        <DetailsPanel key={ev.id} evaluator={ev} />
      </div>

      <section className="panel">
        <h2>Accreditations</h2>
        {ev.accreditations.length === 0 ? (
          <p className="empty">No accreditations yet.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Body</th>
                  <th>Certificate number</th>
                  <th>Certificate file</th>
                  <th>Issued</th>
                  <th>Expires</th>
                  <th>Valid?</th>
                </tr>
              </thead>
              <tbody>
                {ev.accreditations.map((a) => {
                  const problems = accreditationProblems(a, now);
                  return (
                    <tr key={a.id}>
                      <td>{a.body}</td>
                      <td>{a.certificateNumber}</td>
                      <td>{a.certificateAttached ? `📎 ${a.certificateFile}` : '—'}</td>
                      <td>{formatDate(a.issuedAt)}</td>
                      <td>{formatDate(a.expiresAt)}</td>
                      <td>
                        {problems.length === 0 ? (
                          <span className="badge badge-ok">Valid</span>
                        ) : (
                          <span className="badge badge-red">{problems.join(', ')}</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <AccreditationForm evaluatorId={ev.id} />
      </section>

      <section className="panel">
        <div className="panel-header">
          <h2>Requests</h2>
          <a href={href({ name: 'queue', evaluatorId: ev.id })}>Open in request queue →</a>
        </div>
        {requests.length === 0 ? (
          <p className="empty">No requests.</p>
        ) : (
          <ul className="request-list">
            {requests.map((r) => (
              <li key={r.id}>
                <StatusBadge status={r.status} /> <AgeBadge days={ageInDays(r, now)} />{' '}
                <a href={href({ name: 'request', id: r.id })}>
                  {r.category}: {truncate(r.description, 70)}
                </a>{' '}
                <RequestFlags request={r} now={now} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="panel">
        <h2>History</h2>
        <LogTable entries={log} showEvaluator={false} />
      </section>
    </section>
  );
}

function ReReviewBanner({ evaluator: ev }: { evaluator: Evaluator }) {
  const { run, notify } = useStore();
  const onDone = () => {
    const result = run((s, now) => updateEvaluator(s, ev.id, { needsModelReReview: false }, now));
    if (result.ok) notify('ok', `Cleared the re-review flag for ${ev.name}.`);
  };
  return (
    <div className="warning warning-amber" role="status">
      <strong>Re-review needed on the new model.</strong> {ev.name} keeps {tierSummary(ev)} meanwhile.{' '}
      <button type="button" onClick={onDone}>
        Mark re-review done
      </button>
    </div>
  );
}

const NO_TIER = 'none';
type TierChoice = Tier | typeof NO_TIER;

function AccessPanel({ evaluator: ev }: { evaluator: Evaluator }) {
  const { now, run, notify } = useStore();
  const [tier, setTier] = useState<TierChoice>(ev.tier ?? NO_TIER);
  const [tierError, setTierError] = useState<string | null>(null);
  const [stageError, setStageError] = useState<string | null>(null);

  const onMove = (to: Stage) => {
    const result = run((s, t) => moveStage(s, ev.id, to, t));
    setStageError(result.ok ? null : result.error);
    if (result.ok) notify('ok', `Moved ${ev.name} to ${to}.`);
  };

  const onAssign = (e: FormEvent) => {
    e.preventDefault();
    const next = tier === NO_TIER ? null : tier;
    const result = run((s, t) => assignTier(s, ev.id, next, t));
    setTierError(result.ok ? null : result.error);
    if (result.ok) notify('ok', next ? `${ev.name} now holds ${next}.` : `Removed the tier from ${ev.name}.`);
  };

  return (
    <section className="panel">
      <h2>Stage and access</h2>
      <Field label="Stage" hint={`${plural(daysInStage(ev, now), 'day')} in this stage`}>
        <select value={ev.stage} onChange={(e) => onMove(e.target.value as Stage)}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </Field>
      <ErrorMessage error={stageError} />

      <form onSubmit={onAssign} className="inline-form">
        <Field label="Current tier">
          <select value={tier} onChange={(e) => setTier(e.target.value as TierChoice)}>
            <option value={NO_TIER}>No tier</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <button type="submit" disabled={tier === (ev.tier ?? NO_TIER)}>
          Save tier
        </button>
      </form>
      <ErrorMessage error={tierError} />

      <dl className="facts">
        <dt>Interim tier</dt>
        <dd>{ev.interimTier ?? '—'}</dd>
        <dt>Data retention</dt>
        <dd>{ev.dataRetentionAccepted ? 'Accepted' : 'Not accepted'}</dd>
        <dt>Security controls</dt>
        <dd>{ev.controlsVerified ? 'Verified' : 'Not verified'}</dd>
        <dt>Workspace</dt>
        <dd>{ev.workspace || '—'}</dd>
      </dl>
      <p className="hint">
        Tier upgrades normally go through a Tier upgrade request in the queue. Use this to set a tier directly.
      </p>
    </section>
  );
}

function DetailsPanel({ evaluator: ev }: { evaluator: Evaluator }) {
  const { run, notify } = useStore();
  const [values, setValues] = useState(() => evaluatorFormValues(ev));
  const [error, setError] = useState<string | null>(null);
  const saved = evaluatorFormValues(ev);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = run((s, now) => updateEvaluator(s, ev.id, values, now));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    notify('ok', `Saved ${values.name.trim()}.`);
  };

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h2>Details</h2>
      <EvaluatorFields values={values} onChange={setValues} />
      <ErrorMessage error={error} />
      <div className="actions">
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            setValues(saved);
            setError(null);
          }}
        >
          Discard changes
        </button>
        <button type="submit" className="primary" disabled={!dirty}>
          Save details
        </button>
      </div>
    </form>
  );
}
