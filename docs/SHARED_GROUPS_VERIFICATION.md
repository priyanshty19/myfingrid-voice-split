# Shared groups and username invitations — verification

## Finale release evidence · 12 December 2026

Shared expenses and recipient-confirmed settlement are live on [Voice Split](https://voicesplit.myfingrid.com/). Both migrations were applied to the Mumbai database. GitHub ran the database and Docker checks for the [expense release](https://github.com/priyanshty19/myfingrid-voice-split/actions/runs/48948639411) and the [settlement release](https://github.com/priyanshty19/myfingrid-voice-split/actions/runs/48948856450).

| Check | Observed result |
| --- | --- |
| Invitation | A signed-in desktop account invited an exact username. The iPhone account accepted. Both showed two joined members after reload. |
| Editable live batch | Typed words produced two expense rows in the shared practice group. Switching the ₹500 repair between two participants showed ₹250 each. Switching it back showed one ₹500 share. |
| Confirm and reload | One confirmation saved the ₹900 dinner and ₹500 repair. The desktop still showed both entries and a ₹50 debt after a fresh page load. |
| Payment report | The debtor reported ₹50 in the practice group. The report became pending and the ₹50 debt remained visible. |
| Three-member example | Isolated PostgreSQL verified +₹600, −₹50 and −₹550. After the recipient confirmed ₹50, the nets were +₹550, ₹0 and −₹550. |
| Retry | Two overlapping database connections submitting the same batch wrote it once. A controlled UI check lost the reply, reopened the review and retried the exact same request. |
| Voice | Controlled English, Hindi and Hinglish words reached the correct two-bill review. The live desktop batch used the typing alternative. Physical microphone and first-time timing results are recorded separately when observed. |

The practice group used two consenting accounts. The three-member fixture uses fictional test identities. No funds were transferred.

## Original invitation rollout

## Implemented story

Signed-in, onboarded account → group/create or captured/typed command → exact @username lookup → editable group/invitation review → Good to go → Clerk-verifying API → transactional Postgres RPC → group/invitation list. The invitee explicitly accepts before membership or group access. Every voiced username stays in review until resolved or explicitly removed, including when one lookup fails; a late result cannot restore a removed person. Active members can invite; inviter/owner can revoke. Membership keys are profile UUIDs, not mutable usernames. No expenses or UPI fields are stored in these group records.

## Automated checks

- `npm test`: full suite, including shared rules/voice/client, strict Clerk-bound endpoint, DOM-controlled review and account-switch tests.
- `npm run check`, `npm run build`: all JavaScript syntax and static asset build, including existing secret-output scanning.
- `npm run owner-sql`: generated owner migration/check files stay synchronized; unit tests enforce placement and byte parity.
- Isolated local Postgres 17: installed the existing profile migration and `20261211192312_shared_personal_groups.sql` into a fresh local-only database, then ran `npm run test:groups:db`.
- Real SQL checks cover exact lookup shape, pending/incoming visibility, active-member invite permission, stranger rejection, accept/decline, repeat request receipts, conflicting request bodies, stale versions, revoked/expired invitations, handle changes, capacity including pending seats, atomic failed creation, lookup limits, and revoked anon/authenticated table/RPC access. The SQL lifecycle fixture rolls back.
- Separate overlapping Postgres transactions confirm a duplicate create request yields one group, one owner membership and one set of events. The script cleans only its fictional fixture in an isolated loopback database and refuses remote hosts.
- GitHub CI adds a dedicated Postgres 17 job for these real SQL checks, alongside the existing Node 22 and credential-free Docker Compose checks.

To reproduce in a fresh **isolated** local Postgres database (the roles may already exist in a shared local server):

```sh
export PERSONAL_TEST_DATABASE_URL='postgresql://YOUR_LOCAL_USER@127.0.0.1:55439/YOUR_ISOLATED_TEST_DATABASE'
psql "$PERSONAL_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c 'create role anon; create role authenticated; create role service_role bypassrls;'
psql "$PERSONAL_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261210120000_profiles.sql -f supabase/migrations/20261210130000_profile_upi.sql -f supabase/migrations/20261211192312_shared_personal_groups.sql -f supabase/migrations/20261212073021_shared_expense_ledger.sql -f supabase/migrations/20261212073728_shared_settlements.sql
npm run test:groups:db
```

The real production service secret is never needed for these tests. Do not point test setup at production; roles and migrations are deliberately installed into a fresh fixture database.

## Browser observations

A temporary local harness used the actual shared screen modules, HTML and CSS, with explicitly fictional accounts and a simulated fetch response. Chrome desktop successfully completed create → exact lookup → member chip → Good to go → switch fictional account → invitation review → accept → group shows two joined members. The 390×844 phone viewport showed the Hindi group review with a selected account, a visible Good to go action, 374px dialog width and no horizontal document overflow. Hinglish words produced the same review and cancellation left the saved fixture group unchanged. Browser console had no errors. The viewport override was reset.

The unmodified normal app entry also loaded on a separate key-free local server without console errors. Sign in showed the unconfigured-preview explanation and did not open an unsigned workspace.

These browser observations test UI rendering/handoff with controlled words and API fixtures. They do **not** verify real microphone recognition, Clerk login, Supabase production writes or physical phone behavior for this new feature.

## Original membership release checklist (historical)

1. Owner-authorized migration in the dedicated Mumbai Supabase project; use the reviewed owner SQL and rolled-back checks. No production schema was changed during this PR.
2. Deploy the reviewed commit and verify `/api/personal-groups` with real Clerk sessions on the canonical production hostname. Preview/local domains need appropriate development keys; never copy live secrets into browser code or weaken origin validation.
3. Two consenting real accounts and two devices: exact username invite, pending denial, acceptance and group availability after reload. Verify stranger and revoked-invite rejection. Check an account switch and offline retry.
4. Actual English, Hindi and Hinglish microphone examples on desktop Chrome and iPhone Safari/Android where available. The existing recorder/consent/tap-to-stop is reused; only handoff into the new review changed. A model/microphone result never saves or sends an invitation alone.
5. Shared expenses, pending-person expense drafts, legacy migration, settlements and recipient QR belong to later PRs. Compound expense/payment words are preserved and blocked in this membership-only review, not partially saved.
