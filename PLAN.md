# Evaluator Program Tracker: Build Plan (v1)

Companion to `REQUIREMENTS.md`. Records the agreed structure and the decisions made where the requirements were unclear.

## File structure

```
App/
  REQUIREMENTS.md, PLAN.md
  package.json, vite.config.ts, tsconfig.json, index.html
  src/
    main.tsx, App.tsx, styles.css      plain CSS
    config.ts            age-badge thresholds (5, 10), tier review days (5/21/45), storage key
    domain/              pure TypeScript, no React
      types.ts           Stage, Tier, Evaluator, AccessRequest, LogEntry, Accreditation
      dates.ts           ageInDays, daysInStage, reviewDueAt
      validation.ts      IP check, rationale/conditions, valid accreditation, tier eligibility
      actions.ts         createEvaluator, updateEvaluator, moveStage, assignTier,
                         addAccreditation, createRequest, updateRequest, launchNewModel
      seed.ts            demo data (section 6)
      *.test.ts          Vitest tests, grouped by rule 1-15
    store/
      storage.ts         load/save/reset localStorage, export JSON
      AppStore.tsx       React context: state, plus dispatch that calls actions.ts
    views/
      PipelineBoard.tsx, RequestQueue.tsx, RequestDetail.tsx, DecisionLog.tsx,
      EvaluatorDetail.tsx
    components/
      NavBar, AgeBadge, StatusBadge, RequestForm, AccreditationForm, ConfirmDialog
```

## Architecture

- Every change goes through a pure function in `domain/actions.ts`. It returns either a new state (with its log entries added) or an error message that names what is missing. The UI cannot skip a rule, and all rules are testable without any UI.
- Views only read state and call actions. Navigation uses hash routing (`#/board`, `#/queue`, `#/requests/:id`, `#/evaluators/:id`, `#/log`), so there is no router library.
- The nav bar holds the four views, the "Demo data: all fictional" label, Reset (with a confirm step), Export JSON and "New model launched".

## Storage

- All data is one object, `{ schemaVersion, evaluators, requests, log }`, saved in localStorage under one key after every successful change.
- If the key is missing, unreadable or an older version, the app loads the demo data. Reset uses the same path.
- Dates are stored as ISO strings. Demo dates are set relative to the first load, so every age-badge colour appears whatever day the app runs.
- The log is append-only. Nothing deletes evaluators or log entries.

## Decisions (answers to open questions)

1. **Evaluator editing.** Add an Evaluator detail view, opened from a pipeline card, for editing tier, data retention, IP address, accreditations, payment status and other fields. v1 can also create new evaluators.
2. **Certificate files.** Store only the file name plus a `certificateAttached` flag. File contents are not stored.
3. **Tier 2/3 request without accreditation.** Creating the request is rejected with an error that gives the reason, for example "No accreditation held". No request is created and no interim tier is given.
4. **Review due date for requests that aren't tier upgrades.** Use the evaluator's current tier, then its interim tier, and fall back to Tier 1 (5 days) if it has neither.
5. **Log entry types.** Besides Stage change, Request created and Status change, the log also has: Evaluator created, Tier change, Accreditation added, and Model re-review (one per evaluator flagged by "New model launched").
6. **Git.** The folder is a git repository. Commit after each build step.
