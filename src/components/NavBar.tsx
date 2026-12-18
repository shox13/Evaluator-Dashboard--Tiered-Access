import { useState } from 'react';
import { launchNewModel } from '../domain/actions';
import { href, navigate, type Route } from '../router';
import { useStore } from '../store/AppStore';
import { exportFileName, exportJson } from '../store/storage';
import { downloadText, plural } from '../format';
import { ConfirmDialog } from './ConfirmDialog';

const LINKS: { label: string; route: Route; matches: Route['name'][] }[] = [
  { label: 'Home', route: { name: 'home' }, matches: ['home'] },
  { label: 'Pipeline board', route: { name: 'board' }, matches: ['board', 'evaluator', 'newEvaluator'] },
  { label: 'Request queue', route: { name: 'queue' }, matches: ['queue', 'request'] },
  { label: 'Decision log', route: { name: 'log' }, matches: ['log'] },
  { label: 'Tier guide', route: { name: 'tiers' }, matches: ['tiers'] },
];

export function NavBar({ route }: { route: Route }) {
  const { state, run, reset, notify } = useStore();
  const [confirming, setConfirming] = useState<'reset' | 'model' | null>(null);
  const tiered = state.evaluators.filter((e) => e.tier || e.interimTier).length;

  const onExport = () => {
    const now = new Date();
    downloadText(exportFileName(now), exportJson(state, now));
    notify('ok', `Exported ${plural(state.evaluators.length, 'evaluator')}, ${plural(state.requests.length, 'request')} and ${state.log.length} log entries.`);
  };

  const onReset = () => {
    reset();
    setConfirming(null);
    navigate({ name: 'board' });
    notify('ok', 'Demo data restored.');
  };

  const onModelLaunch = () => {
    const result = run((s, now) => launchNewModel(s, now));
    setConfirming(null);
    if (result.ok) notify('ok', `Flagged ${plural(result.value, 'evaluator')} for re-review on the new model.`);
  };

  return (
    <header className="topbar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true" />
        <span className="brand-name">Evaluator Program Tracker</span>
        <span className="demo-label">Demo data: all fictional</span>
      </div>
      <nav aria-label="Main">
        {LINKS.map((link) => (
          <a
            key={link.label}
            href={href(link.route)}
            className={link.matches.includes(route.name) ? 'active' : undefined}
            aria-current={link.matches.includes(route.name) ? 'page' : undefined}
          >
            {link.label}
          </a>
        ))}
      </nav>
      <div className="utilities">
        <button type="button" onClick={() => setConfirming('model')}>
          New model launched
        </button>
        <button type="button" onClick={onExport}>
          Export JSON
        </button>
        <button type="button" onClick={() => setConfirming('reset')}>
          Reset to demo data
        </button>
      </div>

      {confirming === 'reset' && (
        <ConfirmDialog
          title="Reset to demo data?"
          confirmLabel="Reset"
          danger
          onConfirm={onReset}
          onCancel={() => setConfirming(null)}
        >
          <p>
            This replaces every evaluator, request and log entry with the original demo data. Your changes will be
            lost. Use Export JSON first if you want to keep them.
          </p>
        </ConfirmDialog>
      )}
      {confirming === 'model' && (
        <ConfirmDialog
          title="Record a new model launch?"
          confirmLabel="Flag for re-review"
          onConfirm={onModelLaunch}
          onCancel={() => setConfirming(null)}
        >
          <p>
            Every evaluator with a tier ({plural(tiered, 'evaluator')}) keeps that tier and is flagged for re-review on
            the new model. One log entry is written for each.
          </p>
        </ConfirmDialog>
      )}
    </header>
  );
}

