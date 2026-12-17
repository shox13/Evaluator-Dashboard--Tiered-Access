import { useState } from 'react';
import { PaymentBadge } from '../components/Badges';
import { ErrorMessage } from '../components/Fields';
import { moveStage } from '../domain/actions';
import { daysInStage } from '../domain/dates';
import { openRequestCount, tierSummary } from '../domain/selectors';
import { STAGES, type Evaluator, type Stage } from '../domain/types';
import { accreditationBlock } from '../domain/validation';
import { plural } from '../format';
import { href } from '../router';
import { useStore } from '../store/AppStore';

export function PipelineBoard() {
  const { state } = useStore();
  return (
    <section>
      <div className="view-header">
        <h1>Pipeline board</h1>
        <a className="button primary" href={href({ name: 'newEvaluator' })}>
          + New evaluator
        </a>
      </div>
      <div className="board">
        {STAGES.map((stage, i) => {
          const evaluators = state.evaluators.filter((e) => e.stage === stage);
          return (
            <div className="column" key={stage}>
              <h2>
                <span className="stage-number">{i + 1}</span> {stage}
                <span className="count">{evaluators.length}</span>
              </h2>
              {evaluators.map((ev) => (
                <EvaluatorCard key={ev.id} evaluator={ev} />
              ))}
              {evaluators.length === 0 && <p className="empty">No evaluators</p>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function EvaluatorCard({ evaluator: ev }: { evaluator: Evaluator }) {
  const { state, now, run, notify } = useStore();
  const [error, setError] = useState<string | null>(null);
  const days = daysInStage(ev, now);
  const openCount = openRequestCount(state, ev.id);
  const blocked = accreditationBlock(ev, now) !== null;

  const onMove = (to: Stage) => {
    const result = run((s, t) => moveStage(s, ev.id, to, t));
    if (result.ok) {
      setError(null);
      notify('ok', `Moved ${ev.name} to ${to}.`);
    } else {
      setError(result.error);
    }
  };

  return (
    <article className={`card${ev.paymentStatus === 'Overdue' ? ' card-overdue' : ''}`}>
      <a className="card-title" href={href({ name: 'evaluator', id: ev.id })}>
        {ev.name}
      </a>
      <dl className="card-facts">
        <dt>Org type</dt>
        <dd>
          {ev.orgType}
          {ev.applicantType === 'Individual' && ' (individual)'}
        </dd>
        <dt>Tier</dt>
        <dd>{tierSummary(ev)}</dd>
        <dt>Location</dt>
        <dd>{ev.location || '—'}</dd>
        <dt>Payment</dt>
        <dd>
          <PaymentBadge status={ev.paymentStatus} />
        </dd>
        <dt>In stage</dt>
        <dd>{plural(days, 'day')}</dd>
        <dt>Open requests</dt>
        <dd>
          {openCount > 0 ? <a href={href({ name: 'queue', evaluatorId: ev.id })}>{openCount}</a> : 0}
        </dd>
      </dl>
      {(ev.needsModelReReview || blocked) && (
        <div className="card-flags">
          {ev.needsModelReReview && <span className="badge badge-amber">Re-review on new model</span>}
          {blocked && <span className="badge badge-plain">No valid accreditation</span>}
        </div>
      )}
      <label className="card-move">
        <span>Stage</span>
        <select value={ev.stage} onChange={(e) => onMove(e.target.value as Stage)} aria-label={`Stage for ${ev.name}`}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      <ErrorMessage error={error} />
    </article>
  );
}
