import { href, type Route } from '../router';

const TABS: { label: string; route: Route; text: string }[] = [
  { label: 'Pipeline board', route: { name: 'board' }, text: 'Every evaluator, from first conversation to published report.' },
  {
    label: 'Request queue',
    route: { name: 'queue' },
    text: 'Requests for model access, data, compute, tier upgrades and appeals, with review targets.',
  },
  { label: 'Decision log', route: { name: 'log' }, text: 'A permanent record of every stage, status and tier change.' },
  { label: 'Tier guide', route: { name: 'tiers' }, text: 'What each access tier allows and what it takes to get it.' },
];

export function Home() {
  return (
    <section className="narrow">
      <div className="view-header">
        <h1>Evaluator Program Tracker</h1>
      </div>
      <p className="home-intro">
        Evaluator Program Tracker keeps track of the external evaluators who test our models and the level of model
        access each one holds.
      </p>
      <div className="home-tabs">
        {TABS.map((tab) => (
          <a key={tab.label} className="panel home-tab" href={href(tab.route)}>
            <h2>{tab.label}</h2>
            <p className="muted">{tab.text}</p>
          </a>
        ))}
      </div>
      <p className="muted">
        The app blocks changes that break program rules, such as giving a tier without accepted data retention or a
        valid accreditation. All data here is fictional and stays in this browser.
      </p>
    </section>
  );
}
