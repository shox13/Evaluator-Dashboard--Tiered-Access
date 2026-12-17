import { useState, type FormEvent } from 'react';
import { EMPTY_EVALUATOR, EvaluatorFields } from '../components/EvaluatorFields';
import { ErrorMessage } from '../components/Fields';
import { createEvaluator } from '../domain/actions';
import { href, navigate } from '../router';
import { useStore } from '../store/AppStore';

export function NewEvaluator() {
  const { run, notify } = useStore();
  const [values, setValues] = useState(EMPTY_EVALUATOR);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = run((s, now) => createEvaluator(s, values, now));
    if (!result.ok) {
      setError(result.error);
      return;
    }
    notify('ok', `Created ${values.name.trim()} in First conversation.`);
    navigate({ name: 'evaluator', id: result.value });
  };

  return (
    <section className="narrow">
      <p className="breadcrumb">
        <a href={href({ name: 'board' })}>← Pipeline board</a>
      </p>
      <h1>New evaluator</h1>
      <p className="muted">
        Use fictional names only. The evaluator starts in First conversation with no tier. Add accreditations and
        assign a tier from its page after creating it.
      </p>
      <form onSubmit={onSubmit} className="panel">
        <EvaluatorFields values={values} onChange={setValues} />
        <ErrorMessage error={error} />
        <div className="actions">
          <a className="button" href={href({ name: 'board' })}>
            Cancel
          </a>
          <button type="submit" className="primary">
            Create evaluator
          </button>
        </div>
      </form>
    </section>
  );
}
