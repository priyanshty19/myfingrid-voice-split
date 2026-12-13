# Build log

## Step 1 — Repository setup — 27 November 2026 (IST)

Completed locally; stopped before application implementation or publication.

### Changes
- Added `AGENTS.md` with repository boundaries, Ponytail full rules, product constraints and truthful verification requirements.
- Added README, MIT licence, contributor guidance and security guidance.
- Extended ignore rules to exclude local `.openai/` hosting metadata, logs and common private key files.
- Preserved the implementation plan and all pre-existing application, server and container scaffolding.

### Checks actually run
- Inspected repository inventory, Git status, tracked-file list, branch and remotes: independent Git root at `/Users/priyanshtyagi/voice-split`, `main`, no commits, no tracked files and no configured remote.
- Inspected package commands and existing check/build scaffolding; confirmed the referenced `public/app.js` controller is missing and the test directory is empty.
- Verified setup documents exist, local hosting metadata and sample secret paths are ignored, and Git whitespace checks pass.

### Remaining limits
- No application tests, syntax/build, startup, browser, microphone or Docker verification run in this step; no runnable release is claimed.
- No CI, public repository, commits, pushes, staging, deployment or contest submission created. The plan's public-repository Phase 1 exit remains pending.
- A full provenance review and secret scan of the exact publication file list are required before publication. Ignore checks do not constitute a secret scan.
- The separate `/Users/priyanshtyagi/myFinGrid-VoiceSplit` workspace was empty and was left untouched, following the plan's explicit repository boundary.

## Step 2 — Runnable foundation — 27 November 2026 (IST)

Implemented locally on `step-2-foundation`; stopped before ledger and voice workflow implementation.

### Changes
- Added the missing `public/app.js` module, reusing existing domain sample data and calculations. Group browsing renders members, expenses and balances using text nodes.
- Added an explicit foundation preview notice. Typed examples remain editable; submission explains that no entry was saved. Microphone/readback are disabled pending Step 4, with recognition feature detection and a typing fallback message.
- Removed the speculative public source link while publication is pending. No persistence, microphone access or network API is initiated by the foundation controller.
- Hardened the existing static server against hidden path segments and symlinks escaping `public/`; preserved health, MIME types, HEAD support and method restrictions.
- Added three Node server tests covering startup/health, referenced web assets, MIME types, HEAD, rejected methods and private-file/path exclusion.
- Added CI for Node 22 syntax/tests/build plus Docker Compose health and screen/asset smoke checks. Existing credential-free Docker configuration retained.
- Updated README startup instructions and agent step boundary. No external packages added.

### Checks actually run
- `npm run check`, `npm test` (3 passed) and `npm run build` passed locally using Node 26.0.0.
- Repeated those commands and `npm start` in a temporary clean source copy excluding Git/local hosting metadata, output and dependencies, with a minimal environment and no project secrets. `/health` and `/app.js` returned successfully.
- `npm start` served the local preview at port 8080. Browser smoke check verified initial Flatmates samples, switching to Goa weekend, inserting a typed example and submission's no-save notice. No warnings/errors were observed in captured browser logs. The rendered screen did not depend on microphone access.
- Local screenshot: `.local/step-2-preview.png` (ignored, not for publication).
- Git whitespace check passed. No remote or publication created.

### Remaining limits
- Docker is unavailable locally. CI is configured, not remotely executed; container startup and Node 22 behavior are not yet verified.
- No clean Git clone exists because the repository still has no commits/remote; clean-copy verification is not represented as a clone test.
- Actual unsupported-browser, mobile/responsive and microphone/readback checks were not run. Feature detection and disabled microphone do not establish speech compatibility.
- Existing domain/parser/storage/speech scaffolding remains outside this step's correctness review. Ledger persistence, full command handling, export, reset and corrections await later steps.
- No staging, production, public push or contest submission performed.

## Foundation UI revision and source publication — 27 November 2026 (IST)

Owner requested simpler myFinGrid styling, glass surfaces and public source publication. This revises Step 2 presentation without enabling later ledger or speech workflows.

### Changes
- Replaced the blue, always-visible voice workspace with independently written moss-green styling inspired by myFinGrid, frosted surfaces, a focused group expense list and one Add expense action.
- Added read-only sample share details and a native entry dialog; removed repeated actions and unimplemented controls from the main screen.
- Used system fonts and a newly drawn text mark; no private app code, assets, history, configuration or data copied.
- Added pointer-only 180 ms dialog entry with instant keyboard opening/closing and reduced-motion support; reduced-transparency and forced-color fallbacks included.
- Recorded public design references and provenance in `docs/DESIGN_NOTES.md`. The requested template-based design documents remain local deliverables, excluded from source publication.

### Verification
- Local syntax check, three server tests and static build passed after the revision.
- Browser checks verified selected-group browsing, sample equal shares, native dialog Escape dismissal/focus return, typed submission with a no-save notice and 390 px mobile layout without horizontal overflow.
- Reduced-motion emulation verified no active animations when opening a dialog. Temporary browser emulation is reset after verification.
- Source publication was explicitly authorized by the owner. The initial commit includes prior uncommitted standalone scaffolding and current changes; earlier commit history is not fabricated.

### Publication gate
- Reviewed the 27-file source publication list and ran a pattern-based credential/private-key scan. Local hosting metadata, secrets, generated files, screenshots and retained document templates are excluded.
- Public repository creation and remote CI results are recorded below once observed. No app deployment or contest submission is implied by source publication.

### Remaining limits
- This is a foundation preview. Commands, saving, corrections, export, actual microphone input and readback remain later work.
- Domain/parser/storage/speech scaffolding has not received the planned full correctness and failure-path test suite. Local Docker is unavailable.

### Observed publication result
- Created public repository: https://github.com/priyanshty19/myfingrid-voice-split with `main` as the default branch and only its own `origin` remote.
- Initial source commit: `cde96ea0d7ea196a64a7bf57a20c1eab3c0b167d`.
- GitHub CI run https://github.com/priyanshty19/myfingrid-voice-split/actions/runs/46018365674 passed Node 22 syntax checks, all three tests, static build and Docker Compose startup with health, page and controller asset checks. Docker verification is now observed in CI, although Docker remains unavailable locally.
- Final browser captured no warnings/errors. Mobile and reduced-motion emulation were reset; the local preview remains available at http://localhost:8080.
- Both requested design documents were generated from retained templates and visually reviewed locally; no template assets were published in Git.

## Actual brand assets and phone navigation — 27 November 2026 (IST)

### Changes
- Owner explicitly requested the actual myFinGrid logo, proper asset handling and a structured phone experience using supplied Splitwise screenshots as layout references.
- Replaced the placeholder mark/favicon with the original Forward Leaf SVGs in `public/assets/brand/`. Both files match the provided originals byte for byte; provenance and trademark notes are stored alongside them. No private app implementation was copied.
- Phone home now shows a vertical sample-group directory with separate balances. Group details open on demand with All groups navigation. Added recent sample activity, functional expense details, About and a floating Add expense button above frosted bottom navigation.
- Phone dialogs use a bottom-sheet layout, readable controls and safe-area spacing. Desktop retains its sidebar and ledger layout.
- No screenshots, contact details, avatars or financial data from the reference screenshots were included in assets, fixtures or source publication. No account, invitation, notification or payment features were added.

### Verification
- Local syntax checks, three server tests and static build passed. The server asset check includes the new nested brand SVG paths.
- Browser checks at 390 px covered group directory, opening Flatmates, return to Groups with focus restoration, Activity, Studio supplies share details, Add expense sheet, About, and Escape dismissal.
- 320 px phone layout and 1180 px desktop layout had no horizontal document overflow. Desktop group switching worked after viewport changes. No warnings or errors appeared in captured browser logs. Temporary viewport overrides were reset.
- Ledger persistence and actual speech remain later implementation steps. Real device keyboard/safe-area behavior was not tested; phone checks used browser viewport emulation.

## Step 3 — Reliable local ledger — 27 November 2026 (IST)

### Changes
- Enabled typed expense entry with explicit group, payer, participants, amount and IST calendar date; exact share review precedes a separate Confirm and save action. Closing without confirmation leaves saved data unchanged.
- Connected local persistence, reload, group balances and activity refresh. Added corrections that replace one record with a version check, stable request IDs and duplicate protection.
- Preserved unreadable saved data for raw JSON export; blocked saves on corrupt/denied storage. Failed writes retain the open preview and do not update the displayed ledger.
- Added snapshot checks for changes in other tabs and Web Locks coordination where supported. Documented local storage limitations and memory-only drafts.
- Added JSON export plus separately confirmed reset scoped to this app's key; reset cancellation leaves data untouched.
- Fixed a negative-amount parsing bug, record identifier collisions and duplicate applied identifiers discovered by failing tests. No packages added.

### Verification
- 14 tests pass, covering integer paise bounds, decimal/Indian amounts, tiny/non-divisible splits, IST dates, participant and group validation, immutable commits, isolated balances, duplicate requests, correction integrity, stale edits, corrupt/denied/full storage, failed-write rollback, reset isolation and retry after a failed correction.
- Local syntax check and static build pass.
- Browser verified ₹10.01 preview as ₹3.35 + ₹3.33 + ₹3.33, explicit save and reload persistence. A correction to ₹15 replaced the entry once; another tab's older ₹12 correction was rejected with its preview retained.
- A cancelled ₹22 correction left the stored amount at ₹15. Downloaded JSON contained five expenses (four samples and the test entry), with the correction saved once. Reset confirmation was opened and cancelled without writing.
- The narrow-phone form was inspected and date/amount fields stacked at small widths for readability. Actual microphone, real phone keyboard and device safe areas were not tested.
- Full/denied/corrupt storage and confirmed reset were verified with isolated storage doubles, not by disrupting the user's browser storage. A fictional `Step 3 tea` test expense remains in the local browser ledger; it is not in source fixtures.

### Boundary
- Stop after Step 3. Voice parsing, recognition, readback and clarification remain Step 4.
- No staging/production deployment or contest submission. CI publication results are available on the corresponding commit's checks; Docker remains unavailable locally.

## Optional balance simplification — 27 November 2026 (IST)

### Changes
- Owner requested an option to simplify group debts with mathematically correct results.
- Added an expandable Simplify balances section under each group's balances. It suggests debtor-to-creditor payments using exact integer paise, without changing expenses, balances or saved data, and without recording or moving money.
- Deterministic matching produces at most n−1 payments for n nonzero members. No claim of a globally minimal number of transfers is made. Re-routing between group members is explained in the interface.
- Suggestions are group-scoped and hidden while saved data is unreadable or another tab has changed the ledger; loading latest data restores them.
- Added safe-integer checks during balance accumulation and saved-data validation to reject unsafe totals before displaying a plan.

### Verification
- 20 tests pass, including a chain reduced to one payment, cancelling debts, settled groups, invalid group/unbalanced input, unsafe totals and 2,000 varied ledgers with corrections. Each plan is applied using independent BigInt arithmetic; every member ends at zero, state stays unchanged, output is deterministic and amounts are positive integer paise.
- Local syntax checks, build and whitespace checks passed.
- Browser verified Flatmates suggestions against its displayed balances, then switched to Goa weekend: You → Asha ₹300 and Kabir → Asha ₹300 settle Asha's ₹600 receivable. Keyboard expand/collapse worked and captured browser logs contained no warnings/errors.
- No local expenses or payments were changed during the browser check. CI results are attached to the published commit. Global minimum-transfer optimization and actual payment recording were not implemented.

## Phase 4 — multilingual voice and speaker identity — 27 November 2026 (IST)

### Changes
- Implemented group-scoped page-session speaker selection with spoken/choice input, neutral balances before selection, Adding as / Switch, and identity freeze during drafts. Legacy `you` remains the stored identifier and displays as Guest member. Speaker/pronouns remain separate from payer.
- Added bounded English, Hindi and Hinglish interpretation, mixed-script aliases, Hindi/Roman number words, Devanagari digits, Indian units and quarter expressions. Exact paise and the existing deterministic equal-split/settlement mathematics are preserved. Ambiguous/unknown names, missing participants/method, unsupported splits and dates ask focused clarifications.
- Connected microphone start/stop/cancel, privacy explanation before permission, listening status, 30-second limit, confidence review and matching-language optional readback. Generation tickets reject duplicate/late callbacks. No new dependency, key, model, API integration or shared backend.
- Unified manual/voice preview and existing locked snapshot/version/request-aware save path. Explicit confirmation only, after preview; uncertain words require acceptance, generic yes/haan never saves. Failed writes keep the preview and request for retry.
- New entries record selected creator; corrections preserve creator and record correcting member. Optional attribution is membership-validated; historical records stay unattributed. Balance answers read validated saved records, excluding drafts.
- Added command/privacy/device-limit documentation, optional PORT example, working guidance and approved Phase 4 scope. Retained actual brand assets and responsive glass surfaces; clarification appears before the input.

### Verification
- 37 automated tests pass, including all existing ledger/storage/server/settlement tests and 2,000 generated ledger cases. New cases cover all three transcript styles/mixed scripts, amounts, identity/payer separation, per-group selection, pronouns, ambiguous/unknown names, participants, dates, unsupported splits, attribution/backward compatibility, early/generic/uncertain/duplicate/stale confirmation, cancellation, correction versions and failed-save retry.
- Controlled speech substitutes verify locale selection, confidence handling, errors/denial, unsupported recognition, timeout, stop/final result, readback matching/cleanup and late/duplicate callbacks. They are not evidence of actual microphone accuracy.
- Syntax, build and whitespace checks passed locally. Docker is unavailable locally; the public commit's GitHub checks run actual Docker Compose startup plus health/main/asset checks without secrets.
- Browser checked desktop and phone viewport flows: first identity/neutral balances, Rahul clarification, ₹900/three ₹300 preview, explicit save/reload, Hindi ₹1,200 correction preserving Priya's creator and recording Rahul Singh, Hinglish dedh sau/two ₹75 preview and cancellation, saved-only balance answers, group-specific Asha selection, manual ₹100.01/₹50.01+₹50 preview and cancellation, privacy/typing fallback. No horizontal phone overflow; preview actions reachable; captured browser error log empty.
- A fictional Phase 4 dinner test expense remains in the local browser ledger at ₹1,200 after correction. No reset or source fixture change was made. Local screenshots are ignored.

### Remaining limits
- Actual spoken English/Hindi/Hinglish recognition and audible readback on desktop Chrome and Android Chrome were not run: no human audio source/Android device was available. Mixed-language recognition remains browser-dependent, and a matching installed readback voice is required. See docs/PHASE_4_VERIFICATION.md for the explicit device checklist.
- This is a fictional device-local prototype. Member selection is not authentication. No invitations/shared access controls, deployment, money transfer or contest submission were added.

## Phase 5 — responsive interface and hosting preparation — 27 November 2026 (IST)

### Changes
- Kept Splitwise-like group/expense navigation, one Add expense action, real myFinGrid mark/favicon and the moss/mist/champagne glass direction. Consolidated responsive styles with readable type, focus targets, opaque/reduced-motion/forced-color fallbacks and no added dependencies.
- Made Groups/Activity/About reachable on desktop as well as phone. Desktop keeps its sidebar and wide expense/balance columns; phones use the floating Add expense action and frosted bottom navigation. Directories/group views now behave consistently and view changes reset scroll position.
- Put identities, shares, rounding and confirmation before the voice tools. Transcript is disclosed at preview and reopens for uncertain speech; extra readback/dictation details are optional. Edit details populates the manual form, invalidates preview and restores field focus. Added labelled dialog context, busy state, localized saving messages, live error announcements and empty-list guidance.
- Prepared vercel.json for the existing static build (Other, npm run build, dist); added hosting instructions and ignored local Vercel metadata. Kept docker-compose.yml/Dockerfile as the judges’ key-free one-command startup path.
- Owner selected **Prepare deployment only**. No Vercel project, preview, public deployment, access change or contest submission was created.

### Verification
- All 37 automated tests pass, retaining money, 2,000 generated ledger/settlement cases, identity, multilingual parsing, speech substitutes, confirmations, attribution and storage safeguards. Syntax, static build and whitespace checks pass locally. Public GitHub CI runs the same checks plus actual Docker Compose startup on the published commit; Docker remains unavailable locally.
- Browser checked 1440×1000 desktop, 768×1024 tablet, 390×844 phone and 320×740 narrow-phone viewport overrides. Existing browser zoom yielded about 1309/698/354/291 CSS px respectively. No horizontal page overflow; the narrow dialog/confirmation remained reachable. Wide ledger kept separate expense/balance columns and the real logo loaded.
- Verified desktop Activity and group navigation, keyboard-opened composer, Rahul clarification, phone ₹900/three ₹300 preview, explicit save and reload with creator Priya. A manual correction preview showed ₹10.01 as ₹3.35 + ₹3.33 + ₹3.33 and was cancelled. Hinglish preview/Edit details retained values and hid the old confirmation. Privacy/Keep typing, About, Escape, labels and focus recovery worked. DOM inspection found no duplicate IDs or unlabelled form controls. Captured browser error log was empty.
- Fictional Phase 5 preview remains in local browser storage at ₹900; the cancelled correction did not replace it. Earlier local test records were preserved. Screenshots are local and ignored.

### Remaining limits
- Vercel configuration is prepared, not deployed or runtime-verified, per the owner’s selection. Docker and Vercel are separate startup paths for the same web assets; the static host does not run this Compose stack/Node health endpoint.
- Actual microphone accuracy/readback on desktop Chrome/Android, physical keyboard/safe areas and assistive-technology/forced-color device behavior remain unverified. No new account, sync, payment or invitation features were added.

## Phase 6 — verification, Git hosting and Mumbai guest backup — 27 November 2026 (IST)

### Authorized scope
- Owner requested complete phone/desktop/language verification and live GitHub-synced Vercel deployment, then requested India regions and Supabase connectivity. Selected private guest ledger/no login screen and organization priyanshty. This supersedes Phase 5 prepare-only scope.
- Clarified Hinglish output: speak Hindi, display Latin letters, use numeric amounts.

### Changes
- Created a Git-connected Vercel project from the public repository. Main is production; branch pushes receive previews. Set the region to Mumbai/bom1 and kept production public with preview protection. Added Vercel syntax/test build gating and matching security headers.
- Created a separate Supabase project in Mumbai/ap-south-1, enabled anonymous sign-ins, and applied tracked private-ledger migrations. Owner RLS, least-privilege table/function grants and optimistic cloud versions prevent cross-guest access/stale overwrites. The private fingrid project was not modified.
- Added optional anonymous-session backup after local confirmation. Only confirmed validated snapshots leave the browser. Local saves remain usable if backup fails; status/retry and explicitly reviewed cloud restore keep failures/conflicts visible. No visible login, shared-group access or privileged frontend key.
- Pinned official Supabase SDK/build tooling, retained upstream licenses and added a multi-stage secret-free Docker build. An unconfigured checkout/Docker main screen remains fully local. Production configuration embeds only the public URL/publishable key.
- A failing test based on the heard singular rupaya reproduced missing currency/incorrect description handling; the explicit aliases are now handled consistently across extraction and numeric display.
- Added readable Latin-script Hinglish conversion and numeric amount display. Hindi mode retains Devanagari. Added feedback when recognition ends without words. Preserved unknown-name clarification, speaker/payer separation and explicit confirmation.

### Verification and fixes
- 52 automated tests pass, including original mathematics/storage/speech tests and 2,000 generated ledgers. New cloud cases include retries, isolation metadata, invalid data, explicit restore, JSONB key order and save-during-connect concurrency.
- A failing regression reproduced JSONB key reordering falsely invalidating saved groups/shares. Canonical structural comparison fixes it without allowing different values or array order. Another failing test reproduced a stale backup during an in-flight read; the backup now reads the latest local snapshot after the remote read and catches changes during connection.
- Live Auth/Data tests passed anonymous creation, own read/write, two-guest isolation, public denial, owner-change denial, stale CAS and malformed-payload rejection. DB checks confirm no authenticated DELETE/TRUNCATE/TRIGGER privileges. Performance advisor clean; the security advisor’s anonymous-policy finding is expected for this owner-isolated guest design and is explained in the verification report.
- Desktop/phone browser checks passed entry, Rahul clarification, explicit save/cloud backup/reload, Hindi correction preserving creator/recording corrector, Hinglish preview/cancel, saved-only balances, separate group identities, exact ₹10.01 shares and JSON export. Actual SQL matched the browser’s confirmed ₹900/three ₹300 snapshot; correction reached ₹1,200.
- Real desktop Chrome speech was attempted with the owner. English was partially misrecognized and gated for review; a Hindi-mode entry was completed; a real Hinglish result appeared in Latin letters. Full end-to-end language accuracy and physical Android/readback remain unverified. See docs/PHASE_6_VERIFICATION.md for exact observations, not simulated accuracy claims.
- Syntax/build/whitespace and dependency audit passed locally. Docker is unavailable locally; CI and native Git-triggered public deployment are verified after publication, with results to be appended.

## Phase 6 owner additions — silent output and private groups

- Completely removed read-aloud output and controls in 99c7d06. Recognition stays available; no SpeechSynthesis path remains.
- Added Create group with group name and 2–20 unique member names. Reuses ledger validation, safe persistence, explicit speaker identity, exact shares and private guest backup. Groups do not create accounts or invitations.
- 58 tests, JavaScript syntax checks and static build pass. Six new tests cover custom group validation, duplicates, idempotency, storage failures/staleness, JSONB round-trip and voice mathematics.
- Local browser creation/reload/expense save passed. ₹10.01 split into ₹3.35/₹3.33/₹3.33; phone viewports 390×844 and 320×740 checked, including duplicate-name error and cancellation.
- Core Git-triggered production verified READY bom1 at 150cd5a, with actual Docker CI success (46036032732). Current group release deployment/CI results follow below. Physical iPhone Safari speech outcome still pending; Android unavailable.
- Next: Phase 7 demo video, short deck and release/contest package.

### Published group release

- Application commit: `643171e569cd3e48a22fa86264e36847260370cf`.
- GitHub CI passed including 58 tests, syntax, build and actual credential-free Docker Compose startup: [branch run](https://github.com/priyanshty19/myfingrid-voice-split/actions/runs/46037695794), [main run](https://github.com/priyanshty19/myfingrid-voice-split/actions/runs/46037812511).
- Native main-push deployment `dpl_DyJwbMEiuzygb29vmGJm8tPLVvEZ` verified READY, production, bom1, exact application SHA, with public alias [live app](https://myfingrid-voice-split.vercel.app). Protected branch preview was also READY at the same SHA.
- Public Chrome browser: created Weekend demo with Priya/Rahul Sharma/Rahul Singh, private backup synced, reloaded, chose Priya, submitted typed Hinglish `Maine dedh sau rupaye chai ke liye diye. Rahul Sharma aur me ke beech barabar baanto.`, saw ₹150 with ₹75 each, explicitly confirmed, reloaded and verified saved chai/balances. Backup again showed synced Mumbai. No captured browser errors. Typed transcript verification does not establish microphone accuracy.
- Read-aloud remains completely removed. Physical iPhone Safari microphone results are unreported; Android Chrome unavailable. Groups are private guest-ledger entries, not shared membership/invitations.

## 28 November 2026 — simplified voice composer

- Removed the language selector and Dictation Help dropdown. Renamed the microphone CTA Add expense and made it pill shaped. Kept microphone icon, first-use external-processing consent, stop/cancel, editable words and explicit preview confirmation.
- Added conservative transcript-language inference for English, Devanagari Hindi and Romanized Hinglish. Neutral names/amount answers keep the current language. Spoken Hindi uses the existing Latin/numeric display; typed Hindi keeps its script. Automatic presentation changes preserve uncertainty review and fresh-confirmation tickets.
- Browser recognition still needs a BCP-47 locale hint. The UI-free path uses hi-IN for Hindi/mixed speech. This is transcript inference, not guaranteed audio language identification. Source specification: https://webaudio.github.io/web-speech-api/#dom-speechrecognition-lang . Real microphone accuracy for this hint is unverified; typing remains available.
- 61 tests, JavaScript syntax checks and static build passed. New cases cover all scripts/styles, mixed Devanagari digits, neutral names, spoken romanization, uncertainty review and stale/fresh confirmation.
- Local browser checked English/Hindi/Hinglish ₹150 previews with two ₹75 shares and cancellation. Phone viewport 390×844 checked CTA radius 999px, missing selector/help controls and first-use consent. Actual physical-device microphone checks were not repeated.

## 28 November 2026 — simple person dropdown

- Replaced composer member buttons/selection status with a native Who’s adding this expense? dropdown. Removed Demo member not selected / Not an authenticated identity and the repeated full-name selection instruction from the composer. Kept account/privacy limitations under About and in documentation.
- The dropdown contains only the current group's members, remembers the selected person per group for the page session, and locks during active drafts or uncertain transcript review. Selection still attributes the creator independently of payer. Pending expense words can be entered first, then completed by selecting the speaker.
- All 61 tests, syntax checks and static build pass. Local browser verified queued ₹150 expense plus Priya selection gives two ₹75 shares, the preview freezes selection, clean entry allows a different speaker, and switching to Goa weekend requires its own selection. Phone 390×844 checked with Asha selected. No expense was saved during these UI checks.
- LLM work remains planning only. No provider, charges, credentials or LLM deployment enabled. Existing real-device microphone limitations remain unchanged.

## 28 November 2026 — natural parser and editable previews

- Expanded rule-based parsing for spent on, covered bills, bill/cost-first sentences, payer clauses after an expense, request prefixes, Hindi/Hinglish pe/par spending, ka/kaa bill and ke liye phrasing, including common no-punctuation sentences. Spoken Hindi normalization retains bill/spending meaning. No LLM, credentials, new dependencies or model API calls.
- Explicit split equally with includes the selected speaker when not already named. Between/among keeps only the listed people. Kept full-name ambiguity, unknown-person and explicit equal-intent/participant checks. Added rejection of exclusions/negative intent and multiple bare/currency totals. Currency token boundaries prevent interpreting phone as one. Dates no longer mistake spent on lunch for a calendar date.
- Added an explicit preview edit transition that invalidates recognition tickets and preserves populated fields. Update preview recalculates shares before a fresh confirmation. Cleared stale validation details after a valid manual review. Saving/persistence, attribution and simplification still use the existing exact ledger path.
- 66 automated tests, syntax and static build passed. Five new tests cover representative natural phrases in all three styles, spoken-script normalization, ambiguity/unsupported intent, dates/amount boundaries and edits with stale-confirmation rejection and exact ₹10.01 shares.
- Local browser: English ₹450 lunch split evenly with Rahul Sharma gives ₹225 each; Hinglish ₹900 dinner gives two ₹450 shares; Hindi bill paid by Rahul Sharma gives three ₹300 shares, added by Priya. Edited description/amount/date/payer/participants, checked rejection of zero, then reviewed ₹10.01 as Priya ₹5 and Rahul Singh ₹5.01. Explicitly confirmed and reloaded; details retained Added by Priya and the revised values. Phone viewport 390×844 reviewed. These typed/browser checks are not evidence of real microphone recognition accuracy.

## 28 November 2026 — Easier group member entry

- Replaced the one-name-per-line textarea with removable name chips, an Add button and keyboard Enter support. Comma-separated lists and pasted new lines work; the last typed name is included on Create group.
- Added a live member count, accessible remove labels and 44px removal targets, with wrapping for phone layouts. Duplicate, reserved and overlong names and the 20-member limit are checked without discarding the list or input on failure.
- Retained existing group validation, stable request/member IDs, storage snapshot checks and failed-write recovery. No schema, invitation or authentication changes.
- Verified browser flows at 390×844 and 1280×900: the owner's comma-separated example, removal, Enter, duplicate rejection, multiline clipboard paste, cancellation, pending-name creation and reload with all three saved names. These are browser viewport checks, not a physical iPhone keyboard test.
- Checks: JavaScript syntax, all 69 automated tests (including three new member-entry cases and existing mathematics/storage checks), static build and diff whitespace checks passed. Docker startup is checked by the publication CI; no local Docker run is claimed.

## 28 November 2026 — Speech startup and stalled Safari recovery

- Owner reports iPhone Safari shows Listening but no words. Physical-device root cause remains unconfirmed. Replaced premature Listening with Starting microphone, audio-event-confirmed capture, detected speech and processing states.
- Added a 12-second startup watchdog and stage-specific 30-second recovery messages. Stop keeps the overall deadline, fixing an indefinite processing wait when final callbacks never arrive. Stale capture/speech callbacks are ignored after stop/cancel; typed drafts and confirmation safeguards remain unchanged.
- Added actionable permission, unavailable Safari service and unsupported-language messages. Retained current hi-IN recognition hint; this patch does not claim automatic audio-language detection or repair of Apple's speech service.
- npm ci, syntax checks, all 72 tests and static build passed. Three new controlled speech tests cover missing capture, audio/speech with no transcript, Stop without final callbacks and late events. No physical iPhone microphone verification performed. Docker startup is checked by GitHub CI.

## 28 November 2026 — Single Voice button across the workspace

- Added WorkspaceFlow around the existing expense parser: create groups, add members to saved groups, open groups/Activity/About, answer balances, show simplification and choose/correct saved expenses. Voice starts directly after first-use consent; follow-up turns use Speak. No LLM, new dependency, recording service or read-aloud.
- Group/member changes show editable names and removable chips. Spoken rename/add/remove edits produce a new preview. Missing details clarify; unknown/uncertain speech remains gated. Exact action-specific group/member confirmations use stable request IDs and fresh preview tickets; generic yes/haan and embedded confirmations cannot save.
- Introduced schema-2 append-only membership changes with group versions, preserving existing member/expense IDs, shares and attribution. Legacy schema 1 remains readable; it upgrades only when a membership change is confirmed. Snapshot checks, idempotency and failed-write recovery remain in the shared persistence path.
- Applied backward-compatible guest_ledger_membership_version in dedicated Supabase Mumbai, accepting schema 1/2 with the same RLS/CAS/size limits. Real anonymous Auth checks passed: owner read/write, two-guest isolation, public/owner-change denial, stale CAS, malformed/future schema rejection and schema-2 backup/restore preserving historical expenses. Rollback must retain a schema-2 reader.
- Browser checks at 390×844 and 1280×900 exercised English/Hindi/Hinglish typed commands, group previews and edits, cancellation, group creation, membership addition, reload, identity/payer separation, expense preview/edit/confirm, saved balances and simplification navigation. These typed-command/viewport checks do not establish real microphone accuracy or physical iPhone keyboard behavior.
- npm ci, syntax checks, full 86-test suite (including original generated mathematics cases), static build and whitespace checks passed. New cases cover routing, spoken-Hindi presentation conversion, confirmation/cancellation, unknown confidence, frozen drafts, membership migration/tampering/limits/stale versions, storage failure and cloud round-trip. Docker startup is checked by publication CI.
- Safari capture recovery remains active; physical iPhone recognition still needs the owner's check. Browser ASR retains its hi-IN hint and accuracy limits. Compound group/expense actions require separate confirmations; saved members cannot be removed or renamed by voice.

## 29 November 2026 — Recover incomplete spoken group requests

- Owner's Safari screenshot shows an uncertain transcript with a missing creation verb, phonetic spellings and no name separators. This is evidence that Safari returned words in that attempt, not a successful complete voice flow.
- Added bounded “group [name] with [names]” recovery. Group creation clarifies unseparated names and mixed unfamiliar boundaries with explicit Each word is a member / Keep full names / Enter full names choices. Full names with explicit separators stay intact; no fuzzy spelling correction or automatic name splitting. Editing the group name keeps the boundary question. Editing/resubmitting the full transcript refreshes the same unsaved request and invalidates old confirmation.
- Clarified Use these words as transcript acceptance before interpretation, with saving still requiring the reviewed group's separate confirmation. English group wording selects English presentation when supplied as Latin text. Incomplete previews now explain what to fill instead of suggesting confirmation.
- Reproduced the screenshot transcript in controlled speech tests and typed browser flows. Existing full-name, cancellation, unknown-confidence, fresh-confirmation, split and persistence guards remain intact. npm ci, syntax checks, all 91 tests, build and whitespace checks passed. Phone/live release checks and Docker CI are part of publication verification. Actual Safari speech accuracy is not claimed by these parser checks.

## 29 November 2026 — Hold-to-speak and thumb-positioned microphone

- Inspected the owner's 6.88-second screen recording locally. Safari reports microphone capture, then no recognised words; the prior Voice stopped message remains visible during the next attempt. The video does not demonstrate a successful transcription. No user video/audio was uploaded or committed.
- Replaced tap/start/stop with a shared page/composer hold controller: press begins, release finishes; pointer capture follows the composer, and pointer cancellation/capture loss, blur, hidden-page and dialog closure abort safely. Space/Enter hold/release and screen-reader activation start/stop are supported. First-use privacy acknowledgement and browser permission may require holding again.
- The microphone stays visible in a non-scrolling lower-right footer while the form scrolls. Transcript input is read-only during a turn; live words remain display-only until release. Stale speech-error prompts clear on retry. Recognition now follows the session transcript language (initial en-IN; Hindi/Hinglish hi-IN), superseding the unconditional Hindi hint. No language dropdown or paid provider added.
- Added cumulative continuous/interim-result handling without duplicated segments. Release requests final words; a missing final callback expires after 5 seconds, forcing transcript review. Interrupted/interim-only/unknown-confidence words never bypass acceptance. Listening stays bounded at 30 seconds; cancellations discard callbacks, and exact fresh confirmation remains required to persist.
- npm ci, syntax checks, all 103 tests, static build and whitespace checks passed. New cases cover pointer/keyboard/screen-reader sessions, capture transfer, cancellation/disposal, partial/final accumulation, release deadlines, early release, lost callbacks and service interruptions. Existing math, identity, group, storage and cloud checks remain passing.
- Native Chrome controlled browser fixture verified hold/release from the page and composer to a group preview, plus scrolling footer layouts at desktop, 440×956 and 390×844 phone viewports. Speech results were simulated without microphone access; these checks are not real Safari/Android speech accuracy. Browser connector was unavailable, so native Chrome controls were used. Further native actions were interrupted by a user window switch.
- Docker startup is checked in publication CI. Actual iPhone hold gestures, permissions, keyboard and speech accuracy require an owner-device retest. Browser speech remains a best-effort dependency; no recording/STT backend or read-aloud was enabled.


## 29 November 2026 — Complete voice commands without repeated questions

- Reviewed the owner's 93-second recording locally. The natural group command (“I want to create a group … with name Test”) was not routed. “Add transaction done by Priyansh was 900 split equally” then lost its contextual amount/payer, and follow-up answers only populated the active field. The recording stayed local and is excluded from publication.
- Added natural creation prefixes and named-last forms, contextual transaction/“it was”/split amounts, transaction payer extraction and whole-reply field parsing. Both stored/input explicit Hindi aliases now normalize consistently. Unknown/duplicate people, invalid amounts, unsupported splits and ambiguous dates retain focused clarification.
- Create-group plus first expense stages an in-memory group and shares through the existing expense parser, identity picker and editable manual form. One combined confirmation creates both through existing immutable commit functions and a single snapshot write. Stable separate request IDs, attribution, exact paise, stale-preview rejection, cancellation and write-failure recovery remain. An unqualified equal split in this compound command targets its explicit member list; ordinary expenses do not default participants. Missing combined descriptions use editable Shared expense.
- Complete low/unknown-confidence commands may show an unsaved tentative preview beside their words. Words are correct · Save is the single explicit transcript/result confirmation; no separate group confirmation. Incomplete/ambiguous transcripts keep Use these words. Changed words must rebuild the preview before saving. Confirmation phrases embedded in expense words or uncertain confirmation turns never bypass their existing guard.
- npm ci, all 115 tests, syntax checks, static build and whitespace checks passed. Added recording regressions, English/Hindi/Hinglish compound commands, exact three-way shares, actor/payer separation, group/name and manual expense edits, one-click uncertain review, edited-word rebuilds, cancellation, immutable atomic persistence, retry/idempotence and stale snapshots.
- Native Chrome at localhost:8080 verified typed recording-style input reaches the combined Party/₹900 preview with three ₹300 shares and opens Edit details without more questions. Browser connector was unavailable; subsequent native editing/save checks were interrupted by foreground-app changes and a tooling timeout. Browser save/reload and phone layouts were not verified this release. Real microphone/Safari accuracy was not tested; typed and controlled tests are not evidence of speech accuracy.
- No dependencies, speech provider, LLM, read-aloud, authentication, schema or Supabase settings changed. Docker startup and deployment will be checked by the existing publication CI/Git sync.


## 29 November 2026 — Remove redundant speaker gate for named transactions

- The owner’s screenshot shows a complete named-payer compound command stalled on Who’s adding this expense. This was a separate required attribution gate; “transaction done by Priyansh worth 900 rupees” also used an unsupported payer connector. The screenshot is reference data, not repository content.
- Fully named expenses can now preview/save without optional entry attribution. Payer remains Priyansh; no creator is fabricated or copied from payer. The empty composer picker is hidden when unnecessary. I/me/maine, implied speaker shares and personal balance queries still require identity. A later pronoun preserves the existing amount/description/shares through identity clarification. Manual forms and preview edits also allow absent attribution.
- Added worth to the transaction payer grammar. A new group’s first transaction defaults to the app’s equal split across the explicitly listed members when no split method is spoken. An explicit subset is preserved, including when method is omitted; unsupported splits, exclusions, unknown members and ambiguous dates still clarify. Ordinary expense participant/method requirements stay intact. One reviewed confirmation and one snapshot write remain required.
- npm ci, all 122 tests, syntax checks, static build and whitespace checks passed. Regressions cover exact screenshot wording, unknown-confidence single-click review, optional/no-fabricated attribution, existing named expenses, personal/implicit pronouns, absent-attribution manual edits/corrections, explicit subset and unsupported/date safeguards, and later identity clarification without losing fields.
- Native Chrome local typed flow verified the exact screenshot wording reaches ₹900/three ₹300 shares with no identity question. Edit details opened without a speaker; changing the amount to ₹1,200 recalculated three ₹400 shares, then confirmation saved the combined group/expense and reload retained both. The test used a local incognito tab with no cloud configuration and no real microphone; the task tab was closed afterwards. No phone layout or real microphone accuracy was checked in this release.
- No dependencies, LLM, speech service, read-aloud, authentication, cloud settings or persisted schema changes. Publication uses the existing GitHub CI/Docker and Vercel Mumbai sync.


## 29 November 2026 — Capture on the page before opening the transcript popup

- Owner requested the page Hold to speak control record first and show text in a popup afterwards. Main entry now initializes its draft without opening the dialog, captures with the original held button, shows page/button status, and opens the transcript/preview only after release and final words. No pointer transfer into a new modal while holding. Popup follow-up microphone controls retain hold/release.
- Moved the main entry’s external-speech notice onto the page, linked to the control for assistive technology. The main hold no longer needs an app privacy popup first. Browser permission remains user-controlled and may interrupt the first press; the visible notice explains holding again. Unsupported recognition retains the popup typing alternative.
- Added a bounded capture/review coordinator: early service completion/errors wait for release; errors and no-word recovery open for review afterwards. Escape, cancellation, blur and hiding dispose pending page turns, including after release during processing. Adapter tickets reject late callbacks. Root transcripts always enter explicit word review; complete expense/group previews can retain one combined words/result confirmation. No recognition event alone saves.
- npm ci, all 126 tests, syntax checks, static build and whitespace checks passed. Added release-before-results/results-before-release, buffered errors, cancellation/late-result and adapter-to-review integration cases. Existing speech lifecycle, pointer/keyboard, multilingual parser, exact math, attribution, immutable persistence and cloud tests remain passing.
- Attempted a native Chrome controlled speech fixture, but the test tab rendered blank with no page AX content even after reload; visual behavior was not verified. Closed the task tab and stopped the test-only server. The substituted recognition, audit code and screenshot references stay local/ignored. No actual microphone, phone gesture or speech-accuracy claim is made for this release.
- No dependencies, LLM, speech provider, read-aloud, authentication, schema or cloud-setting changes. Release uses existing GitHub Docker CI and Git-connected Vercel Mumbai deployment.


## 29 November 2026 — Transcript acceptance label

- Renamed the visible transcript acceptance button from Use these words to Good to go, matching the owner’s screenshot request. Updated its English/Hindi/Hinglish instruction copy and current command documentation. Spoken acceptance phrases and save/confirmation behavior remain unchanged.
- Copy-only change; no new tests needed. Existing test suite, syntax/build and Docker CI verify publication. No actual microphone or visual browser check was performed for this label edit.

## 29 November 2026 — Narrative group command routing

- The owner’s follow-up screenshot shows “so I want to create a group and it will contain … and it will be named as … and currently only transactio to be added into it is by … that is of 900 rupees for dinner and it is to …”. The unsupported introductory/group wording fell through to expense routing and asked for an existing group. No screenshot/transcript asset is committed.
- Added bounded leading filler, narrative member/name clauses, currently-only transaction boundaries, the explicit transactio/transaction keyword variant and “to be added into it is by … that is of …” payer extraction. Expense descriptions stop before the narrative split clause. Group names stay literal rather than guessing spoken numbers. Unknown/duplicate names and unsupported splits still clarify.
- Complete corrected group commands now recover an existing-group question, preserving the unsaved request and attached expense. A complete supported command still shows a reviewed preview and needs confirmation; nothing is silently saved or attributed to the payer. The same release includes the requested Good to go button/instruction label.
- All 130 tests, syntax checks, static build and whitespace checks passed. Added screenshot-style group/amount/payer/description/share assertions, uncertain single-confirmation review, recovery from target selection, fillers, full/truncated transaction keyword and unknown/duplicate/unsupported cases. No real microphone or browser flow was retested for this parser/copy release. Docker startup is checked by publication CI.


## 29 November 2026 — Preserve members through natural expense boundaries

- The owner supplied the exact failing transcript: “I want to create a group named test with members including Priyansh and Piyush and Shivam and need to add a transaction by Priyansh rupees 900 for dinner that is to be spread equal.” Reproduced the boundary failure: members including was retained as a name prefix, and need to add did not separate the expense, so the name guard rejected the whole list.
- Strip the explicit including member introduction and separate need/want/have-to-add clauses, including I/we request prefixes. Normalize that request prefix without treating I want to add as a payer pronoun. Expense add commands are no longer misrouted as add-member commands because their later split wording contains to.
- Added named transaction by payer extraction, currency-first rupees/rupaye/रुपये totals and numeric presentation, spread equal group-scope intent, and description termination before that is to be. The original description/name spelling remains. Explicit subsets, personal payer references, unknown/full names, invalid/multiple totals and unsupported splits retain their guards. The fallback message no longer incorrectly demands separate commands for supported compound entry.
- npm ci, all 135 tests, syntax checks, static build and whitespace checks passed. New cases exercise the exact owner transcript through route/preview/commit, unknown confidence, corrected transcript retry, request-prefix variants, full names/subsets, exact currency-first paise, numeric presentation, invalid totals, unknown payer and unsupported split guards.
- Native Chrome typed the exact supplied sentence against the updated local app in a separate 127.0.0.1 origin with no cloud configuration. Verified three removable member chips, dinner ₹900 paid by Priyansh, three ₹300 shares, confirmed creation and reload persistence. Closed the test tab; the owner’s live draft/ledger was not changed. No real microphone check was performed; speech recognition/provider behavior is unchanged.
- No new dependencies, LLM, read-aloud, authentication, persisted schema or cloud-setting changes. Publication uses existing GitHub Docker CI and Git-connected Vercel Mumbai deployment.


## Optional Groq interpretation — 29 November 2026

- Added server-only Groq Free-plan integration using strict structured fields for English, Hindi and Hinglish, source evidence checks and the existing exact-paise preview/save path. Group plus first expense remains one editable preview and explicit confirmation; the model cannot write, confirm or invent attribution.
- Added optional Vercel/Compose endpoint, no-key rule/manual fallback, cancellable asynchronous interpretation, Type instead, privacy notices and key instructions in docs/GROQ_SETUP.md. No provider key enters browser assets. Mumbai hosting remains; external Groq processing is not promised India-only.
- Applied 20261129152814_voice_ai_usage to the dedicated Mumbai Supabase project: private transactional per-guest/global counters, verified guest token, no direct counter access or service-role key. Live SQL tests verified caps and atomic rollback; a real anonymous Auth/RPC check passed.
- Verification: npm ci; 153 tests passed; syntax checks, build and git diff --check passed. Controlled Chrome browser flows exercised English/Hindi/Hinglish, edited shares, explicit confirmation, reload persistence and provider-limit fallback using a server-side substitute. These checks do not establish real Groq or microphone accuracy; no Groq key or actual provider call was used. GitHub CI also passed all checks and credential-free Docker startup; the Git-connected Vercel preview reached READY in bom1 and its new API returned the expected no-key configuration.

- Post-key verification: owner redeployment dpl_Et2PsGXgWVSgtsuADRSZTt4BTLEF reached READY at release 318b5d5 in bom1; production reports AI enabled. Real authenticated Groq calls passed the owner’s English compound command (test/Priyansh/Piyush/Shivam/INR 900), Devanagari Hindi (INR 150) and Hinglish dedh sau (INR 150). Returned fields reached the real application preview, exact-total share validation and manual amount editing after transcript acceptance. Drafts were cancelled; no ledger writes or confirmation occurred. This verifies these text examples, not actual microphone/ASR accuracy. No provider credential was read or printed.

## Simplified review — 29 November 2026

- Complete group, member and expense previews now show a Review heading and Good to go confirmation. Captured transcript, speech instructions/status and AI-status details are hidden once the result is ready; underlying words and confirmation guards remain intact. Edit details still refreshes and validates a preview; incomplete commands retain typing/clarification.
- 153 tests, syntax checks, build and diff checks passed. Native browser verification was unavailable (computer-use pipe missing); no real microphone check was performed for this presentation change.

## Natural command fallback and failure reasons — 29 November 2026

- Investigated the owner screenshot: replaying its visible words against real production Groq returned a valid new group plus INR 900 dinner preview. This does not establish the cause of the earlier transient failure; the historical UI collapsed every cause into one generic message. No ledger writes occurred in replay.
- Reproduced a deterministic fallback bug before the fix: “want to create a group with the name … and I want members …” became an expense and asked Which group. The parser now retains the new group, member list and first transaction, including “would like to add”, “worth 900 done by Priyansh” and “in the name of dinner”. Space-separated names still require disambiguation rather than guessing between full names and separate people.
- Preserve safe HTTP error categories through the browser, distinguish limits/session/config/provider/timeout/validation failures without showing raw provider errors, and return 504 for server timeouts. Existing exact paise, editable review, explicit confirmation and failed-write guards remain.
- 156 tests, syntax checks, build and diff checks passed, including the screenshot fallback regression and safe error categories. Native browser access remains unavailable; no new real microphone verification was performed.

## Multiple expenses in one review — 29 November 2026

- Added 2–5 expenses per Groq command for one new/existing group. Each expense has a verbatim, ordered non-overlapping source clause, independent payer/participants/amount/date/description, exact integer-paise shares, and missing-field validation. Declared omissions, mixed totals and invented names are rejected; no-AI multi-expense fallback cannot quietly save just one entry.
- One responsive review shows editable per-expense cards and the new group/member fields. Desktop cards use two columns, phone cards stack. Edits disable Good to go until Update review recalculates shares; partial or unsupported rows block the entire save. Transcript and speech instructions stay hidden in the ready review.
- Added a pure batch commit that stages all changes, validates group snapshot and item IDs, rejects partial/colliding requests and appends one batch marker. The existing controller persists exactly one snapshot under the existing lock/storage comparison and backs up only the confirmed result. Failed writes retain the complete review; retry is idempotent. Creator attribution and per-group pronoun selection remain separate from payers.
- Verification: npm ci; 168 tests passed; syntax/build/diff checks passed. Tests include the exact reported two-transaction transcript, Hindi/Hinglish, independent subsets, manual edits and real UI handlers with a DOM substitute, pronouns, unknown/duplicate names, unsupported methods, stale groups, request collisions, failed writes/retries and unchanged historical mathematics. Native computer-use access failed (pipe unavailable), so no new visual browser or actual microphone claim. Real Groq batch verification follows deployment with the existing server-side owner key; no credential was read or exposed.

- Live batch replay initially failed source validation (safe category V17); added a regression for explicit all-members references expanded to names from the new-group introduction. Validation now permits those declared members for a group-wide clause while rejecting unknown names. The local suite passes 169 tests; real-provider replay is being repeated after this repair.

- Real production Groq accepted the exact owner transcript and produced both independent previews/shares; editing and one-write reload/idempotency checks passed in an isolated memory store (no browser/cloud ledger writes). Hindi returned both valid expenses with a null group name; added deterministic backfill only for an explicit group name recognized by the existing bounded parser.

- Final real-provider verification passed for the exact owner transcript, Hindi and Hinglish multi-expense commands through the authenticated production endpoint. Each response reached independent validated previews, manual amount edits, one isolated in-memory persistence write, reload and idempotent replay. The original example produced INR 300 per member for tennis and INR 250 each for Piyush/Shivam. These are real Groq text interpretation checks, not hardware speech/visual browser checks; no browser/cloud ledger records were written. GitHub Docker CI and the Mumbai Git-connected production deployment passed during release.

## Interrupted voice and incomplete transactions — 29 November 2026

- Replayed the exact interrupted Scaler transcript against production Groq: the API returned both expenses with the second total absent. The recorder also had an explicit 30-second held deadline. This establishes a code limit and a reproducible partial command, not the exact timing/cause of the user’s hardware interruption.
- Held turns now allow 90 seconds, retain cumulative words across at most five normal browser-session resumptions, and keep one absolute deadline. Restarts require the still-held gesture; release, cancellation, blur, hiding and replacement turns cancel them. Permission/network errors are not retried. Replaced-engine callbacks cannot alter words; startup/finalization remain bounded.
- At time/length/service interruption, captured words survive with a visible capture warning and uncertain confidence. The page still waits for release before opening the review. The 800-character boundary retains a partial command rather than discarding it. Non-held legacy turns retain their 30-second deadline.
- A missing amount no longer prevents preselecting a known payer or explicit participants. The interrupted boating row retains Shivam and its description while unknown amount/method/participants stay blank. The complete dinner stays INR 900 with three INR 300 shares; any incomplete row blocks the entire save. New-group unqualified equal intent uses its declared members while explicit subsets remain authoritative. Multiple expense introductions cannot silently fall back to saving one transaction. Group-name/member/track clauses are bounded separately.
- npm ci; 178 tests passed; syntax/build/diff checks passed. Controlled tests cover repeated service endings, cumulative results, cancellation/release during restart, timeout and 800-character warnings, unknown confidence/late callbacks, unchanged maths and actual review handlers with missing fields. Native visual/browser microphone access remains unavailable, so no real Safari/Chrome microphone success is claimed. Real-provider partial-review verification also passed after deployment: the exact interrupted transcript returned both rows, dinner retained its INR 900/three INR 300 shares, Shivam remained preselected for boating, and unknown second-row amount/participants/method stayed blank. Confirmation was blocked until manual repair; isolated memory persistence/reload wrote exactly once. No browser/cloud ledger records or real microphone calls were made. GitHub Docker CI passed and the public deployment was READY in bom1 at 8d7b1e4.

## Fresh-entry retry diagnosis — 29 November 2026

- Owner clarified the failure follows closing an unsaved review and opening a new entry. Live authenticated replay of two independent fresh entries passed (HTTP 200 and preview twice). A third in-memory saved-context replay also returned 200 but correctly requested a distinct group name. That duplicate-name case does not explain the owner’s unsaved retry. The device failure remains unconfirmed; no speculative retry-state fix was applied.
- Added bounded metadata-only POST diagnostics: generated request UUID, status, input/auth/quota/Groq/validation stage, safe category and elapsed time. No transcript, model reply, group/member/guest identifier, amount or credential is logged. Failed logging cannot affect entry. X-Voice-Request-ID correlates a response; safe field-specific messages now distinguish an unmatched payer/participant/amount, source mismatch or omitted expense instead of masking all as unavailable AI.
- npm ci; 181 tests passed; syntax/build/diff checks passed. New checks cover close-unsaved/new-entry AI calls, diagnostic privacy/uniqueness/logging failure and HTTP-to-client safe error categories. The real API replays used an isolated memory context and wrote no browser/cloud ledger. Browser/actual microphone reproduction remains unavailable; no claim that the reported second-attempt failure is fixed.

## iPhone interpretation format rejection — 29 November 2026

- Located the iPhone attempt at 18:17:40 UTC in the metadata-only runtime logs: HTTP 422, validation V6, completed in 798 ms. Groq responded and the app rejected its expense representation; this was not a microphone permission, key, quota or network failure. The old provider schema allowed competing single expense and expenses-list fields, and a one-item list was rejected as an invalid batch.
- Replaced the provider contract with one expenses list for zero/single/multiple transactions. Normalize one item to the existing single-expense controller and 2–5 to batch review. Accept identical redundant legacy data only when it matches; reject conflicts, omitted declared transactions, invented people/money and invalid source clauses. Money, persistence, attribution, identity and confirmation guards are unchanged. Added a plain-language format error rather than generic name/amount failure.
- npm ci; 184 tests passed; syntax/build/diff checks passed. A failing one-item-list regression was reproduced before the fix; canonical empty/single/multiple lists, identical legacy fields and conflicting representations are covered. Actual iPhone microphone behaviour remains unverified here. After release, real authenticated Groq checks passed twice for a single-expense command using the visible iPhone-style wording and once for the prior two-expense command. Both fresh single attempts reached a valid preview with three INR 300 shares; the multi-expense attempt retained separate INR 300/INR 250 shares. All returned HTTP 200, and closing each unsaved draft wrote no browser/cloud ledger. These are API plus controller checks, not an actual iPhone microphone replay.

## Repair participant prefill — 30 November 2026

- Inspected the owner’s 47.67-second iPhone recording. The initial repair review had INR 500 and payer Piyush filled, but all participant boxes unchecked. After manual selection, Piyush/Shivam showed INR 250 each and the two transactions saved. The full audio track was silent and the transcript was hidden, so the exact spoken/captured phrase cannot be reconstructed from this video. Runtime interpretation requests near the recording succeeded (HTTP 200).
- Reproduced matching blank-list behavior with “between Piyush and Shivam only” and “between Piyush Shivam”: the raw rule names could be unresolved while a valid AI participant list was overwritten. Added one shared exact-name coverage resolver for rule and AI entry; connector-only leftovers may resolve, while extra people, unknown words, ambiguous names and repeated participants remain blocked. Preserve spoken order, complete raw subsets and known full names. Preserve source duplicate warnings rather than allowing a model to deduplicate them.
- npm ci; 189 tests passed; syntax/build/diff checks passed. Tests exercise automatic Piyush/Shivam selection, INR 250 shares before manual input, real review handlers with a DOM substitute, missing model participants, unsafe omissions/additions/duplicates and unchanged math/persistence. Actual microphone recognition and the video’s exact unheard phrase remain unverified.

- The same bounded resolver also applies to retained/model participant hints before filling the review, including a grounded combined Piyush Shivam hint. This preserves known participants when a preceding missing-field question prevented earlier name resolution; it does not override manually selected participant IDs.

- Real authenticated production Groq checks passed for two typed reproduction variants (“Piyush and Shivam only” and “Piyush Shivam”), then the updated controller automatically selected those two members and calculated INR 250 each without edits. Both drafts were closed without browser/cloud ledger writes. This verifies the reproduced parser paths, not the original silent recording’s exact spoken phrase.

## Exact repair phrase and shortened AI evidence — 30 November 2026

- Owner supplied the exact phrase: “Piyush Paid for Repair worth 500 to be split between piyush and shivam”. Full quoted evidence resolved it correctly. A controlled AI reply quoting only the first part through “500” reproduced blank participants with an empty model list, or an incorrect group-wide default with a null list. This establishes a reproducible evidence-truncation defect, not proof of the original unlogged model reply.
- After validating ordered, non-overlapping quotes and rejecting omitted monetary evidence, retain each expense’s trailing original words up to the next verified quote. Revalidate the extended clause, then use the existing participant parser. The exact repair subset now prefills automatically even with missing AI names; separate expenses retain separate subsets. Unknown people, omitted totals and unsupported trailing split instructions remain blocked. No math, storage, identity or confirmation rules changed.
- npm ci; all 191 tests passed; syntax, static build and diff checks passed. The real review handlers verify both participant checkboxes, INR 250 shares, enabled confirmation and no pre-confirmation writes. Controlled cases cover clipped first/last expenses, null/empty model participants, independent subsets and unsafe trailing instructions. Actual iPhone microphone behavior was not rechecked.

## Scaler Whispr expansion, Phase 0 (foundation) — 9 December 2026

- Owner approved the unified engineering plan (docs/ENGINEERING_PLAN.md) and the Personal Split spec (docs/SMART_SPLIT_PLAN.md), with the recommended defaults in plan section 14. Both documents are added in this change.
- Work proceeds one phase at a time; each phase is a pull request into main, and nothing is pushed to main directly. The extracted project matched main at 31ed3ca before this branch.
- AGENTS.md gains an expansion section listing the approved scope changes: non-equal personal splits, tap-to-confirm sound-alike names, Business Khata with mock-only payments, voice that may queue but never approve payouts, exact-reference auto-settlement, opt-in "Speak summary", and service-role use limited to later server-side webhook/scheduled handlers. These rules apply once the owner merges.
- .env.example documents DEMO_MODE and PAYMENT_PROVIDER=mock. No code reads them yet; they are first used in Phase 5. No application code, schema, quota, Supabase project or deployment changed.

## Scaler Whispr expansion, Phase 1 (shared voice core and mode switch) — 9 December 2026

- Header **Personal | Business** switch (public/mode.js), remembered per device under its own localStorage key. Voice and typed mode commands ("business mode", "khata kholo", "personal mode", Hindi script and its romanized form) route through WorkspaceFlow as navigation, never through AI; an open draft blocks them. Business shows an empty Khata screen (Lena hai / Dena hai ₹0). In Business, the voice button only understands mode commands until Phase 4 and saves nothing.
- `/api/interpret` accepts `mode` (absent means Personal). A server-side registry picks the schema, prompt and evidence check; unknown modes get HTTP 400 before any quota or provider call. The browser sends `mode: 'personal'`; the mode id is not forwarded to Groq.
- numbers.js: hajaar, lac/lacs, cr, k ("15k", "4.5k", "two k"), "1.5 lakh", peti (₹1 lakh) and khokha (₹1 crore) only in a money phrase, "/-" and "bucks" as currency markers. New `amountsIn()` returns every explicit amount with its cue; `amountIn()` is now a wrapper and still requires one total. Number words now end at a word boundary, which fixes "₹500 dosa" being read as 500 + "do" (2).
- language.js `paymentMethodsIn()` (cash/UPI/bank/cheque words); hinglish.js exposes `romanize()`; new public/name-match.js (honorifics, aliases, sound keys, Jaro-Winkler ≥ 0.88). Sound-alike names are returned only as suggestions. Nothing uses name-match or payment methods yet (Phases 4 and 8).
- scripts/build.mjs uses `fileURLToPath`, so `npm run build` now works on Windows paths with spaces.
- npm ci; `npm run check` passed; 204 tests passed (191 existing, unchanged, plus 13 new); `npm run build` passed on Windows. Browser preview (desktop and 375 px): the toggle switches and persists across reload, and typed "business mode" switches from Personal; no console errors. The spoken Business-mode path was not exercised with a real microphone.

## Scaler Whispr expansion, Phase 2 (personal split calculator) — 9 December 2026

- New public/split-engine.js: integer-paise exact, percentage (basis points) and share splits, “the rest”, and a tip spread in proportion on exact splits. Leftover paise go to the largest remainders, payer first, then spoken order. Coded errors (under, over, percent-under, percent-over, zero-share, duplicate) drive the follow-up questions. Equal splits still use the unchanged `splitEqual`.
- Saved data: a non-equal expense stores `split: {method, entries, extra?}`. `validateState` recomputes its shares on every load and rejects any other shape. The first non-equal save upgrades the ledger to schema 3 (group versions added, as in schema 2). Schemas 1 and 2 still open, and equal saves never upgrade them.
- conversation.js grammar: owes / has to pay, the rest / baaki, each, %, shares and ratio, except / ke alawa / chhodkar, plus a tip, fifty-fifty, and Hinglish “Amit 500 dega”. Matched phrases are blanked before the total, description and payer are read; people keep their spoken order. Questions with tap-to-fix choices cover every “doesn’t add up” case. When named parts fall short and the payer is not named, the payer keeps the rest, shown as Assumed.
- “I owe 200” and “owe 300 each” are no longer treated as balance questions. Split phrases go to the rule parser before AI (plan decision 3), because the current AI schema would return “unsupported”. The manual form and multi-expense review edits stay equal-only until the split editor (Phase 8); batch saves accept a split and compare it in the duplicate check.
- UI: the preview, expense list and detail dialog show the method (Exact amounts / Split by percentage / Split by shares), each person’s “60%”, “2 shares” or “the rest”, and an Assumed badge.
- supabase/migrations/20261209120000_guest_ledger_schema_3.sql allows schema '3' in the cloud backup. Not applied: until the owner applies it, cloud backup of a ledger with a non-equal split fails and is reported as a backup error. Local saves are unaffected.
- `npm run check` passed; 224 tests passed (2 equal-only expectations for “everyone except” updated; 19 new in split-engine and smart-split tests). `npm run build` passed. Browser preview, typed: the Uber sentence saved Amit ₹500 / Neha ₹350, reloaded as schema 3 with correct balances, and the Truffles sentence previewed ₹400 × 3. The “Use ₹900 as the total” and “Give the other 10%” buttons were checked. No console errors. Spoken input was not tested with a real microphone.

## Scaler Whispr expansion, Phase 3 (Khata engine, browser-only) — 9 December 2026

- New public/khata/khata-domain.js (pure): balance effects for credit sales, payments, credit purchases, expenses, discounts and reversals. Udhaar is settled oldest due date first (payment-request targets first), with partial/settled statuses and settlement dates. Extra money becomes an advance that later udhaar uses up. Reversals void the original and undo its settlements without editing history. Saves are atomic (1–5 entries plus new parties), idempotent by request id, and blocked by a per-party version check ("Balance changed since preview. Review again."). `previewKhata` returns exactly what a save would store. Loading replays every entry and rejects any stored balance, status or allocation that does not match.
- New due-dates.js: din/hafte/mahine phrases, mahine ke end, N tareekh, kal/parso tak and absolute dates become India-time dates. Festivals become a question. "Mai" is read as "in", never May.
- New khata-store.js (LocalKhataStore): separate localStorage key, demo not written until the first save, re-read before each save, a corrupt khata kept untouched with saving paused until reset.
- New summary.js: Lena hai / Dena hai totals, Aaj Ka Hisaab numbers (udhaar given, received by method, settled, expenses, paid to suppliers, net and cash, overdue, due in 7 days) and the Khata home order (overdue, then due within a week, then largest balance).
- New khata-seed.js: fictional Demo Kirana Store (Sharma Traders ₹32,000, Ramesh ₹5,200, Pooja Stores ₹4,500, ABC Distributors −₹30,000, Raju Transport settled), sized for the plan's four example sentences.
- Business mode now shows the Khata home from the seeded data (khata-ui.js): totals, parties with balances and due chips. Voice entries are still Phase 4. scripts/check.mjs also checks public/khata. Rules are written up in docs/KHATA.md.
- `npm run check` passed; 248 tests passed (24 new: khata-domain, including 40 randomised ledgers of 70 saves each that check balance = sum of effects and allocations ≤ amounts after every save; due-dates; khata-store/summary). `npm run build` passed and copies public/khata. Browser preview: Business mode shows ₹41,700 Lena hai and ₹30,000 Dena hai, with Sharma Traders and Ramesh first (overdue chips), then ABC Distributors (due in 5 days), Pooja Stores and Raju Transport. Nothing was written to storage by viewing it, switching back to Personal worked, and there were no console errors. No migration and no network in this phase.

## Scaler Whispr expansion, Phase 4 (voice khata) — 9 December 2026

- New public/khata/khata-parse.js: Hinglish, English and Hindi-script rule parser. Tense decides the intent (diya/liya/aaye done; dena hai/karna hai/bhej do a payout request; no verb asks). Names are read before ko/se/ne/ka, "X wale" is a role, and amounts skip due phrases, quantities ("50 bags"), dates and UTR/bill numbers. The four plan sentences and the summary question parse completely without AI.
- New khata-fields.js: the strict `khata_command` schema (0–5 entries), the Business prompt and evidence checks. Words, names, item, due and date text must appear in the entry's own unchanged words; the amount must be one the app itself reads there; the due date, method and date are re-read by the app. lib/groq.js registers it as mode `khata`; Business requests carry only the words and today's date (no names or balances). Unverified results return 422 with K codes; ai-client and ai-runner show them and fall back to the rules.
- New khata-flow.js (KhataFlow), with the Personal flow's rules: listening tickets, unclear words accepted before use (or a tentative preview with Words are correct · Good to go), exact confirmation phrases, edits cancel confirmation, failed saves keep the draft, mode switch blocked while an entry is open. Questions: tense, amount (one at a time), party (exact, alias, role tag, tap-to-confirm suggestions, New customer/vendor), "X ko diya" by party kind, due date (festivals ask), hisaab-clear mismatch (Discount / Keep due / Edit), AI-uncertain fields, repeat within 10 minutes. Also day/period summaries, party balance, reversal of the latest entry; QR and reminders say "next update".
- khata-domain.js: payout requests (`payouts`, status pending_approval, vendors only, no ledger effect, replayed by validateKhataState); older saved khatas gain an empty list on load. summary.js: periods (today, yesterday, this week, this month), the Aaj Ka Hisaab sentence, party ledger rows. khata-words.js: amounts in Hinglish words, entry labels.
- UI: Business entry dialog (words box, choices, preview card with amount in words, balance before → after, payout note, ₹1 lakh tick, hold to speak), Aaj Ka Hisaab card with an opt-in Speak summary button (tap only), and a ledger dialog from any party row. app.js routes Business speech, page capture and typing to the new khata-screen.js; saves use a Web Lock on the khata key.
- test/mode-switch.test.js: the assertion that `khata` is rejected now checks that Business is accepted with words and date only, and an unknown mode (`gst`) is still rejected.
- `npm run check` passed; tests passed (14 new in khata-parse and khata-voice, covering the four sentences typed and by voice tickets, AI on with a mocked Groq reply and AI off, evidence rejections, conflicts, undo); `npm run build` passed. Browser preview (typed): all four sentences saved with the expected balances, the mismatch question and discount, the summary sentence, the ledger dialog and the AI-not-configured fallback; no console errors. Not checked: a real microphone or a real Groq call (no key configured locally), and Speak summary audio.

## Scaler Whispr expansion, Phase 5 (collections and simulated auto-settlement) — 9 December 2026

- Payment requests in the khata (`paymentRequests`): one link per customer's open udhaar, oldest due first, reference `KH…`, 32-character token, 7-day expiry. Status (open, partly paid, paid, cleared, expired) is derived from the khata, never stored. An open link for the same udhaar is reused. Payment events (`paymentEvents`) are saved with the khata; validateKhataState replays both lists and checks event ids, types, statuses and the entry each event points at. Older saved khatas gain empty lists on load.
- New public/khata/mock-rail.js: link creation, demo events (full, partial, duplicate, unknown payer), HMAC-SHA256 signing and verification (±5 minutes, constant-time compare), strict event parsing, `SIM` UTRs. lib/payments/rail.js loads only the mock rail; Razorpay, Cashfree and Setu throw "disabled in this build". `PAYMENT_PROVIDER` is still not read: the browser demo always uses the mock rail, and the server webhook that reads it is Phase 9.
- New reconcile.js: T1 exact reference applies and settles that link's udhaar; T2 known UTR is a duplicate; T3 attaches the UTR to a spoken payment of the same amount within 48 hours; T4 suggests the one customer whose balance matches; T5 waits in Unidentified receipts. A repeated event id saves nothing. Failed or refunded payments of an applied UTR save a reversal.
- New upi.js (upi://pay deep links and masked payer IDs; used only when a merchant has a UPI ID, so not in the demo) and collect-ui.js: Collect screen with QR (qrcode-generator 2.0.4, MIT, pinned, served from node_modules in development and copied to dist/vendor with its licence by the build), reference, expiry, WhatsApp/SMS reminder links, a SIMULATED demo console, settle flash (off with reduced motion) and the Unidentified receipts inbox with Assign and Ignore. New /pay/ page: a simulated checkout for the link's token. "X ka QR banao" and "X ko reminder bhejo" open the Collect screen for a known customer. Other tabs refresh on the storage event. server.mjs serves directory paths' index.html and /vendor/qrcode.js.
- `npm run check` passed; `npm test` passed (274; 11 new in test/khata-collect.test.js and 1 new in test/server.test.js); `npm run build` passed with dist/vendor/qrcode.js and its licence. Browser preview: QR drawn; partial payment left ₹16,000 due on Sharma Traders; duplicate changed nothing; full payment took the balance to ₹0 with "Paid in full"; unknown ₹777 went to the inbox and was assigned to Pooja Stores; the /pay/ page in a second tab paid Pooja Stores and the first tab showed ₹0 without a reload; no console errors from these pages. Not checked: scanning the QR with a real phone (the link only works in the creating browser until Phase 9), opening WhatsApp or SMS with the prefilled reminder, and a real UPI app with a merchant UPI ID.

## Scaler Whispr expansion, Phase 6 (payouts with two-step approval) — 9 December 2026

- khata-domain.js: payout statuses pending_approval → approved → processing → processed | failed, reversed after processed, cancelled before approval; `payoutUpdates` move them forward only, each status carrying exactly its own fields. New `payees` (masked label + mock rail token, typed only; voice, webhook and simulation sources are refused). Approval is checked against the payee's 24-hour wait, the newest details, the method limit (UPI ≤ ₹1 lakh, IMPS ≤ ₹5 lakh, else NEFT) and a ₹2,00,000 daily cap. processed must point to its own payment_made entry with the same UTR; a hand-made reversal of a payout's payment is refused. validateKhataState replays payees and checks every payout. Seed and older demo khatas gain saved details for ABC Distributors (bank) and Raju Transport (UPI).
- New payouts.js (approval problems, approve 1–5 lines, cancel, batch dues by role, the rail notice → save with repeat/out-of-order handling), pin.js (app PIN: PBKDF2-SHA-256 hash, weak-PIN rule, 5 tries then a 5-minute lock kept across reloads; `shortcut:` device-local, to become a server-checked passkey with real login) and payouts-ui.js (Payouts screen: queue with tick boxes, PIN step, line-by-line simulated run with resume, recent results, vendor details form, "next payout fails" toggle). mock-rail.js gains an idempotent payout rail (payout id as the key), payout notices and beneficiary registration that keeps only a masked label.
- Voice: "approve"/"manzoor"/"मंज़ूर" is refused before the AI or any confirmation, keeping an open preview; "saare distributors ko settle karo" opens the batch on the Payouts screen; payout previews show the saved payee and method. The toast is now a manual popover so it shows above open dialogs (it was hidden behind the Collect dialog in Phase 5).
- `npm run check` passed; `npm test` passed (283; 9 new in test/khata-payouts.test.js: voice can't approve or add bank details, processed settles dues, retries can't pay twice, a failed payout leaves entries/allocations/balances byte-identical, reversal, cooling-off/cap/method/state rules, batch with one failed line, PIN lock, upgrade); `npm run build` passed. Browser preview: queued ₹25,000 by typing, a typed "approve payout" was refused with the draft kept, PIN set, a wrong PIN showed "4 tries left", the right PIN approved and the payout was Paid with a SIM UTR (ABC Dena ₹30,000 → ₹5,000); "Aaj saare distributors ko settle karo" offered the ₹5,000 left, which failed by the demo toggle with the ledger unchanged; a UPI payout to Raju showed the toast above the dialog; no new console errors. The test PIN was removed from the preview browser afterwards. Not checked: a real microphone, a passkey, real bank rails.

## Scaler Whispr expansion, Phase 7 (GST tagging) — 9 December 2026

- New public/khata/gst.js: date-ranged rate table (0/5/18% and the 3%/0.25% specials from 1 Jul 2017; 40% from 22 Sep 2025; 12%/28% until 21 Sep 2025), the "12% was removed… 5% or 18%?" check, inclusive and exclusive paise splits (round half up; CGST = floor(tax/2), odd paisa to SGST; IGST across states), GSTIN format + state-code table + mod-36 check character, HSN length (4/6/8), GST words (rate next to "GST", milake/plus/alag, IGST/doosre state, HSN) and a monthly GST summary. The demo GSTIN `27ZZZZZ9999Z1Z8` uses a PAN no one can hold.
- khata-domain.js: the merchant gains an optional `gstin`, changed by a save with `merchant: { gstin }` (null turns GST off). Sales, purchases and expenses may carry `tax` {rateBp, inclusive, taxable, cgst, sgst, igst, treatment, hsn?}; it is recomputed on save and on load and must add back to the entry amount, with a rate valid on the entry's date. New taxed entries need a GSTIN; saved ones stay valid after GST is turned off. khata-parse.js: rates ("18%", "5 percent", "pratishat") and HSN codes are never amounts, which also stops the AI's amount from being "18".
- khata-flow.js: GST is re-read from the words for rules and AI results. Questions for a missing rate, a removed slab, inside or on top, and a bad HSN length, each with Without GST. The preview amount is the entry total; the preview adds GST and Place of supply lines, or says why GST was not recorded (GST off, or a payment). New gst-ui.js and markup: GST card on the Khata home, GST dialog (GSTIN form with offline errors, Use demo GSTIN, Turn off GST, this month's GST on sales and purchases, records-only disclaimer). The party ledger labels taxed entries "GST 18%".
- `npm run check` passed; `npm test` passed (290; 7 new in test/khata-gst.test.js: splits for every configured rate × 3,006 amounts × inclusive/exclusive × CGST+SGST/IGST always add back, rates by date and the removed-slab question, GSTIN checksum catching every single-character change of a sample, words and amount masking including an AI amount of "18" being refused, ledger checks on save/load and GST off, voice previews and questions); `npm run build` passed. Browser preview: a wrong check character was refused, the demo GSTIN turned GST on (Maharashtra), "Sharma Traders ko 15,000 ka maal udhaar diya plus 18% GST" previewed and saved ₹17,700 with CGST ₹1,350 + SGST ₹1,350 and the place-of-supply note, "ABC Distributors se 10,000 ka maal liya 12% GST" asked the 12% question and then inside-or-on-top, the GST screen showed both entries' tax, and the ABC ledger showed "GST 18%"; app files all loaded without errors. The GSTIN input first inherited the PIN box's narrow spaced style and was fixed. Not checked: a real microphone saying GST phrases, and the AI path with a real Groq key (covered by the masking test only).

## Scaler Whispr expansion, Phase 8 (personal polish and Groq schema v2) — 9 December 2026

- New public/split-editor.js: one split editor for Edit details, the manual form and each card of the multi-expense review. Equal | Exact | % | Shares, one row per member (tick box, value, "the rest"), a live footer ("₹50 left to assign", "₹350 for the rest", "Adds up ✓", "100% ✓", "3 shares in all"), "Split the rest equally" and, on Exact, a tip spread in proportion. It builds the same `{participants, method, split}` as a spoken split and checks it with the split engine, so errors name the person to fix. VoiceFlow.manual now keeps the split instead of forcing equal.
- New public/word-roles.js and preview markup: "said ₹500" on spoken amounts, and a collapsed "How your words were read" that colours amounts (including a person's own "500" with no rupee cue), the payer, other people, "the rest" and what it was for, with a key. Hidden for typed-in details, so completed previews still show only Review and Good to go.
- conversation.js `memberChoices`: an unknown name offers sound-alike members first as "Did you mean …?" (styled), then everyone else. Nothing is applied until a tap.
- Groq schema v2 (additive): expenses gain `shares` (literal per-person clauses) and `splitMethod` accepts exact/percent/shares. ai-fields.js checks the shape, that every name is in the words, that every value was copied from them and that every spoken number is used once ("each" may reuse one); exclusions and fractions stay unsupported. Replies without `shares` still validate. workspace-voice.js turns shares into the same split phrases the rule parser makes (the rules' own split still wins) and, after Edit details in a new-group command, carries the edited split as literal shares so renaming the group rebuilds it. Three reason codes were added at the end of the list (V20–V22), so earlier codes keep their numbers. Prompt rules: copy values literally, never compute a remainder.
- Fixed on the way: the AI number check read "500," as a malformed amount, and "Uber—I paid" hid the "I" from the self-reference check.
- `npm run check` passed; `npm test` passed (298; 7 new in test/split-editor.test.js, including the Done-when test that an editor-built split saves exactly like the spoken one, plus 1 new batch-review test; earlier tests now expect the v2 `shares: null` and the kept split). `npm run build` passed. One full run hit a failure in the Phase 6 PIN test, which passed alone three times and in four further full runs; its clock is injected, so the cause is unknown and is left for Phase 10 hardening. Browser preview (Flatmates): the manual form's Exact split showed "₹350 left to assign", then "₹350 for the rest" after Split the rest equally, and previewed Rahul Sharma ₹500 / Rahul Singh ₹350; Edit details reopened it unchanged. Typed words previewed "said ₹500" with the coloured words view. "Rahool Sharma" offered "Did you mean Rahul Sharma?", and the tap gave ₹300 each. Drafts were cancelled; nothing was saved. Not checked: the batch editor in a browser (it needs a Groq batch; covered by the DOM-substitute test), the v2 schema against a real Groq key, and a real microphone.

## Scaler Whispr expansion, Phase 9 (server-backed khata and phone-scan payments) — 9 December 2026

- New migration supabase/migrations/20261209140000_khata_server.sql (**not applied**; needs the owner's go-ahead): `khata_ledgers` (one JSON khata snapshot per owner, with a version; owner-only select under RLS, no direct writes), `khata_heads` (merchant, owner, version; the only table added to Realtime), the owner's compare-and-swap `save_khata`, and the service-role-only `khata_service_find` (by exact pay-link reference or token, refusing two matches) and `khata_service_save`. One migration file instead of the plan's three (core, functions, payments), since it is one table pair. New supabase/tests/khata_rls.sql: two fictional merchants can't see each other, stale saves are refused, and only the service role finds a khata by link; it rolls back.
- Server: lib/router.js (one route table for server.mjs and the Vercel functions), lib/http.js (JSON replies, 16 KB body limit, same-origin check, logs with request id/status/stage/time only), lib/supabase-server.js (service-role RPC client; refuses any project but the Mumbai one; the key never reaches public/ or the build), lib/webhooks.js and api/webhooks/mock.js (signed webhook: HMAC first, then exact-reference match with the shared reconcile.js, compare-and-swap save, three tries then 503), lib/demo.js and api/demo.js (`DEMO_MODE=1` only: checkout and mock-pay by link token; mock-pay signs a simulated event with the server secret and sends it through the webhook path; 10 a minute per link, 60 per instance).
- Browser: CloudKhataStore in khata-store.js (local cache, first-connect upload, compare-and-swap saves that pull and redo on a newer version, a party conflict surfaces the fresh khata, Realtime pull, saving paused when a device that connected before can't reach the cloud); cloud.js shares one guest session between the ledger backup and the khata and subscribes to `khata_heads`; app.js uses the cloud store only when cloud settings exist; the /pay/ page tries the server checkout first and falls back to this browser's link only if the device never used the cloud khata. CSP allows `wss://` to the Mumbai project. scripts/build.mjs now fails if a known server secret value or an `sb_secret_` key is in dist/.
- Not built, with reasons in KHATA.md: `/api/khata` (owners save directly through `save_khata`, which already checks owner and version), `/api/demo?action=simulate` (the demo console signs in the browser and saves through the same version check), and a scheduled job (not in this phase).
- Also fixed: the AI support-code pattern stopped at V19, so the Phase 8 reasons V20–V22 lost their code in logs and in the client; it now reads V1–V99.
- `npm run check` passed; `npm test` passed (316; 16 new in test/khata-server.test.js against a fake that answers the two service RPCs like the migration: a signed payment settles the link and bumps the version, the retried event changes nothing, altered/unsigned/wrongly signed/stale events are refused before any lookup, unknown references and double claims are not routed, conflicts are retried and give up with 503 after three, configuration/method/size/database failures, JWT vs secret key headers, demo checkout and mock-pay then 409, every demo gate and the rate limit, the route table, and CloudKhataStore upload/adopt/CAS retry/party conflict/Realtime/failure/pause/local cases; 1 new server test that both routes stay closed without settings; 1 new client test for V20–V22). One of 20 full runs failed on an unnamed assertion (true where false was expected), the same shape as the Phase 8 failure; the 19 others passed. It is left for Phase 10. `npm run build` passed; with a planted `sb_secret_…` value, and separately with a planted `MOCK_WEBHOOK_SECRET` value, the build failed as intended. dist/ contains no server code.
- Browser preview (local, no cloud settings): Business mode opened the browser khata; a pay link's page got 404 from `/api/demo` (DEMO_MODE off) and fell back to the link in this browser; for a new Sharma Traders link, Pay ₹17,700 (simulated) settled it (T1, UTR starting SIM) and the Khata tab updated to Sharma Traders ₹0 without a reload. This added fictional demo entries to the preview browser's storage only.
- **Not checked, and can't be without the owner:** the SQL (no Postgres here; khata_rls.sql has not run), RLS against the live project, Realtime delivery, the deployed functions, and the Done-when test (a phone scanning the QR settles the laptop live; two merchants can't see each other's data). These need the migration applied, `SUPABASE_SERVICE_ROLE_KEY`, `MOCK_WEBHOOK_SECRET` and `DEMO_MODE=1` set, and a deploy, in the order in HOSTING.md.

## Scaler Whispr expansion, Phase 10 (speed, hardening and rehearsal docs) — 9 December 2026

- Speed: `/api/interpret` drops its separate `/auth/v1/user` call. The quota function already runs only for signed-in guests and refuses a missing user, so the token is checked once, in the same database call that reserves the quota; a 401 or 403 there is reported as an expired guest session. Each reply now carries `Server-Timing` (`input`, `quota`, `groq`, `total` ms; durations only). Pressing any Voice button calls `aiClient.warm()`, which wakes the function at most once a minute and only when AI is on (the first status check is itself the wake-up).
- Best of three (decision 2): speech.js asks the browser for 3 hearings of each piece of speech (`maxAlternatives = 3`). New public/best-hearing.js prefers the hearing that names the most known people (group members in Personal; khata customers, vendors and aliases in Business) and holds a number; the first hearing wins ties. Any other pick goes to word review with a notice ("The browser's other hearing matched your names better…"), so a different hearing is never previewed as certain or saved unseen.
- Demo-day AI quota (decision 4): new supabase/migrations/20261209160000_demo_day_ai_quota.sql raises only the shared caps (20 → 30 a minute, 100 → 1,000 a UTC day; each guest keeps 6 and 30). The function is otherwise identical to the original (checked with diff). **Not applied.** supabase/tests/voice_ai_usage.sql now fills the daily counter to 1,000 so it checks the cap before and after the migration.
- Flaky test: the Phase 6 PIN test checked that the stored record didn't contain "2580" as text, and random hex can contain it. It now checks the record's fields and that no value equals the PIN. This may not be the failure seen once in Phases 8 and 9 (its odds look lower than what was seen), but after the change 20 full runs in a row passed.
- Docs: new PAYMENTS.md (how pay links, webhooks and payouts fit; what a real rail would need) and DEMO_SCRIPT.md (the five-minute walk-through, the failure drills with expected results and their automated cover, and a timing table to fill in on the demo laptop); README gains the Business mode summary and an updated status; GROQ_SETUP.md describes the demo-day migration, the single auth round trip, warm-up and Server-Timing.
- `npm run check` passed; `npm test` passed (322; 3 new best-of-three tests in speech.test.js, 2 in new test/best-hearing.test.js, 1 warm-up test, and the endpoint test now expects one database call and a Server-Timing header). Twenty consecutive full runs passed. `npm run build` passed. Browser preview (local, AI off): the app loaded without new console errors; pressing Voice with the pane's microphone blocked showed "Microphone permission was denied… or type." (the mic-denied drill), and the presses sent no extra `/api/interpret` request because AI is off.
- **Not done here, and why:** Docker isn't installed on this machine (GitHub CI runs the container start). The other drills (no internet, AI down with a real key, slow Wi-Fi) and every timing need the demo laptop, a real microphone and the deployed app. Best of three hasn't been tried with real speech: the pane blocks the microphone, so it is covered only by stand-in recognition results. The plan's "Done when" (timings measured on the demo laptop, every drill passing) needs the owner's rehearsal.

## Scaler Whispr expansion, Phase 11 (stretch: AutoPay and reminders) — 9 December 2026

- UPI AutoPay, mocked (plan sections 6.4 and 8.5). khata-domain.js gains a `mandates` list with its own rules: customers only; statuses move forward only (created → authorized ⇄ paused → revoked or expired); a pre-debit notice at least one India day before the debit date; a run only on or after that date and 24 hours after the notice; one debit per date and one open notice; a paid debit must match an AutoPay UPI payment (same customer, amount, UTR and the mandate's reference). Above the no-PIN limit (₹15,000; ₹1,00,000 for mutual funds, insurance and credit cards) a debit is never run: the notice sends a pay link for what is owed instead. Pausing, cancelling or ending withdraws an open notice. Saves go through `commitKhata` like every other change, so the browser, the server khata and the webhook all check the same rules. Khatas saved before Phase 11 gain an empty list when opened (browser, cloud copy, webhook and pay page all upgrade first). The Supabase table checks only the lists it already named, so no migration is needed.
- New public/khata/mandates.js builds each save (set up, approve, notice, paid or declined, pause, resume, cancel) and the one-line status. The Collect screen gains an AutoPay section for customers, with a SIMULATED badge; errors show as a toast.
- Reminders (plan section 5.8): `remindersDue` in summary.js lists customers with unpaid udhaar due in 2 days, due today, or 1 or 7 days overdue, one row per customer; the new **Reminders for today** card on the Khata home opens Collect, where the merchant sends the WhatsApp or SMS link themselves. The demo shop's Ramesh udhaar is now 7 days overdue instead of 6, so the card has a row on the day the demo shop is created (the khata-store test's expected label changed with it).
- shortcuts: no 09:00 IST cron (`/api/cron`): reminders are worked out when the screen draws and notices are sent by tapping; no same-month retry after a declined debit.
- **Not built, and why:** Whisper (decision 2 chose browser speech plus best of three; no new speech-to-text provider). Setting up AutoPay by voice (the plan's `mandate_setup` intent): the stretch time went to the ledger rules and the screen, and voice stays unable to start anything that moves money.
- `npm run check` passed; `npm test` passed (328; new test/khata-mandates.test.js has 6: the lifecycle with settlement, the no-PIN limit and the insurance exception, refusals of hand-built bad saves, pause/withdraw/resume/decline/end/cancel, upgrading an older khata, and the reminder milestones). `npm run build` passed. Browser preview (local, AI off): a pre-Phase 11 khata saved in the browser opened; the fresh demo shop showed "Reminders for today: Ramesh, Overdue · 7 days", and tapping it opened Collect; AutoPay ₹8,000 → approve → notice showed "The debit can run from 10 Dec, 3:33 am (24-hour notice)" with no run buttons; ₹20,000 for Sharma Traders sent a pay link instead of a debit; with the page clock moved two days ahead (in the test page only), **Run debit: paid** settled Pooja Stores' udhaar (₹5,000 against ₹4,500 owed, leaving ₹500 advance); cancel withdrew Ramesh's notice and brought back the set-up form; a bad amount ("abc", 0) showed its error as a toast and saved nothing, and day 31 was stopped by the field's 1–28 limit; the section fit a 375-pixel-wide screen.
- **Not done here:** nothing in Phase 11 touches the live Supabase project or the deployment. AutoPay has not been tried on the deployed app or with the server khata switched on.

## Fix: Hindi new-group wording and a New group choice — 9 December 2026

- Owner report: "ek nayaa group banegaa bengaluru ka aur usamen mera aur tyaagi ka phlaait buking aid hogaa …" (spoken Hindi, shown romanized) asked "Kaunsa group?" with only the existing groups. The rule parser knew only the order forms ("… naam ka group banao / bana do"), so the sentence fell through to an expense.
- workspace-voice.js now reads any form of the verb after group/ग्रुप/समूह (banao, bana do, banega, banana hai, banaiye, बनेगा, बनाना है …), with the name before it ("Goa trip naam ka", "Bengaluru trip ka naya") or after it ("… banega Bengaluru ka"). Members may follow usme/isme/jisme ("usme Piyush aur Tyagi honge"); when they are followed by ka/ke/ki ("mera aur Tyagi ka flight booking …"), the same words also stay in the expense. "mera" or "main" among a new group's members still gets "Use member names instead of I, me, you or everyone", so the app asks for real names and never guesses who "me" is.
- The which-group question for an expense now ends with **New group** (or say "naya group" / "new group"): it asks the name and members, then the same words become the new group's first expense, saved together after one preview. Adding members still needs an existing group, so that question is unchanged.
- With AI on, group commands still go to Groq first; if the model leaves out the group name, the parsed name is used as before.
- `npm test` passed (332; new test/hindi-new-group.test.js has 4: the reported sentence, its full save as one new group plus a ₹20,000 exact split, other tenses and orders including spoken Devanagari, and the New group choice). `npm run check` and `npm run build` passed. Browser preview (local, AI off): the reported sentence opened Create group with "bengaluru" and asked for names; "Piyush aur Tyagi" moved on to who is adding; an expense without a group showed New group, which asked for the group name.
- Rule parser limits that remain: in that sentence it still asks for the total (it heard ₹9,000, ₹11,000 and ₹20,000), the payer (not said) and the split; it does not read "Tyagi ka 9000 tha" as a share. With Groq on, the model reads those parts.

## QA: demo readiness and settlement safety — 9 December 2026

- A QA pass for the stage: new test/demo-readiness.test.js (22 tests) runs 20 Hinglish and English transcripts in both modes, the GST cases (added, included, IGST, ₹999 at 5% included to the paisa, and every slab over ₹0.01 to ₹100 adding back exactly), the paise maths of every equal split, the stage path (udhaar by voice → link → signed webhook → paid), double taps, replays, forged or malformed payloads, blank input, unknown names, and both stage scripts word for word with AI off.
- Fixed in the voice parser: "4.5k", "4.5 hazaar" and "2.5 lakh" were read as the date 4 May, giving ₹4 or ₹1,000; a decimal followed by k, hazaar, lakh, crore or rupees (or after ₹/Rs) is now money, while "10.12" and "10.12.2026" stay dates. Filler words at the start ("umm", "accha") no longer become part of a party name.
- Fixed in settlement (from a read-only audit of reconcile.js, the payout and AutoPay rules, and the server webhook path): a second payment on a paid link (two taps on Pay, or two webhooks at once on the server, whose retry re-matches) settled again and turned the customer's balance negative; it now waits in Unidentified receipts. The same for an expired link and for a payment larger than what is left on a link. A partial refund reversed the whole payment; a refund or failure carrying another link's reference could reverse it. A UPI link payment could be swallowed by a spoken cash payment of the same amount. A spoken UPI payment more than 10 minutes after the link brought the same money was saved again. Voice could queue payouts past what the vendor was owed (30k + 25k + 20k for 30k owed); a second payout now covers only what is left, and a single advance payout shows its advance in the preview. AutoPay accepted two debits pointing at one payment entry, and a notice dated before its mandate.
- **Open, and why:** a second khata that claims the same link reference makes the server webhook answer "unrouted" (needs a unique reference index in SQL: an owner-applied migration; written in the next entry). Payout safety checks trust the device clock and the khata saved from the browser (the known PIN shortcut). A save can pick the insurance AutoPay category (higher no-PIN limit). GST on an included amount can differ from "rate × taxable" by 1 paisa; the parts always add back exactly. Overlapping links both stay listed as open (the money is safe: the second payment goes to Unidentified receipts).
- Design note kept: an equal split's leftover paise go to the payer (₹1,250 three ways is ₹416.66 + ₹416.66 + ₹416.68), because saved expenses re-validate against that rule.
- Checked in the browser: switching Personal ↔ Business keeps each mode's data, a Personal draft dialog blocks the mode switch until cancelled, and the Voice button answers in both modes after six switches (the pane blocks the microphone, so it reports the permission error; real speech needs the demo laptop).
- docs/DEMO_SCRIPT.md: turn GST on before the GST line (a fresh window has it off), and a note that every spoken line there is tested word for word.
- `npm run check` passed; `npm run build` passed; `npm test` passed (354; 22 new in test/demo-readiness.test.js).

## Fix: one pay link, one khata (link-claims migration) — 9 December 2026

- From the QA audit: any signed-in session, an anonymous guest included, could save a khata holding another merchant's link reference (shown on the pay page). With two khatas holding it, the webhook found neither and answered 200 "unrouted", so the real merchant's payment never arrived and the provider never retried.
- New supabase/migrations/20261209180000_khata_link_claims.sql (**not applied**; needs the owner's go-ahead, after 20261209140000): `private.khata_link_claims` (one row per reference and per token, no user access). `write_khata`, behind both `save_khata` and `khata_service_save`, now claims a save's links and refuses the whole save (23505) if it adds a link another khata holds; links the khata already had are carried over. Existing links are claimed by their one holder, or marked disputed if two khatas already hold one. `khata_service_find` follows the claim and returns every holder of a disputed link.
- lib/supabase-server.js: two khatas for one link is now an error (409, "held by two khatas, so nothing was applied") instead of "unrouted", so the webhook and the pay page refuse it and a provider retries.
- supabase/tests/khata_rls.sql gains the checks: B can't save A's reference or token and the refused save changes nothing; B's own link is claimed and found; a disputed link returns both khatas, its holder can still save, and after the owner settles it only that khata is found; users can't read the claims.
- `npm run check` passed; `npm run build` passed; `npm test` passed (354; the server test now expects 409 for two khatas, on the webhook and the pay page).
- Checked in PGlite 0.6.3 (Postgres 19 in memory, with stand-ins for the Supabase roles, `auth.users`, `auth.uid()`, the Realtime publication and Supabase's default grants): all 9 migrations apply in order and supabase/tests/khata_rls.sql passes. It also failed as it should when the claims were switched off, when the lookup ignored the claims, and when users could read the claims.
- Also checked there: the backfill on khatas saved before the migration (a link with one holder is claimed, a shared one is disputed, its holder keeps saving and adding links, nobody new can add it); a first save, a service-role save and a save after the victim dropped the link are all refused; users can't read or write the claims or call the claim function; odd values (numbers, nulls, a 300-character token) don't break a save; 2,000 links save, re-save and are found.
- The first run caught a bug in this PR's own test file: the script that added the new checks wrote `do $` instead of `do $$`, so the file would not have parsed in the SQL editor. Fixed.
- **Not checked:** the live project (Supabase runs Postgres 15 or 17, not 19; nothing here uses features newer than 15), and two saves claiming one new link at the same moment (PGlite has a single connection; under read committed the second waits on the claim's key, then sees the first claim and is refused).

## Fix: unequal splits from the split question — 9 December 2026

- Owner report (screenshot): “Kya barabar baantna hai?” offered only **Split equally**, so there was no visible way to split unequally. The rule parser already understood worded splits (“Tyagi owes 200 and Piyush the rest”), but nothing said so until a wrong answer.
- conversation.js: the split question now offers **Split equally**, **Unequal amounts**, **By percentage** and **By shares**, in English, Hindi and Hinglish. An unequal choice asks for the numbers (“Har kisi ko kitna dena hai?”) with an example made from the expense's people, the payer last taking the rest (“Jaise “Tyagi ₹200, Piyush baaki””). The other ways stay one tap away.
- Short replies to that question are read: “Tyagi 200, Piyush 300” becomes “Tyagi owes 200, Piyush owes 300”, and bare numbers become percentages or shares when that was the choice. Worded parts (“Piyush the rest”, “Tyagi ka 200”, “owes 1,200”) are left as they are, and “1,200” keeps its comma. An unclear reply asks again with the example; amounts that don't add up get the existing fix buttons. The method buttons work only where they are offered; a typed look-alike is ignored.
- New test/unequal-split-choice.test.js (5): the buttons in English and Hinglish, the reported case end to end (₹500 → Tyagi ₹200, Piyush ₹300), amounts, percentages (33.33% + 33.33% + the rest) and shares adding up to the paisa, an unclear reply, a total that doesn't add up, and look-alikes.
- `npm run check` passed; `npm run build` passed; `npm test` passed (359). Checked in the browser on the Demo group: the four buttons show, **Alag-alag rakam** asks with “Jaise “Neha ₹200, Amit baaki””, and “Neha 200, Amit 300” reaches the review as Tay rakam, Amit ₹300, Neha ₹200 (cancelled, nothing saved).
- Seen on the same sentence, not changed here: “₹500 ka add karna hai Piyush naam se khane ke liye” reads the description as “ka add karna hai Piyush naam se khane”, and “Piyush naam se” is not taken as the payer.

## Fix: “X naam se” names the payer — 9 December 2026

- Owner report (same screenshot): “₹500 ka add karna hai Piyush naam se khane ke liye” gave the description “ka add karna hai Piyush naam se khane” and then asked who paid.
- conversation.js: “X naam se”, “X ke naam se/par/pe” and “X के नाम से” now set the payer. The name is the longest run of one to three words before “naam” that is exactly one group member; otherwise the last word goes to the payer question, which shows it (“Mohan”) and asks, never guesses. “Mere/apne naam se” is the speaker. With no name before it, only the phrase is removed and the payer is asked as before.
- The description drops a leading instruction (“ka add karna hai”, “ka kharcha jodo”, “का ऐड करना है”) and keeps the spoken word (“khane”, “खाने”), as other descriptions do.
- The between-list reader now also starts after “… ke liye,” and drops a money phrase before a comma, so “₹500 ka add karna hai khane ke liye, Piyush aur Tyagi ke beech barabar” lists Piyush and Tyagi, not “₹500 ka add karna hai khane ke liye”. A split said first (“Piyush, Tyagi aur Neha ke beech barabar ₹900 khane ke liye”) no longer leaks into the description.
- New test/naam-se-payer.test.js (4): the reported sentence end to end (Piyush ₹250, Tyagi ₹250), ke naam se/par/pe, a two-word name, mere/apne naam se, an unknown name, no name, Devanagari, and the between-list cases.
- `npm run check` passed; `npm run build` passed; `npm test` passed (363). Checked in the browser on the Demo group: “₹500 ka add karna hai Amit naam se khane ke liye” asks only who shares it; “Amit aur Neha ke beech barabar” reaches the review as Kharcha khane, Paise dene wale Amit, Amit ₹250, Neha ₹250 (cancelled, nothing saved).
- Not checked: real speech. Whether the browser hears “naam se” as two words is up to the speech service.

## Tap to speak, and a first-visit tour — 9 December 2026

- Owner request: “as soon as someone taps on that button, it will start recording and will end once the user again tap on that”, and coach marks for first-time users.
- New public/tap-to-speak.js replaces hold-to-speak.js. One tap starts, the next tap on any voice button (page, popup, Business) stops. It reads the recognizer's real state from speech.js, so a recording that ends by itself (the 90-second limit, an error, words delivered) needs no extra tap, and the next tap starts a new one. A second tap within 400 ms (a double-click) is ignored. Keyboard and screen-reader activation are ordinary clicks.
- capture-review.js no longer waits for a release: a page capture's words or error open the review as soon as they arrive. Window blur no longer cancels a page capture (a permission prompt or another window can take focus while nothing is held); Escape and hiding the page still do.
- Button and status wording: Tap to speak / Starting… / Tap to stop / Tap to review / Processing…, and “Tap, wait for “Speak now”, speak, then tap again.” in app.js, speech.js and index.html. The active button keeps its pressed look through `aria-pressed`.
- New public/coach-marks.js: a five-step modal tour on the first visit (mode switch, groups, Tap to speak, Type instead, “nothing saves on its own”). It highlights each control, places the card below, above or pinned inside the screen, skips controls that aren't shown (phone or desktop layout, Business mode), and is remembered in `myfingrid-voice-split:coach`. Skip, Escape or Got it end it; **About & privacy → Show the quick tour again** replays it.
- Tests: test/tap-to-speak.test.js (5: start/stop/start, double-click, a recording that ended by itself, two buttons, refused or disabled starts), test/capture-review.test.js rewritten for immediate review (4), test/coach-marks.test.js (3: card placement, remembered/unreadable storage, every step's control exists in index.html). One speech test now expects “after you stopped”.
- `npm run check` passed; `npm run build` passed; `npm test` passed (365).
- Checked in the browser with the recognizer replaced by a stand-in (the pane blocks the microphone): page button tap → “Tap to stop” / “Speak now. Tap again when finished.” → tap → review opens with the words; popup button double-click keeps recording and the next tap stops it with the words; after a recognizer error one tap starts again. Tour: shows on first load, all five steps placed correctly at 1024×768 and 375×812 (the phone step points at the floating button), not shown again after reload, replayed from About, Escape ends it.
- Not checked: a real microphone (Chrome/Edge/Safari on a device), and whether a first-use permission prompt needs the extra tap the page notice describes.

## Fix: a trip told as a story, a clearer listening button, and a Hindi line — 9 December 2026

- Owner report with screenshot: “main Abhi Ek trip per ja raha hun Guwahati Tyagi ke sath uske liye ek naya group Banega aur sath mein 3000 ka kharcha hua hai jo ki main yani ki Sahu ne kiya hai” opened **Create group** with the whole first half as the group name and stopped at “The member list still contains expense words”.
- Cause: the Hindi group reader took everything before “group banega” as the name and everything after it as the member list, which held the expense words.
- workspace-voice.js: when that name reads like a sentence, a new story reader takes over. The place gives the name (“Guwahati Trip”); people before “ke sath/saath” or after “with” are members; a speaker who names themself (“main yani ki Sahu”, “I, Sahu”, “mera naam Sahu hai”) is a member and the draft's speaker; the expense is the sentence with the amount. Names said outright (“Bengaluru trip ka naya group banao”) are unchanged. English stories with “create a new group” part-way through work the same way. A story that names only friends asks “Add your own name too.”
- language.js `selfNamed`; conversation.js reads “main yani ki Sahu” as Sahu, and takes the payer from “jo ki X ne kiya/diya” and “… maine diye” after the amount. numbers.js: “N ka kharcha” and “N ka bill” are money cues (a bare number still isn't).
- The new group's first expense is described by the trip (“Guwahati trip”) instead of **Shared expense**.
- Groq: the prompt now covers trip stories, a name built from the destination and the spoken trip word, “ke sath” members and self-named speakers. ai-fields.js accepts a group name whose every word was spoken (an unspoken word is still refused) and recognises the self-naming forms for speakerText. The JSON schema is unchanged: kind `create_group`, `groupName`, `memberNames`, `speakerText` and the expense's `payerText` already carry these.
- Listening button: one tap turns it red with a pulsing ring (static with reduced motion) and the label **Listening… (tap to stop)**; the second tap shows **Processing…** until the review opens. Live words appear under the page heading while recording (shown only, never read before the second tap).
- speech.js: recording is already continuous. A pause no longer ends it: a “no-speech” event after words, or a quiet session that did capture audio, resumes listening. Resumptions per recording go from 5 to 10 (`MAX_RESUMES`), still inside the 90-second limit; a session that never captured audio still doesn't loop.
- hinglish.js `toDevanagari`: a **हिंदी** line under the live words, under **Your words** and in **How your words were read**. Devanagari from the Hindi recognizer is kept as heard; Latin words go through a word list, then letter-by-letter rules. Display only.
- Tests: new test/trip-story.test.js (7: the reported sentence end to end and saved together; the Hindi recognizer's version, English, speaker-first and three-person variants; asking for the speaker's name; self-naming, relative-clause payers and “N ka kharcha”; an existing group; the AI proposal and its evidence checks; the Hindi line). test/speech.test.js: a pause resumes listening, and the bounded-restart test uses `MAX_RESUMES`.
- `npm run check` passed; `npm run build` passed; `npm test` passed (373).
- Checked in the browser with the recognizer replaced by a stand-in (the pane blocks the microphone): tap → red **Listening… (tap to stop)** with live words and the Hindi line → the exact sentence → tap → **Processing…** → **Review group & split**: Guwahati Trip, Sahu and Tyagi, adding as Sahu, ₹3000 paid by Sahu, ₹1,500 each, Hindi line in the transcript and in How your words were read → Good to go saved the group and expense together (Tyagi → Sahu ₹1,500). Phone size (375×812): the red floating button and the live words fit.
- Not checked: a real microphone, how Chrome on a phone actually pauses and resumes, and a real Groq call (no key locally).

## Fix: Hindi is written in Devanagari — 9 December 2026

Owner request: “wherever hindi is written or spoken, make sure it should be written in Hindi”. Stacked on #19 (and #18).

- language.js `inHindi`: Hindi and Hinglish sessions use the Devanagari wording for prompts, preview labels, split labels, the split question, balances and workspace questions; the Latin Hinglish variants are removed. The type-instead placeholder is Devanagari.
- hinglish.js `shownWords` / `sourceWords`: heard and typed Hindi is shown in Devanagari (the Hindi recognizer's own letters are kept); the parser keeps reading the Latin words. Edited Devanagari words map back to the Latin words they were shown for, so names keep their spelling; new Devanagari words are romanized as before. Capitals such as UPI stay as written; English loanwords, Business words and the sample names were added to the word list; “aur me” is मैं.
- app.js: the words box, live words and How your words were read show Devanagari; confirm, accept and Continue use the source words. The हिंदी line now appears only for English words.
- auto-language.js: common Hindi function and Business words (ko, se, ka, hai, diya, udhaar, aaye…) mark words as Hinglish, so Business entries are shown in Devanagari too.
- Business: उधार दिया / जमा / उधार लिया labels, the intent choices and questions, लेना है / देना है, आज का हिसाब and its Devanagari summary sentence, amounts in words (पंद्रह हज़ार), the home and dialog headings (खाता), and उधार in messages. The words box keeps the Latin source in the same way. Speak summary reads Devanagari with hi-IN.
- Saved names and descriptions are unchanged, so voice matching of groups, members and past expenses keeps working.
- Tests: new test/hindi-script.test.js (3); updated expectations in demo-readiness, khata-parse, khata-voice, khata-domain, unequal-split-choice and batch-ui (the vm harness gets `transcriptText`).
- `npm run check` passed; `npm run build` passed; `npm test` passed (376).
- Checked in the browser with the recognizer replaced by a stand-in: the Guwahati sentence shows in Devanagari while listening and in the words box, and still gives Guwahati Trip with Sahu and Tyagi; editing 3000 → 4000 and adding मीना gives ₹4000 and three members; the Business home and a spoken Business entry are in Devanagari with the right party, amount and due date; a typed Hinglish entry turns Devanagari after Continue with role highlights intact.
- Not checked: a real microphone or real Groq. Letter-by-letter spelling of unknown words is approximate.

## Fix: “maine” after a group name is the payer — 9 December 2026

Owner request: read “maine” as the payer after a group name. Stacked on #20.

- conversation.js `parseFields`: “maine/mene/मैंने” counts as the speaker paying when a paying verb (diye, diya, kiya, bhara, paid…) follows in the same clause, with up to eight words in between. Before, it had to start the clause or sit right before the verb, so “Flatmates mein maine 150 rupaye chai ke liye diye, …” asked who paid. The description now drops everything up to “maine” (it was “Flatmates mein maine chai”).
- A “ko” (given to someone) or “nahi” in between is not read as paying. Named payers (“X ne”, “X paid”) are still checked first, and the speaker is never inferred from them.
- Tests: test/natural-phrases.test.js gains one test (the reported sentence and a “maine bhi … kharch kiye” form preview ₹150 for chai paid by Priya between Rahul Sharma and Priya; a named payer after the group name is not read as the speaker; “maine Rahul Sharma ko 500 diye” is not read as the speaker paying).
- `npm run check` passed; `npm test` passed (377).
- Checked in the browser by typing the sentence in Flatmates: after choosing Priya as Adding as, the review shows chai, ₹150, paid by Priya, ₹75 each for Rahul Sharma and Priya.
- Not changed: a named payer after a group name (“Flatmates mein Rahul Sharma ne …”) still asks who paid, as before.

## Clear incoming and outgoing balances — 10 December 2026

Owner request: make money owed to you and money you owe easy to tell apart, with labels and signs as well as colour, without changing the calculations.

- New public/balance-view.js: `balanceView(net, mine)` and `paymentView(payment, actorId)`. From the current person (the Adding as member):
  - money owed to you is **You receive +₹X** in green;
  - money you owe is **You owe −₹X** in red;
  - zero is **Settled**, in a neutral style.
  - Other people keep a sign in a neutral tone (**Gets back +₹X**, **Owes −₹X**).
  - `balances()` and `simplifyBalances()` are unchanged.
- app.js applies it to:
  - the group banner (green, red or grey);
  - the group cards;
  - your row in Group balances;
  - suggested payments that involve you (“You → Asha · You owe −₹300”, “Kabir → you · You receive +₹300”).
  - Expense rows say “You paid” when the payer is you.
- The spoken balance (`balanceText`) uses the same words and signs. Zero now reads Settled (it said “You are owed ₹0”). Hindi keeps आपको मिलना है / आपको देना है and says हिसाब बराबर for zero.
- Business ledger rows: payments read **Received** (जमा) or **Paid** (against dues), so they aren't mistaken for open balances. Processed payouts already read Paid.
- Tests: new test/balance-view.test.js (4); test/voice.test.js expects “You receive +₹240”.
- `npm run check` passed; `npm test` passed (380).
- Checked in the browser:
  - With no member chosen, everything is neutral.
  - Choosing a member who is owed money gives a green banner, “You receive +₹600”, a green card and green suggested payments.
  - Choosing a member who owes gives a red banner, “You owe −₹360”, and a red card, row and payment, while the others stay grey.
- Not changed: “you” is still the Adding as member; it becomes the signed-in person's linked member once sign-in lands.

## Personal tamper-evident change history — 10 December 2026

Owner request: a “token-based blockchain” for Personal, chosen in planning as a tamper-proof chain. It uses hash-linked, device-signed blocks, with no cryptocurrency, no public chain and no login.

- **New public/ledger-chain.js:**
  - `sealChain` appends a block for each confirmed change, shaped `{i, at, kind, items:[{id:'g:…'|'e:…', d:SHA-256}], rev, prev, keyId, pub?, hash, sig}`.
  - The items are found by comparing the snapshots before and after, so the version added to every group on a schema upgrade is recorded too.
  - The first sealed save starts with a checkpoint of the ledger as it was; history before that isn't covered.
  - A repeated save adds nothing.
  - `hash` is the SHA-256 of `canonicalJson` of the block. `sig` is an ECDSA P-256 signature made with a key this browser keeps in IndexedDB and can't export (`deviceSigner`). Without IndexedDB, blocks are linked but unsigned.
  - `verifyChain` checks order, links, hashes, signatures, the last revision, and that every group and expense matches its latest digest. It returns problem codes only, never names or amounts.
  - `restartChain` accepts the current data as a new starting point after a reviewed failure. Earlier broken links stay reported.
- **app.js:**
  - The single expense, correction, batch, group-with-first-expense, new group, members and reset saves seal their change inside the existing save lock, just before `persist`, so the compare-and-swap guard is unchanged.
  - Sealing never blocks a save.
  - The history is re-checked after every load, save, reload and restore.
  - A failed check shows one line under the page heading and details in About.
- **Reset** keeps the history and adds a reset block. Recovering from unreadable data still resets without it.
- **About & privacy** gains Change history: a status line (“History verified · N blocks · N signed on this device”), Check history, and “Accept the current data as a new starting point” when a check fails.
- **New supabase/migrations/20261210090000_guest_ledger_history.sql (not applied; needs the owner's go-ahead):**
  - A `BEFORE UPDATE OF ledger` trigger on `guest_ledgers`: once a cloud copy has history, a save must keep every existing block, unchanged and in order.
  - It covers direct UPDATEs too, which the own-row policy allows.
  - Refusals use SQLSTATE VSH01; cloud-sync.js shows them as a conflict to review, never an overwrite.
  - SQL check: supabase/tests/guest_ledger_history.sql.
- **Limits, also in the module header:**
  - The public key travels inside the chain, so the protection comes from the non-extractable device key and the append-only cloud rule, not the signature alone.
  - An edit keeps only the old version's digest.
  - `shortcut:` the history counts toward the 1 MB cloud limit; compact it when a ledger nears it.
  - The schema stays 1–3; `chain` is an extra key that both `validateState` and the cloud check allow.
- Tests: new test/ledger-chain.test.js (5):
  - every kind of save, including the members schema upgrade and a group with its first expense;
  - reset;
  - a changed amount, block, order or signature;
  - a save without a block;
  - restart;
  - a jsonb key-reorder round trip;
  - unsigned blocks and a second device key;
  - the VSH01 conflict.
- `npm run check` passed; `npm test` passed (386); `npm run build` passed.
- **Checked in the browser:**
  - A typed expense saved two signed blocks (checkpoint and expense), and About read “History verified · 2 blocks · 2 signed on this device”.
  - Changing the expense description directly in localStorage and loading the latest data gave “History check failed: 1 problem” plus the page note.
  - Accepting the data as a new starting point verified again.
  - Reset kept the history with its own block, and saving still works.
- **Not checked:** the migration against Supabase (not applied), and a browser without IndexedDB.

## Recurring expenses — 10 December 2026

Owner request (9 December): a Recurring Expenses section in every group, one prefilled draft per due date, filled by saying who paid and how much.

- **New public/recurring.js (pure):**
  - Templates live in an optional `recurring[]` in the Personal snapshot: `{id, groupId, name, frequency weekly|monthly, startDate, since, participants, split?, paused, skips, memberCount, version, createdById, updatedById?}`. The schema stays 1–3; `validateState` now checks them (`validateRecurring`).
  - Split rules are equal (no `split`), or saved percentages or shares that must cover exactly the chosen people. Fixed amounts can't repeat.
  - Monthly dates keep the start day, or the month's last day (31 Jan → 28/29 Feb).
  - `dueOccurrences` works out the waiting drafts each time (the latest six per template); they are never stored, so balances, cloud backup and history see nothing until a draft is confirmed.
  - A confirmed draft saves through `commitDraft` as an ordinary expense with id `<template id>-<due date>`, which marks that date done and makes a repeated save harmless.
  - `skipOccurrence`, `setPaused` (resuming starts from the resume day) and `updateRecurring` (applies from today on; saved expenses keep their split). Each needs someone in the group, and bumps the template's version.
- **Voice and typing (public/workspace-voice.js):**
  - Fresh words that name a waiting draft (whole words; “Wi-Fi”, “wifi” and “wi fi” match) fill it: payer and total come from the words, the rest from the template. The AI isn't used for these.
  - Two waiting dates ask “Which Wi-Fi?” with a choice per date. A missing payer or amount asks one short question (“Wi-Fi: who paid, and how much?” / Devanagari in Hindi).
  - Added members since the template was saved flag “Review split” and a preview note.
  - Answering “how much?”, one plain number among other words is now the amount (“Shivam ne 1200 diye”), for every expense.
- **Screen:** a Recurring expenses section in each group with waiting drafts (Add who paid, Skip this one) and templates (Edit, Pause/Resume, next date), plus an add/edit dialog (name, repeats, start date, people, split rule with per-person numbers).
- **History:** templates are covered by the change history (`r:<id>` items, kind `recurring`); restart covers them too.
- Tests: new test/recurring.test.js (12): due dates, one draft per date, no balance effect, save marks done, skip, pause/resume, edits from today, rule checks, membership review, name matching, voice fill, follow-up questions in English and Hindi, which-date choice, history.
- `npm run check` passed; `npm test` passed (399); `npm run build` passed.
- **Checked in the browser:** a monthly Wi-Fi template from 1 Nov with shares 2:1:1 showed two waiting drafts; Skip removed November; typing “Rahul Sharma paid ₹1,200 for Wi-Fi” filled December (₹600/₹300/₹300, “Recurring Wi-Fi due 2026-12-01”) without changing the balance; Good to go saved it, cleared the draft and moved Priya from +₹240 to −₹60; history verified (4 signed blocks). Edit (to weekly, equal), Pause and Resume updated the list.
- **Not checked:** speech input for these words (typed only), and cloud backup of templates (no cloud configured locally).
- **Fix before merge:** reloading with a saved template threw “Cannot access 'shortDate' before initialization”, because the first render runs before the section's `const` helpers. They are now hoisted functions, and new test/app-load-order.test.js fails if the render path uses a top-level `const`/`let` declared after the first render. Checked by reloading with the saved Wi-Fi template.

## Optional Clerk sign-in and @username — 10 December 2026

Owner request (9 December): Clerk as the sole sign-up/sign-in/session provider, a Voice Split profile found or created by the verified Clerk user id, and a unique @username chosen in onboarding or Profile Settings.

- **Keys:**
  - The browser gets only `CLERK_PUBLISHABLE_KEY`, written by the build to `auth-config.js`. The build refuses anything that isn't `pk_test_`/`pk_live_`.
  - `CLERK_SECRET_KEY` is server-only. The build's secret scan now includes `CLERK_SECRET_KEY`, `UPI_ENCRYPTION_KEY` and `sk_test_`/`sk_live_` shapes.
  - Neither key is set in this checkout, so sign-in is off here.
- **Browser (new public/account.js):**
  - Loads Clerk's headless v6 script from the instance's Frontend API.
  - Voice Split draws its own email-code forms: an existing email gets a sign-in code, a new one a sign-up code, and the 6-digit code completes the session.
  - No Clerk widgets or styles are injected, so `style-src` stays `'self'`.
  - A failed load is retried by the next tap on Sign in.
- **CSP (new lib/csp.js, same string in vercel.json, checked by a test):**
  - Adds `*.clerk.accounts.dev` (script, connect), Cloudflare Turnstile (script, frame) and `worker-src 'self' blob:`.
  - A production Clerk host must be added by hand; `server.mjs` adds it from the key.
- **Server:**
  - New lib/clerk-auth.js verifies the bearer token with node:crypto, no new dependency: RS256 against Clerk's keys (fetched with the secret key, cached for an hour, refetched at most once a minute for an unknown key id), issuer = the instance, expiry/not-before with 5 s skew, and `azp` = this site's origin.
  - New lib/profile-endpoint.js (`/api/profile`, with api/profile.js and the router): GET finds or creates the profile; POST sets the display name and/or handle.
  - Replies carry only `{id, handle, displayName}`. A taken handle gets 409 "That username is taken. Try another."
  - Logs carry only request id, status, stage and time.
- **Rules (new public/profile-rules.js, shared):**
  - Handles are 3–20 lowercase letters, digits or underscores, not all digits (so not a phone number), and not a reserved name.
  - A leading @ and case are normalised.
  - Display names are 1–60 characters with no control characters.
- **Database:**
  - New `supabase/migrations/20261210120000_profiles.sql` (not applied; needs the owner's go-ahead): a `profiles` table with uuid id, unique `clerk_user_id`, a lowercase handle check and a unique index on `lower(handle)`.
  - Row-level security is on, browser roles are revoked, and the `profile_for_clerk` / `profile_update` functions run for `service_role` only.
  - SQL check: `supabase/tests/profiles.sql`.
- **Screen:**
  - **Sign in** button (top right, only when configured).
  - Email → code dialog with the Clerk captcha slot.
  - After a first sign-in, "Choose your @username" with **Not now**.
  - Profile Settings (name, username, sign out); a dot on the button while no username is set.
  - Your handle shows beside your Adding as member in the member list, the split picker and the identity list.
  - Signing in or out never changes device data.
- **Not done here:**
  - Other members aren't linked to profiles; groups aren't shared.
  - The anonymous guest backup and AI quota stay as they are for everyone (stated assumption).
  - The UPI ID comes next.
- Tests: new test/clerk-profile.test.js (8) covers:
  - key decoding;
  - token signature, issuer, expiry, azp, unknown key and caching;
  - profile find-or-create, stable id, taken handle, validation, origin, method, 401/502/503 and safe logs;
  - the email-code flow for sign-in and sign-up, wrong code and extra steps;
  - bearer token use;
  - the CSP matching vercel.json.
- `npm run check` passed; `npm test` passed (407); `npm run build` passed.
  - With a fictional `pk_test_` key the build wrote `auth-config.js`, and the fictional secret was not in `dist/`.
  - An `sk_` value as the publishable key was refused.
- **Checked in the browser:**
  - Without a key, the Sign in button stays hidden and the app works as before.
  - With a fictional key on a restarted local server:
    - the page served the new CSP;
    - Clerk's v6 script loaded from the instance host with no CSP violation;
    - `Clerk.load()` rejected the fictional key with Clerk's message, and a second tap retried;
    - `/api/profile` answered 503 "Sign-in is not configured.";
    - the sign-in and username dialogs lay out correctly.
- **Not checked:**
  - A real Clerk sign-in, code email, session token or profile save: no Clerk keys, and the migration is not applied.
  - Clerk's sign-up captcha.

## Optional UPI ID, encrypted on the server — 10 December 2026

Owner request (9 December): an optional "Add your UPI ID" step after onboarding, with add/edit/remove in Settings, encrypted on the server with a separate key and masked by default.

- **New public/upi-rules.js (shared):**
  - Example `username@okaxis`; values are trimmed and lowercased.
  - Pattern: `^[a-z0-9._-]{2,256}@[a-z][a-z0-9]{1,63}$`, at most 255 characters.
  - Any handle after the @ is accepted, and nothing claims the ID is verified.
- **New lib/upi-crypto.js:**
  - AES-256-GCM with `UPI_ENCRYPTION_KEY` (32 bytes, base64), a fresh 12-byte nonce each save, and the profile id as associated data, so a ciphertext copied onto another profile won't open.
  - Key version 1. `shortcut:` no rotation yet; add a previous key and re-encrypt on read before rotating.
  - Masking keeps the first one or two characters, then dots, then the @handle (`as••••@okaxis`).
- **New lib/upi-endpoint.js (`/api/upi`, api/upi.js, router, vercel.json):**
  - GET returns the masked ID, nothing, or "unreadable".
  - POST `{upiId}` saves it; POST `{action:'reveal'}` is the owner's explicit Show; DELETE removes it.
  - Every call is for the verified Clerk user only.
  - Without `UPI_ENCRYPTION_KEY`: 503 "UPI IDs are not configured."
  - Logs carry only request id, status, stage and time.
- **New `supabase/migrations/20261210130000_profile_upi.sql` (not applied; needs the owner's go-ahead):**
  - Ciphertext, nonce and key-version columns on `profiles`, all-or-none, with size checks.
  - `profile_upi_get` / `profile_upi_set` (the write must match the profile id the ciphertext is bound to) / `profile_upi_clear`, for `service_role` only.
  - SQL check: `supabase/tests/profile_upi.sql`.
- **Screen:**
  - After the first sign-in, and after the username step if there is one, "Add your UPI ID" with **Skip for now**. It appears only when none is saved.
  - Profile Settings gets a UPI ID row with the masked value and **Show** (re-masks after 30 s or on close), **Add/Change** and **Remove**.
  - The form is never prefilled with the plaintext.
- **Not linked to:**
  - Splitwise: there is no Splitwise account linkage in this app, so nothing is stored against one.
  - The ledger, voice words, AI requests or payments.
- Tests: new test/upi.test.js (5):
  - sealing and opening;
  - another profile, key, tampering or version fails;
  - format and masking;
  - add, masked read, Show, remove, and only the owner's own;
  - input, origin, sign-in and set-up checks, and a changed key reading as unreadable;
  - safe logs;
  - the browser calls.
- `npm run check` passed; `npm test` passed (412); `npm run build` passed.
- **Checked in the browser** (restarted local server, no keys):
  - `/api/upi` answers 503 "Sign-in is not configured.";
  - the Profile Settings UPI row and the "Add your UPI ID" dialog render correctly;
  - the dialog shows the format message for "asha iyer".
- **Not checked:** a real save or read against Supabase. It needs Clerk keys, `UPI_ENCRYPTION_KEY` and both migrations.

## Itemized bill split, typed in (receipt plan S1) — 10 December 2026

The owner approved the receipt-scan plan (S1–S4) on 10 December. S1 is the maths and the review with typed-in lines; it needs no API key.

- **New public/receipt-split.js (pure, integer paise):**
  - `toPaise` reads printed money as text, never through floating point.
  - `chargeScope`: VAT → drinks, CGST/SGST/GST → food, anything else → everything.
  - `guessTag`: a starting tag for a typed line (drink, non-veg, veg, tax or charge).
  - `autoPeople`: drinks to people marked as drinking, non-veg to non-veg eaters, the rest to everyone at the meal. Defaults: nobody drinks, everyone eats non-veg.
  - `shareReceipt`: each item split equally among its people; each charge by pre-tax subtotals within its scope (falling back to everything when the scope has no items); an adjustment by running totals. All through the split engine's `allocate()`, so leftover paise follow its rule.
  - `planReceipt`: questions for unmatched lines, the gap against the printed total, and a draft only when it can be saved.
  - `normalizeReceipt` / `receiptMatches`: the stored summary is rebuilt from known keys and must reproduce the expense's shares, total and payer exactly.
- **public/domain.js:**
  - `commitDraft` keeps a `receipt` summary only while it still gives exactly the draft's shares, so a hand correction saves a plain exact split.
  - `validateState` refuses a saved summary that doesn't match. Schema stays 3.
- **New public/receipt-review.js, index.html, styles.css and app.js:**
  - The group's **Split a bill by items** opens the review: who's at the meal, 🍷/🥗 chips, lines with a type and (for charges) a scope, **Who had this?** pickers, live per-person totals and a "= bill ✓" line, and an opt-in round-off or discount for a gap.
  - **Check the split** opens the usual preview ("From an itemized bill: …"); Good to go saves through `commitDraft`, sealing a history block as usual.
  - Expense details show **Split by items** and the bill lines.
  - Built from DOM nodes only.
- **Docs:** AGENTS (per-dish splits lifted for itemized bills only), SMART_SPLIT_PLAN notes, README.
- **Tests:** new test/receipt-split.test.js (8):
  - money parsing, scopes and tags;
  - hand-worked splits for VAT/service and GST with leftover paise;
  - questions and overrides;
  - gaps, round-off and discount;
  - 200 random bills always adding up;
  - save, reload, key reordering, tampering and a correction dropping the list;
  - summary validation.
- `npm run check` passed; `npm test` passed (420); `npm run build` passed.
- **Checked in the browser** (local server, desktop and 375 px):
  - Goa weekend: 2 x Kingfisher Pint ₹360, Prawn curry ₹520, Veg thali ₹300, VAT ₹36, GST ₹41, bill ₹1,257.
    - The beer asked who had it until two people were marked as drinking.
    - Shares came to Guest ₹576, Asha ₹576, Kabir (veg) ₹105, matching the bill.
    - The preview and Good to go saved an exact split with its lines; details showed them.
    - After a reload the history check passed (8 blocks).
  - Flatmates: dosa ₹180, coffee ₹90, service ₹13.50 against a printed ₹283. Saving stayed off until the ₹0.50 discount was accepted, then ₹70.75 each saved.
- **Not in S1:** photos and the receipt reader (S2), saved preferences and voice overrides (S3), PDFs (S4).

## Bill photos read into the itemized review (receipt plan S2) — 10 December 2026

- **New lib/receipt-reader.js:**
  - `checkImage`: a JPEG, PNG or WEBP data URL whose first bytes match its type, at most 2.5 MB.
  - The Groq request: vision model `meta-llama/llama-4-scout-17b-16e-instruct`, temperature 0, a JSON schema sent best-effort (Groq's docs list Scout with image input and JSON-schema output, not strict mode).
  - The prompt treats the photo as data, copies printed values literally, and never computes, totals or splits.
  - `checkReading`:
    - tags must be one of the four;
    - rupees only;
    - money is read as text into paise;
    - at most 80 items and ₹1 crore;
    - zero and discount lines are counted and left out (the review's total check then shows the difference);
    - quantity × unit price mismatches are flagged, never changed;
    - control characters are removed and names cut to 60 characters;
    - an impossible date becomes empty.
- **New lib/receipt-endpoint.js (`/api/receipt`, api/receipt.js, router, vercel.json with a 30 s limit):**
  - GET reports whether scanning is on.
  - POST takes `{image, today}` only, same origin and JSON.
  - It reserves one AI use through the same `reserve()` as `/api/interpret` (now exported) before calling Groq.
  - Logs carry only request id, status, stage and time.
- **New public/receipt-scan.js:**
  - `shrinkImage`: `createImageBitmap` with the photo's orientation, at most 1600 px, JPEG at quality 0.82, then 0.65, then 0.5 to fit, which drops EXIF and location.
  - `createReceiptScanner` uses the guest token.
- **Review (receipt-review.js, index.html, app.js):**
  - **Scan a bill** in the group and **📷 Scan a bill photo** in the review. Both are hidden unless scanning is on.
  - The file picker offers camera or library; there's no `capture` attribute, so gallery photos work too.
  - The note says the photo goes to Groq and isn't kept.
  - Read lines replace the list, and the merchant, date and printed total fill in. A status says how many lines were read, how many need a check and how many were left out.
  - **Edit** moves any line back into the add form.
  - A printed round-off that explains the whole gap is pre-accepted, visibly.
  - **Fix found while checking:** an accepted difference now holds only for that exact amount. Editing a line re-opens it, where before a ₹0.40 round-off stayed accepted after an edit made the gap ₹19.60.
- **Docs:** AGENTS, README, HOSTING (same key and allowance, model check before an event).
- **Tests:** new test/receipt-scan.test.js (6):
  - image type and size checks;
  - reading checks;
  - the Groq request shape (model, temperature, image, prompt rules);
  - safe logs;
  - the guest allowance and token in production mode;
  - bad requests, and Groq 429 or a cut-off reply;
  - browser shrinking and token use.
- `npm run check` passed; `npm test` passed (426); `npm run build` passed.
- **Checked in the browser** (restarted local server, no Groq key):
  - GET `/api/receipt` reports disabled, POST answers 503, and both Scan buttons are hidden.
  - A 4000×3000 test image made in the page shrank to a 1600×1200 JPEG (22 KB from 275 KB).
  - **With a stubbed reader** returning a fictional bill:
    - the review filled its lines, name, date and total;
    - it flagged one line and pre-accepted the −₹0.40 round-off;
    - Edit moved the flagged line to the form;
    - changing it re-opened the difference and turned saving off;
    - restoring it handed the expected exact draft to the preview.
- **Not checked:** a real Groq vision call or real-photo accuracy. No key is set here, and model accuracy on real bills can't be claimed until it is tried.

## Drinks and veg settings, and spoken corrections on a bill (receipt plan S3) — 10 December 2026

- **New public/meal-preferences.js:**
  - `preferencesFor(state, group)` fills every member, defaulting to no drinks and non-veg.
  - `rememberPreferences` keeps only members whose setting differs from the default; an all-default group stores nothing, and no change returns the same state.
  - `validatePreferences` (called from `validateState`) checks the shape and that each group and member exists.
- **Saving:** a bill confirmed with “Remember drinks and veg settings for <group>” ticked (on by default) carries its settings to `saveExpense`. They are written in the same lock, snapshot and history block as the bill. `ledger-chain` covers them as `p:<groupId>`, and `restartChain` clears them. The expense itself never stores them. Schema stays 3; the cloud check only requires its five keys, so the extra key is allowed.
- **New public/receipt-words.js (rules, no AI):**
  - Drinks: “Alcohol/daaru sirf X aur Y piyenge” (only those drink), “X aur Y piyenge”, “X doesn’t drink / nahi peeta”, “koi nahi piyega”.
  - Diet: “X veg hai”, “X non-veg”.
  - Absence: “X nahi aaya / wasn’t there”.
  - One line: “Prawn curry sirf Asha aur main ne khaya”, by the line's full name or a distinctive word of it.
  - “baaki sab mein equal” is acknowledged as the default (read before names, since “me” there means “in”).
  - Spoken Devanagari goes through the existing `prepareWords` first.
  - Names use `matchMember`; “main/I” is Adding as. An unknown or two-way name, a missing Adding as, or words it can't use give one question and change nothing (one bad clause stops the whole sentence).
- **Review:** a “Say or type who had what” field with Apply and 🎤. The mic has its own recognizer with the same tap-to-start, tap-to-stop binding; it stops when the dialog closes and never reads aloud. Words change only the open review, and the status line says what changed.
- **Tests:** new test/receipt-words.test.js (6): Hinglish, Devanagari and English drinks; diet, absence and lines; questions for unknown, two-way and missing people; applying to the review model and the resulting split; remembered settings and load checks; the bill and settings sealed in one history block, with tampering detected.
- `npm run check` passed; `npm test` passed (432); `npm run build` passed.
- **Checked in the browser:**
  - Goa weekend bill with Adding as set to the guest member: “Alcohol sirf main aur Asha piyenge, Kabir veg hai, baaki sab mein equal” set the chips, then “Prawn curry sirf Asha ne khaya” set that line.
  - Shares ₹285 / ₹831 / ₹105 matched ₹1,221; Good to go saved the bill and `preferences.trip` in one block (`e:…`, `p:trip`).
  - After a reload, the history check reported verified (10 blocks), and a new bill started from the remembered settings.
  - Before Adding as was set, “main” asked who's adding; “Tyagi veg hai” asked who Tyagi is; neither changed anything.
- **Not checked:** the 🎤 with a real microphone (the recognizer and tap binding are the ones already used elsewhere).

## PDF bills, page 1 drawn on the device (receipt plan S4) — 10 December 2026

- **Dependency:** `pdfjs-dist` 6.5.438 (Mozilla, Apache-2.0), pinned exact. Its optional `@napi-rs/canvas` is for Node only and isn't used.
  - The build copies the legacy build (for older phone browsers) to `dist/vendor/pdf.js` and `pdf.worker.js`, with the licence in `vendor/licenses/pdfjs-dist.txt`.
  - The local server serves the same two files from node_modules, like the QR library.
  - The CSP needed no change: the worker comes from 'self', and no eval or WebAssembly is used.
- **New public/receipt-pdf.js:**
  - `pdfPageImage(file, {signal})` opens the PDF from memory with `isEvalSupported: false`, `useWasm: false`, `enableXfa: false`, a 16-megapixel image limit, and annotations off when drawing.
  - It draws page 1 on a white canvas: about 1400 px wide for A4, up to 3× for narrow till rolls, at most 3200 px tall. It returns that page as a JPEG (the photo encoder, now shared as `encodeCanvas`) plus the page count.
  - It always closes the document. Closing the review aborts it.
  - Plain messages for: not a PDF, over 15 MB, pdf.js not loading, password-protected, broken, can't be drawn, too detailed.
  - pdf.js is loaded only when a PDF is chosen.
- **Review:** the picker accepts images and PDFs (“📷 Scan a bill photo or PDF”). The note says only page 1 is turned into a picture on this device and sent. The status reads “Opening your PDF…”, then “Read N lines from page 1 of your 3-page PDF. Add lines from the other pages yourself.”
- **Tests:** new test/receipt-pdf.test.js (5): pdf.js options and the JPEG; page scale; error messages and the document always closed; abort before opening; detection, wiring and the pinned version. test/server.test.js also checks both vendor files are served.
- `npm run check` passed; `npm test` passed (437); `npm run build` passed, with the secret scan.
- **Checked in the browser** (restarted local server, real pdf.js):
  - A two-page fictional till bill made in the page, with Helvetica not embedded, drew page 1 legibly at 678×1800 as a 45 KB JPEG in about 120 ms. There were no CSP or console errors.
  - **Through the review with a stubbed reader** (no Groq key here):
    - the reader received a JPEG data URL (43 KB), never the PDF;
    - the review filled 4 lines, the name and the total;
    - the status said page 1 of 2 was read.
  - A broken PDF showed “That PDF couldn’t be opened…” and nothing was sent.
- **Not checked:**
  - a real Groq reading of a PDF page;
  - a real phone's file picker;
  - scanned-image PDFs from real merchants.

## Shops on a Voice Split account (plan B1′) — 10 December 2026

- **New migration `20261210150000_merchant_accounts.sql`** (not applied; owner only):
  - `owner_id` is nullable on `khata_ledgers` and `khata_heads`. A profile-owned shop has no guest owner, so guest policies and `save_khata` never match it.
  - `merchant_members`: owner or staff, one owner per shop, one shop per person, no browser access.
  - Service-role functions:
    - `merchant_khata_get` (with or without the khata);
    - `merchant_khata_create` (claims pay links, 23505 for a second shop);
    - `merchant_khata_adopt` (anonymous guests only; same merchant id, version and link claims);
    - `merchant_khata_save` (compare-and-swap through `private.write_khata`).
  - New `supabase/tests/merchant_accounts.sql` covers:
    - one shop per person;
    - stale saves;
    - non-guest and repeated moves;
    - link claims following a move, and a new shop taking another's link;
    - browser roles and the old guest.
- **New lib/khata-endpoint.js (`/api/khata`, api/khata.js, router, vercel.json):**
  - Clerk session verified on every call.
  - GET returns the shop, or only its version with `?head=1`.
  - POST `create` builds the demo or an empty named shop on the server.
  - POST `adopt` checks the guest token with Supabase Auth (`/auth/v1/user`, anonymous only) before moving.
  - POST `save` validates the khata, checks the version, runs `khataChangeProblem` against the stored khata, then saves.
  - Logs: request id, status, stage, time.
- **New public/khata/khata-rules.js:**
  - entries keep their id, type, amount and party;
  - payees are only added;
  - payouts are never removed, new ones start pending, and approval details never change;
  - only the GSTIN changes.
  - Approval from the browser is refused until B2′.
- **New public/khata/shop-client.js:** `/api/khata` with the Clerk token, and the store's read/save/subscribe. Subscribe is a version check every 30 seconds while visible, and when the page is shown again.
- **Store:**
  - `LocalKhataStore`/`CloudKhataStore` take their storage keys; shops use `…:shop:<merchant id>`, so the guest copy is never touched.
  - `connect(..., {create: false})` never uploads a first copy.
  - `dispose({forget})` stops checks and removes the copy.
  - A 403 from the server shows its reason.
- **App:**
  - In Business, a signed-in person sees “Your shop on this account”: move this device's khata, start with demo data, or start empty with a name.
  - After that, the shop store replaces the guest store.
  - Approve shows the B2′ note and sends nothing.
  - Sign-out removes the shop copy and says so.
  - `account.sessionToken()` was added.
- **Tests:**
  - New test/khata-shops.test.js (4): the change rules on real commits; the endpoint (auth, one shop, server-built khata, version, rules, other accounts, safe logs); the guest move; the shop client with the cloud store (no first upload, separate copy, refusal message, version check, forget).
  - test/khata-server.test.js now expects `/api/khata` to exist.
- `npm run check` passed; `npm test` passed (441); `npm run build` passed.
- **Checked in the browser** (local server, no Clerk or Supabase settings):
  - Business opens the guest demo khata as before, with the shop card hidden.
  - `/api/khata` answers 503 “Sign-in is not configured.”
  - The card's layout was checked by un-hiding it by hand.
- **Not checked:**
  - a real Clerk sign-in, the migration, or the SQL test (owner-only);
  - a real guest move;
  - the 30-second check across two devices.

## Payout approval on the server for shops (plan B2′) — 10 December 2026

- **`/api/khata` action `approve`** (lib/khata-endpoint.js):
  - Takes `{action: 'approve', payoutIds}`, 1–5 ids.
  - Only the shop's owner; staff get 403.
  - Needs Clerk's factor-verification age (`fva`) to show an email code within the last 5 minutes (`freshSignIn`). Otherwise it answers 403 `{code: 'reauth'}` and approves nothing.
  - Runs the same `approvePayouts()` as the browser demo, with the server's clock: payee wait, daily limit, mode and batch checks are unchanged.
  - Saves with compare-and-swap and tries again (3 times) if the khata changed meanwhile.
  - Logs: request id, status, stage, time.
- **The browser can still never approve a shop's payout.** `khata-rules.js` refuses any save that adds or changes approval details; its message now points to the PIN and email code.
- **Client:**
  - `approveStep()` in public/khata/payouts-ui.js. The demo khata approves in the browser after the PIN, as before.
  - A shop: PIN first, then the server.
    - If the server asks for a recent sign-in, Clerk emails a code (`session.startVerification({level: 'first_factor'})`, then `prepareFirstFactorVerification` with `email_code`), and the PIN form switches to “Email code”.
    - The code is checked by Clerk (`attemptFirstFactorVerification`), the next token is fetched fresh, and the server approves.
  - Clerk versions without re-verification ask the person to sign out and in again.
  - `account.startReverify()` / `confirmReverify(code)` were added.
  - The B1′ “approval blocked” stop is removed.
- **Voice still can't approve:** the Payouts screen never listens to the microphone.
- **Tests:** test/khata-shops.test.js now has 8 tests. The new ones cover:
  - `fva` freshness, stale and missing `fva`;
  - server time;
  - already handled, empty list, no shop, staff;
  - the version-conflict retry;
  - the approval step for the demo and for a shop with an email code;
  - Clerk re-verification calls and the sign-in-again route.
- `npm run check` passed; `npm test` passed (445); `npm run build` passed.
- **Checked in the browser** (local server, no Clerk): the guest demo still sets a PIN, approves and pays through the simulated bank, and the prompt and label read as before.
- **Not checked:**
  - a real Clerk re-verification email;
  - the `fva` claim on a real token: decode one after an email code and confirm `fva[0]` is 0;
  - approval against real Supabase.

## Staff on a shop (plan B3) — 10 December 2026

- **New migration `20261210170000_merchant_staff.sql`** (not applied; owner only):
  - `merchant_invites`: shop, lowercase address, who invited, when. No browser access.
  - Service-role functions:
    - `merchant_team`: members for everyone on the team; invitations for the owner only.
    - `merchant_invite`: owner only; asking twice is one invitation; at most 10 open (54000).
    - `merchant_invite_revoke`.
    - `merchant_member_remove`: owner only; staff only, never the owner.
    - `merchant_invites_for`: invitations for given addresses, with the shop name.
    - `merchant_join`: needs an invitation for one of the given addresses, uses it up, and refuses a person who already has a shop.
    - `merchant_leave`: staff only.
  - New `supabase/tests/merchant_staff.sql` covers:
    - owner-only invitations and removal;
    - lowercase storage, malformed addresses, the 10-invitation limit;
    - matching by address, single use, withdrawn invitations;
    - staff saving by version, staff refused owner actions;
    - the team view per role;
    - one shop per person;
    - the owner can't be removed or leave; staff leaving;
    - no browser access.
- **lib/clerk-auth.js `verifiedEmails()`:** reads the account's verified addresses from Clerk's Backend API with `CLERK_SECRET_KEY`. An invitation is matched only against these, never against an address the browser sends. Unverified addresses never count.
- **`/api/khata`:**
  - `GET ?team=1` returns the team;
  - `GET ?invites=1` returns invitations for this account's verified addresses;
  - POST actions `invite`, `revoke`, `remove`, `join` and `leave`;
  - plain messages for owner-only actions, used invitations, an existing shop and the limit;
  - addresses are never logged or echoed in errors.
  - Saves pass the role to `khataChangeProblem`. Staff may not change the business (GSTIN included), vendor bank and UPI details, or AutoPay. Approval was already owner-only (B2′).
- **Shop client:** `team`, `invite`, `revoke`, `remove`, `invites`, `join`, `leave`. The 30-second check now notices when this account no longer reaches the shop (`onGone`).
- **App:**
  - In “Your shop on this account”, a **Team** section, loaded when opened.
    - The owner sees members and invitations, invites by email, removes staff and withdraws invitations. The app sends no email; the owner tells the person.
    - Staff see the team and a two-tap **Leave this shop**.
  - A signed-in person with no shop sees **Join <shop> as staff** for each invitation.
  - When removed, the next check removes the shop's copy from the device and says so.
  - For staff, the vendor bank and UPI form, the GST on/off controls and AutoPay setup are hidden with a short note, and **Approve** reads “Only the shop owner approves payouts”.
- **Tests:** new test/khata-staff.test.js (4):
  - the staff change rules;
  - `/api/khata` end to end with a fictional Clerk user record: invite, unverified address refused, join, staff limits, staff queue but can't approve, owner can't leave, remove, withdraw, leave, and logs without addresses or names;
  - `verifiedEmails`;
  - the shop client's `onGone` and team calls.
- `supabase-server.js` `rpc()` now accepts an empty answer from functions that return nothing.
- `npm run check` passed; `npm test` passed (449); `npm run build` passed.
- **Checked in the browser** (local server, no Clerk):
  - the guest demo is unchanged;
  - `/api/khata?team=1` and an invite answer 503;
  - with the staff role set by hand: the payee form, GST controls and AutoPay are hidden, the notes show, and the AutoPay note stays hidden for a supplier;
  - the Team section's layout, un-hidden by hand with fictional rows.
- **Not checked:**
  - a real invitation between two Clerk accounts;
  - Clerk's Backend API answer on a real instance;
  - the migration and its SQL test (owner only).

## Paste-ready SQL for the owner — 10 December 2026

- **Why:** pasting `1-apply-migrations.sql` into a project without the 9 December khata migrations stopped at its first check, as designed. The owner then had no single file for the missing earlier ones.
- **New `supabase/owner-steps/`**, for the Supabase SQL Editor, in order:
  - `0-catch-up-migrations.sql` runs each earlier migration only if what it creates is missing, then lists what it applied. The checks are: a table, a constraint, a privilege, or a function. All of it is one transaction. The optional demo-day AI quota is left out.
  - `1-apply-migrations.sql` contains the five 10 December migrations. It refuses, changing nothing, if anything earlier is missing or these are already there.
  - `2-check-migrations.sql` contains `khata_rls.sql` and the five matching tests. All of them roll back.
  - The migration bodies are unchanged.
- **Generator:** `scripts/owner-sql.mjs` (`npm run owner-sql`) builds the three files from `supabase/migrations` and `supabase/tests`.
- **Tests:** new `test/owner-sql.test.js` (2) checks that:
  - the committed files match the generator;
  - every migration has exactly one place, in filename order;
  - each apply file has a single transaction;
  - the quota change stays out.
- **SQL test fix (on the B1′ branch, carried forward):** `supabase/tests/merchant_accounts.sql` read `private.khata_link_claims` as `service_role`. Supabase gives that role no access to the `private` schema, so the test failed. The pay-link check now runs as the admin.
- **Checked on PGlite**, an in-process PostgreSQL, with stand-ins for Supabase's `auth` schema, roles, default grants and Realtime publication. Four starting states, from empty to all earlier migrations applied:
  - 0 → 1 → 2 all succeed;
  - a second run of 0 applies nothing;
  - a second run of 1 refuses.
- **Not checked:** the files on the real Supabase project (owner only).
- **Applied to the live project the same day**, at the owner's request: 0 applied the three missing 9 December migrations, then 1 and 2 succeeded.
- **Follow-up: file 1 is safe to run again.** Pasted a second time on the live project, it stopped with “Some of these migrations are already applied”, which read as a failure.
  - Each of the five 10 December migrations now runs only if what it creates is missing (a trigger, a table, a function, a table, a table), like file 0, and the result lists what it applied.
  - Run again, it changes nothing and answers “Nothing to do: all five were already applied”.
  - It still stops, changing nothing, if an earlier migration is missing.
  - Checked on PGlite from five starting states (empty, before the khata, after Personal history and profiles, before staff, everything applied): each run of 0 → 1 → 2 succeeds, and a second run of each applies nothing and passes 2 again.

## Fixes from the live QA pass — 10 December 2026

- **Why:** a QA pass on the production site (everything through #34 deployed) found that bill scanning always failed, plus two confusing messages.
- **Bill scan (photo and PDF):** `/api/receipt` answered 502 “The bill reader is unavailable” for every bill.
  - Cause: Groq shut down `meta-llama/llama-4-scout-17b-16e-instruct` on 17 July 2026 (its deprecations page), so every request was refused.
  - Fix: Groq's vision page now lists `qwen/qwen3.8-27b` with image input and JSON-schema output, so `lib/receipt-reader.js` uses it.
  - Reasoning is off (`reasoning_effort: 'none'`), so thinking can't use up the 4,000-token reply budget.
  - The request, checks, limits and logs are otherwise unchanged.
- **Itemized review wording:** “1 tax and charges” now reads “1 tax or charge”. Two or more still read “taxes and charges”.
- **AI fallback notice:** the AI draft for “… plus 10% tip …” is refused on purpose, because the AI answer format has no tip field and would drop the tip. The rule-based reader then handles the tip correctly.
  - The notice said “This split method needs an equal-split review”, which read like an error.
  - It now says “AI doesn’t read this kind of split. Using rule-based entry; your words are kept.”
- **Tests:** test/receipt-scan.test.js checks the model id and that reasoning is off; test/groq.test.js checks the new notice.
- `npm test` passed (451), as did `npm run check` and `npm run build`.
- **Not checked:** a real Groq vision call. There is no key outside Vercel. Check one bill scan on the deployed site after merging.
- **Business AI interpretation:** on the live site every Business request to `/api/interpret` failed. They came back 502 within about a second, while Personal requests with the same model succeeded.
  - Business AI had only been tested against a mocked Groq reply, never live.
  - The Business request is smaller than the Personal one, so the free plan's 8K-tokens-a-minute limit is not the cause.
  - Both modes sent `strict: true`. The Business schema is the only one with `boolean` and `integer|null` fields, and Groq's docs say strict mode can return 400 for some schemas.
  - Fix: Business is now sent best-effort (`strict: false`). The server still checks every field against the words, as before.
  - This is unconfirmed: Groq's message isn't logged and there is no key outside Vercel. Until then the rules already answered, asking “What happened with ₹10,000? दिया, लिया, आया या देना है?”.
- **Diagnostics:** when Groq refuses a request, `/api/interpret` and `/api/receipt` now log its HTTP status and short error code, for example `400:json_validate_failed`. The code must be lowercase letters and underscores only, and the message is never logged. AGENTS.md is updated to allow this. If Business or scanning still fails after the deploy, the Vercel log names the cause.
- Tests: two new tests (453). One checks Business best-effort, Personal strict, and the refusal log. The other checks the scan refusal log, with names in Groq's message kept out of logs and replies.


## 10 December 2026 — Pull and codebase map

- Fast-forwarded local main from 31ed3ca to origin/main ee2b200. Preserved the pre-existing local build-log notes, untracked pitch plan and output artifacts. Created docs/codebase-map for the documentation work.
- No existing codebase map was present. Added docs/CODEBASE_MAP.md with current runtime entry points, shared voice/AI flow, Personal splits/receipts/recurring/history, Business khata/payment simulation, Clerk/shop authorization, API handlers, storage/migrations and verification commands. Linked it from README.md. Historical plans are distinguished from the current checkout and live deployment status.
- Verified all 111 local map links and coverage of all seven shared API routes; checked baseline, README navigation and preservation of the original local notes. git diff --check passed. Documentation-only work: no application tests, build, device checks, live migrations or deployment performed. No commit or push made.


## 10 December 2026 — Visible accounts, onboarding and Personal payment QR

- Owner requested a visible Sign in, one email/code entry for new and existing accounts, required Voice Split username, optional UPI ID, phone UI improvements and an immediate receive-payment QR. Changes are on feat/account-onboarding-qr; earlier local map/pitch work remains preserved.
- Diagnosed localhost's empty static auth configuration and production CSP blocking its configured Clerk host. Keep the account control visible, explain the live-app alternative on an unconfigured checkout, serve only a validated local publishable key from environment, and allow the exact production Clerk host in both security-policy definitions. Phone header uses two rows to keep account/mode controls in view; expanded voice-privacy detail is optional while the external-service notice stays visible.
- One code flow routes missing/incomplete profiles into a compact username/optional-UPI setup, resumes unfinished setup on reload, and returns completed profiles directly to work without repeating UPI prompts. Preserve the current groups screen, guard cancelled/late auth and cross-account token results, retain input after partial profile/UPI saves, and keep failed sign-out recoverable. Existing server username uniqueness and encrypted UPI validation/storage are reused.
- Personal payment QR explicitly reveals only the signed-in owner's saved UPI ID, encodes an optional exact INR amount, renders through the existing local QR library, and offers generic UPI plus iOS Google Pay links. Clear recipient/QR/links on close, sign-out or hiding; edits invalidate the old QR; stale results cannot restore it. No payment was initiated, no recipient-persona mapping added, and no repayment/settlement or Business mock-rail behavior changed.
- npm ci, syntax checks, all 464 Node tests, static build, HTML-id checks, map-link checks and git diff --check passed. Real Chrome viewport checks covered visible Sign in at 390px and 1280px; an isolated local account/API substitute exercised email/code entry, onboarding, optional UPI save, QR rendering/amount link and returning-user entry. These were controlled account checks, not actual Clerk email delivery, phone app launching or bank verification. Stopped the temporary fixture; the user's localhost:8080 dev server remains running. Docker/CI were not run for this uncommitted change.
- Read-only live checks: profile table and UPI RPC exist; no migration was applied and no private records/keys were read. Production Clerk public configuration is present, but its hostname clerk.voicesplit.myfingrid.com returns ENOTFOUND, the deployed CSP lacks this host, and Production lacks SUPABASE_SERVICE_ROLE_KEY. These block real sign-in/profile verification until owner DNS/server configuration and release. No credentials were copied locally, changed, logged or committed; no production deployment or push performed. Updated hosting guidance, working guidance and codebase map.


## 11 December 2026 — Signed-out landing and release PR

- Owner made workspace sign-in mandatory and requested a PR to publish the completed account/onboarding/QR work. Added a focused responsive landing page; hide/inert workspace and modes in initial HTML; capture signed-out interactive actions before feature handlers; keep email/code controls and keyboard navigation usable. The signed-in header shows the logo mark only. Sign-out cancels voice/AI/drafts and closes workspace dialogs. Personal save/reset wrappers reject signed-out writes. Initial backup and workspace tours wait for sign-in. No ledger schema, payment math or database authorization changed.
- npm syntax checks, all 468 Node tests, static build and git diff --check passed. New tests cover initial hidden/inert state, click/submit/keyboard gates, sign-in/sign-out transitions and signed-out save rejection. Real Chrome checks at 390px and 1280px showed no horizontal overflow, hidden signed-out modes and landing actions opening sign-in. Controlled-account browser checks verified onboarding, logo-only authenticated header, workspace reveal and sign-out locking. No actual Clerk email, bank payment or microphone test was made.
- Rechecked release prerequisites on 11 December: production Clerk hostname still returns ENOTFOUND and Production still lacks SUPABASE_SERVICE_ROLE_KEY. Public landing is usable without keys; real email/profile verification depends on owner configuration. PR publication and preview/CI verification follow; production remains on main until merge. Earlier local pitch artifacts and notes are excluded from the release commit.


## 11 December 2026 — Groq Whisper voice transcription

- Owner requested `whisper-large-v3` for English/Hindi/Hinglish and inclusion in PR #38. Added shared MediaRecorder capture for Personal, Business and receipt microphones, with automatic audio language detection (no forced language/translation), Chrome WebM, Safari MP4 and Ogg support. Tap-to-start/stop remains the current interaction.
- Added same-origin `/api/transcribe` for Node/Docker and Vercel: server-only existing GROQ_API_KEY, bounded body/container checks, dedicated guest authorization and unchanged durable AI quota, 25-second Groq timeout/40-second function limit and safe content-free diagnostics. Each transcription reserves one use, separate from interpretation; no quota migration.
- Explicit audio-processing consent precedes capture. Audio is transient only, never stored by the app or Supabase; Groq's own policies and external regional processing apply. Tracks stop on completion/cancellation/close/hide/sign-out. Permission errors, size/time limits, repeated stop events and late callbacks cannot submit twice or cross into another draft. No-key deployments retain browser dictation and typing.
- Transcriptions enter the existing unknown-confidence editable review; Good to go, exact shares, atomic batch persistence and stale draft protections remain unchanged. No speech/model result alone saves.
- Updated README, setup/privacy/hosting guidance and codebase map. Preserved unrelated local pitch notes/artifacts without including them in this commit.
- Verified: npm ci (0 reported vulnerabilities), 484/484 Node tests, syntax checks, static build and git diff --check. New controlled tests cover English/Hindi/Hinglish responses, media containers, guest/quota/provider errors, silence, oversize input, disclosure/permission, timeouts, cancellation, duplicate events, fresh entry and key-free server startup.
- Limits: these are controlled recorder/provider tests, not real Groq audio or iPhone/Android/desktop microphone accuracy measurements. No real speech recordings were sent. PR deployment/CI checked separately after publication. Existing Clerk production DNS/setup blockers remain separate from this change.


## 11 December 2026 — Sign-in Protect policy and form spacing

- Owner reported a suspicious-action refusal and the Continue button touching the email field. Confirmed that the shared CSP omitted Clerk Protect script/frame hosts and HTTPS connections on the non-default ports required by Device Intelligence. Added only the documented `*.protect.clerk.com` sources (connect port wildcard) to Node and Vercel policies; retained no-inline/no-eval and existing ownership/session checks. No protection setting, identity check or CAPTCHA is disabled or bypassed.
- Added 16 px space above email/code submit buttons and explicit wrapped error spacing below; the keyboard focus ring remains visible. Updated hosting guidance and codebase map.
- Verified the policy regression failed before the change, then all 484 Node tests, syntax checks, static build and git diff --check passed. The local and Vercel policies remain equal.
- Limits: the missing CSP allowance is confirmed, but the screenshot does not identify every protection that rejected this attempt. Current Clerk docs also say the existing legacy custom API cannot show the newer Challenge suspicious sign-ups dialog; inspect this production instance's mode/log reference and verify a real signup before declaring the refusal fully resolved. No real OTP or CAPTCHA completed. Browser visual checks and pending production redeployment remain blocked by Vercel's outstanding user identity-verification handoff.


## 11 December 2026 — Production Clerk origin guard

- Owner shared a Vercel-alias sign-in 404 and JSON parse error. Confirmed both public builds use the production key for `clerk.voicesplit.myfingrid.com`; a body-empty diagnostic to Clerk returned `origin_invalid` for the Vercel alias, while the configured custom-domain origin returned JSON without that error. No email, OTP or account records were submitted by these diagnostics. The exact failed browser request URL remains unavailable; the supplied response is Vercel NOT_FOUND, not a Clerk JSON error.
- Production aliases/local hosts now offer an explicit link to the configured custom site before loading Clerk or submitting email. No automatic redirect or ledger migration: existing device-local data and guest sessions stay on their original origin. Development keys keep working on preview/local hosts. Provider SyntaxErrors now show recovery guidance instead of raw JSON parser internals, and never fall through to signup.
- Updated codebase map and hosting guidance. Verified 487 Node tests, syntax checks, static build and git diff --check; tests cover origin boundaries, no provider request on the wrong host, the main-site link and non-JSON failure recovery.
- Limits: actual browser input was unavailable during inspection, so no real OTP, CAPTCHA or post-code profile save was completed. This guard fixes the confirmed unsupported-origin path; it does not prove that every provider-side challenge or the original 404 routing issue has been resolved.


## 12 December 2026 — verified signup completion and accepted-code retries

- Confirmed the live Clerk mismatch: email-code verification was enabled, but signup still required a password. With the owner’s explicit approval, switched off Production → Sign-up with password; public instance configuration confirms password is not required while email and email-code verification remain required. Other protections were left unchanged.
- Keep verified signup state and completed session IDs across setup/activation failures. Resume verified missing requirements through Clerk’s `update({})`, never invent required fields, never activate an incomplete result, and coalesce duplicate submissions. Closing/replacing an attempt prevents late completion from activating or clearing the new attempt.
- Added eight regression tests covering verified signup completion, blocking requirements, already-verified resources, failed activation/update retry, untrusted error messages, duplicate submits and cancellation. Updated the codebase map and hosting recovery guidance.
- Local verification: all 495 tests passed; JavaScript syntax checks and static build passed. Docker is not installed locally; the existing GitHub Foundation checks run Node 22 tests/build and credential-free Docker Compose startup. Real iPhone OTP-to-onboarding completion remains a user device check; no real OTP was used in controlled tests.


## 12 December 2026 — profile connectivity and onboarding recovery

- Diagnosed production profile failures across Vercel and Supabase: `/api/profile` failed at database lookup; the matching `profile_for_clerk` Data API calls returned 401. Confirmed installed functions/grants and a one-row fictional function probe inside a rolled-back transaction. No diagnostic profile was retained.
- Re-copied the complete project secret into the existing Production-only Vercel server credential, retaining Secret type. Redeployed main as `dpl_AmmNDQJ3hccrq5BZcQjrhoHVoiWM` (READY, Mumbai). After redeployment, production runtime logs confirmed authenticated GET /api/profile at find and POST /api/profile at save both returned 200; the local browser has no signed-in session.
- Profile now opens an explicit loading/error panel with Try again; successful recovery resumes required username and optional UPI onboarding. Concurrent loads share one request. Clerk sign-in notifications close stale email dialogs; signed-in email submissions open Profile. Late profile replies after account/session changes are rejected.
- Added five controlled regression tests for recovery, signed-in routing, concurrent/cancelled profile requests, Clerk session notification and late account-switch replies. All 500 tests, syntax checks and static build passed locally. Docker is unavailable locally; GitHub CI covers credential-free Compose startup. Updated hosting guidance and the codebase map. No real iPhone success is claimed from substitutes or a READY deployment.


## 12 December 2026 — shared account groups and username invitations

- Implemented the first shared-group step from the owner-approved plan: exact @username lookup, account-owned groups, removable reviewed people, in-app invitations, explicit acceptance/decline, active-member invitations and inviter/owner revocation. Stable profile UUIDs link accounts; pending invitees have no group access. Device-local/sample groups stay separately labelled and are not migrated.
- Added `/api/personal-groups` with Clerk verification, strict actor-free request shapes, safe errors and a server-only transactional RPC. Prepared the new migration and owner SQL: private browser permissions/RLS, explicit membership/recipient checks, audit events, stable request receipts, expected versions, seven-day invitations, capacity and durable request limits. No production migration or release was performed.
- Main microphone and typing hand off shared create/invite/respond commands before the legacy parser/AI path. English/Hindi/Hinglish exact-handle commands produce editable Review + Good to go; spoken underscores/digits are supported conservatively. Unknown, repeated or partially resolved people and compound expense/payment commands cannot silently save a partial group. Every voiced handle remains visible until resolved or explicitly removed; a late lookup cannot restore a removed person. Account changes/new turns/closure discard late results; no speech/model result sends an invitation by itself.
- Added account-identity-aware profile loading to prevent a previous account’s late reply replacing a new account. Shared reads poll only while visible and clear on sign-out/account change. No UPI data, credentials, emails or transcripts are returned as group records.
- Verification: all 523 Node tests passed; all syntax checks and the static build passed. Installed the profile and new group migrations in a fresh isolated local Postgres 17 database; actual SQL checks passed for permissions, invitation lifecycle, expiry/revocation, handle stability, capacity, rollback, quota and overlapping duplicate-create transactions. Added a dedicated Postgres CI job; existing CI covers Node 22 and credential-free Docker Compose. Docker is unavailable locally.
- Controlled Chrome browser UI: manual create/exact lookup/chip/confirmation, switch fictional account, incoming invitation/acceptance, then two joined members; Hindi and Hinglish words reached editable review at 390×844, without horizontal overflow. Browser API/accounts/words were simulated, not real microphone or production checks. Normal key-free app startup/sign-in gate showed no console errors. Real two-account/device/ASR validation follows an authorized production migration/release.
- Updated README, command examples, hosting/verification notes, working guidance, phased plan and the codebase map. Shared expenses, legacy migration, settlement and recipient QR remain subsequent steps.

## 12 December 2026 · Finale shared expenses

Applied the previously reviewed invitation migration in Mumbai. A signed-in desktop account found the exact iPhone account and sent an invitation. The iPhone tester accepted, reloaded and reported two joined members; the database confirmed both memberships. Shared expense release adds batched editable reviews, exact paise, pending-invite drafts, cross-account reads and versioned corrections. Device microphone accuracy is a separate live check.

### Recipient-confirmed settlement

A separate change adds debtor-only reports, partial amounts, recipient confirmation, cancellation/decline and opt-in amount-specific QR. Isolated Postgres checks cover ₹900 dinner, ₹500 repair, ₹50 pending and ₹50 confirmed, default-private payment details, wrong actors and repeat requests. No bank transfer or bank-confirmation claim is part of this test.

The desktop also showed two joined members after a fresh page load. The settlement branch passed all 528 Node tests, syntax checks, the static build and isolated PostgreSQL 17 checks, including two overlapping submissions of the same expense batch. The measured first-time voice/manual comparison and real multilingual microphone checks are still open.

### Production release and rehearsal

PRs [44](https://github.com/priyanshty19/myfingrid-voice-split/pull/44) and [45](https://github.com/priyanshty19/myfingrid-voice-split/pull/45) were merged in order after their database and Docker checks passed. Both approved migrations were applied in Mumbai. Vercel marked main commit `168011bf63da49175fc2287f4a6efbde0d0cf032` Ready. In the two-account practice group, a typed two-expense command opened the editable review. Changing a repair participant recalculated both shares. Confirmation saved both entries, the ₹50 debt persisted on reload, and reporting it left the debt pending. [Rehearsal evidence](SHARED_GROUPS_VERIFICATION.md#finale-release-evidence--12-december-2026).

The iPhone tester could not find expense entry inside the group details. Added a visible **Add expense** button on each joined group card and in group details. It opens the editable form immediately and offers **Speak an expense** inside the selected group. On small screens the two card actions share a row below the group name. An existing interrupted review opens with its original save request.


## 12 December 2026 — live expense and receipt rehearsal

Two separately signed-in accounts used a fresh practice group. A typed command selected its named group, assigned a ₹100 tea expense to the speaker and split it into two ₹50 shares. The group-name introduction also produced an empty review row. We removed the row in the review before saving, then fixed the parser and added a regression for English, Hindi and Hinglish introductions, including group names with punctuation.

The debtor reported ₹50. Both accounts still showed the original balances and a pending report. The recipient chose **Confirm received**, and the debtor reloaded. Both accounts showed settled balances and one confirmed report. This was a fictional practice entry. The live group card also opened the manual form and its voice option at a 390 × 844 viewport. Physical microphone accuracy and the first-time voice/manual timing remain open.

All 532 Node tests, syntax checks, the static build and PostgreSQL 17 permission, rollback and concurrent retry checks passed locally.

After the third member accepted, the live three-account test used ₹900 for dinner shared by everyone and ₹500 for repairs shared by two. We added a third person to repairs in the review, checked the recalculated shares, then restored the two ₹250 shares. A double tap on **Good to go** saved one copy of each expense. Two signed-in browser sessions showed the dinner payer owed ₹600, the repair payer owing ₹50 and the third member owing ₹550. Reporting ₹50 kept all three balances unchanged. After the recipient confirmed and both sessions reloaded, the balances were +₹550, ₹0 and −₹550. The iPhone participant confirmed joining this group. This test used typed input.


## 12 December 2026 — microphone recovery in a shared group

Three synthetic ₹100 tea clips went through the production transcription endpoint using a normal guest session. All returned transcripts. The English clip produced a complete review. In the Hindi and Hinglish clips the recognizer misheard the amount and other words, so those reviews required correction. These clips measure a single controlled example per language. The device microphone and human timing trials are still open.

A recording started in a group's expense form now carries that group's ID for the life of the capture. Unclear words open that group's editable review. Denied permission, an unavailable recorder or a failed upload reopens the same group's form with its manual fields and microphone retry. A cancelled capture cannot select a group for the next home-screen command.

All 533 Node tests, JavaScript syntax checks, the static build and PostgreSQL 17 tests passed locally.


## 12 December 2026 — incoming payments from the shared microphone

An iPhone recording showed a pending incoming report in a shared group. Starting the microphone closed the ledger and showed the listening button on the Groups screen. A screenshot showed the recognized receipt in the fictional-member composer.

Shared capture now displays the selected group while listening. “Kabir gave me 1000 rupees” opens a receipt review with the signed-in member as recipient. The review also handles Hindi, Hinglish and typed commands. It lists incoming pending reports and lets the recipient correct the payer and amount. Confirmation is available for an exact match. A self-reference, an unknown payer or a different amount cannot confirm another report.

All 535 Node tests, syntax checks, the static build and isolated PostgreSQL 17 tests passed. The receipt regression reproduces the same-account ₹1,000 example against a pending ₹50 report. It verifies that changing both details enables confirmation and that a double tap submits the matching report once.

## 12 December 2026 — keep voice in the open group

The iPhone recording showed the group closing when its microphone started. Scoped captures previously reused the home composer, and membership routing also read the ID from a dialog that could already have closed. Voice now opens directly in a named group dialog. A denied microphone can switch to typing there. Recording, reviewing, cancelling and returning to the group preserve its identity. A private group also keeps its destination when an expense ends with a phrase such as “in cash.”

All 538 automated tests, JavaScript syntax checks, the production build and PostgreSQL permission and concurrency tests passed locally. In mobile-sized Chrome with two fictional groups and simulated recognition, “I paid 100 rupees for Tennis” opened an expense review in Practice, where recording started. Closing the review and typing “show balances” reopened Practice balances. No ledger write was made. Physical iPhone audio was not exercised in this check.

## 12 December 2026 — returning-user startup

An iPhone recording showed the sign-in landing page at 3.1 seconds and the signed-in Groups view by 4.6 seconds. The original HTML rendered the public landing page immediately, and workspace visibility waited for the profile request. The initial document now shows a neutral session check. Clerk's signed-in result opens the workspace immediately, and the profile loads independently. An expired or absent session opens the landing page. A slow or failed check offers Reload while groups stay hidden.

All 541 automated tests, JavaScript syntax checks and the static build passed. Mobile-sized Chrome recorded each visibility transition on three cold starts with controlled authentication responses. The returning session went directly from the session check to the workspace, the guest went to the landing page, and the failed request stayed on the recovery screen. The original iPhone recording demonstrated the bug. The regression runs did not use a physical iPhone.

## 12 December 2026 · Finale reliability rehearsal

Started from GitHub main and the successful production deployment of `9f85596`. Replayed the failures on that revision. A ₹900 dinner plus ₹500 snacks produced one ₹900 row, invalid 120% and ₹1,200 allocations could become an equal split, and a purpose before “I paid” produced two incomplete rows. On the deployed interface the desktop sidebar, account groups and Activity used different data sources.

The feature branch adds conservative intent routing, multilingual clause and amount parsing, review-scoped member mapping, active transcript edits and deterministic impact previews. The review and submission both require valid allocations for every row. Explicit percentage errors, participant ambiguity and an uncertain prior save have separate recovery paths. Voice-service discovery recovers after a temporary failure. Business now preserves partial collection amounts, refuses negated reports, and uses the requested IST reporting period.

The authenticated directory includes group positions, pending receipt confirmations and recent activity in its list response. The account overview migration is read-only and additive. It was tested against an isolated Postgres 17 database. Production approval is pending. No new keys are required.

All 676 Node tests passed, along with the syntax check and static build. Actual desktop Chrome and a 390×844 Chrome viewport used a synthetic microphone and controlled provider responses. The two-bill review, correction, denied microphone fallback, interrupted acknowledgement and stale balance refresh passed. Two isolated browser sessions also exercised recipient confirmation and converged at +₹550, ₹0 and −₹550. The desktop and phone-size Business checks verified the ₹1,000 collection flow. No physical microphone timing or new-release production transaction is asserted.

See the [before-and-after evidence and rollback](SHARED_GROUPS_VERIFICATION.md), [command guide](COMMANDS.md), [two-minute demo](DEMO_SCRIPT.md) and [codebase map](CODEBASE_MAP.md).

## 13 December 2026 · Hindi group and expense review

Replayed the iPhone transcript for गोआ. Verified two explicit username links, zero writes before confirmation, one group creation, and two separate unsaved expense drafts. The meal needs a payer. The taxi uses the creator as payer. All 679 tests, syntax checks, and the static build passed. Chrome replayed the supplied words at desktop and phone widths with controlled transcription. A fresh physical iPhone recording and production username lookup remain unverified.

## 13 December 2026 · Mixed trip introduction

Reproduced a Home voice command falling through to the existing ledger chooser because “group ka naam hoga scaler” was unknown to the creation router. Future-tense Hindi and Hinglish group naming now selects new-group review ahead of expense routing. The exact transcript retains all four names, the ₹1,000 cab, an unknown payer and the three-person count conflict. The preview includes the Bangalore example with fictional usernames. The regression exercises the same-name existing-group case and verifies zero financial writes before review.

## 13 December 2026 · Corrected member names in an expense review

Replayed the screenshot's standalone Hindi cab narration. Its amount and purpose previously remained empty, hiding the spoken names from the matching controls. The parser now retains the ₹1,000 cab and the contradictory head count. Name matching appears before the expense fields. An explicit match such as Hemang → @finale_work supplies a review-local name in the payer choices, participant labels and summaries. Structured drafts retain this choice when reopened. Adding an unknown person exposes an invitation action for the current group and keeps the expense draft before opening the invitation review. Membership and financial writes continue to require their existing confirmations.

## 13 December 2026 · Roman Hinglish transcript display

Mixed Hindi and English speech now displays in Roman Hinglish in the captured words and editable group/expense reviews. English words and literal @usernames retain their spelling. Typed Hindi can retain Devanagari. The review keeps the source representation for account matching and parsing, and maps unchanged displayed words back to it when the user changes another name or amount. A regression edits a name and ₹1,000 to ₹1,200 through the actual review controls and verifies that confirmation remains gated.

## 13 December 2026 · Independent Personal audit

Restricted development to Personal and reproduced 40 failures in 187 supplied scenarios against production main. Added general grammatical normalization for repeated/omitted payers, splits, multilingual corrections, safe membership intentions and outgoing/incoming payments. The unchanged external suite now passes 187/187 commands and 27/27 technical checks. Added unseen commands, integer contribution matrices and actual review-path tests. Explicit contributions use labelled entries in the existing atomic batch. The Pondicherry video revealed another omitted-create-verb route, now opening new-group review with a focused name-boundary question. See docs/audits/personal-2026-12-13/REPORT.md for evidence and remaining physical-device checks.

## 13 December 2026 · Private Personal voice attempt diagnostics

The owner requested stored transcripts and action analysis after another apparent transcription failure. Production runtime metadata showed completed transcription POSTs at 09:58:34 and 10:00:18 IST. It did not contain words or the browser's next action, so it cannot establish the cause of the reported attempt.

Added an authenticated, private Supabase event trail with attempt/event UUIDs. It captures microphone states, returned words, routing/group context, prepared reviews, word corrections, submitted operations and acknowledged or failed saves. A server-side transcription event independently verifies Clerk identity while speech continues to use its existing guest authorization and quota. A page reference distinguishes stored versus pending diagnostic uploads. Audio, keys, bearer tokens and UPI credentials are excluded. Business/Khata diagnostics are disabled.

Found and fixed a silent review-delivery failure path. The transcription client cleaned up its recording before invoking the review callback, so an exception there was swallowed by the inactive-recording guard. That path now reports a visible error and records the returned words and error location. This is an identified code defect, not a confirmed explanation of the user's physical-device attempt.

Checks actually run: 974/974 Node tests, syntax check, static build, the unchanged external 187/187 command audit and 27/27 technical checks. Installed the exact migration sequence into a fresh isolated Postgres 17 database and passed diagnostics access/isolation, duplicate event and expiry checks plus existing financial permissions/rollback/concurrency checks. Desktop Chrome and a 390×844 viewport replayed synthetic multilingual microphone turns, validated their outbound events with the actual endpoint validator, captured the review and failed/successful save stages, and preserved the existing no-write-before-confirmation/retry checks. Raw microphone recognition on a physical iPhone remains unverified. Docker is unavailable locally; the existing GitHub Docker job will verify the published branch.

The migration, generated owner SQL, codebase map and diagnostic runbook are included. Production migration and release have not been performed in this step. The seven-day read window and write-triggered purge are documented accurately, including possible physical retention after seven days when no new write occurs. Failed browser uploads remain in memory only and can be lost when closing an offline tab.


## 13 December 2026 · Personal voice stories and shared invoices

Production diagnostic reads confirmed two independent boundaries: damaged group/money words from a successful Hindi transcription fell into the existing-group expense chooser; a complete English group-plus-expense sentence and two word updates reached an intentional compound-command rejection. No save event was present in either inspected attempt. Private words, account records and raw recordings are excluded from these public fixtures.

New named-trip and compound-group parsing retains literal names, group name and separate expense clauses. Unclear group intent needs explicit acknowledgment; ambiguous amounts stay unfilled. Head-count contradictions, exclusions and unsupported splits stay in review. Editing words regenerates the same unsaved request. A deliberate username link can identify the creator without sending a self-invitation. Pending people cannot acquire saved shares.

Shared groups now offer **Scan or read an invoice**. Typed/spoken item additions and corrections are atomic. Equal, exact, percent, ratio and remainder rules reuse the existing integer-paise engine per item or once for a whole bill. Percentage charges recompute on their scoped item base; empty scopes, explicit empty consumers, OCR flags and mismatched printed totals block confirmation. Manual line edits retain their allocations and cannot disappear through Check the split. Receipt evidence follows profile/member mapping into the final shared review and is recomputed on the server against authoritative joined members. Existing JSONB storage, version checks and duplicate-request behavior are reused; there is no new production migration.

Personal microphones can supply bounded known-member/item spelling hints to Whisper. The server validates this optional context; the model, consent, quotas, language autodetection and no-audio-storage boundary remain unchanged. Directory-loading blocks now produce an explicit diagnostic instead of implying recording started. Invoice transcript/action events reuse the private trail.

Checks: baseline 974/974 Node tests; final local suite 1035/1035, including the unchanged 187/187 command audit and 27/27 technical checks. Added fictional unseen invoice/group/replay/safety cases and 199 generated invoice reconciliation cases. Syntax check and static build passed. Isolated Postgres 17 permission, invitation, rollback, invoice evidence and overlapping duplicate-save checks passed. Real Chrome at 1440×900 and 390×844 used controlled OCR and synthetic microphone audio for multilingual turns, scanned invoice allocation, manual line cancel, one confirmed shared save, denied permission, failed acknowledgments and offline refresh. These are not physical Safari or real OCR/model quality measurements. Docker is unavailable locally; existing GitHub CI remains the published-branch gate.

Updated the codebase map, demo/command guidance and Personal market cases. The separate Groq reliability review documents current model roles, verified production quota, provider options, recovery gaps and a model benchmark/release plan. It does not claim a measured cross-model winner. Shared interpretation still bypasses the legacy text model; unified interpretation, in-memory failed-audio retry and persistent pre-review invoice recovery remain explicitly pending. No model upgrade, production quota change, migration or deployment was performed for this feature step.


## 13 December 2026 · Shared interpretation and recoverable Personal voice

PR #56 was merged as `edec1a2`; its Mumbai deployment was checked READY on the live aliases and the released public assets matched source. The owner then requested the remaining reliability work, a measured GPT-OSS 120B/20B comparison, and explicitly authorized trying the new models live after checks.

Added `shared_personal` with a separately described schema, selected group/signed-in speaker context, deterministic safety prechecks and the existing literal source validator. Unsupported Home stories and incomplete shared reviews can now reach it instead of remaining trapped in a group chooser. Complete rule results, corrections, payments and invoice allocations stay deterministic. A proposal cannot drop known rows or disagree silently on money, payer, participants or unequal shares. Names still need explicit account resolution and invitation acceptance. The more natural “create a new named group between people” introduction retains its name and people even without AI; unparsed transaction clauses remain evidence in review.

The shared interpreter uses 120B, favored by the first complete multilingual comparison, and at most one 20B availability fallback. Semantic rejection, invalid responses and rate limits do not cause model fan-out. The frozen revised-contract comparison completed: 120B 44/60 versus 20B 27/60 observed validated/exact decisions; final-guard offline replay 49/60 versus 29/60. These counts include safety prechecks and do not meet 95% automatic extraction. All remaining model failure IDs are in the reliability report; the independent audit has none. The Hindi negative-token guard was corrected to avoid matching inside ordinary words/names, and explicit collective wording no longer matches inside @handles. Existing Vercel credentials are used only inside protected, unaliased staged evaluation deployments; no provider key is copied locally and no benchmark ledger writes occur. The temporary evaluation API is outside this product source tree.

Personal speech failures retain one recording in memory for 120 seconds with at most two explicit retries, including group and invoice controls. Editing, close, hiding or account changes clear it. Shared invoice editors now recover structured lines, payer, allocations and pending manual edits in account/group-scoped same-tab session storage. Recovery excludes audio/raw words. Newly joined members receive controls without being added to retained consumers. Account changes cannot reuse another owner’s editor.

Checks so far: baseline 1035 tests; final 1080/1080 Node tests, including unchanged 187/187 command audit and 27/27 technical checks; syntax/build; isolated Postgres 17 permissions, rollback and overlapping retries. Actual Chrome at desktop and phone-sized viewports passed controlled English/Hindi/Hinglish microphone turns, both same-recording retries after provider failure, pending invoice edit recovery through page reload, exact allocations, denied permission, lost acknowledgment and offline refresh. These do not establish physical iPhone microphone or real OCR accuracy. Docker is unavailable locally; GitHub CI remains the Docker release gate. Codebase map and Groq setup/recovery guidance are updated. No quota or schema migration is part of this change.

Review follow-ups cancel group understanding on confirmation, sign-out and disposal so late replies cannot replace a submitted review. Missing payer repair no longer forces an unrelated split reset. Added focused lifecycle and manual repair tests. Both temporary evaluation environment variables and both unaliased deployments were removed and verified before the live release; no provider key was exposed. The owner-supplied two-transaction story also passed actual 120B extraction and local merging, with the missing second purpose correctly blocking financial confirmation.


## 13 December 2026 · Spoken account lookup without retyping

Owner testing showed that a bare spoken username was sent back to manual entry and an unpunctuated “and I’ve added an expense” sentence became part of the member list. The group parser now separates the explicit self-paid financial continuation, retaining damaged amount wording for review rather than guessing its value.

Spoken members trigger bounded exact account checks. Unique exact handles already known from accepted shared memberships are verified and prefilled; unfamiliar literal usernames and known display-name matches show an explicit account-link choice. Ambiguous profiles show choices, repeated labels require distinct usernames, unknown/non-ASCII names are not converted into invented global usernames, and failed checks keep each person unresolved. The person can reject a suggestion and enter another username. Explicit handles later in a list cannot be linked to an earlier name. Automatic verified checks may be reused in the same command’s AI rereview to avoid duplicate directory queries; manual Find remains fresh. New words, closing, account changes and manual username edits discard late results. The shared request deadline now includes sign-in-token retrieval.

No new endpoint, migration, model, quota or financial algorithm is introduced. No lookup sends invitations; Good to go and recipient acceptance remain mandatory. Personal-only scope; Business/Khata remains frozen. Updated codebase map and operating guidance. Checks and release status are recorded with the follow-up PR; synthetic microphone/browser verification is separate from physical iPhone recognition.

Checks: 1,091/1,091 Node tests (including unchanged 187-command/27-technical audit), syntax check, static build and isolated Postgres 17 permission/lifecycle/rollback/concurrency checks passed. Chrome at 1440×900 and 390×844 verified the known-handle prefill and unfamiliar account-link choice without invitation writes, including unpunctuated group/expense words and an unavailable interpreter. Focused UI tests cover HTTP 422 interpretation rejection, ambiguous/repeated names, stale identity, manual rejection, edited words, later explicit handles and same-command cache reuse. Added a guard preventing a model from adding purpose words to a confidently parsed member list. Docker remains unavailable locally; the existing GitHub Docker job is the release gate. No production migration is needed.

CI follow-up: the push build exposed an existing nondeterministic receipt privacy assertion that searched random UUID/timing metadata for the bill’s digits (360). The PR build on the identical source passed. Replaced that substring check with the exact permitted log record, a UUID-v4 check, nonnegative integer timing and a single-record assertion. This strengthens the no-bill-content check without changing production logging or financial validation. The focused receipt test passed; exact-head CI is rerun before release.


## 13 December 2026 · Personal-only presentation and group approval CTA

The owner reported exposed Business/Khata and an apparently unresponsive Good to go after reviewing a spoken group. The screenshot still had an unresolved account, while the old CTA stayed disabled without an actionable explanation. Reproduced that state with a failing regression before the change. The review now shares one readiness decision between the CTA and submit handler: unresolved names show Choose account for …, word changes show Update review, active lookups explain their wait, and each action focuses the required control without saving. Good to go appears after every required account is linked and all blockers are cleared. Account approval clears the pending username before recomputing readiness; failed writes retain the same request/payload for retry and double taps do not duplicate the command. No membership, source evidence or financial validation is bypassed.

Business navigation is removed, its historical panels/dialogs are inert and unavailable, startup ignores a remembered Business preference, and non-Personal voice mode requests are refused. The quick tour describes Personal shared groups. Frozen Business source/data and regression tests remain intact; no schema, model or quota changes.

Checks: 1,094 Node tests passed, including the unchanged Personal audit and Business domain regressions; syntax checks passed. Actual Chrome with controlled provider/account responses passed the complete approval → Good to go → rejected group save → same-request retry flow at 1440×900 and 390×844, plus existing English/Hindi/Hinglish synthetic microphone, receipt, recovery and financial checks. These are synthetic microphone checks, not physical iPhone speech validation. Static build and the expanded browser checks (including blocked Business voice navigation, zero shop API requests, and focus on the unresolved Hindi name) also passed. GitHub CI is recorded with the release PR; Docker remains unavailable locally and the existing CI startup check is required before merge.

## 13 December 2026 · Interface refresh (UI only)

The owner supplied a Stitch design and asked for a UI/UX-only change with no feature or logic touched, or a better design with approval first. The supplied screens were not used as they were (see [DESIGN_NOTES.md](DESIGN_NOTES.md)). A prototype of the “hisaab notebook” direction was shown beside the supplied design and the current app, and the owner approved it.

Changed: `public/styles.css` is rewritten; `public/index.html` regroups the landing example and the speak panel, moves invitations above the group cards and keeps every id; `shared-groups.js`, `shared-ledger-ui.js` and `shared-settlement-ui.js` only gain class names and split existing sentences into styled parts with the same text. `server.mjs` gains one file type (`.woff2`) for local and Docker use. Three Anek font files are self-hosted with their licence. Landing copy: “A little less ‘who owes what?’” and the symbols are removed, and “Less typing. More living.” moves to the footer. Business/Khata is paused and hidden (PR #60). Its scripts and markers are untouched; its restyled rules stay in the stylesheet for if it returns.

PRs #57, #58 and #60 landed meanwhile and are included; their retry, account-choice and next-step buttons are laid out in the new design.

Checks actually run: on a clean LF checkout, 1095/1095 Node tests (one is new: the stylesheet’s fonts are served), syntax check and static build. The project’s own server served the fonts with the real content security policy and no console errors.

Behaviour comparison: main at `e268f59` and this branch were driven through the same 33 steps in headless Chrome against a fictional stand-in server: sign-in, groups, typed Hinglish expense, review, save, settle, confirm receipt, join, private expense, bill line, microphone start, creating a group with an invitation, and the tour. Both sent the same 92 API requests and the same 71 voice-log events in the same order with the same contents (ids and times aside). Visible words and controls were identical in 23 steps; the other 10 differ only by the landing copy, the microphone symbol and the example sentence. One early run counted one extra differing step; it was not captured and did not recur in any later run.

Screens were viewed at 320, 390, 820 and 1360 px. Scripted audits covered overflow, text contrast (WCAG AA), control names and tap size at 320, 390 and 1360 px, and keyboard order, visible focus and reduced motion on the landing and home pages. The comparison caught one regression, now fixed: the private review’s “Good to go” had slipped below the fold at 390×844.

Not checked: physical phones, Safari and Firefox, a real microphone or speech service, real Clerk sign-in, live Supabase data, and the deployed site.


## 13 December 2026 · Post-speech delay and cab share recovery

Read the scoped recent production diagnostics before changing parsing. The reported attempt’s server transcription already contained an unrelated repeated phrase in an unsupported script, and the client received that same text. This is an ASR-output failure, not a hidden successful financial save. Raw audio is deliberately unavailable, so microphone/noise versus provider recognition cannot be determined retrospectively. A separate attempt showed interpretation following transcription, with the fallback controls visible before the result; source inspection reproduced the UI race.

Incomplete Home, selected-group and group-creation commands now show a stable Understanding state with an explicit cancelling manual path, instead of flashing empty forms or existing groups first. Rejected/late replies cannot overwrite deliberate manual editing. The amount-first bill grammar retains total/purpose/named share/remainder in Roman Hinglish, Hindi and English, including Indian number words. The owner clarified that the amounts describe shares; a missing payer stays blank and becomes the focused question, with no unnecessary model request. No phrase automatically saves.

Unsupported-script and exact repeated-phrase transcription outputs now return a recoverable recognition error before finance routing. Rejected words/reason can enter existing private seven-day diagnostics, never runtime logs or audio storage. Same-recording retry is deliberate and remains capped at two tries/120 seconds. This detects the reported failure shape; it does not prove better real microphone recognition. Groq’s [metadata guidance](https://console.groq.com/docs/speech-to-text) was consulted; no language is forced and no model or quota changed.

## 13 December 2026 · Hide any group; delete empty groups only

The owner selected per-member hide/restore and owner-only empty-group deletion. Added an additive migration/RPC, strict API contracts and reviewed UI. Hidden groups retain membership, net positions, pending confirmations and a restore entry. Empty deletion requires the current version and an explicit typed-name confirmation. The database locks the group, rejects any expense/payment history, removes memberships/invitations and preserves a tombstone plus append-only audit events. Stable request IDs handle interruption/double taps. The new capability flag keeps management controls hidden during a staggered migration rollout; existing directory fallback is restricted to a missing-RPC error.

Validation: the unchanged baseline had 1,094 Node tests; current checks include 1,110 passing Node tests, syntax/build and two Chrome viewports (1440×900, 390×844) with controlled providers/synthetic microphones. The browser checks verify financial-history deletion refusal, hide/restore, and the ₹800/₹500/remainder review with an explicitly chosen payer, alongside existing English/Hindi/Hinglish, invoice and retry flows. A fresh isolated Postgres 17 database applied the exact migration chain and passed permission/lifecycle/history/idempotency/rollback tests plus a concurrent first-expense versus empty-deletion race. Only one wins, without erasing financial history. No actual user groups or expenses were changed. No additional local Docker work was attempted, per the owner’s instruction.

Production advisor review precedes the new migration. Existing service-only tables’ no-policy notices are expected; the new RPC retains invoker permissions and no browser execute grant. The baseline also contains legacy guest/Business and password-setting notices, outside this Personal change; see [advisor explanations](https://supabase.com/docs/guides/database/database-linter). The codebase map, migration inventory and paste-ready owner SQL are updated. Production migration still requires the specific owner go-ahead after review.


Production verification caught a missing historical `personal_account_overview` function before merge. The first group-visibility migration applied, but its read-only list verification failed; the existing deployed client remained on its original directory fallback. Added a separate compatibility migration (keeping the applied migration immutable) that uses the original group RPC when the optional summary is absent. A rolled-back SQL fixture renames that summary to reproduce the exact production dependency gap, then verifies both group lists and visibility controls still work. The fix changes no group data or role boundary and is part of the same owner-approved release. It must pass the database and release checks before merge.

### 13 December — notebook UI integration and retained membership review

- Integrated PR #59 with main through PR #61, preserving both build-log histories and all Personal-only, transcription, split and group-removal fixes. Kept the notebook design, local licensed fonts and accessible control identities.
- Fixed retained expense reviews that still referenced pre-acceptance membership. Refresh members reloads the roster and balances, preserves edited fields, rechecks versions and corrections, and never submits. A legacy pending participant shows its exact blocker rather than an inert Good to go. Stale versions cannot silently submit; late/account-switched refreshes cannot authorize a save.
- Validation: full Node suite, syntax, build, isolated Postgres permissions/rollback/concurrency; controlled Chrome multilingual microphone and invoice flow at desktop and phone widths. These are synthetic audio/provider fixtures, not a physical iPhone microphone check.
- Owner subsequently requested expense recording before invitation acceptance. That requires a separate reviewed database capability for provisional participants; this UI integration does not auto-accept invitations or change account access.

### 13 December — record Personal expenses before invitation acceptance

- Superseded the pending-invite expense gate at the owner's request. Joined members can review/save expenses against private, server-issued provisional participants. Directory membership remains accepted-only; provisional balances are labelled and do not appear in an unaccepted account's activity. Acceptance adopts the same participant ID; no historical revision/share is rewritten. Decline, expiry or revocation retains financial history.
- Added a private provisional table/view and financial projection, with locked save validation against both kinds of participant. Transfers include every financial participant, while reporting, receipt confirmation and QR eligibility still require joined accounts. Voice/name context, corrections, invoice allocations and manual review all use the same participant scope. Unknown accounts never acquire invented IDs.
- Background refresh flags changed member versions without overwriting fields. A server stale-version rejection also disables further submissions until explicit member refresh, even if cached metadata still looks current. Refresh members preserves manual edits, loads current balances and requires review before a new write. A lost acknowledgement retains its original request and payload.
- Validation: Node regressions cover provisional English/Hindi/Hinglish exact/remainder shares, safe missing-payer handling, invoice scope and blocked payment CTA. Isolated Postgres covers provisional payer/shares, exact balances, duplicate/stale requests, foreign IDs, acceptance/decline/expiry/reinvite/revoke, access denial and safe deletion. Save-versus-accept concurrency preserves IDs and one write. A fresh upgrade/backfill fixture passed, including the missing optional account overview. Controlled Chrome membership checks and full check/build results are recorded in the PR; no physical iPhone microphone or new production ledger write is claimed.
- PR #59 separately merged as `35db5ad3eb967be87b96a119aea971b21871b43a`; its production deployment is READY and live JS/CSS matches the reviewed commit. The provisional migration is prepared for separate production approval and has not been applied live.

### 13 December — shorter speak card and faster first load

- Contributor request: reduce the speak card’s notice to “Speak English, Hindi or Hinglish Read more”, make **Type instead** a larger highlighted button above **Voice & privacy**, keep it clean, and make it faster. The rest of the notice is unchanged and opens with Read more (a native disclosure, no script). The one-time consent question before a recording goes to Groq is unchanged, so nothing is sent on the strength of the collapsed notice.
- The build joins the app’s own modules into one minified `dist/app.js`. Source modules, `npm start` and the tests are unchanged; Supabase, QR and pdf.js still load on demand. With a Clerk key the built page opens the connection to Clerk while the app loads. Fonts are cached for a year on Vercel. No file in `public/*.js`, `lib/` or `api/` changed.
- First visit, median of 7 loads in headless Chrome from a local HTTP/2 + Brotli server, sign-in unconfigured: 102 requests/407 KB became 11/297 KB. Page usable on a simulated 4G phone (150 ms, 1.6 Mbps, 4× slower CPU): 3.03 s → 2.37 s, and 3.64 s → 2.90 s in a second run; on fast Wi-Fi 0.64 → 0.44 s and 0.75 → 0.56 s. First paint is unchanged. Preloading the font was tried and dropped because it delayed first paint by about 0.1 s. Repeat visits and the early Clerk connection were not measured.
- Behaviour: main at `3531666` was compared with the source (one run) and with the joined build (two runs) through the same 33 steps. Each time the same 92 API requests and 71 voice-log events were sent in the same order; the only differences on screen were the speak card’s own words. The joined build also drew the payment QR and read a PDF bill. Overflow, contrast and control-name audits at 320, 390 and 1360 px found nothing new.
- 1120/1120 Node tests, syntax check and build passed on a clean checkout.
- Not checked: the deployed site, physical phones, Safari, Firefox, a real microphone and real sign-in.
### 13 December — retain group and expense facts after interpretation rejection

- Reproduced the empty group review with fictional English, Hindi and Hinglish equivalents of a compact “group name … add … ₹100 … 70:30” story. The initial five focused cases failed. The rule router missed the compact naming cue; the manual recovery callback supplied an empty group proposal after provider rejection.
- Added compact naming/member grammar with literal names and a separate confirmation for damaged creation intent. Kept total, purpose, participant labels and supported ratios using the existing shared parser/paise engine. Consistent restatements of ratio weights remain one allocation; conflicting weights and unclear/excluded participants require repair. Collective payer wording remains blank rather than being attributed to the signed-in person.
- Recovery displays retained expense notes without requiring known people first. Manual creation and Update review preserve understood facts, unchanged linked accounts and manually edited group names. A deferred directory refresh cannot apply an older word update over newer edits. Model evidence validation is unchanged; no semantic retry or relaxed evidence check is introduced. Collective-payer ambiguity also blocks model augmentation from attributing the payment to self merely because self appears in a share clause.
- Browser verification found a separate native dialog timing race: a successful group write could complete its next read before the queued close event cleared the old review, skipping the expense editor. A failing deferred-close regression reproduced it. Completed reviews now clear synchronously; an obsolete close event cannot clear a newer open review.
- Validation: full Node suite, syntax and build; focused real Chrome at 390×844 and 1440×900 with synthetic microphones, fictional accounts and forced V8 responses, followed by explicit group/payer/save confirmation yielding ₹70/₹30. The existing multilingual voice/invoice/retry browser rehearsal also passed both sizes. The reported mixed-script words were checked locally without adding private diagnostics or real identities to public tests. No physical iPhone or live provider accuracy claim; no model, quota, database migration or production release in this PR. Existing CI remains unchanged; no extra local Docker work.

## 13 December 2026 — Recipient-recorded repayments

Prepared independently from Home/About and without the dropped content filtering. Accepted recipients can review a debtor and record full or partial money already received. The server derives the recipient from the Clerk actor, checks accepted membership and the outstanding transfer, and serializes receipt/report writes on group version. Retried requests replay the original result. A matching pending payer report is confirmed once; a different amount requires report review. No payment provider is called. Existing debtor-report/recipient-confirm and provisional-payment restrictions remain. Migration: `20261213090000_recipient_recorded_payments.sql`, included in owner SQL and isolated database CI.

Validation: 1,120 Node tests passed with server.test.js and auth-config.test.js excluded because the sandbox refuses loopback binding. Syntax checks, static build, owner-SQL generation and diff whitespace checks passed. PostgreSQL 17 initialization was attempted and failed because shared-memory creation is denied; migration execution and concurrency tests remain unverified. Browser/device checks were not run. Automatic approval review rejected remote GitHub tree creation because it treated source/documentation publication as an unauthorized potentially sensitive export; no remote branch/PR or CI run was created. The original combined commit is preserved. No merge, production migration or deployment was performed.


## 13 December 2026 — Combined local review of Home/About and repayments

Applied the separately committed Home/About UI to the repayment branch for a combined local review; no branches were merged and main is unchanged. `fix/personal-home-about` is the independently releasable UI branch; `feat/recipient-recorded-repayments` contains the independent payment change. This branch combines their final code for review. About now describes recipient-recorded receipts too. New content filtering is absent. Combined validation: 1,121 Node tests passed, with the two server/auth-config test files excluded because loopback binding is denied (EPERM). JavaScript syntax, static build, owner-SQL generation, added-source credential-pattern scan and whitespace checks passed. The migration and concurrency fixtures are prepared but unexecuted because PostgreSQL shared-memory creation is denied. Browser/mobile verification and complete CI remain pending. Publication is blocked by automatic approval review until the owner approves it; no remote branches/PRs, merges or production changes were made.


## 13 December 2026 — Authorized Home/About and repayment release

Owner explicitly said “Take them live”, authorizing publication, merge and production release of these prepared changes. The earlier publication rejection and merge hold are superseded for this release. The current production main remains `35316662f77d06586098319a9d4e5f9d64a3d090`; its tree matches the locally verified baseline. PR #64 is unrelated and excluded. Publish the reviewed combined tree, require exact-head complete Node/database CI, inspect current database dependencies, apply only the required reviewed migration and verify the deployed SHA/assets. Physical microphone and real-account payment results remain unclaimed.

### 13 December — integrate PRs #63, #64 and #65

- Used released #65 as the base, then merged it into #64 and combined #63 without dropping either parser recovery, recipient repayments or Home/About behavior. Resolved the speak-card conflict by retaining Read more and the highlighted Type instead while keeping the diagnostic status line off Home. Preserved all three implementation records in the documentation.
- Full combined suite: 1,146 Node tests passed, JavaScript syntax and static build passed. Isolated Postgres permission, invitation, provisional participant, receipt/report concurrency and exact-paise/retry checks passed. Production already has the recipient receipt RPC; this integration adds no migration.
- Tested the actual bundled dist app with a fictional publishable sign-in configuration, intercepted fictional APIs and synthetic microphones in real Chrome at 390×844 and 1440×900. Group recovery passed English/Hindi/Hinglish and damaged intent; provisional bills saved before acceptance and retained edits after acceptance; the complete multilingual voice/invoice/lost-acknowledgement/group hide/restore rehearsal passed. Updated that rehearsal to assert the intended absence of the Home diagnostics line while continuing to validate uploaded trace events.
- Both key-free and configured builds passed. No physical iPhone microphone, real Clerk sign-in or new live financial writes are claimed. Existing automatic CI remains enabled; no extra local Docker work. Merge only the reviewed heads after their checks pass.

### 13 December — relative group stories and edited repeated-payment recovery

- Scoped production diagnostics confirmed successful transcription and successive word edits, followed by an empty group proposal after a rejected interpretation. The rule grammar missed relative naming/member clauses after a damaged opening, and a ratio preceding the bill plus a repeated payment total appeared to be competing money. Private words were replayed locally and were not added to public fixtures.
- Recognize relative group naming in English/Hindi/Hinglish, retain literal member labels and their spoken order, and keep damaged creation intent behind explicit confirmation. For an explicit relative payment restatement, remove the ratio from total detection and collapse a repeated total only when both amounts reconcile. Conflicting totals leave the amount unset while retaining the payer, purpose and known people. Exclusions remain blocked from the original source. Later expenses cannot inherit the first bill’s participants. Exact account selection is unchanged; no phonetic account assignment.
- Update review preserves the linked account and manually chosen group name even when the subsequent model response succeeds. A model cannot remove the explicit new-group intent question. Original words, exact paise, source validation and confirmation/idempotency protections remain.
- Validation: failing reproductions preceded fixes; all 1,158 Node tests, syntax and configured static build passed. Existing group-recovery rehearsal and the new relative-group rehearsal passed against the bundled dist app at 390×844 and 1440×900 in real Chrome with fictional APIs/sign-in and forced model rejection. The new rehearsal edits each of three language styles after manual recovery, changes a ratio, confirms creation and saves exactly one bill at ₹132/₹108. No physical microphone, live Groq accuracy, new production financial write, database migration, quota change or model change is claimed.

### 13 December — hotfix: separate members from requested split instructions

- Reproduced an expense instruction being retained as a candidate member after “with … and me and I want to make a split …”. The username CTA then asked for the whole instruction. Private diagnostic words were checked locally only; public regressions use fictional names and a different bill.
- Detect English/Hindi/Hinglish self-expense continuations before splitting the member list. Normalize explicit requested splits with an actual “done/paid by” claim; never infer the payer merely from the person asking to record it. Support number-before-name ratio restatements with complete source coverage and consistency checks. Unseparated long statements stay blocked in word review and cannot become account lookup targets. Account verification, explicit confirmation, exact paise and source safeguards remain.
- Local full suite: 1,163 Node tests passed; syntax/build passed. Extended the bundled real-Chrome relative-group rehearsal with the three language styles for this instruction, retaining ratio edits and one explicit save. No new migration, dependency, model or quota change. The owner explicitly requested immediate hotfix release after review/checks. Physical microphone/provider accuracy remains separate from the controlled browser fixtures.

### 13 December — hotfix: named group followed by add-members instruction

- Reproduced “create a new group called … add … and me on it” selecting the adjective “new” as the name and losing the member list. Explicit named/called labels now precede generic adjective parsing; add/invite clauses and trailing membership phrases are parsed separately. Missing labels remain unset. Group-only commands prepare zero expenses and retain exact account confirmation.
- Full local suite: 1,168 Node tests, syntax/build and whitespace checks passed. The bundled phone/desktop browser rehearsal includes group-only creation with exact account approval, one group write and no financial entry. Previous multilingual edited split regressions remain in the same rehearsal. No migration, model, quota or dependency change; this follows the owner-authorized urgent hotfix release.

### 13 December — payer and unnamed ratio in an existing group

An expense stated as “done by me” now keeps the signed-in payer and a clean purpose. The shared review retains a spoken ratio without assigned names and asks who gets each part. It rejects duplicate selections, uses the current group roster, and previews exact paise before confirmation. A group-wide ratio still requires assignment because the roster has no spoken order. Explicitly named ratios retain their spoken order, and conflicting methods still require clarification.

Reproduced the existing-group regression in Chrome. The 1,175-test suite and targeted browser rehearsals cover known fields, blank allocation choices, provisional participants, corrections, and single-save behavior with fictional data.
