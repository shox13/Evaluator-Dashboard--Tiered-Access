import { useState, type FormEvent } from 'react';
import { createRequest } from '../domain/actions';
import { DECIDING_TEAMS, REQUEST_CATEGORIES, TIERS, type DecidingTeam, type RequestCategory, type Tier } from '../domain/types';
import { useStore } from '../store/AppStore';
import { CheckboxField, ErrorMessage, Field, SelectField } from './Fields';

interface Values {
  evaluatorId: string;
  category: RequestCategory;
  description: string;
  decidingTeam: DecidingTeam;
  owner: string;
  requestedTier: Tier | '';
  justification: string;
  authorizationProof: boolean;
}

export function NewRequestForm({
  defaultEvaluatorId,
  onCreated,
  onCancel,
}: {
  defaultEvaluatorId?: string;
  onCreated: (id: string) => void;
  onCancel: () => void;
}) {
  const { state, run } = useStore();
  const [values, setValues] = useState<Values>({
    evaluatorId: defaultEvaluatorId ?? '',
    category: 'Model access',
    description: '',
    decidingTeam: 'Research',
    owner: '',
    requestedTier: '',
    justification: '',
    authorizationProof: false,
  });
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setValues({ ...values, [key]: value });
  const isUpgrade = values.category === 'Tier upgrade';
  const showTier = isUpgrade || values.category === 'Appeal';

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!values.evaluatorId) {
      setError('Choose the evaluator this request is for.');
      return;
    }
    const result = run((s, now) =>
      createRequest(
        s,
        {
          ...values,
          requestedTier: showTier && values.requestedTier ? values.requestedTier : null,
          justification: isUpgrade ? values.justification : '',
          authorizationProof: isUpgrade && values.authorizationProof,
        },
        now,
      ),
    );
    if (result.ok) onCreated(result.value);
    else setError(result.error);
  };

  return (
    <form className="panel new-request" onSubmit={onSubmit}>
      <h2>New request</h2>
      <div className="form-grid">
        <Field label="Evaluator">
          <select value={values.evaluatorId} onChange={(e) => set('evaluatorId', e.target.value)}>
            <option value="">Choose…</option>
            {state.evaluators.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name}
              </option>
            ))}
          </select>
        </Field>
        <SelectField label="Category" value={values.category} options={REQUEST_CATEGORIES} onChange={(v) => set('category', v)} />
        <SelectField label="Deciding team" value={values.decidingTeam} options={DECIDING_TEAMS} onChange={(v) => set('decidingTeam', v)} />
        <Field label="Owner" hint="Person driving the request (fictional)">
          <input value={values.owner} onChange={(e) => set('owner', e.target.value)} />
        </Field>
        <Field label="Description" hint="What is being asked for">
          <textarea rows={3} value={values.description} onChange={(e) => set('description', e.target.value)} />
        </Field>
        {showTier && (
          <Field
            label="Requested tier"
            hint={isUpgrade ? 'Required. Individuals can hold Tier 1 only.' : 'Optional for appeals'}
          >
            <select value={values.requestedTier} onChange={(e) => set('requestedTier', e.target.value as Tier | '')}>
              <option value="">None</option>
              {TIERS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </Field>
        )}
        {isUpgrade && (
          <>
            <Field label="Justification" hint="Required: what the evaluator cannot do at its current tier">
              <textarea rows={3} value={values.justification} onChange={(e) => set('justification', e.target.value)} />
            </Field>
            <CheckboxField
              label="Authorization proof received"
              checked={values.authorizationProof}
              onChange={(v) => set('authorizationProof', v)}
              hint="Needed before the upgrade can be approved"
            />
          </>
        )}
      </div>
      {isUpgrade && (values.requestedTier === 'Tier 2' || values.requestedTier === 'Tier 3') && (
        <p className="hint">
          Opening a {values.requestedTier} upgrade gives an evaluator with no tier interim Tier 1 while the review runs.
          {values.requestedTier === 'Tier 3' && ' Tier 3 requests are flagged for external review.'}
        </p>
      )}
      <ErrorMessage error={error} />
      <div className="actions">
        <button type="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="primary">
          Create request
        </button>
      </div>
    </form>
  );
}
