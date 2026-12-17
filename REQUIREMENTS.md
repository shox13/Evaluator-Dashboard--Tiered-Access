# Evaluator Program Tracker: Software Requirements (v1)

A small local web app for running an external AI evaluator program: it tracks each evaluator through the program's stages and logs every access request and decision. v1 covers design and first build only. Overdue alerts, weekly summaries and other improvements come later, after using v1.

All data in this app is fictional. Do not enter real employer, client or evaluator information.

## 1. Goals

1. Application review for evaluator.
2. See every evaluator's stage, and how long they have been in it, at a glance.
3. See every open access request, oldest first, and which team must decide it.
4. Record each decision with a written reason, so decisions can be reused and audited.

Out of scope for v1: user accounts, multiple users, email or Slack alerts, a backend server, and real integrations.

## 2. Tech stack <3> Hiellweoihwfjsdkl

| Choice | Value |
| --- | --- |
| App type | Single-page web app, runs locally in the browser |
| Framework | Vite + React + TypeScript |
| Styling | Plain CSS or Tailwind (builder's choice); clean and readable, no design polish needed |
| Storage | Browser localStorage, loaded from seed data on first run |
| Tests | Vitest for the data logic (age calculation, validation, logging) |
| Run command | `npm install` then `npm run dev` |

## 3. Data model

### 3.1 Program stages (in order)

1. First conversation
2. Scoping
3. Evaluator review (the application review: decide whether to accept the evaluator into the program)
4. Contracting
5. Onboarding
6. Active access
7. Report review
8. Published

### 3.2 Access tiers

The tiers borrow their structure from Anthropic's [Cyber Verification Program](https://www.anthropic.com/news/cyber-verification-program) (October 2026). That program has three tiers: Defense, Red Team, and Specialized Access. Each tier allows more, but it also narrows who can qualify, adds more vetting, and takes longer to review. The tiers below are fictional and are not Anthropic's real evaluator tiers.

| Tier | Name | Who qualifies | What it allows | Vetting and controls | Target review time |
| --- | --- | --- | --- | --- | --- |
| Tier 1 | Standard evaluation access | Organizations and individual researchers with a track record of published evaluations | Generally available models through the API, with standard safeguards | Identity check; data retention accepted | 5 days |
| Tier 2 | Red-team evaluation access | Organizations only | Everything in Tier 1, plus pre-release snapshots, higher rate limits, and fewer safeguard blocks for authorized testing. Blocks on catastrophic-harm actions stay on | Proof of the security controls this tier requires; scope of authorized testing | 21 days; Tier 1 is granted while the review runs |
| Tier 3 | Specialized evaluation access | A small set of verified organizations, for example government safety institutes | Everything in Tier 2, plus helpful-only variants, deeper logging, or internal tooling | Must show why Tier 2 is not enough; joint review with an external partner such as a government body | 45 days |

These apply to every tier:

- The evaluator must accept data retention so the program can monitor for misuse. No tier is assigned until this is recorded.
- Access is assigned to a named workspace, not to the whole organization.
- An evaluator blocked on work its tier should allow can file an appeal, which is tracked as a request.
- When a new model launches, evaluators keep their tier and are flagged for re-review on the new model.

### 3.3 Evaluator

| Field | Type | Notes |
| --- | --- | --- |
| id | string | Generated |
| name | string | Fictional organization or researcher name |
| applicantType | enum | Organization, Individual |
| orgType | enum | Nonprofit lab, Government institute, Academic group, Company |
| stage | Stage | See 3.1 |
| tier | Tier or none | Current access tier |
| interimTier | Tier or none | Tier held while a higher-tier review is open (see 3.2) |
| dataRetentionAccepted | boolean | Must be true before any tier is assigned |
| controlsVerified | boolean | Proof of security controls received for the current tier |
| workspace | string | Named workspace the access is assigned to |
| location | string | Country and city, entered by the program manager |
| accessIp | string | IP address the evaluator's access comes from, entered by hand from access records. Validate IPv4 or IPv6 format. Demo data must use the reserved documentation ranges (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24) |
| paymentStatus | enum | Not invoiced, Invoiced, Paid, Overdue, Waived |
| accreditations | list | Zero or more accreditation records (see 3.6) |
| needsModelReReview | boolean | Set when a new model launches |
| contactName | string | Fictional person |
| stageEnteredAt | date | Set automatically when stage changes |
| notes | string | Optional |

### 3.4 Access request

| Field | Type | Notes |
| --- | --- | --- |
| id | string | Generated |
| evaluatorId | string | Must match an evaluator |
| category | enum | Model access, Data, Compute, Tooling, Information, Tier upgrade, Appeal |
| description | string | Required, what is being asked for |
| requestedTier | Tier or none | Required for Tier upgrade requests |
| justification | string | Required for Tier upgrade requests: what the evaluator cannot do at its current tier |
| authorizationProof | boolean | Required true before a Tier 2 or Tier 3 upgrade is approved |
| externalReviewRequired | boolean | Set automatically to true for Tier 3 requests |
| reviewDueAt | date | openedAt plus the tier's target review time (see 3.2) |
| decidingTeam | enum | Research, Security, Legal, IT, Policy, Communications |
| owner | string | Person driving the request (fictional) |
| status | enum | Open, In review, Approved, Approved with conditions, Denied, Escalated |
| openedAt | date | Set on creation |
| decidedAt | date or none | Set when status becomes Approved, Approved with conditions or Denied |
| rationale | string | Required for any decision or escalation (see 5) |
| conditions | string | Required when status is Approved with conditions |

### 3.5 Log entry

Created automatically; never edited or deleted by the user.

| Field | Type | Notes |
| --- | --- | --- |
| id | string | Generated |
| timestamp | datetime | When the change happened |
| kind | enum | Stage change, Request created, Status change |
| evaluatorId | string | |
| requestId | string or none | |
| from / to | string | Old and new stage or status |
| rationale | string | Copied from the request when relevant |

### 3.6 Accreditation

| Field | Type | Notes |
| --- | --- | --- |
| body | string | Name of the accreditation body (fictional in demo data) |
| certificateNumber | string | Required |
| certificateFile | string | File name of the uploaded certificate (PDF or image), stored in the browser |
| issuedAt | date | Required |
| expiresAt | date or none | Optional |

## 4. Views

### 4.1 Pipeline board

- One column per stage, in the order in 3.1.
- Each evaluator is a card showing: name, org type, tier, location, payment status, days in current stage, and count of open requests.
- The user can move an evaluator to another stage from the card (a dropdown is fine; drag and drop is optional).
- Every stage change creates a log entry and resets days in stage.

### 4.2 Request queue

- A table of all requests, open ones first, sorted by age (oldest first).
- Columns: evaluator, category, description (truncated), deciding team, owner, status, age in days.
- Filters: status, deciding team, evaluator.
- Age badge: neutral under 5 days, amber at 5 to 10 days, red over 10 days. Put the 5 and 10 thresholds in one config file.
- Button to create a new request.

### 4.3 Request detail

- Opens from the queue. Shows all fields and lets the user edit them.
- Shows this request's log history underneath.

### 4.4 Decision log

- All log entries, newest first.
- Filter by evaluator and by kind.

### 4.5 Navigation and utilities

- Top navigation between the four views.
- A visible "Demo data: all fictional" label.
- "Reset to demo data" button, with a confirm step.
- "Export JSON" button that downloads all evaluators, requests and log entries.

## 5. Rules

1. A request cannot be set to Approved, Approved with conditions, Denied or Escalated without a rationale of at least 20 characters.
2. Approved with conditions also requires the conditions field.
3. Setting a decided status fills decidedAt. Moving back to Open or In review clears it.
4. Age in days = days from openedAt to decidedAt, or to today if undecided.
5. Days in stage = days from stageEnteredAt to today.
6. Every stage change, request creation and status change writes one log entry.
7. Deleting an evaluator is not allowed in v1. Log entries cannot be deleted.
8. No tier can be assigned to an evaluator unless dataRetentionAccepted is true.
9. Individuals can hold Tier 1 only. Tier upgrade requests to Tier 2 or 3 from an individual are rejected with a clear message.
10. A Tier upgrade request needs requestedTier and a justification. It cannot be approved until authorizationProof is true.
11. When a Tier 2 or Tier 3 upgrade request is opened, the evaluator gets Tier 1 as interimTier if it holds no tier yet. Approval sets tier to requestedTier and clears interimTier.
12. Tier 3 requests set externalReviewRequired to true and show an "External review" badge in the queue.
13. A request past its reviewDueAt shows a red "Past review target" badge.
14. A "New model launched" button sets needsModelReReview on every evaluator with a tier and writes one log entry each.
15. An evaluator must be accredited by at least one accreditation body and provide a certificate before getting model access. Until the evaluator has at least one accreditation with a certificate number, an uploaded certificate file, and no past expiry date, the app blocks three things: assigning any tier (including interim Tier 1), moving the evaluator to Active access, and approving any Model access request. The error message names what is missing.

## 6. Demo data

- 3 fictional evaluators at different stages, for example one in Scoping, one in Active access, one in Report review. Make one an individual researcher at Tier 1.
- 1 open Tier 2 upgrade request with Tier 1 as interim access, and 1 open Tier 3 request flagged for external review.
- 1 Appeal request.
- Give 2 evaluators a valid fictional accreditation with a certificate. Leave the evaluator in Scoping without one.
- Give each evaluator a fictional location, a documentation-range IP address and a payment status, with at least one Overdue.
- 10 fictional requests spread across all categories and deciding teams, with a mix of statuses, and with opened dates from 1 to 20 days ago so every age badge colour appears.
- At least 2 decided requests with rationales, and 1 Approved with conditions.
- Log entries that match the demo history.
- Use clearly made-up names. No real organizations or people.

## 7. Acceptance criteria

- [ ] `npm run dev` starts the app with the demo data loaded.
- [ ] The pipeline board shows all 8 stages and all 3 demo evaluators in the right columns.
- [ ] Moving an evaluator to a new stage updates the board, resets days in stage, and adds a log entry.
- [ ] The request queue lists all 10 requests, oldest open request first, with the right badge colours.
- [ ] Filters on the queue work alone and together.
- [ ] Trying to deny a request with no rationale shows an error and does not save.
- [ ] Approving with conditions but no conditions shows an error and does not save.
- [ ] A new request appears in the queue and creates a log entry.
- [ ] Data survives a page reload.
- [ ] Reset restores the demo data; Export downloads a JSON file.
- [ ] Assigning a tier to an evaluator without accepted data retention shows an error and does not save.
- [ ] An individual cannot be upgraded past Tier 1.
- [ ] Opening a Tier 2 upgrade gives the evaluator Tier 1 as interim access; approving it moves them to Tier 2.
- [ ] Tier 3 requests show the External review badge, and overdue requests show Past review target.
- [ ] "New model launched" flags every evaluator with a tier for re-review.
- [ ] Entering an invalid IP address shows an error and does not save.
- [ ] The pipeline card shows the payment status, with Overdue highlighted.
- [ ] An evaluator with no valid accreditation cannot get a tier, move to Active access, or have a Model access request approved.
- [ ] Adding an accreditation with a certificate file lifts the block.
- [ ] `npm test` passes, covering rules 1 to 15.

## 8. Build plan for Claude Code

Work in small steps and commit after each one, so you can show how the tool evolved.

1. **Set up.** Create an empty folder, put this file in it as `REQUIREMENTS.md`, open a terminal there and run `claude`.
2. **Plan first.** Prompt: *"Read REQUIREMENTS.md. Before writing code, give me a short plan: file structure, components, and how you will store data. Ask me about anything unclear."* Review the plan and answer its questions.
3. **Data layer and tests.** Prompt: *"Build the data model, demo data and rules from sections 3, 5 and 6, with Vitest tests for every rule. No UI yet."* Run `npm test`.
4. **Views.** Prompt: *"Now build the four views in section 4, using the data layer."* Run `npm run dev` and click through it.
5. **Check.** Prompt: *"Go through the acceptance criteria in section 7 one by one and tell me which pass. Fix any that fail."*
6. **Use it.** Work through the demo requests as if you ran the program. Write down what is slow or confusing. Those notes drive version 2.
