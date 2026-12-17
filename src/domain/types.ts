// Data model from REQUIREMENTS.md section 3. All dates are ISO 8601 strings.

export const STAGES = [
  'First conversation',
  'Scoping',
  'Evaluator review',
  'Contracting',
  'Onboarding',
  'Active access',
  'Report review',
  'Published',
] as const;
export type Stage = (typeof STAGES)[number];

export const TIERS = ['Tier 1', 'Tier 2', 'Tier 3'] as const;
export type Tier = (typeof TIERS)[number];

export const APPLICANT_TYPES = ['Organization', 'Individual'] as const;
export type ApplicantType = (typeof APPLICANT_TYPES)[number];

export const ORG_TYPES = ['Nonprofit lab', 'Government institute', 'Academic group', 'Company'] as const;
export type OrgType = (typeof ORG_TYPES)[number];

export const PAYMENT_STATUSES = ['Not invoiced', 'Invoiced', 'Paid', 'Overdue', 'Waived'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const REQUEST_CATEGORIES = [
  'Model access',
  'Data',
  'Compute',
  'Tooling',
  'Information',
  'Tier upgrade',
  'Appeal',
] as const;
export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];

export const DECIDING_TEAMS = ['Research', 'Security', 'Legal', 'IT', 'Policy', 'Communications'] as const;
export type DecidingTeam = (typeof DECIDING_TEAMS)[number];

export const REQUEST_STATUSES = [
  'Open',
  'In review',
  'Approved',
  'Approved with conditions',
  'Denied',
  'Escalated',
] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

/** Statuses that count as a decision and fill decidedAt (rule 3). */
export const DECIDED_STATUSES: readonly RequestStatus[] = ['Approved', 'Approved with conditions', 'Denied'];
/** Statuses that need a rationale (rule 1). */
export const RATIONALE_STATUSES: readonly RequestStatus[] = [...DECIDED_STATUSES, 'Escalated'];
export const APPROVED_STATUSES: readonly RequestStatus[] = ['Approved', 'Approved with conditions'];

export const LOG_KINDS = [
  'Stage change',
  'Request created',
  'Status change',
  'Evaluator created',
  'Tier change',
  'Accreditation added',
  'Model re-review',
] as const;
export type LogKind = (typeof LOG_KINDS)[number];

export interface Accreditation {
  id: string;
  body: string;
  certificateNumber: string;
  /** File name of the certificate. Only the name is stored, not the file contents. */
  certificateFile: string;
  certificateAttached: boolean;
  issuedAt: string;
  expiresAt: string | null;
}

export interface Evaluator {
  id: string;
  name: string;
  applicantType: ApplicantType;
  orgType: OrgType;
  stage: Stage;
  tier: Tier | null;
  interimTier: Tier | null;
  dataRetentionAccepted: boolean;
  controlsVerified: boolean;
  workspace: string;
  location: string;
  accessIp: string;
  paymentStatus: PaymentStatus;
  accreditations: Accreditation[];
  needsModelReReview: boolean;
  contactName: string;
  stageEnteredAt: string;
  notes: string;
}

export interface AccessRequest {
  id: string;
  evaluatorId: string;
  category: RequestCategory;
  description: string;
  requestedTier: Tier | null;
  justification: string;
  authorizationProof: boolean;
  externalReviewRequired: boolean;
  reviewDueAt: string;
  decidingTeam: DecidingTeam;
  owner: string;
  status: RequestStatus;
  openedAt: string;
  decidedAt: string | null;
  rationale: string;
  conditions: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  kind: LogKind;
  evaluatorId: string;
  requestId: string | null;
  from: string;
  to: string;
  rationale: string;
}

export interface AppState {
  schemaVersion: number;
  evaluators: Evaluator[];
  requests: AccessRequest[];
  log: LogEntry[];
}

/** Result of every action: a new state, or an error message that names what is wrong. */
export type ActionResult<T = undefined> =
  | { ok: true; state: AppState; value: T }
  | { ok: false; error: string };

export function tierRank(tier: Tier | null): number {
  return tier === null ? 0 : TIERS.indexOf(tier) + 1;
}
