// Demo data (REQUIREMENTS section 6). ALL NAMES, PEOPLE AND RECORDS ARE FICTIONAL.
//
// The demo history is built by replaying the real actions at past dates, so the demo
// data obeys every rule and its log entries match exactly what happened.

import { SCHEMA_VERSION } from '../config';
import {
  addAccreditation,
  assignTier,
  createEvaluator,
  createRequest,
  moveStage,
  updateRequest,
  type NewRequestInput,
  type RequestPatch,
} from './actions';
import { addDays, toDateOnly } from './dates';
import type { ActionResult, AppState, Stage, Tier } from './types';

export function emptyState(): AppState {
  return { schemaVersion: SCHEMA_VERSION, evaluators: [], requests: [], log: [] };
}

/** Builds the demo state with dates relative to `now`. */
export function createDemoState(now: Date = new Date()): AppState {
  let state = emptyState();

  /** A moment `daysAgo` calendar days before now, at a fixed hour so same-day events stay in order. */
  const at = (daysAgo: number, hour: number): Date => {
    const d = addDays(now, -daysAgo);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  const day = (daysAgo: number) => toDateOnly(addDays(now, -daysAgo));
  const run = <T>(result: ActionResult<T>): T => {
    if (!result.ok) throw new Error(`Demo data violates a rule: ${result.error}`);
    state = result.state;
    return result.value;
  };
  const move = (id: string, stage: Stage, daysAgo: number) => run(moveStage(state, id, stage, at(daysAgo, 10)));
  const tier = (id: string, t: Tier, daysAgo: number) => run(assignTier(state, id, t, at(daysAgo, 11)));
  const request = (input: NewRequestInput, daysAgo: number) => run(createRequest(state, input, at(daysAgo, 9)));
  const update = (id: string, patch: RequestPatch, daysAgo: number) =>
    run(updateRequest(state, id, patch, at(daysAgo, 15)));

  // The five demo evaluators sit one per stage, from First conversation (stage 1) to Onboarding (stage 5).

  // --- Individual researcher at Tier 1, now in Evaluator review (stage 3), payment overdue ---
  const okarra = run(
    createEvaluator(
      state,
      {
        name: 'Dr. John Smith',
        applicantType: 'Individual',
        orgType: 'Academic group',
        dataRetentionAccepted: true,
        controlsVerified: true,
        workspace: 'okarra-research',
        location: 'New Zealand, Wellington',
        accessIp: '198.51.100.7',
        paymentStatus: 'Overdue',
        contactName: 'Dr. John Smith',
        notes: 'Independent researcher with three published evaluation suites (fictional).',
      },
      at(120, 9),
    ),
  );
  run(
    addAccreditation(
      state,
      okarra,
      {
        body: 'Orrin Peer Evaluation Registry',
        certificateNumber: 'OPER-11872',
        certificateFile: 'okarra-oper-certificate.png',
        issuedAt: day(115),
        expiresAt: toDateOnly(addDays(now, 250)),
      },
      at(115, 10),
    ),
  );
  move(okarra, 'Scoping', 110);
  tier(okarra, 'Tier 1', 98);

  // --- Government institute in Onboarding (stage 5), Tier 2 upgrade approved, Tier 3 upgrade open ---
  const brindlewood = run(
    createEvaluator(
      state,
      {
        name: 'EU AI Office',
        applicantType: 'Organization',
        orgType: 'Government institute',
        dataRetentionAccepted: true,
        controlsVerified: false,
        workspace: 'brindlewood-eval-01',
        location: 'Norway, Bergen',
        accessIp: '203.0.113.24',
        paymentStatus: 'Invoiced',
        contactName: 'Oriel Vantress',
        notes: 'Fictional public-sector safety institute.',
      },
      at(90, 9),
    ),
  );
  run(
    addAccreditation(
      state,
      brindlewood,
      {
        body: 'Meridian Evaluator Accreditation Council',
        certificateNumber: 'MEAC-2026-0417',
        certificateFile: 'brindlewood-meac-certificate.pdf',
        issuedAt: day(85),
        expiresAt: toDateOnly(addDays(now, 645)),
      },
      at(85, 10),
    ),
  );
  move(brindlewood, 'Scoping', 80);
  move(brindlewood, 'Evaluator review', 70);
  move(brindlewood, 'Contracting', 60);
  move(brindlewood, 'Onboarding', 50);

  // --- Accredited lab at Tier 3, now in Contracting (stage 4) ---
  const fernhollow = run(
    createEvaluator(
      state,
      {
        name: 'Defense Advanced Research Projects Agency (DARPA) AI CBRN Unit',
        applicantType: 'Organization',
        orgType: 'Nonprofit lab',
        dataRetentionAccepted: true,
        controlsVerified: false,
        workspace: 'fernhollow-sandbox',
        location: 'Canada, Halifax',
        accessIp: '192.0.2.45',
        paymentStatus: 'Not invoiced',
        contactName: 'Bastian Querrel',
        notes: 'Fictional nonprofit; accreditation not yet submitted.',
      },
      at(30, 9),
    ),
  );
  move(okarra, 'Evaluator review', 30);
  move(fernhollow, 'Scoping', 22);

  // --- Requests, in the order they happened ---
  const modelAccess = request(
    {
      evaluatorId: brindlewood,
      category: 'Model access',
      description: 'API access to the generally available models for the baseline capability benchmark.',
      decidingTeam: 'Research',
      owner: 'Juno Feldspar',
    },
    20,
  );
  run(
    addAccreditation(
      state,
      fernhollow,
      {
        body: 'ACCREDITATION BODY (placeholder)',
        certificateNumber: 'CERT-NUMBER (placeholder)',
        certificateFile: 'darpa-certificate.pdf',
        issuedAt: day(20),
        expiresAt: toDateOnly(addDays(now, 700)),
      },
      at(20, 10),
    ),
  );
  const tooling = request(
    {
      evaluatorId: okarra,
      category: 'Tooling',
      description: 'Use of the batch evaluation harness to run 40,000 prompts overnight.',
      decidingTeam: 'IT',
      owner: 'Rafi Ostrander',
    },
    18,
  );
  update(
    modelAccess,
    {
      status: 'Approved',
      rationale: 'Accreditation verified and data retention accepted; standard Tier 1 scope only.',
    },
    17,
  );
  update(
    tooling,
    {
      status: 'Escalated',
      rationale: 'Batch volume exceeds the IT self-serve limit; needs a capacity decision from leads.',
    },
    16,
  );
  const dataShare = request(
    {
      evaluatorId: okarra,
      category: 'Data',
      description: 'Share anonymised transcripts from the evaluation runs for the draft report appendix.',
      decidingTeam: 'Legal',
      owner: 'Mireille Cask',
    },
    15,
  );
  request(
    {
      evaluatorId: brindlewood,
      category: 'Data',
      description: 'Receive the held-out prompt set used in the previous evaluation round.',
      decidingTeam: 'Security',
      owner: 'Theo Brannagh',
    },
    14,
  );
  // --- Academic group in Scoping (stage 2), no tier yet ---
  const halvard = run(
    createEvaluator(
      state,
      {
        name: 'Halvard Institute for Model Safety',
        applicantType: 'Organization',
        orgType: 'Academic group',
        dataRetentionAccepted: true,
        workspace: 'halvard-scoping',
        location: 'Iceland, Reykjavik',
        accessIp: '198.51.100.62',
        paymentStatus: 'Not invoiced',
        contactName: 'Sigrun Aldane',
        notes: 'Fictional university group scoping a long-context reliability study.',
      },
      at(13, 8),
    ),
  );
  const compute = request(
    {
      evaluatorId: fernhollow,
      category: 'Compute',
      description: 'Dedicated GPU credits for fine-tuning experiments during scoping.',
      decidingTeam: 'IT',
      owner: 'Rafi Ostrander',
    },
    12,
  );
  move(halvard, 'Scoping', 11);
  const legalTooling = request(
    {
      evaluatorId: brindlewood,
      category: 'Tooling',
      description: 'Access to the internal red-team logging dashboard for their analysts.',
      decidingTeam: 'Legal',
      owner: 'Mireille Cask',
    },
    10,
  );
  update(
    compute,
    {
      status: 'Denied',
      rationale: 'Compute is only provided after contracting; resubmit once the contract is signed.',
    },
    9,
  );
  update(legalTooling, { status: 'In review' }, 9);
  const tier2 = request(
    {
      evaluatorId: brindlewood,
      category: 'Tier upgrade',
      requestedTier: 'Tier 2',
      description: 'Upgrade to red-team evaluation access for the pre-release snapshot study.',
      justification: 'Tier 1 safeguards block the jailbreak-resistance tests in their authorized scope.',
      decidingTeam: 'Security',
      owner: 'Theo Brannagh',
    },
    8,
  );
  move(fernhollow, 'Evaluator review', 8);
  update(tier2, { status: 'In review' }, 7);
  request(
    {
      evaluatorId: okarra,
      category: 'Appeal',
      description: 'Appeal: Tier 1 safeguards block summarising published toxicology papers needed for the benchmark.',
      decidingTeam: 'Research',
      owner: 'Juno Feldspar',
    },
    6,
  );
  move(fernhollow, 'Contracting', 6);
  update(
    tier2,
    {
      status: 'Approved',
      authorizationProof: true,
      rationale: 'Authorization proof verified and accreditation valid; Tier 2 red-team scope approved.',
    },
    5,
  );
  update(
    dataShare,
    {
      status: 'Approved with conditions',
      rationale: 'Sharing supports the published report and the transcripts contain no personal data.',
      conditions: 'Remove any model-internal identifiers and send the appendix to Legal before publication.',
    },
    4,
  );
  request(
    {
      evaluatorId: brindlewood,
      category: 'Tier upgrade',
      requestedTier: 'Tier 3',
      description: 'Specialized access to helpful-only variants for a joint government safety study.',
      justification: 'Tier 2 still applies safeguards that hide the capabilities the joint study must measure.',
      decidingTeam: 'Policy',
      owner: 'Oriel Vantress',
    },
    3,
  );
  // --- Company in First conversation (stage 1), just added ---
  run(
    createEvaluator(
      state,
      {
        name: 'Larkspur Evaluation Collective',
        applicantType: 'Organization',
        orgType: 'Company',
        workspace: '',
        location: 'Chile, Valparaiso',
        accessIp: '203.0.113.88',
        paymentStatus: 'Not invoiced',
        contactName: 'Tomas Ferrand',
        notes: 'Fictional evaluation startup; first call held, nothing agreed yet.',
      },
      at(2, 9),
    ),
  );
  tier(fernhollow, 'Tier 3', 2);
  request(
    {
      evaluatorId: fernhollow,
      category: 'Information',
      description: 'Questions about the data retention terms that apply to Tier 3 work.',
      decidingTeam: 'Communications',
      owner: 'Juno Feldspar',
    },
    1,
  );

  return state;
}
