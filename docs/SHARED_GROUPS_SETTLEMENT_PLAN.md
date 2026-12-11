# Shared groups, username membership, voice and settlement

Status: phased implementation plan, 12 December 2026. The first PR implements account groups and username invitation review, including voice. Shared expenses, legacy migration, settlement and recipient QR follow separately. Production migration/release needs the owner’s go-ahead.

Owner decisions: members join by invitation acceptance, not automatic enrolment. Every active group member may invite an existing @username into a group they belong to. Voice entry must support this, and the debtor must have a settlement action with an optional recipient payment QR.

## 1. Account and group identity

- Reuse Clerk authentication and the existing Supabase profile UUID as account identity. Username is the public lookup/display value; links always store profile UUIDs. A username change must not break memberships, historical attribution or payments.
- Exact @username lookup returns only the profile ID, public username and display name. No public account list, email, phone or UPI disclosure. Bound and rate-limit lookup; do not globally fuzzy-match spoken names.
- Any active member can invite an existing account to their own group. Nobody can modify an unrelated group. The inviter reviews the exact account before sending.
- The recipient sees an in-app invitation with group name, inviter and member list; Accept or Decline. Pending invitees have no group record access and no accepted balance. No automatic email or third-party messages.
- Group creator is owner; active members can invite and add expenses. Owner manages removal/archive; members can decline/leave. Historical member IDs remain after removal; leaving does not erase recorded expenses or settlements. Outstanding balances remain accessible to affected former members in a limited, read-only history/settlement view. Define these permissions explicitly before shipping.
- A display-name guest is distinct from an account. Never link a guest to an account solely because names match. Existing device-local samples and ledgers stay private until an explicit migration and identity mapping review.

## 2. Shared data structures

New Personal tables are separate from existing Business tables and anonymous guest backups. All money is integer paise in INR.

| Record | Core fields | Rules |
| --- | --- | --- |
| Existing profiles | id, unique handle, display_name | Clerk maps to stable profile UUID on the server. Never accept an acting profile ID from the client. |
| personal_groups | id, name, owner_profile_id, currency, version, archived_at, created_at | Account-owned, shared source of truth in Mumbai Supabase. |
| personal_group_members | id, group_id, profile_id nullable, display_name, status, joined_at, left_at | Stable member ID. Unique account membership per group. States active/left/removed; name-only guests explicitly unlinked. |
| personal_group_invites | id, group_id, invited_profile_id, invited_by, status, expires_at, request_id | Pending/accepted/declined/revoked/expired; one pending invite per group/account. Acceptance rechecks current invite and group status. |
| personal_expenses | id, group_id, payer_member_id, amount_paise, description, date_ist, created_by_profile_id, updated_by_profile_id, version, request_id | Only saved after editable review and Good to go. Keep author separate from payer. |
| personal_expense_shares | expense_id, member_id, amount_paise, split metadata | Preserve deterministic split engine and exact total. Final shared entries reference eligible members of that group. |
| personal_settlements | id, group_id, from_member_id, to_member_id, amount_paise, method, status, version, request_id, reported_by_profile_id, confirmed_by_profile_id, timestamps | Proposed states: pending/confirmed/rejected/cancelled/reversed. Only confirmed payments affect balances. No card/bank credentials. |
| personal_group_events | id, group_id, actor_profile_id, entity_id, type, server_time, request_id | Audit membership, expense and settlement changes. Append events; corrections and reversals remain visible. |

Account-scoped drafts may hold prepared expenses while invitations are pending. They are not ledger entries and never affect balances. Do not put transcripts, plaintext UPI IDs or QR payloads into shared group events.

## 3. API, permissions and synchronization

Use small server endpoints for exact username lookup, group CRUD/read, invitations, invitation response, expense batch commits, balances, settlement proposal/response and a narrowly scoped payment intent. Names are illustrative; reuse repository conventions.

- Every request verifies Clerk, resolves the actor profile, and checks group/recipient rights on the server. UUID knowledge is not authorization.
- Enable RLS and revoke direct client writes. The existing service credential stays server-only; every privileged operation must perform explicit actor/membership checks. A service role does not enforce those checks automatically.
- Group edits, batch expenses, invitation acceptance and confirmed settlements use transactional RPCs, unique request IDs and expected versions. A duplicate retry returns the original result. Failed batches write no partial expenses or memberships.
- For private tables accessed through the server, poll versioned group reads while visible. Do not subscribe browsers to a broad public Realtime stream. Add private authenticated channels only after Clerk-to-Supabase authorization is designed and tested.
- Account membership makes accepted groups available across devices using the same signed-in account. Never merge different browser guest stores automatically.
- Initial shared writes require connectivity. Preserve unsaved drafts during network failure and revalidate the latest version before retry; do not silently overwrite another device.

## 4. Simple member experience

Create group: Group name, member search, selected member chips, one Create group action. Include the signed-in creator automatically. Existing accounts show @username and display name; use Invite for others. No comma/newline formatting requirement.

Group: show accepted members and a separate compact Invited section. Incoming invitations appear in Groups. A failed/unknown username remains editable and never becomes a silently guessed account.

Pending membership cannot be used as confirmed debt. If a voice command creates a group and expenses for invitees, show which invitations will be sent and keep the affected expenses as drafts. Once everyone needed accepts, present the prepared expense review against current membership; Good to go saves it. Do not claim the expense was saved while awaiting acceptance. Existing guest-only local entries keep their historical behavior until explicit migration.

## 5. Voice identity and commands

Retain English/Hindi/Hinglish transcription, server interpretation, deterministic checks, editable Review and Good to go. The LLM proposes structure only; it cannot authorize, invite, settle or save by itself.

Examples:

- “Create Goa Trip and invite @piyush_07 and @shivam_11.”
- “Goa group mein Piyush ko add karo.”
- “Goa में शिवम को जोड़ो।”
- “Piyush paid ₹900 for dinner, split equally between Piyush, Shivam and me.”
- “How much do I owe Shivam in Goa?”
- “Goa mein Shivam ko ₹300 settle karna hai.”
- “I paid Shivam ₹300 by UPI.”

Rules:

1. “I/me/maine/मैंने” is the authenticated account’s linked group member, not a freely selected persona. Saying another payer does not change the speaker or author.
2. Resolve an explicit handle exactly. Within a group, a unique member name/approved alias may resolve to its member ID. Spoken underscores/digits and sound-alike names require a candidate selection whenever uncertain. Show @username in review.
3. To invite by first name, ask for the exact username if it cannot be resolved from an explicitly selected account. Never invent a handle or search all users by approximate name.
4. Unknown/duplicate names get one focused clarification while retaining all other captured fields. Pending/removed members are identified explicitly; never silently substitute an active person.
5. Distinguish intent: “settle/pay” prepares a payment review; “I paid” proposes a reported settlement; “received” can confirm the creditor’s matching pending claim. Generic yes/haan never authorizes money or a ledger write.
6. Payment recipients and UPI details come only from validated linked account records. Never use a transcript-supplied UPI address as an automatic payment destination.
7. Retain the current tap-to-start/tap-to-stop microphone behavior; ignore late callbacks after close, account/group change or retry. No automatic read-aloud. Preserve editable names, totals, participants and settlement details.
8. Multiple expense commands retain independent participants. A settlement command is a separate review operation in the first release; do not quietly combine a repayment with new expenses.

## 6. Settlement experience and mathematics

Group balances show “You owe @shivam_11 ₹300” with Settle only for the authenticated debtor. A creditor may Request settlement; it never spends or records payment on the debtor’s behalf. Name-only legacy members do not gain account settlement rights by name matching.

Settle opens a compact review: payer, recipient, group, outstanding amount, editable partial/full payment, method, optional QR and payment-app action. Debtor chooses “I’ve paid”; the record becomes pending and the creditor sees Confirm received or Not received. Pending claims have no balance effect. Confirmation is a separate authenticated action; the server verifies the creditor, amount and expected version in a transaction. Reject or cancel leaves balances unchanged. Record a reversal instead of deleting a confirmed settlement. V1 does not pretend to confirm payments for an unlinked guest; migrate/link the member explicitly first.

Opening a QR, launching a UPI app, returning to Voice Split, uploading a screenshot or supplying a UTR is not independent proof of payment. The first release is manually reported and recipient-confirmed. Automated payment verification would require a separate provider integration.

For each member:

`net = expense payments − expense shares + confirmed settlements sent − confirmed settlements received`

Positive net means the member should receive money. Negative net means they owe money. For a confirmed ₹300 payment from A to B, A’s net increases by ₹300 and B’s decreases by ₹300; the group sum remains zero. Pending/rejected/cancelled records contribute zero. Use safe integer paise and the existing deterministic remainder allocation.

Allow partial settlement; reject zero, negative or over-precise amounts, self-payment, cross-group participants, duplicate confirmations and overpayment against the selected current settlement plan. Recheck balances and plan/version before confirmation; a changed balance requires renewed review. Do not silently shrink the paid amount. Reversal is limited to the original confirmed amount and must be visibly recorded.

Simplification is a view/proposed transfer plan from current net balances. It never rewrites original expenses or fabricates a payment. Settling a suggested pair updates the same confirmed-settlement ledger, then recalculates the plan. V1 settlement amounts are limited to current suggested transfers; arbitrary gifts/advance payments are outside scope.

## 7. Optional recipient QR

- Keep the current owner QR feature. Add an explicit profile preference: allow accepted group members to view my payment details for settlement; default off. Saving a UPI ID alone does not turn this sharing on.
- Show recipient QR only after a deliberate tap by an eligible debtor, for an authorized current settlement. Server checks both accounts, membership/history rights, sharing preference, saved UPI and the latest amount. It returns the minimum payment-intent data, with no-store caching, not a public profile directory.
- Show the recipient’s @username, display name, amount and UPI address for the payer to check in their UPI app. Format validation does not prove UPI ownership. No supplied name is represented as bank-verified.
- Generate QR locally, and clear its data on close, sign-out, page hiding, account/recipient/amount changes or stale response. Existing owner-only UPI endpoints must not simply accept an arbitrary profile ID.
- Offer Open UPI app and, where supported and verified, Google Pay. Desktop prioritizes QR; phone prioritizes the app handoff. Verify actual iPhone Safari and Android behavior; do not promise an installed app will open everywhere.
- If absent, unreadable or sharing is off, show “Payment QR unavailable” and retain manual/external settlement reporting. No need to disclose why the recipient withheld details. Never let another member set or replace the recipient’s UPI ID.

## 8. Delivery order and acceptance

1. Shared identity and groups: account-owned backend, permissions, exact username lookup, member chips, invitations/acceptance, shared group reads and explicit local migration. Verify two accounts and two devices; reject unrelated and pending accounts.
2. Shared expenses and voice: reuse split engine, account-linked members, author/payer separation, per-command resolution and editable review. Verify all three language styles, exact handles, spoken digits, duplicate names, pending invites and multiple independent splits.
3. Settlement ledger: exact mathematics, partial/full proposals, debtor reporting, creditor confirmation, rejection/cancellation/reversal, audit history and simplification. Verify double taps, concurrent edits, stale plans, offline retry and zero-sum invariants.
4. Settlement QR and polish: recipient opt-in, narrow authorization, QR/app handoff, cleanup, absent UPI handling and responsive phone/desktop flows. Verify no exposure to strangers, pending members or the LLM.

Each step gets its own reviewed PR and updates to the codebase map/build log. Run Node tests, syntax/build checks, Docker CI and permission tests. Actual English/Hindi/Hinglish microphone checks and payment-app handoffs are reported separately from controlled substitutes. Publish only after the relevant production migrations/configuration are reviewed and authorized. No schema, quota, payment-provider or production changes are authorized merely by this planning document.
