# Shared groups and username invitations — verification

12 December 2026. First membership-only step; production migration and release are separate.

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
psql "$PERSONAL_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261210120000_profiles.sql -f supabase/migrations/20261211192312_shared_personal_groups.sql
npm run test:groups:db
```

The real production service secret is never needed for these tests. Do not point test setup at production; roles and migrations are deliberately installed into a fresh fixture database.

## Browser observations

A temporary local harness used the actual shared screen modules, HTML and CSS, with explicitly fictional accounts and a simulated fetch response. Chrome desktop successfully completed create → exact lookup → member chip → Good to go → switch fictional account → invitation review → accept → group shows two joined members. The 390×844 phone viewport showed the Hindi group review with a selected account, a visible Good to go action, 374px dialog width and no horizontal document overflow. Hinglish words produced the same review and cancellation left the saved fixture group unchanged. Browser console had no errors. The viewport override was reset.

The unmodified normal app entry also loaded on a separate key-free local server without console errors. Sign in showed the unconfigured-preview explanation and did not open an unsigned workspace.

These browser observations test UI rendering/handoff with controlled words and API fixtures. They do **not** verify real microphone recognition, Clerk login, Supabase production writes or physical phone behavior for this new feature.

## Release checks still required

1. Owner-authorized migration in the dedicated Mumbai Supabase project; use the reviewed owner SQL and rolled-back checks. No production schema was changed during this PR.
2. Deploy the reviewed commit and verify `/api/personal-groups` with real Clerk sessions on the canonical production hostname. Preview/local domains need appropriate development keys; never copy live secrets into browser code or weaken origin validation.
3. Two consenting real accounts and two devices: exact username invite, pending denial, acceptance and group availability after reload. Verify stranger and revoked-invite rejection. Check an account switch and offline retry.
4. Actual English, Hindi and Hinglish microphone examples on desktop Chrome and iPhone Safari/Android where available. The existing recorder/consent/tap-to-stop is reused; only handoff into the new review changed. A model/microphone result never saves or sends an invitation alone.
5. Shared expenses, pending-person expense drafts, legacy migration, settlements and recipient QR belong to later PRs. Compound expense/payment words are preserved and blocked in this membership-only review, not partially saved.
