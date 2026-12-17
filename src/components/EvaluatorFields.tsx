import {
  APPLICANT_TYPES,
  ORG_TYPES,
  PAYMENT_STATUSES,
  type ApplicantType,
  type Evaluator,
  type OrgType,
  type PaymentStatus,
} from '../domain/types';
import { CheckboxField, Field, SelectField } from './Fields';

/** The evaluator fields a program manager edits directly (both on create and edit). */
export interface EvaluatorFormValues {
  name: string;
  applicantType: ApplicantType;
  orgType: OrgType;
  dataRetentionAccepted: boolean;
  controlsVerified: boolean;
  workspace: string;
  location: string;
  accessIp: string;
  paymentStatus: PaymentStatus;
  contactName: string;
  notes: string;
}

export const EMPTY_EVALUATOR: EvaluatorFormValues = {
  name: '',
  applicantType: 'Organization',
  orgType: 'Nonprofit lab',
  dataRetentionAccepted: false,
  controlsVerified: false,
  workspace: '',
  location: '',
  accessIp: '',
  paymentStatus: 'Not invoiced',
  contactName: '',
  notes: '',
};

export function evaluatorFormValues(ev: Evaluator): EvaluatorFormValues {
  const { name, applicantType, orgType, dataRetentionAccepted, controlsVerified, workspace, location, accessIp, paymentStatus, contactName, notes } = ev;
  return { name, applicantType, orgType, dataRetentionAccepted, controlsVerified, workspace, location, accessIp, paymentStatus, contactName, notes };
}

export function EvaluatorFields({
  values,
  onChange,
}: {
  values: EvaluatorFormValues;
  onChange: (values: EvaluatorFormValues) => void;
}) {
  const set = <K extends keyof EvaluatorFormValues>(key: K, value: EvaluatorFormValues[K]) =>
    onChange({ ...values, [key]: value });

  return (
    <div className="form-grid">
      <Field label="Name" hint="Fictional organization or researcher name">
        <input value={values.name} onChange={(e) => set('name', e.target.value)} required />
      </Field>
      <Field label="Contact name" hint="Fictional person">
        <input value={values.contactName} onChange={(e) => set('contactName', e.target.value)} />
      </Field>
      <SelectField
        label="Applicant type"
        value={values.applicantType}
        options={APPLICANT_TYPES}
        onChange={(v) => set('applicantType', v)}
        hint="Individuals can hold Tier 1 only"
      />
      <SelectField label="Org type" value={values.orgType} options={ORG_TYPES} onChange={(v) => set('orgType', v)} />
      <Field label="Location" hint="Country, City">
        <input value={values.location} onChange={(e) => set('location', e.target.value)} placeholder="Norway, Bergen" />
      </Field>
      <Field label="Access IP" hint="IPv4 or IPv6. Demo data uses 192.0.2.x, 198.51.100.x or 203.0.113.x">
        <input
          value={values.accessIp}
          onChange={(e) => set('accessIp', e.target.value)}
          placeholder="203.0.113.10"
          spellCheck={false}
        />
      </Field>
      <Field label="Workspace" hint="Named workspace the access is assigned to">
        <input value={values.workspace} onChange={(e) => set('workspace', e.target.value)} />
      </Field>
      <SelectField
        label="Payment status"
        value={values.paymentStatus}
        options={PAYMENT_STATUSES}
        onChange={(v) => set('paymentStatus', v)}
      />
      <CheckboxField
        label="Data retention accepted"
        checked={values.dataRetentionAccepted}
        onChange={(v) => set('dataRetentionAccepted', v)}
        hint="Required before any tier is assigned"
      />
      <CheckboxField
        label="Security controls verified"
        checked={values.controlsVerified}
        onChange={(v) => set('controlsVerified', v)}
        hint="Proof of controls received for the current tier"
      />
      <Field label="Notes">
        <textarea rows={3} value={values.notes} onChange={(e) => set('notes', e.target.value)} />
      </Field>
    </div>
  );
}
