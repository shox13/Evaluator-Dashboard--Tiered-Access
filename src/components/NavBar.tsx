import { useEffect, useRef, useState } from 'react';
import { launchNewModel } from '../domain/actions';
import { href, navigate, type Route } from '../router';
import { useStore } from '../store/AppStore';
import { exportFileName, exportJson } from '../store/storage';
import { downloadText, plural } from '../format';
import { ConfirmDialog } from './ConfirmDialog';

const LINKS: { label: string; route: Route; matches: Route['name'][] }[] = [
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
        <AboutBubble />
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

/** Info button beside the title that opens a short description of the app underneath it. */
function AboutBubble() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [open]);

  return (
    <div className="about" ref={ref}>
      <button
        type="button"
        className="about-toggle"
        aria-expanded={open}
        aria-controls="about-bubble"
        aria-label="About this app"
        title="About this app"
        onClick={() => setOpen(!open)}
      >
        i
      </button>
      {open && (
        <div id="about-bubble" className="about-bubble" role="dialog" aria-label="About this app">
          <p>
            <strong>Evaluator Program Tracker</strong> keeps track of the external evaluators who test our models and
            the level of model access each one holds.
          </p>
          <ul>
            <li>
              <strong>Pipeline board:</strong> every evaluator, from first conversation to published report.
            </li>
            <li>
              <strong>Request queue:</strong> requests for model access, data, compute, tier upgrades and appeals,
              with review targets.
            </li>
            <li>
              <strong>Decision log:</strong> a permanent record of every stage, status and tier change.
            </li>
            <li>
              <strong>Tier guide:</strong> what each access tier allows and what it takes to get it.
            </li>
          </ul>
          <p className="muted">
            The app blocks changes that break program rules, such as giving a tier without accepted data retention
            or a valid accreditation. All data here is fictional and stays in this browser.
          </p>
        </div>
      )}
    </div>
  );
}
