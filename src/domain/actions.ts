// Every change to app data goes through these pure functions (REQUIREMENTS section 5).
// Each returns a new state with its log entries appended, or an error that names what is wrong.
// There are deliberately no delete actions: evaluators and log entries cannot be deleted (rule 7).

import { computeReviewDueAt, reviewTierFor } from './dates';
import {
  APPROVED_STATUSES,
  DECIDED_STATUSES,
  RATIONALE_STATUSES,
  STAGES,
  tierRank,
  type AccessRequest,
  type Accreditation,
  type ActionResult,
  type AppState,
  type ApplicantType,
  type DecidingTeam,
  type Evaluator,
  type LogEntry,
  type LogKind,
  type OrgType,
  type PaymentStatus,
  type RequestCategory,
  type Stage,
  type Tier,
} from './types';
import {
  accreditationBlock,
  conditionsError,
  ipError,
  rationaleError,
  tierBlock,
} from './validation';

// ---------- helpers ----------

/** Random 12-hex-digit ID. Uses getRandomValues, which (unlike randomUUID) also works on non-secure pages such as files opened from disk. */
export function newId(prefix: string): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return `${prefix}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

function ok<T>(state: AppState, value: T): { ok: true; state: AppState; value: T } {
  return { ok: true, state, value };
}

function makeLog(
  now: Date,
  kind: LogKind,
  evaluatorId: string,
  requestId: string | null,
  from: string,
  to: string,
  rationale = '',
): LogEntry {
  return { id: newId('log'), timestamp: now.toISOString(), kind, evaluatorId, requestId, from, to, rationale };
}

function tierLabel(tier: Tier | null): string {
  return tier ?? 'None';
}

function findEvaluator(state: AppState, id: string): Evaluator | undefined {
  return state.evaluators.find((e) => e.id === id);
}

function withEvaluator(state: AppState, ev: Evaluator): Evaluator[] {
  return state.evaluators.map((e) => (e.id === ev.id ? ev : e));
}

function required(label: string, value: string): string | null {
  return value.trim() === '' ? `${label} is required.` : null;
}

// ---------- evaluators ----------

export interface NewEvaluatorInput {
  name: string;
  applicantType: ApplicantType;
  orgType: OrgType;
  dataRetentionAccepted?: boolean;
  controlsVerified?: boolean;
  workspace?: string;
  location?: string;
  accessIp?: string;
  paymentStatus?: PaymentStatus;
  contactName?: string;
  notes?: string;
}

/** Creates an evaluator in the first stage, with no tier and no accreditations. */
export function createEvaluator(state: AppState, input: NewEvaluatorInput, now: Date): ActionResult<string> {
  const error = required('Name', input.name) ?? ipError(input.accessIp ?? '');
  if (error) return fail(error);

  const ev: Evaluator = {
    id: newId('ev'),
    name: input.name.trim(),
    applicantType: input.applicantType,
    orgType: input.orgType,
    stage: STAGES[0],
    tier: null,
    interimTier: null,
    dataRetentionAccepted: input.dataRetentionAccepted ?? false,
    controlsVerified: input.controlsVerified ?? false,
    workspace: input.workspace?.trim() ?? '',
    location: input.location?.trim() ?? '',
    accessIp: input.accessIp?.trim() ?? '',
    paymentStatus: input.paymentStatus ?? 'Not invoiced',
    accreditations: [],
    needsModelReReview: false,
    contactName: input.contactName?.trim() ?? '',
    stageEnteredAt: now.toISOString(),
    notes: input.notes ?? '',
  };
  return ok(
    {
      ...state,
      evaluators: [...state.evaluators, ev],
      log: [...state.log, makeLog(now, 'Evaluator created', ev.id, null, '', ev.stage)],
    },
    ev.id,
  );
}

export type EvaluatorPatch = Partial<
  Pick<
    Evaluator,
    | 'name'
    | 'applicantType'
    | 'orgType'
    | 'dataRetentionAccepted'
    | 'controlsVerified'
    | 'workspace'
    | 'location'
    | 'accessIp'
    | 'paymentStatus'
    | 'contactName'
    | 'notes'
    | 'needsModelReReview'
  >
>;

/**
 * Edits an evaluator's plain fields. Stage, tiers and accreditations have their own actions
 * (moveStage, assignTier, addAccreditation) because those carry rules and log entries.
 */
export function updateEvaluator(state: AppState, id: string, patch: EvaluatorPatch, _now: Date): ActionResult {
  const ev = findEvaluator(state, id);
  if (!ev) return fail(`Evaluator ${id} not found.`);
  const next: Evaluator = { ...ev, ...patch };
  if (patch.accessIp !== undefined) next.accessIp = patch.accessIp.trim();

  const error = required('Name', next.name) ?? ipError(next.accessIp);
  if (error) return fail(error);
  if (!next.dataRetentionAccepted && (next.tier || next.interimTier)) {
    return fail('Data retention cannot be withdrawn while the evaluator holds a tier. Remove the tier first.');
  }
  if (next.applicantType === 'Individual' && Math.max(tierRank(next.tier), tierRank(next.interimTier)) > 1) {
    return fail('Individuals can hold Tier 1 only. Remove the higher tier before changing the applicant type.');
  }
  return ok({ ...state, evaluators: withEvaluator(state, next) }, undefined);
}

/** Rules 5, 6 and 15: moves an evaluator to another stage and resets days in stage. */
export function moveStage(state: AppState, id: string, to: Stage, now: Date): ActionResult {
  const ev = findEvaluator(state, id);
  if (!ev) return fail(`Evaluator ${id} not found.`);
  if (ev.stage === to) return fail(`${ev.name} is already in ${to}.`);
  if (to === 'Active access') {
    const block = accreditationBlock(ev, now);
    if (block) return fail(`Cannot move ${ev.name} to Active access. ${block}`);
  }
  const next: Evaluator = { ...ev, stage: to, stageEnteredAt: now.toISOString() };
  return ok(
    {
      ...state,
      evaluators: withEvaluator(state, next),
      log: [...state.log, makeLog(now, 'Stage change', ev.id, null, ev.stage, to)],
    },
    undefined,
  );
}

/**
 * Rules 8, 9 and 15: sets an evaluator's current tier. Assigning a tier at or above the
 * interim tier clears the interim tier. Passing null removes the tier.
 */
export function assignTier(state: AppState, id: string, tier: Tier | null, now: Date): ActionResult {
  const ev = findEvaluator(state, id);
  if (!ev) return fail(`Evaluator ${id} not found.`);
  if (ev.tier === tier) return ok(state, undefined);
  const block = tierBlock(ev, tier, now);
  if (block) return fail(block);

  const clearInterim = tier !== null && tierRank(tier) >= tierRank(ev.interimTier);
  const next: Evaluator = { ...ev, tier, interimTier: clearInterim ? null : ev.interimTier };
  return ok(
    {
      ...state,
      evaluators: withEvaluator(state, next),
      log: [...state.log, makeLog(now, 'Tier change', ev.id, null, tierLabel(ev.tier), tierLabel(tier))],
    },
    undefined,
  );
}

export interface NewAccreditationInput {
  body: string;
  certificateNumber: string;
  /** File name of the uploaded certificate; empty if none was uploaded. */
  certificateFile?: string;
  issuedAt: string;
  expiresAt?: string | null;
}

/** Adds an accreditation record. Only the certificate's file name is kept. */
export function addAccreditation(
  state: AppState,
  evaluatorId: string,
  input: NewAccreditationInput,
  now: Date,
): ActionResult<string> {
  const ev = findEvaluator(state, evaluatorId);
  if (!ev) return fail(`Evaluator ${evaluatorId} not found.`);
  const error =
    required('Accreditation body', input.body) ??
    required('Certificate number', input.certificateNumber) ??
    required('Issue date', input.issuedAt);
  if (error) return fail(error);
  const expiresAt = input.expiresAt?.trim() || null;
  if (expiresAt && expiresAt < input.issuedAt) return fail('The expiry date cannot be before the issue date.');

  const file = input.certificateFile?.trim() ?? '';
  const acc: Accreditation = {
    id: newId('acc'),
    body: input.body.trim(),
    certificateNumber: input.certificateNumber.trim(),
    certificateFile: file,
    certificateAttached: file !== '',
    issuedAt: input.issuedAt,
    expiresAt,
  };
  const label = `${acc.body} (${acc.certificateNumber})${acc.certificateAttached ? '' : ', no certificate file'}`;
  return ok(
    {
      ...state,
      evaluators: withEvaluator(state, { ...ev, accreditations: [...ev.accreditations, acc] }),
      log: [...state.log, makeLog(now, 'Accreditation added', ev.id, null, '', label)],
    },
    acc.id,
  );
}

/** Rule 14: flags every evaluator holding a tier (current or interim) for re-review. */
export function launchNewModel(state: AppState, now: Date): ActionResult<number> {
  const flagged = state.evaluators.filter((e) => e.tier || e.interimTier);
  const ids = new Set(flagged.map((e) => e.id));
  return ok(
    {
      ...state,
      evaluators: state.evaluators.map((e) => (ids.has(e.id) ? { ...e, needsModelReReview: true } : e)),
      log: [
        ...state.log,
        ...flagged.map((e) =>
          makeLog(now, 'Model re-review', e.id, null, tierLabel(e.tier ?? e.interimTier), 'Flagged for re-review on new model'),
        ),
      ],
    },
    flagged.length,
  );
}

// ---------- requests ----------

export interface NewRequestInput {
  evaluatorId: string;
  category: RequestCategory;
  description: string;
  decidingTeam: DecidingTeam;
  owner: string;
  requestedTier?: Tier | null;
  justification?: string;
  authorizationProof?: boolean;
}

/** Checks shared by creating and editing a request. */
function requestFieldsError(
  req: Pick<AccessRequest, 'category' | 'description' | 'owner' | 'requestedTier' | 'justification'>,
  ev: Evaluator,
): string | null {
  const error = required('Description', req.description) ?? required('Owner', req.owner);
  if (error) return error;
  if (req.category === 'Tier upgrade') {
    if (!req.requestedTier) return 'A Tier upgrade request needs a requested tier.';
    if (req.justification.trim() === '') {
      return 'A Tier upgrade request needs a justification: what the evaluator cannot do at its current tier.';
    }
  }
  if (ev.applicantType === 'Individual' && tierRank(req.requestedTier) > 1) {
    return `Individuals can hold Tier 1 only, so ${ev.name} cannot request ${req.requestedTier}.`;
  }
  return null;
}

/** Rules 6, 9, 10, 11 and 12: opens a request. */
export function createRequest(state: AppState, input: NewRequestInput, now: Date): ActionResult<string> {
  const ev = findEvaluator(state, input.evaluatorId);
  if (!ev) return fail('The request must belong to an existing evaluator.');

  const draft = {
    category: input.category,
    description: input.description.trim(),
    owner: input.owner.trim(),
    requestedTier: input.requestedTier ?? null,
    justification: input.justification?.trim() ?? '',
  };
  const error = requestFieldsError(draft, ev);
  if (error) return fail(error);

  const isUpgrade = draft.category === 'Tier upgrade';
  const upgradeRank = isUpgrade ? tierRank(draft.requestedTier) : 0;
  if (isUpgrade && upgradeRank <= tierRank(ev.tier)) {
    return fail(`${ev.name} already holds ${ev.tier}, so an upgrade to ${draft.requestedTier} is not needed.`);
  }
  // Decision 3 in PLAN.md: a Tier 2 or 3 upgrade needs the same conditions as the interim Tier 1.
  const givesInterim = upgradeRank >= 2 && !ev.tier && !ev.interimTier;
  if (upgradeRank >= 2) {
    const block = tierBlock(ev, 'Tier 1', now);
    if (block) return fail(`Cannot open a ${draft.requestedTier} upgrade request. ${block}`);
  }

  const openedAt = now.toISOString();
  const req: AccessRequest = {
    id: newId('req'),
    evaluatorId: ev.id,
    ...draft,
    authorizationProof: input.authorizationProof ?? false,
    externalReviewRequired: draft.requestedTier === 'Tier 3',
    reviewDueAt: computeReviewDueAt(openedAt, reviewTierFor(draft, ev)),
    decidingTeam: input.decidingTeam,
    status: 'Open',
    openedAt,
    decidedAt: null,
    rationale: '',
    conditions: '',
  };

  const log = [...state.log, makeLog(now, 'Request created', ev.id, req.id, '', req.status)];
  let evaluators = state.evaluators;
  if (givesInterim) {
    evaluators = withEvaluator(state, { ...ev, interimTier: 'Tier 1' });
    log.push(makeLog(now, 'Tier change', ev.id, req.id, 'None', 'Tier 1 (interim)'));
  }
  return ok({ ...state, evaluators, requests: [...state.requests, req], log }, req.id);
}

export type RequestPatch = Partial<
  Pick<
    AccessRequest,
    | 'category'
    | 'description'
    | 'requestedTier'
    | 'justification'
    | 'authorizationProof'
    | 'decidingTeam'
    | 'owner'
    | 'status'
    | 'rationale'
    | 'conditions'
  >
>;

/** Rules 1, 2, 3, 6, 10, 11, 12 and 15: edits a request, including its status. */
export function updateRequest(state: AppState, id: string, patch: RequestPatch, now: Date): ActionResult {
  const req = state.requests.find((r) => r.id === id);
  if (!req) return fail(`Request ${id} not found.`);
  const ev = findEvaluator(state, req.evaluatorId);
  if (!ev) return fail(`Evaluator ${req.evaluatorId} not found.`);

  const next: AccessRequest = { ...req, ...patch };
  const error =
    requestFieldsError(next, ev) ??
    rationaleError(next.status, next.rationale) ??
    conditionsError(next.status, next.conditions);
  if (error) return fail(error);

  const statusChanged = next.status !== req.status;
  const becomesApproved = APPROVED_STATUSES.includes(next.status) && !APPROVED_STATUSES.includes(req.status);
  if (becomesApproved && next.category === 'Tier upgrade') {
    if (!next.authorizationProof) {
      return fail('Authorization proof must be recorded before a Tier upgrade can be approved.');
    }
    const block = tierBlock(ev, next.requestedTier, now);
    if (block) return fail(`Cannot approve the upgrade to ${next.requestedTier}. ${block}`);
  }
  if (becomesApproved && next.category === 'Model access') {
    const block = accreditationBlock(ev, now);
    if (block) return fail(`Cannot approve a Model access request. ${block}`);
  }

  // Rule 3: a decided status fills decidedAt; any other status clears it.
  if (!DECIDED_STATUSES.includes(next.status)) next.decidedAt = null;
  else if (statusChanged) next.decidedAt = now.toISOString();

  next.externalReviewRequired = next.requestedTier === 'Tier 3';
  if (next.category !== req.category || next.requestedTier !== req.requestedTier) {
    next.reviewDueAt = computeReviewDueAt(next.openedAt, reviewTierFor(next, ev));
  }

  const log = [...state.log];
  const rationale = RATIONALE_STATUSES.includes(next.status) ? next.rationale.trim() : '';
  if (statusChanged) log.push(makeLog(now, 'Status change', ev.id, req.id, req.status, next.status, rationale));

  let evaluators = state.evaluators;
  if (becomesApproved && next.category === 'Tier upgrade' && next.requestedTier) {
    // Rule 11: approval sets the tier and clears the interim tier.
    evaluators = withEvaluator(state, { ...ev, tier: next.requestedTier, interimTier: null });
    log.push(makeLog(now, 'Tier change', ev.id, req.id, tierLabel(ev.tier), next.requestedTier, rationale));
  }

  return ok(
    { ...state, evaluators, requests: state.requests.map((r) => (r.id === id ? next : r)), log },
    undefined,
  );
}
