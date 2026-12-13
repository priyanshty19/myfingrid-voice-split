# Codebase map

Updated: 13 December 2026. Source baseline: PR #60 (`e268f59`) on `origin/main`, plus `fix/personal-voice-and-groups`.
This maps the checked-out implementation, not the configuration or verification status of the live deployment.

## Start here

- [AGENTS.md](../AGENTS.md): working agreements and owner-approved boundaries; later instructions supersede historical ones.
- [README](../README.md): local startup and product overview. Some early interaction descriptions are historical; current recording uses tap to start/stop.
- [ENGINEERING_PLAN.md](ENGINEERING_PLAN.md): Personal/Business expansion and phase decisions.
- [SMART_SPLIT_PLAN.md](SMART_SPLIT_PLAN.md): Personal split detail; [KHATA.md](KHATA.md) and [PAYMENTS.md](PAYMENTS.md): Business behavior and simulated payments.
- [BUILD_LOG.md](BUILD_LOG.md): implementation history and checks actually performed.
- [COMMANDS.md](COMMANDS.md), [DEMO_SCRIPT.md](DEMO_SCRIPT.md), [HOSTING.md](HOSTING.md), [GROQ_SETUP.md](GROQ_SETUP.md): examples, rehearsal and configuration.

## Runtime and entry points

The client is plain browser JavaScript with ES modules, HTML and CSS. There is no React framework or frontend application server. The presented app is Personal-only. Business/Khata source and stored data are frozen; its switch, screens and tour copy are unavailable. Startup ignores remembered Business mode and voice cannot enter it. The historical modes have separate ledger models and save paths.

| Entry | Responsibility |
| --- | --- |
| [public/index.html](../public/index.html), [public/styles.css](../public/styles.css) | Responsive workspace, dialogs, controls and styling. |
| [public/app.js](../public/app.js) | Main composition root: Personal UI, mode routing, microphone, review/save handlers, account/profile settings, receipt and recurring flows, cloud/store wiring. |
| [public/access-gate.js](../public/access-gate.js) | Shows a neutral startup screen until Clerk resolves the session. Signed-in users enter their workspace while their profile loads. Signed-out users see the landing page. Also handles delayed or failed checks, sign-in prompts and sign-out cleanup. |
| [public/mode.js](../public/mode.js) | Personal/Business selection, persisted mode and whole-command mode switching. |
| [public/khata/khata-screen.js](../public/khata/khata-screen.js) | Business screen/controller: entry flow, previews, saving, collections, payouts and GST screens. |
| [public/pay/index.html](../public/pay/index.html), [public/pay/pay.js](../public/pay/pay.js) | Separate simulated pay-link page; local demo or server-backed mock payment requests. |
| [server.mjs](../server.mjs) | Local/Docker Node HTTP server: public assets, `/health`, shared API handlers and CSP. |
| [lib/router.js](../lib/router.js), [api/](../api/) | Shared handler table and thin Vercel function adapters. |

## Shared voice and interpretation

| Files | Responsibility |
| --- | --- |
| [voice-speech.js](../public/voice-speech.js), [speech.js](../public/speech.js), [tap-to-speak.js](../public/tap-to-speak.js) | Groq MediaRecorder transcription when configured, browser recognition fallback without a key, cancellation, recording limits and tap toggle. Personal failures can retain one recording in memory for 120 seconds with at most two explicit retries; close, edits, hide and account changes clear it. The earlier hold-to-speak adapter has been removed. |
| [capture-review.js](../public/capture-review.js), [best-hearing.js](../public/best-hearing.js) | Capture/review coordination and choosing among recognition alternatives. |
| [auto-language.js](../public/auto-language.js), [hinglish.js](../public/hinglish.js), [language.js](../public/language.js) | Language inference, editable Hindi/Roman Hinglish presentation/source mapping, labels and name/pronoun helpers. |
| [numbers.js](../public/numbers.js), [word-roles.js](../public/word-roles.js), [name-match.js](../public/name-match.js), [member-entry.js](../public/member-entry.js) | Exact money parsing, role highlighting, explicit name handling/suggestions and member-list input. |
| [ai-client.js](../public/ai-client.js), [ai-runner.js](../public/ai-runner.js) | API requests, cancellation/timeouts, freshness checks and deterministic fallback. |
| [ai-fields.js](../public/ai-fields.js), [shared-ai-validation.js](../public/shared-ai-validation.js), [khata-fields.js](../public/khata/khata-fields.js) | Separate legacy Personal, shared Personal and Business contracts. Shared fields have semantic descriptions, deterministic intent prechecks and literal evidence checks. |
| [shared-ai-fields.js](../public/shared-ai-fields.js), [abortable.js](../public/abortable.js) | Freeze the selected group/speaker context, map validated proposals to review rows, retain known facts and reject conflicting money/people/shares; cancellation also bounds token providers that ignore signals. |
| [lib/transcribe-endpoint.js](../lib/transcribe-endpoint.js), [api/transcribe.js](../api/transcribe.js) | Validated audio upload, guest quota and server-only Whisper Large V3 transcription. Optional verified Personal attempt headers persist the resulting words or failure in private diagnostics; audio is never persisted. |
| [lib/groq.js](../lib/groq.js), [lib/interpret-endpoint.js](../lib/interpret-endpoint.js) | Mode-specific prompts/provider calls, input validation, guest authentication/usage reservation and safe diagnostics. Model choices live here; do not duplicate them in UI code. |

Normal path: capture or type words → normalize/source mapping → mode-specific rule flow → optional AI when needed → validate proposed fields → editable review → explicit confirmation → ledger commit. AI extracts proposed values; deterministic code computes shares. A microphone or model result cannot save by itself.

## Personal ledger

| Files | Responsibility |
| --- | --- |
| [workspace-voice.js](../public/workspace-voice.js), [conversation.js](../public/conversation.js) | Workspace routing, groups/members, expense clarification, identities, correction, balance queries and preview state. |
| [domain.js](../public/domain.js) | Canonical ledger validation, exact equal shares, expense/group/member commits, balances, simplification, IST dates and fictional seed data. |
| [split-engine.js](../public/split-engine.js), [split-editor.js](../public/split-editor.js) | Deterministic exact/percentage/share splits, remainder allocation and editable split controls. |
| [expense-batch.js](../public/expense-batch.js) | Validate and commit multiple expenses, optionally with a new group, as one snapshot with stable request IDs. |
| [balance-view.js](../public/balance-view.js) | Perspective-aware balance/payment labels; presentation is separate from balance arithmetic. |
| [recurring.js](../public/recurring.js) | Weekly/monthly templates, due-date drafts, skips and pause/resume. Waiting occurrences do not affect balances. |
| [storage.js](../public/storage.js) | Validated local ledger load/persist/reset with expected-snapshot checks. |
| [ledger-chain.js](../public/ledger-chain.js) | Hash-linked change history, browser-held signing key and verification. Tamper evidence, not authentication or a public blockchain. |

Personal state is stored under `myfingrid-voice-split:v1`. Schemas 1/2 remain readable; the first non-equal save upgrades to schema 3. Group/member identifiers stay stable. Speaker and payer are separate; named expenses can omit attribution, while personal pronouns require context. Manual, voice and batch saves retain shared validation and confirmation safeguards.

### Itemized bills

- [receipt-split.js](../public/receipt-split.js): item eligibility, per-item and whole-bill equal/exact/percent/ratio/remainder allocation, scoped proportional charges, percentage recomputation and printed-total reconciliation. Explicitly empty consumers and OCR check flags block review.
- [receipt-review.js](../public/receipt-review.js), [invoice-conversation.js](../public/invoice-conversation.js), [receipt-words.js](../public/receipt-words.js): atomic typed/spoken invoice turns, line corrections, duplicate-item clarification, diets and allocations. Manual edits retain their original line until finished or cancelled. Shared invoices require explicit participants and payer. Structured pre-review editor work recovers through account/group-scoped session storage in the same tab; audio and raw transcript are excluded. Unknown former members block review.
- [meal-preferences.js](../public/meal-preferences.js): per-group drinks/diet settings, validated and saved only with confirmation.
- [receipt-scan.js](../public/receipt-scan.js): resize/re-encode photos and request a reading; [receipt-pdf.js](../public/receipt-pdf.js): render only PDF page 1 locally using bundled pdf.js.
- [lib/receipt-reader.js](../lib/receipt-reader.js): vision model/prompt and reading checks; [lib/receipt-endpoint.js](../lib/receipt-endpoint.js): image validation, shared guest quota and request boundary.

A scan fills a review, never a saved expense. Confirmed bills save as an ordinary exact split plus a validated receipt summary. Photos/PDFs are not ledger attachments; only the rendered image is sent for reading.

## Business khata

| Files in public/khata | Responsibility |
| --- | --- |
| [khata-domain.js](../public/khata/khata-domain.js), [khata-seed.js](../public/khata/khata-seed.js) | Khata state, entries, parties, balances, invariants, request IDs/version checks and fictional fixtures. |
| [khata-flow.js](../public/khata/khata-flow.js), [khata-parse.js](../public/khata/khata-parse.js), [khata-rules.js](../public/khata/khata-rules.js) | Command state machine, deterministic parsing and business validation. |
| [khata-words.js](../public/khata/khata-words.js), [due-dates.js](../public/khata/due-dates.js), [summary.js](../public/khata/summary.js) | Language helpers, due-date interpretation, Aaj Ka Hisaab and party summaries/reminders. |
| [khata-ui.js](../public/khata/khata-ui.js), [collect-ui.js](../public/khata/collect-ui.js), [payouts-ui.js](../public/khata/payouts-ui.js), [gst-ui.js](../public/khata/gst-ui.js) | Business rendering and dedicated collection, payout and GST interactions. |
| [khata-store.js](../public/khata/khata-store.js) | LocalKhataStore and CloudKhataStore; validated commits, versions and conflict handling. |
| [shop-client.js](../public/khata/shop-client.js) | Clerk-authenticated shop API, owner/staff invitations, approval calls and visible-page version polling. |
| [reconcile.js](../public/khata/reconcile.js), [mock-rail.js](../public/khata/mock-rail.js), [upi.js](../public/khata/upi.js) | Mock events, exact-reference reconciliation, suggested matches and payment-link helpers. |
| [payouts.js](../public/khata/payouts.js), [pin.js](../public/khata/pin.js) | Payout lifecycle and local demo PIN approval. Account-owned shops use server approval with recent email-code reauthentication. |
| [gst.js](../public/khata/gst.js), [mandates.js](../public/khata/mandates.js) | GST records and simulated AutoPay/reminder lifecycle. |

Business local state uses `myfingrid-voice-split:khata:v1`. Guest cloud state and account-owned shops use separate authorization paths. Payments are simulated: [lib/payments/rail.js](../lib/payments/rail.js) keeps real adapters disabled. Voice can queue a payout, never approve or send it. Reminders are merchant-sent links, not automatic outbound messages. Read-aloud is off except the explicitly requested summary control.

## Accounts, cloud and server boundaries

- [account.js](../public/account.js) loads headless Clerk sign-in, required to enter the workspace; [profile-rules.js](../public/profile-rules.js) and [upi-rules.js](../public/upi-rules.js) share input rules. Member personas do not become authenticated accounts by selection.
- [cloud.js](../public/cloud.js) connects anonymous Supabase guests and exposes Personal/Business cloud adapters; [cloud-sync.js](../public/cloud-sync.js) coordinates Personal backup/conflict handling. A guest ledger is browser-specific, not automatically shared across devices.
- [lib/clerk-auth.js](../lib/clerk-auth.js) verifies Clerk tokens and verified addresses; [lib/supabase-server.js](../lib/supabase-server.js) wraps privileged database/RPC operations.
- [lib/upi-crypto.js](../lib/upi-crypto.js) encrypts profile UPI IDs. They are not ledger fields or payment authorization.
- [payment-qr.js](../public/payment-qr.js) reveals the signed-in owner's UPI ID only on request and builds a local payment QR with optional exact amount. App links hand off to the payer's UPI app; no payment confirmation or ledger settlement is inferred. Account onboarding requires a username, accepts an optional UPI ID and resumes incomplete profiles.
- [lib/http.js](../lib/http.js) and [lib/csp.js](../lib/csp.js) hold shared request/error/diagnostic and content-security policy helpers.

| API route | Handler | Purpose |
| --- | --- | --- |
| `/api/interpret` | [interpret-endpoint.js](../lib/interpret-endpoint.js) | Capability check and optional Personal/Business text interpretation. |
| `/api/receipt` | [receipt-endpoint.js](../lib/receipt-endpoint.js) | Capability check and bill-image interpretation. |
| `/api/profile` | [profile-endpoint.js](../lib/profile-endpoint.js) | Verified account's profile and username. |
| `/api/upi` | [upi-endpoint.js](../lib/upi-endpoint.js) | Owner-only optional UPI ID, masked by default. |
| `/api/khata` | [khata-endpoint.js](../lib/khata-endpoint.js) | Account-owned shops, versioned saves, staff membership/invites and payout approval. |
| `/api/demo` | [demo.js](../lib/demo.js) | Simulated server pay-link actions. |
| `/api/webhooks/mock` | [webhooks.js](../lib/webhooks.js) | Signed mock payment events and reconciliation. |

Publishable browser settings come from [cloud-config.js](../public/cloud-config.js) and [auth-config.js](../public/auth-config.js), generated at build time when configured. Server credentials stay in environment variables; see [.env.example](../.env.example) for names and placeholders. No secret values belong in this map, public assets, logs or output artifacts. Mumbai hosting does not guarantee India-only processing by speech/AI providers.

## Database files and operations

[supabase/migrations/](../supabase/migrations/) is the SQL source of truth:

| Migration group | Contents |
| --- | --- |
| `20261127*` and `20261128*` | Private guest ledger, constraints/privileges and membership versions. |
| `20261129152814` | Durable AI usage reservation. |
| `20261209120000`, `20261209140000` | Personal schema 3 and server khata. |
| `20261209160000`, `20261209180000` | Optional demo-day AI allowance and unique khata pay-link claims. |
| `20261210090000`, `20261210120000`, `20261210130000` | Append-only Personal history, profiles and encrypted profile UPI. |
| `20261210150000`, `20261210170000` | Account-owned merchants and staff invitations/membership. |

[scripts/owner-sql.mjs](../scripts/owner-sql.mjs) generates [supabase/owner-steps/](../supabase/owner-steps/): catch-up, rerunnable application and checks. `npm run owner-sql` generates files; it does not apply SQL. It deliberately excludes the optional quota increase. [supabase/tests/](../supabase/tests/) contains database/RLS regression scripts, separate from the Node suite. Files being present does not establish that migrations have been applied live; live migration, quota and deployment changes require owner authorization.

## Build, verification and change locations

| Command/file | Purpose |
| --- | --- |
| `npm ci` | Install pinned dependencies for build/tests. Node.js 22+ is required. |
| `npm start` / `npm run dev` | Serve `public/` locally, optionally with `.env.local`; dev watches server changes. |
| `npm run check` | [scripts/check.mjs](../scripts/check.mjs): JavaScript syntax checks. |
| `npm test` | Node tests in [test/](../test/); no real microphone/model accuracy is implied. |
| `npm run build` | [scripts/build.mjs](../scripts/build.mjs): copy app to `dist/`, bundle Supabase, copy QR/pdf.js assets and licenses, generate public configuration, join the app’s own modules into one minified `dist/app.js` (Supabase, QR and pdf.js stay separate), scan for server secrets. `npm start` serves the separate source modules. |
| `npm run test:cloud` | [scripts/verify-cloud.mjs](../scripts/verify-cloud.mjs): separate configured cloud verification. |
| [Dockerfile](../Dockerfile), [docker-compose.yml](../docker-compose.yml) | Key-free container startup and loopback port 8080. |
| [vercel.json](../vercel.json) | Static output, API runtimes/region, headers and build checks. |
| [.github/workflows/checks.yml](../.github/workflows/checks.yml) | Node checks/tests/build plus actual key-free Docker startup in CI. |

Tests generally mirror feature names: `ledger`, `settlements`, `split-engine`, `batch`, `voice`, `speech`, `tap-to-speak`, `receipt-*`, `recurring`, `ledger-chain`, `khata-*`, `clerk-profile`, `upi`, `server` and `owner-sql`. `*-ui` and controlled speech tests use substitutes; device speech checks must be recorded separately.

For a UI change, start in `app.js` or `khata-screen.js` and the HTML/CSS. For money or saved-state changes, start in the relevant domain/split engine and its tests. For AI failures, inspect the mode schema, `ai-runner.js`, handler and provider module; keep source evidence validation. For storage conflicts, inspect the store/cloud adapter and matching SQL constraints before changing retries.

Original brand assets and provenance are under [public/assets/brand/](../public/assets/brand/); the self-hosted Anek fonts, their licence and source are under [public/assets/fonts/](../public/assets/fonts/). `dist/` is generated output. Local `output/`, `.local/`, environment files and pitch artifacts are not authoritative application source.

Update this map when adding/removing an entry point, API, state schema, major feature module or operational command. Verify links against the checkout, record the new source baseline/date, and distinguish implementation from deployment evidence.


Sign-in protection: `lib/csp.js` and `vercel.json` must allow Clerk Protect script/frame hosts and non-default HTTPS connection ports. `test/clerk-profile.test.js` checks those requirements and parity. `public/styles.css` owns email/code submit spacing; `public/account.js` still uses Clerk's legacy custom email-code API. Real challenge-mode compatibility is a separate verification from mocked email-code tests; see `docs/HOSTING.md`.


`public/account.js` also derives `signInSite` from the production publishable key and current hostname. `public/app.js` shows the main-site link in `signInDomainNotice` on unsupported production origins, before loading Clerk or sending email. It never moves browser/guest storage between origins. Account UI and Clerk profile tests cover this guard and readable non-JSON provider errors.

Email-code completion: `public/account.js` retains Clerk’s verified signup/completed session across failed setup or activation, coalesces duplicate submits, and checks cancellation before activation. A verified `missing_requirements` signup resumes with `SignUp.update({})`; it never supplies invented required fields or treats verification alone as a session. `test/clerk-profile.test.js` covers retries, missing fields, duplicate events and cancelled completion.

Profile recovery: `public/app.js` keeps sign-in and profile loading separate. `profileLoadState` in `public/index.html` shows loading/failure and a retry inside the account dialog. Missing handles resume username + optional UPI onboarding when the request succeeds. Clerk session notifications close stale sign-in forms; authenticated email submissions route to Profile. Concurrent profile requests share one load; `public/account.js` rejects responses after a session/account switch. Controlled coverage lives in `test/account-screen.test.js` and `test/clerk-profile.test.js`.


## Account-owned shared groups (first step)

This is a separate membership model from the anonymous guest ledger and Business shops. Existing group/expense mathematics, browser personas and private backups remain on their original path. The membership foundation below is extended by the shared expense and settlement sections that follow. Guest-ledger migration remains separate.

| File | Responsibility |
| --- | --- |
| [shared-groups.js](../public/shared-groups.js) | Account group cards/inbox, exact account selection, editable create/invite/respond/revoke review, explicit Good to go, polling, failed-write recovery and account/cancellation guards. |
| [shared-groups-client.js](../public/shared-groups-client.js) | Bounded, no-store Clerk-authorized requests; the 20-second bound includes session-token lookup. Cancellation/account changes discard late replies. |
| [spoken-account-options.js](../public/spoken-account-options.js) | Literal spoken username candidates and exact aliases from accepted shared memberships, deduplicated by profile ID. Unique known exact handles may prefill only after verification; new/ambiguous candidates require a choice. No fuzzy global search or invented transliteration. |
| [shared-group-rules.js](../public/shared-group-rules.js) | Strict command shapes, exact usernames, UUIDs, group names and expected versions. Acting account IDs are not accepted from the browser. |
| [shared-group-voice.js](../public/shared-group-voice.js) | Conservative English/Hindi/Hinglish group/invitation routing, literal/spelled handles, focused unresolved-name review and compound-expense checks. [hindi-group-draft.js](../public/hindi-group-draft.js) extracts late-spoken Hindi/Hinglish group names, invitees and supported expense drafts, retaining contradictory head counts for review. |
| [personal-groups-endpoint.js](../lib/personal-groups-endpoint.js), [api/personal-groups.js](../api/personal-groups.js) | `/api/personal-groups`: verified Clerk actor, strict requests, safe errors and private transactional RPC calls. Wired into the local router and Vercel config. |
| [shared_personal_groups migration](../supabase/migrations/20261211192312_shared_personal_groups.sql) | Groups, stable account memberships, expiring invitations, append-only events, request receipts, per-account quotas and one server-only RPC. RLS/revoked browser privileges; explicit actor/member/recipient checks inside SQL. |
| [personal_groups.sql](../supabase/tests/personal_groups.sql), [check-personal-postgres.mjs](../scripts/check-personal-postgres.mjs) | Real Postgres permission/lifecycle/rollback checks and overlapping duplicate-request transactions against an isolated loopback database. |
| [shared-groups tests](../test/shared-groups.test.js), [UI tests](../test/shared-groups-ui.test.js), [endpoint tests](../test/shared-groups-endpoint.test.js) | Voice/rule/client, review/cancellation/retry and Clerk-bound endpoint regressions. |

`app.js` routes captured/typed shared commands before the local workspace parser/AI path, leaving the existing microphone consent and tap behavior intact. Account switches clear the old shared state and discard old profile responses. `index.html` owns the shared review/details dialogs and keeps private groups separately labelled. `scripts/owner-sql.mjs` includes the migration and rolled-back SQL tests; CI has a separate Postgres 17 job. See [verification](SHARED_GROUPS_VERIFICATION.md) for actual checks and remaining device/production checks.

### Finale shared expense ledger

The group detail opens shared-ledger-ui.js. [shared-voice-dialog.js](../public/shared-voice-dialog.js) keeps the originating group and signed-in profile through recording, permission errors and typed recovery. The group detail stays open underneath the review. The shared router uses the originating ID for expenses, balances, settlements and invitations. Recordings from Home resolve their destination separately. shared-expense-voice.js removes an opening reference to the selected group before using the conversation parser to prepare one row per bill. Reviews and pending invitations refer to stable profile IDs. Accepted memberships and server-issued provisional participants supply ledger payer/share IDs; invitation acceptance controls account access, not the ability of joined members to record shares. shared-expense-rules.js and the server reuse validateDraft before the membership-checked personal_ledger_request RPC locks the group and appends the batch or correction. The underlying revision table is private. Pending drafts use account/group-scoped session storage in the originating tab.

Shared settlement uses shared-settlement-ui.js and the personal_settlement_request RPC. Reporting a payment creates a pending record. Only the authenticated recipient can confirm it. Both the database and UI calculate suggested transfers from current expense revisions and confirmed settlements. A recipient can opt in to QR sharing. The server returns payment details only for an eligible debtor and amount, and the browser generates and clears the QR locally.

[Shared finance tests](../test/shared-finance.test.js) exercise multi-expense English, Hindi and Hinglish words, integer shares and pending invitees. The [shared group UI tests](../test/shared-groups-ui.test.js) reopen a review after a lost save response and verify the request ID and payload remain stable. [Database finance tests](../supabase/tests/shared_finance.sql) verify the three-member dinner and repair ledger, payment reporting and recipient-only confirmation. The [rehearsal record](SHARED_GROUPS_VERIFICATION.md) distinguishes those fixtures from production device checks.

The **Add expense** actions in the shared group directory and detail dialog open the same shared ledger editor. Its initial speech button retains the selected group for capture, while users can enter the fields directly.


### Spoken payment receipts

[shared-receipt-voice.js](../public/shared-receipt-voice.js) recognizes incoming payments in English, Hindi and Hinglish. The home microphone, typed commands and a recording started inside a shared group use the same receipt review. [shared-settlement-ui.js](../public/shared-settlement-ui.js) checks the signed-in recipient, payer and amount against that group's pending reports. Correcting a field updates the match. Only **Confirm received** submits the existing report's ID to the settlement API.

## Finale voice review and account overview

| Entry point | Responsibility |
| --- | --- |
| [Shared finance intent](../public/shared-finance-intent.js) and [expense clauses](../public/shared-expense-clauses.js) | Distinguish bills, enquiries and repayments, segment multiple amounts, and retain unresolved money or identity questions. |
| [Shared expense voice](../public/shared-expense-voice.js), [conversation](../public/conversation.js), [numbers](../public/numbers.js) | Resolve spoken identities to stable profile IDs, parse Indian number expressions and build attempted allocations. |
| [Expense review](../public/shared-expense-review.js) and [ledger UI](../public/shared-ledger-ui.js) | Match corrected names to account IDs, show review-local names and editable Roman Hinglish for mixed speech, hand off new people to invitation review, apply corrections to active rows, validate the batch, compute impact using exact paise, and reuse the frozen request after a lost response. |
| [Service availability](../public/service-availability.js) | Share in-flight transcription and interpretation configuration checks. A temporary failure leaves the next explicit attempt free to retry. |
| [Account overview SQL](../supabase/migrations/20261212090000_personal_account_overview.sql) and [shared groups](../public/shared-groups.js) | Project signed-in membership, current positions, pending receipt counts and ten recent changes in the existing authenticated list call. Home, sidebar and Activity use that response. |
| [Business parser](../public/khata/khata-parse.js), [flow](../public/khata/khata-flow.js), [collections](../public/khata/collect-ui.js), [summary](../public/khata/summary.js) | Guard negative or hypothetical entries, carry explicit collection amounts, and calculate requested reporting periods in IST. |
| [Browser rehearsal](../scripts/verify-finale-browser.mjs), [command fixtures](../test/finale-shared-commands.test.js), [shared review tests](../test/shared-expense-review.test.js) | Exercise the speaking and editing controls, actual submission guard, interruptions, identity resolution and resulting member balances. |

## Personal audit interpretation

Personal-only grammar helpers run before the existing review and deterministic split engine. personal-expense-words.js normalizes coordinated purpose-first clauses, allocation markers and explicit replacement totals. personal-correction-words.js resolves multilingual corrections and purpose synonyms. personal-payment-words.js separates incoming/outgoing payment grammar. personal-group-words.js handles named group introductions without a create verb. personal-contributions.js expands explicit bill contributions into labelled entries with exact row and column totals, saved using the existing atomic batch. These helpers do not import Business or Khata.

The unchanged independent suite is under test/fixtures/personal-audit. personal-independent-audit.test.js checks its manifest and executes it. personal-audit-regressions.test.js supplies unseen cases. The complete [before/after report](audits/personal-2026-12-13/REPORT.md) includes remaining IDs and verification boundaries.


## Personal voice diagnostics

- [voice-trace.js](../public/voice-trace.js) assigns a recording attempt UUID and ordered, deduplicated event UUIDs. It sends Clerk-authenticated events separately from audio upload, bounds token lookup and network waits, drops pending records on account changes, and distinguishes pending uploads from acknowledged storage. Business/Khata recording does not create a trace.
- [voice-events-endpoint.js](../lib/voice-events-endpoint.js), [api adapter](../api/voice-events.js) and [server database adapter](../lib/supabase-server.js) verify the actor and enforce allowed metadata, batch size and transcript limits. The transcription endpoint independently verifies a supplied Clerk trace token before recording its server result. Browser guest authorization and existing speech quotas still apply to transcription.
- [Personal diagnostics migration](../supabase/migrations/20261213060000_personal_voice_attempts.sql) creates private events and a service-only RPC. Direct anonymous/authenticated table and RPC access are revoked. Each actor reads their latest 150 events within seven days. New writes purge expired rows. The write cap is 2,500 events per actor per day with a transaction lock and idempotent event IDs.
- [Diagnostic runbook](PERSONAL_VOICE_DIAGNOSTICS.md) explains timeline analysis, release order and limits. [Endpoint tests](../test/voice-events-endpoint.test.js), [client tests](../test/voice-trace.test.js), [SQL checks](../supabase/tests/voice_attempts.sql) and [Chrome fixture](../scripts/verify-finale-browser.mjs) cover the new path. A review delivery exception now surfaces an error after transcription instead of being swallowed after microphone cleanup.


## Personal voice and shared invoices · 13 December 2026

- [speech-vocabulary.js](../public/speech-vocabulary.js) bounds optional known-member and invoice-item spelling hints. `voice-speech.js` freezes them at capture start; `transcribe-endpoint.js` validates them and supplies a byte-bounded Whisper prompt. Audio and financial command history are not stored in this vocabulary. Whisper still uses automatic language detection.
- `personal-group-words.js` / `shared-group-voice.js` retain named-trip stories even when the group noun was damaged. Unclear action intent needs a separate acknowledgment. English group-plus-expense narration and edited words retain literal people and costs; no account is inferred from a similar name. Explicitly linking a name to the signed-in creator records self and sends no self-invitation. Expense drafts require exact resolved accounts, server-issued participant IDs and a valid split; provisional participants do not need to accept before joined members record the expense.
- `app.js` / `shared-groups.js` / `shared-ledger-ui.js` open **Scan or read an invoice** in the chosen shared group. Its final review uses the same versioned, idempotent save. `mapReceipt` translates stable member/profile identifiers without losing invoice evidence. The invoice remains exact-split financial data plus canonical receipt metadata in the existing immutable JSONB entry; no migration is needed.
- `personal-groups-endpoint.js` obtains authoritative joined members for receipt-bearing saves, recomputes shares, and rejects altered lines, totals or allocations. `shared_invoices.sql` and overlapping request checks exercise persistence and retries. Pending accounts cannot receive shares.
- Model roles: `whisper-large-v3` transcribes before routing; `/api/interpret` now has a dedicated `shared_personal` contract for incomplete shared expenses and group stories. Complete rule results, corrections, payments, confirmations and invoice allocations stay deterministic. `qwen/qwen3.8-27b` remains the optional image reader. Shared Personal uses GPT-OSS 120B with one bounded 20B availability fallback; legacy Personal/Business keep 20B. Server-only selection lives in `lib/groq.js`; rejected financial interpretations return to editable review rather than trying models until one accepts.
- [Model selection, routing and recovery review](GROQ_RELIABILITY_REVIEW.md) records measured model comparisons, source-validation failures and remaining release limits.
- [Market cases and boundaries](PERSONAL_VOICE_MARKET_PLAN.md), `invoice-conversation.test.js`, `declared-group-story.test.js`, `shared-invoice.test.js`, `speech-vocabulary.test.js` and the Chrome rehearsal describe coverage. Real iPhone speech accuracy remains a separate measurement. Personal shared invoice editors and final expense reviews each have account/group-scoped same-tab recovery. Closing the tab can lose this session storage; only confirmed server saves synchronize across devices.


## Personal reliability verification

- `shared-groups.js` routes unsupported Home financial/group stories into the shared interpreter before asking for an existing group. All proposed people still need explicit account resolution; invitation acceptance is required for their account access. Edited words invalidate pending interpretation.
- `shared-ledger-ui.js` offers **Continue with editable details** while understanding is pending. Manual edits, dismissal, account changes and hiding cancel the old request. Amount/payer/participant/share disagreements preserve the existing rows and ask for review. No model output confirms a save.
- `voice-speech.js` and the three microphone surfaces offer **Retry this recording** only while a failed Personal recording remains in memory. Provider-wide failure, expired credentials and exhausted quota retain typing/manual entry. No automatic fan-out or raw-audio persistence is added.
- `scripts/benchmark-groq.mjs`, `scripts/score-groq-benchmark.mjs` and `test/fixtures/groq-benchmark/cases.json` define an explicit opt-in protected-deployment comparison with frozen fictional conversations. The temporary guarded evaluation endpoint is outside this source tree and is not a product API. Results distinguish literal model accuracy, source validation, safety prechecks and controlled browser recovery; they do not measure physical microphone accuracy.


## Spoken account resolution · 13 December 2026

`shared-groups.js` starts exact account checks for spoken group members without requiring a retyped username. A known, unique exact handle is verified and added to the editable invitation review. A bare unfamiliar valid username is looked up literally and shown as **Link @username to name**, with **Use a different username**. Exact known display-name aliases may offer multiple account choices. Missing/invalid names, repeated labels, stale handles and failures remain unresolved; no person is dropped. Manual input, new words, dismissal and account changes invalidate older replies. Verified automatic lookups may be reused only in the same command’s AI rereview to avoid duplicate directory requests; manual Find always checks again.

`personal-group-words.js` separates an unpunctuated “and I’ve added an expense…” clause from a new group’s members. Damaged amount text such as a suffix remains in expense evidence and requires repair. Account discovery runs after interpretation succeeds/fails, so a rejected financial proposal does not prevent resolving the group’s people. **Good to go** still sends invitations; acceptance is required for shared account access, while provisional participant IDs permit reviewed financial allocation before joining.


## Personal-only presentation and actionable group confirmation (13 December 2026)

`app.js` starts in Personal irrespective of the legacy mode key and refuses non-Personal mode commands. `index.html` removes mode buttons and marks historical Business panels/dialogs hidden/inert (`data-paused-business`); CSS and the shared dialog opener keep them unavailable. `access-gate.js` never reveals the empty mode switch, including after sign-in. `coach-marks.js` describes shared Personal groups only. No Business ledger, module or endpoint is deleted or migrated.

`shared-groups.js` uses one `confirmationIssue` decision for the CTA label, its adjacent live hint and submit guard. Missing/unfinished accounts, changed words and unclear intent lead to the required field or review; they never perform a membership write. Account approval clears the lookup input before refreshing readiness. Only complete reviews display **Good to go**; saves show **Saving…** and preserve existing payload/request IDs on failure. The browser rehearsal covers a real DOM button click after known-account prefill and unfamiliar-account approval, rejected save and same-request retry, at desktop and phone sizes with fictional API responses. Unit tests also cover the unresolved-account next step and invalidated word approvals.


## Voice recovery and group removal (13 December 2026)

- `shared-ledger-ui.js` keeps an explicit Understanding view while incomplete speech is being interpreted. Existing-group/manual choices appear after failure or deliberate manual continuation. Complete splits missing only the payer immediately retain their fields and ask for that member; no payer is inferred. `shared-groups.js` likewise hides its partial form while group understanding is pending, with a cancelling manual option and stale-response guards.
- `personal-expense-words.js` normalizes amount-first bill/share/remainder grammar and Indian number words into the existing literal split parser. It preserves the total, named shares, purpose and speaker remainder independently of the payer. The paise engine remains authoritative.
- `transcribe-endpoint.js` rejects predominantly unsupported scripts or a phrase repeated at least three times before financial routing. Private diagnostics can retain the rejected words and reason; runtime logs/audio storage remain unchanged. An explicit quality-error flag lets `voice-speech.js` reuse the same failed recording through the existing two-retry/120-second memory-only boundary.
- `personal_group_manage` in `20261213071718_personal_group_visibility.sql` wraps the directory with actor-specific `hiddenGroups` and a capability flag, then version-checks hide/restore and owner-only empty-group deletion. The list keeps all financial positions, including hidden ones. Deletion checks every revision/payment, removes access/invitations and retains a tombstone plus append-only events. All commands use the existing request journal and write limits. The RPC is invoker-only and executable only by the authenticated server role. `supabase-server.js` falls back to the older directory only if the new RPC is absent.
- `shared-groups.js` offers Hide in group details, Restore under Hidden groups, and owner-only Delete empty group with exact typed-name confirmation. A rejected or interrupted operation keeps the review/request. No voice command deletes a group. `group_visibility.sql` and the isolated Postgres script test permissions, hiding, restoring, financial-history refusal, tombstone/audit retention, idempotency and deletion versus first-save concurrency.

`20261213072822_personal_group_visibility_compatibility.sql` preserves that management contract on databases missing the optional `personal_account_overview` RPC, using the original membership directory. The rolled-back SQL suite renames the summary to test this staggered deployment state explicitly.

Retained shared expense reviews: `public/shared-ledger-ui.js` validates the reviewed group version before enabling confirmation. Its Refresh members action reloads the ledger, preserves edits and rebases only an unchanged unsaved review; pending legacy selections show the missing account. `test/shared-expense-review.test.js` covers acceptance, retained edits and failed refresh without writes.


### Provisional Personal participants

- `shared-participants.js` composes accepted directory members with server-issued `guests` for financial calculations. `shared-expense-voice.js`, `shared-ai-fields.js`, review/correction and shared invoices use this scope without duplicating an invitee. Unknown names and legacy invitations without a financial ID remain unconfirmable.
- `20261213074101_provisional_personal_participants.sql` adds private `personal_group_guests`, a service-only participant view and financial projection. The directory keeps accepted members separate. Invitation creation issues the ID; acceptance adopts it and removes the provisional row. Decline/expiry/revocation retains an existing financial participant. Locked expense writes validate the full financial scope; access still checks accepted `personal_group_members` only. Existing revisions and shares are unchanged.
- Transfer planning includes all participants so nets reconcile; payment/QR actions require both accounts to have joined. `shared-settlement-ui.js` labels provisional balances and omits their payment CTA. The authenticated invoice endpoint recomputes against authoritative accepted plus provisional IDs.
- Active expense reviews may refresh metadata in the background; changed versions require explicit Refresh members and re-review. Amounts, manual edits and exact request retries remain protected.
- `supabase/tests/provisional_participants.sql` checks no pre-acceptance access, two-expense paise balances, payer/share IDs, stable acceptance, failed/duplicate saves, decline/expiry/revocation, foreign IDs, payment safeguards and empty/history deletion. `check-personal-postgres.mjs` races acceptance against an expense save. `verify-membership-browser.mjs` uses real Chrome with fictional APIs and synthetic microphones to exercise recording before acceptance and edited-draft refresh afterward.

### Group interpretation recovery

`personal-group-words.js` recognizes compact group-name/member/expense stories in English, Hindi and Hinglish. Damaged creation cues retain a literal candidate behind explicit new-group intent confirmation. `group-expense-notes.js` keeps independent facts through provider rejection, reusing the shared expense parser and split engine. Consistent repeated ratio weights are one allocation, not extra bills; conflicting weights, exclusions and unknown scopes remain blocked. Collective “we/humne/हमने” never establishes the payer.

`shared-groups.js` renders retained bills even without a resolved person or group name, displays ratio weights and keeps unchanged linked accounts and manually edited names through Update review. Explicit manual creation reuses retained expense facts. Confirmed group creation clears its completed review synchronously; queued native close events cannot skip the retained expense or erase a newer group review. Source validation, exact account resolution, separate group/expense confirmation and write idempotency remain unchanged. `verify-group-recovery-browser.mjs` exercises all three language styles with synthetic audio and forced V8 rejection through an explicit ₹70/₹30 save; Node regressions cover contradictions and dialog timing.

## Recipient-recorded repayments · 13 December 2026

`shared-settlement-ui.js` offers accepted recipients **Record received** with reviewed full/partial amounts, explicit confirmation and an unchanged request for unknown-result retries. `shared-group-rules.js` strictly validates `recordReceipt`; `supabase-server.js` calls `personal_received_payment_request`. The additive migration derives the recipient from the authenticated actor, locks group/version, bounds the amount to the current transfer, replays duplicate requests and reconciles matching pending payer reports. `recipient-settlement.test.js`, endpoint tests, `recipient_payments.sql` and the isolated Postgres runner cover role, paise, retry and receipt/report races. Production migration/release needs owner approval. No content moderation is included.


## Combined Home/About review · 13 December 2026

Home gives a short explanation and hides first-group steps until an empty account directory loads. Optional device-only groups and backup/export/history/reset controls are under collapsed About sections. Existing IDs/data remain. Opening a device group closes About. Diagnostic writes/retention continue without the Home upload-status line. `workspace-home.test.js` covers the document structure. This UI is independently committed on `fix/personal-home-about`; no input moderation is included.

### Combined UI/recovery release verification

The built `dist/app.js` includes the same group recovery and recipient-settlement controllers as source. Vendor Supabase/QR/pdf.js modules stay lazy. `verify-finale-browser.mjs` checks diagnostic events without expecting a Home status line; with a fictional configured build, `SERVE_DIST=1` runs it and the membership/group-recovery rehearsals against the bundled artifact.

### Relative naming and repeated-payment recovery

`personal-group-words.js` retains group/member candidates from relative clauses (`where`, `जिसमें`, Hinglish variants), including damaged action words behind intent confirmation. `group-expense-notes.js` reconciles explicit payment restatements with the declared bill, treats ratios as allocations, preserves independent known fields on conflict, checks original exclusions and scopes initial participants to the first expense. `shared-groups.js` passes the retained review through successful augmentation so manual names and links survive. `verify-relative-group-browser.mjs` covers all three language styles from rejected Home interpretation through edited review to one confirmed exact-paise save using fictional browser fixtures.

### Expense/member boundary hotfix

`personal-group-words.js` separates a self-expense continuation from coordinated member lists before parsing invitation candidates. `group-expense-notes.js` normalizes requested split wording only with an explicit payer claim and validates both named-ratio word orders. `shared-group-voice.js` blocks unseparated long statements without turning them into lookup targets. The relative-group browser rehearsal includes English, Hindi and Hinglish requested splits through word editing and a single confirmed save.

Named/called group labels take precedence over generic pre-group adjectives in `shared-group-voice.js`. `personal-group-words.js` separates add/invite membership lists and trailing “on/to/in it” phrases; the relative-group browser rehearsal verifies group-only creation produces no expense.

In an existing group, `shared-expense-voice.js` keeps a spoken ratio with unnamed recipients as pending review data. `shared-ledger-ui.js` assigns each part to a distinct participant, then uses the existing split preview and save path. `verify-membership-browser.mjs` tests the flow with a provisional participant.
