import { useState, type FormEvent } from 'react';
import { addAccreditation } from '../domain/actions';
import { useStore } from '../store/AppStore';
import { ErrorMessage, Field } from './Fields';

const EMPTY = { body: '', certificateNumber: '', certificateFile: '', issuedAt: '', expiresAt: '' };

/** Adds an accreditation. Only the certificate's file name is kept (PLAN.md decision 2). */
export function AccreditationForm({ evaluatorId }: { evaluatorId: string }) {
  const { run, notify } = useStore();
  const [values, setValues] = useState(EMPTY);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const set = (key: keyof typeof EMPTY, value: string) => setValues({ ...values, [key]: value });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = run((s, now) =>
      addAccreditation(s, evaluatorId, { ...values, expiresAt: values.expiresAt || null }, now),
    );
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    setValues(EMPTY);
    setFileInputKey((k) => k + 1);
    notify('ok', `Added accreditation from ${values.body.trim()}.`);
  };

  return (
    <form onSubmit={onSubmit} className="subpanel">
      <h3>Add accreditation</h3>
      <div className="form-grid">
        <Field label="Accreditation body" hint="Fictional in demo data">
          <input value={values.body} onChange={(e) => set('body', e.target.value)} />
        </Field>
        <Field label="Certificate number">
          <input value={values.certificateNumber} onChange={(e) => set('certificateNumber', e.target.value)} />
        </Field>
        <Field label="Certificate file" hint="PDF or image. Only the file name is stored.">
          <input
            key={fileInputKey}
            type="file"
            accept="application/pdf,image/*"
            onChange={(e) => set('certificateFile', e.target.files?.[0]?.name ?? '')}
          />
        </Field>
        <Field label="Issued">
          <input type="date" value={values.issuedAt} onChange={(e) => set('issuedAt', e.target.value)} />
        </Field>
        <Field label="Expires" hint="Optional">
          <input type="date" value={values.expiresAt} onChange={(e) => set('expiresAt', e.target.value)} />
        </Field>
      </div>
      <ErrorMessage error={error} />
      <div className="actions">
        <button type="submit">Add accreditation</button>
      </div>
    </form>
  );
}
