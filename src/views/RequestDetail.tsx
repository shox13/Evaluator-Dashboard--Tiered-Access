import { useState, type FormEvent } from 'react';
import { MIN_RATIONALE_LENGTH } from '../config';
import { AgeBadge, RequestFlags, StatusBadge } from '../components/Badges';
import { CheckboxField, ErrorMessage, Field, SelectField } from '../components/Fields';
import { LogTable } from '../components/LogTable';
import { updateRequest, type RequestPatch } from '../domain/actions';
import { ageInDays } from '../domain/dates';
import { requestLog, tierSummary } from '../domain/selectors';
import {
  DECIDING_TEAMS,
  RATIONALE_STATUSES,
  REQUEST_CATEGORIES,
  REQUEST_STATUSES,
  TIERS,
  type AccessRequest,
  type Tier,
} from '../domain/types';
import { formatDate, formatDateTime } from '../format';
import { href } from '../router';
import { useStore } from '../store/AppStore';

type Draft = Required<RequestPatch>;

function toDraft(r: AccessRequest): Draft {
  const { category, description, requestedTier, justification, authorizationProof, decidingTeam, owner, status, rationale, conditions } = r;
  return { category, description, requestedTier, justification, authorizationProof, decidingTeam, owner, status, rationale, conditions };
}

export function RequestDetail({ id }: { id: string }) {
  const { state, now } = useStore();
  const request = state.requests.find((r) => r.id === id);
  if (!request) {
    return (
      <section className="narrow">
        <h1>Request not found</h1>
        <a href={href({ name: 'queue' })}>Back to the request queue</a>
      </section>
    );
  }
  const ev = state.evaluators.find((e) => e.id === request.evaluatorId);

  return (
    <section>
      <p className="breadcrumb">
        <a href={href({ name: 'queue' })}>← Request queue</a>
      </p>
      <div className="view-header">
        <h1>
          {request.category} request
          <span className="muted"> · {ev?.name ?? 'Unknown evaluator'}</span>
        </h1>
        <div className="header-badges">
          <StatusBadge status={request.status} />
          <AgeBadge days={ageInDays(request, now)} />
          <RequestFlags request={request} now={now} />
        </div>
      </div>

      <div className="two-col two-col-wide">
        <RequestForm key={request.id} request={request} />
        <section className="panel">
          <h2>Summary</h2>
          <dl className="facts">
            <dt>Evaluator</dt>
            <dd>{ev ? <a href={href({ name: 'evaluator', id: ev.id })}>{ev.name}</a> : '—'}</dd>
            <dt>Evaluator tier</dt>
            <dd>{ev ? tierSummary(ev) : '—'}</dd>
            <dt>Applicant type</dt>
            <dd>{ev?.applicantType ?? '—'}</dd>
            <dt>Opened</dt>
            <dd>{formatDateTime(request.openedAt)}</dd>
            <dt>Review target</dt>
            <dd>{formatDate(request.reviewDueAt)}</dd>
            <dt>Decided</dt>
            <dd>{request.decidedAt ? formatDateTime(request.decidedAt) : 'Not decided'}</dd>
            <dt>External review</dt>
            <dd>{request.externalReviewRequired ? 'Required (Tier 3)' : 'Not required'}</dd>
            <dt>Request ID</dt>
            <dd className="mono">{request.id}</dd>
          </dl>
        </section>
      </div>

      <section className="panel">
        <h2>History</h2>
        <LogTable entries={requestLog(state, request.id)} showRequest={false} />
      </section>
    </section>
  );
}

function RequestForm({ request }: { request: AccessRequest }) {
  const { run, notify } = useStore();
  const [draft, setDraft] = useState<Draft>(() => toDraft(request));
  const [error, setError] = useState<string | null>(null);
  const saved = toDraft(request);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft({ ...draft, [key]: value });

  const isUpgrade = draft.category === 'Tier upgrade';
  const needsRationale = RATIONALE_STATUSES.includes(draft.status);
  const rationaleLength = draft.rationale.trim().length;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = run((s, now) => updateRequest(s, request.id, draft, now));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    notify('ok', draft.status !== request.status ? `Status changed to ${draft.status} and logged.` : 'Request saved.');
  };

  return (
    <form className="panel" onSubmit={onSubmit}>
      <h2>Request</h2>
      <div className="form-grid">
        <SelectField label="Status" value={draft.status} options={REQUEST_STATUSES} onChange={(v) => set('status', v)} />
        <SelectField label="Deciding team" value={draft.decidingTeam} options={DECIDING_TEAMS} onChange={(v) => set('decidingTeam', v)} />
        <SelectField label="Category" value={draft.category} options={REQUEST_CATEGORIES} onChange={(v) => set('category', v)} />
        <Field label="Owner">
          <input value={draft.owner} onChange={(e) => set('owner', e.target.value)} />
        </Field>
        <Field label="Description">
          <textarea rows={3} value={draft.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        <Field
          label="Rationale"
          hint={
            needsRationale
              ? `Required for ${draft.status}: at least ${MIN_RATIONALE_LENGTH} characters (${rationaleLength} so far)`
              : 'Required for any decision or escalation'
          }
        >
          <textarea rows={3} value={draft.rationale} onChange={(e) => set('rationale', e.target.value)} />
        </Field>
        <Field
          label="Conditions"
          hint={draft.status === 'Approved with conditions' ? 'Required for Approved with conditions' : 'Only used for Approved with conditions'}
        >
          <textarea rows={2} value={draft.conditions} onChange={(e) => set('conditions', e.target.value)} />
        </Field>
        <Field label="Requested tier" hint={isUpgrade ? 'Required for Tier upgrade requests' : 'Optional'}>
          <select
            value={draft.requestedTier ?? ''}
            onChange={(e) => set('requestedTier', (e.target.value || null) as Tier | null)}
          >
            <option value="">None</option>
            {TIERS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Justification" hint={isUpgrade ? 'Required: what the evaluator cannot do at its current tier' : 'Used for Tier upgrade requests'}>
          <textarea rows={2} value={draft.justification} onChange={(e) => set('justification', e.target.value)} />
        </Field>
        <CheckboxField
          label="Authorization proof received"
          checked={draft.authorizationProof}
          onChange={(v) => set('authorizationProof', v)}
          hint="Needed before a Tier upgrade can be approved"
        />
      </div>
      <ErrorMessage error={error} />
      <div className="actions">
        <button
          type="button"
          disabled={!dirty}
          onClick={() => {
            setDraft(saved);
            setError(null);
          }}
        >
          Discard changes
        </button>
        <button type="submit" className="primary" disabled={!dirty}>
          Save
        </button>
      </div>
    </form>
  );
}
