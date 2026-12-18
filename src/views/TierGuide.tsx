import { TIER_REVIEW_DAYS } from '../config';
import { TIERS, type Tier } from '../domain/types';
import { plural } from '../format';
import { href } from '../router';
import { useStore } from '../store/AppStore';

interface TierInfo {
  name: string;
  summary: string;
  whoQualifies: string;
  allows: string[];
  vetting: string[];
  appChecks: string[];
}

// Tier descriptions follow REQUIREMENTS.md section 3.2. The "appChecks" lists describe only what
// the rules in domain/actions.ts and domain/validation.ts actually enforce, so keep them in step.
const TIER_INFO: Record<Tier, TierInfo> = {
  'Tier 1': {
    name: 'Standard evaluation access',
    summary: 'The entry tier. Most evaluators start here.',
    whoQualifies: 'Organizations and individual researchers with a track record of published evaluations.',
    allows: ['Generally available models through the API, with standard safeguards.'],
    vetting: ['Identity check.', 'Data retention accepted, so the program can monitor for misuse.'],
    appChecks: [
      'Data retention must be accepted before the tier can be assigned.',
      'The evaluator needs a valid accreditation: a certificate number, an uploaded certificate file and no past expiry date.',
    ],
  },
  'Tier 2': {
    name: 'Red-team evaluation access',
    summary: 'For organizations doing authorized red-team testing.',
    whoQualifies: 'Organizations only. Individual researchers cannot hold Tier 2.',
    allows: [
      'Everything in Tier 1.',
      'Pre-release model snapshots and higher rate limits.',
      'Fewer safeguard blocks for authorized testing. Blocks on catastrophic-harm actions stay on.',
    ],
    vetting: ['Proof of the security controls this tier requires.', 'A defined scope of authorized testing.'],
    appChecks: [
      'Everything Tier 1 checks.',
      'Individuals are blocked from requesting or holding it.',
      'An upgrade request needs a justification of what the evaluator cannot do at its current tier.',
      'Authorization proof must be recorded before the upgrade can be approved.',
      'While the review runs, an evaluator with no tier gets Tier 1 as interim access.',
    ],
  },
  'Tier 3': {
    name: 'Specialized evaluation access',
    summary: 'The most restricted tier, for a small set of verified organizations.',
    whoQualifies: 'A small set of verified organizations, for example government safety institutes.',
    allows: ['Everything in Tier 2.', 'Helpful-only model variants, deeper logging, or internal tooling.'],
    vetting: [
      'The evaluator must show why Tier 2 is not enough.',
      'Joint review with an external partner, such as a government body.',
    ],
    appChecks: [
      'Everything Tier 2 checks.',
      'Every Tier 3 request is flagged for external review and shows the External review badge in the queue.',
    ],
  },
};

export function TierGuide() {
  const { state } = useStore();
  const holding = (tier: Tier) => state.evaluators.filter((e) => e.tier === tier).length;
  const interim = (tier: Tier) => state.evaluators.filter((e) => e.interimTier === tier).length;

  return (
    <section className="narrow">
      <div className="view-header">
        <h1>Tier guide</h1>
      </div>
      <p className="muted">
        Each tier allows more than the one before it, but fewer evaluators qualify, vetting goes deeper and reviews
        take longer. These tiers are fictional and are not Anthropic's real evaluator tiers.
      </p>

      <div className="tier-ladder">
        {TIERS.map((tier, i) => {
          const info = TIER_INFO[tier];
          const interimCount = interim(tier);
          return (
            <article key={tier} className="panel tier-card">
              <header className="tier-card-header">
                <span className="tier-step" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <h2>
                    {tier}: {info.name}
                  </h2>
                  <p className="muted tier-summary">{info.summary}</p>
                </div>
                <div className="tier-meta">
                  <span className="badge badge-plain">Review target {plural(TIER_REVIEW_DAYS[tier], 'day')}</span>
                  <span className="badge badge-plain">
                    Held by {plural(holding(tier), 'evaluator')}
                    {interimCount > 0 && `, ${interimCount} interim`}
                  </span>
                </div>
              </header>
              <dl className="tier-facts">
                <dt>Who qualifies</dt>
                <dd>{info.whoQualifies}</dd>
                <dt>What it allows</dt>
                <dd>
                  <ul>
                    {info.allows.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </dd>
                <dt>Vetting</dt>
                <dd>
                  <ul>
                    {info.vetting.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </dd>
                <dt>What this app checks</dt>
                <dd>
                  <ul>
                    {info.appChecks.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </dd>
              </dl>
            </article>
          );
        })}
      </div>

      <div className="panel">
        <h2>Rules for every tier</h2>
        <ul className="tier-rules">
          <li>No tier, including interim Tier 1, is assigned until data retention is accepted and the evaluator holds a valid accreditation.</li>
          <li>An evaluator cannot move to Active access, or have a Model access request approved, without a valid accreditation.</li>
          <li>
            To move up a tier, open a Tier upgrade request in the <a href={href({ name: 'queue' })}>request queue</a>. It
            must ask for a higher tier than the one the evaluator already holds.
          </li>
          <li>An evaluator blocked on work its tier should allow can file an Appeal request.</li>
          <li>When a new model launches, every evaluator keeps its tier and is flagged for re-review on the new model.</li>
          <li>Every tier change is written to the <a href={href({ name: 'log' })}>decision log</a>.</li>
        </ul>
      </div>
    </section>
  );
}
