# Hosting and Docker startup

Phase 6 supersedes the Phase 5 prepare-only boundary: the owner authorized a live Vercel deployment with automatic GitHub synchronization, Mumbai regional settings and private guest Supabase backup. The public GitHub repository is the source the judges can run independently.

## Judges: Docker Compose

Requirements: Git and Docker with Compose. From a clean checkout:

```sh
git clone https://github.com/priyanshty19/myfingrid-voice-split.git
cd myfingrid-voice-split
docker compose up --build
```

Open `http://localhost:8080`. The main screen and complete typed flow require no secret keys, account or environment file. Browser speech uses supported browser services, not an application API key. Unsupported speech retains typing/manual entry.

`docker-compose.yml` builds the root `Dockerfile` and publishes the app on the host’s loopback port 8080. Node runs as a non-root user with a read-only container filesystem, no extra capabilities and no-new-privileges. Confirmed expenses stay in the visitor’s browser storage, not a container volume. `/health` returns `{"ok":true}`. Stop from another terminal with `docker compose down`.

[GitHub Actions](https://github.com/priyanshty19/myfingrid-voice-split/actions) runs syntax checks, all tests, static build and actual Docker Compose startup without secrets. Docker is not installed on the development machine; local checks must not be described as local Docker execution.

Compose’s localhost address is for local evaluation. For microphone use from another device, use an HTTPS hosting URL; browsers normally block microphone access on plain HTTP network addresses. Do not expose a development server as a production host.

## Optional public demo: Vercel

Vercel serves the interface as static HTML/CSS/JavaScript and the optional `/api/interpret` Groq endpoint as a Node Function. No framework migration or secret key is needed for the main screen. The configured production build additionally uses private Supabase guest backup in Mumbai; an unconfigured build stays local. It publishes the same `public/` assets copied by the build, rather than starting this repository’s Docker Compose stack.

Prepared settings in `vercel.json`:

| Setting | Value |
| --- | --- |
| Repository | `priyanshty19/myfingrid-voice-split` |
| Framework preset | Other (`framework: null`) |
| Root directory | Repository root |
| Build command | `npm run check && npm test && npm run build` |
| Output directory | `dist` |
| App secrets | None |
| Optional cloud settings | Public `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (production) |
| Vercel function region | `bom1` (Mumbai) |
| Supabase primary region | `ap-south-1` (Mumbai) |

The connected Vercel project is `myfingrid-voice-split` in the owner’s `priyansht1999-3115s-projects` team. `main` is the production branch; other branches build previews automatically. Vercel runs syntax/tests before building, and GitHub CI separately starts Docker. Verify the exact deployed commit in the Phase 6 report. Preserve the Docker files in GitHub: the hosting URL supplements, rather than replaces, the required reproducible repository setup.

Vercel’s static output contains the web app, not `server.mjs`; `/health` belongs to the local/Docker Node server and is not a Vercel endpoint. Local `.vercel` metadata and environment files are ignored and must stay out of Git/Docker/upload contexts. No token belongs in this public repository.

Official configuration reference: [Vercel project configuration](https://vercel.com/docs/project-configuration/vercel-json).

## Before publishing a demo

- Run `npm run check`, `npm test`, `npm run build` and wait for Docker CI on the exact commit.
- Check the hosted main screen and brand assets without authentication/application secrets.
- Add a fictional expense, clarify Rahul, check identities/shares, explicitly confirm, reload, correct and cancel. Test phone/desktop navigation and storage failure recovery.
- Verify microphone/privacy permission and actual English/Hindi/Hinglish transcription/readback on the target Chrome/Android devices. Controlled substitutes are not speech accuracy evidence.
- Record commit, deployment URL, access mode and checks actually run. Publish/promote only within the owner’s explicit hosting scope.

The demo remains fictional and local-first, with optional private guest backup. Each URL/origin has separate storage, so localhost data does not appear on Vercel. Member selection is not authentication; accounts/invitations/shared records remain future work. Hosting does not copy any local browser ledger to a server.

## Cloud configuration and residency scope

Supabase project `jedpanaruusromvzvuzv` is dedicated to Voice Split in Mumbai; the separate private myFinGrid project is untouched. Anonymous sign-ins are enabled. Tracked SQL migrations create one private snapshot per Auth user, owner-scoped RLS and an invoker-only optimistic-save function. The browser uses its own anonymous JWT and public publishable key; no privileged key is used by the app.

Production Vercel build settings contain the public project URL and publishable key. Previews remain a key-free/local mode unless the owner explicitly configures those same public settings there. The build emits public cloud-config.js and a bundled SDK; Docker has no cloud credentials and still opens the full local main flow with one Compose command.

`regions: ["bom1"]` selects Mumbai for Vercel functions (the optional interpretation endpoint uses this region). It does not constrain Vercel’s global static CDN or external browser speech services to India. Supabase primary ledger storage is Mumbai; this setup is not a claim that every CDN, control-plane, build, browser speech or network operation stays inside India.

For a local configured build, run npm ci, set the two public settings, run npm run build and start with `SERVE_DIST=1 PORT=8081 npm start`. This serves dist with the same client configuration as production. Keep public/cloud-config.js empty in source for a key-free checkout. Default `npm start` serves public and stays local.

## Optional Groq key

Set `GROQ_API_KEY` in Vercel project Settings → Environment Variables → Production, then redeploy. Keep it server-only, with no public prefix. Local development loads the ignored `.env.local`; Compose can forward it with `docker compose --env-file .env.local up --build`. The image does not bake in any key. See [GROQ_SETUP.md](GROQ_SETUP.md) for guest authentication, durable usage limits, Free-plan limits and external data processing. Without the key, GET `/api/interpret` reports `enabled: false` and the ledger/rule parser/manual form still work. The same key and guest allowance turn on bill scanning (`/api/receipt`, Groq vision model `qwen/qwen3.8-27b`, 30-second function limit, one AI use per scan); without them GET `/api/receipt` reports `enabled: false` and the Scan buttons stay hidden. Check that Groq still offers that model before an event: a retired model makes every scan fail with "The bill reader is unavailable", and typing still works.

## Server khata (Phase 9)

The Business khata can live in the dedicated Mumbai project so a phone that scans a pay-link QR settles the laptop's khata live ([KHATA.md](KHATA.md#server-khata-and-paying-from-a-phone-phase-9)). It stays off until the owner does the steps below; Docker and local runs need none of it.

Server settings (Vercel → Settings → Environment Variables → Production; never with a public prefix, never in `public/` or the build):

| Setting | Value | Used by |
| --- | --- | --- |
| `SUPABASE_URL` | `https://jedpanaruusromvzvuzv.supabase.co` (already set for cloud backup) | Build and both handlers; any other project URL is refused |
| `SUPABASE_SERVICE_ROLE_KEY` | The project's service-role or secret key | Only `/api/webhooks/mock` and `/api/demo` (plan decision 7) |
| `MOCK_WEBHOOK_SECRET` | A new random value, 32+ characters | Signs and checks mock payment events |
| `DEMO_MODE` | `1` | Turns on `/api/demo` (checkout, mock-pay); any other value returns 404 |

Order, each step only with the owner's explicit go-ahead:

1. Apply the pending migrations to project `jedpanaruusromvzvuzv` in filename order: `20261209120000_guest_ledger_schema_3.sql` (Phase 2, if not yet applied), `20261209140000_khata_server.sql` `20261209180000_khata_link_claims.sql` (one pay link per khata; it must come after the khata migration) and `20261210090000_guest_ledger_history.sql` (Personal change history can only grow in the cloud copy; check with `supabase/tests/guest_ledger_history.sql`).
2. Run `supabase/tests/khata_rls.sql` in the SQL editor. It must finish without an error; it rolls everything back.
3. Set the four settings above for Production, then deploy (merge to `main`).
4. Check on the deployment: open the Khata once on the laptop (it uploads the demo shop), create a pay link, scan its QR with a phone and tap Pay; the laptop should settle without a reload.

`npm run build` fails if the value of any server secret it knows (`SUPABASE_SERVICE_ROLE_KEY`, `MOCK_WEBHOOK_SECRET`, `GROQ_API_KEY`, `CRON_SECRET`, `CLERK_SECRET_KEY`, `UPI_ENCRYPTION_KEY`) or anything shaped like a Supabase or Clerk secret key (`sb_secret_…`, `sk_test_…`, `sk_live_…`) appears in `dist/`. The page security policy allows `wss://jedpanaruusromvzvuzv.supabase.co` for Realtime. Both functions run in `bom1` with a 15-second limit.

## Required workspace sign-in (Clerk)

Clerk is the only sign-up, sign-in and session provider. The public landing page starts without keys, but the workspace requires sign-in. Without these settings, Sign in explains that the preview is unconfigured and links to the live app; it never unlocks unsigned workspace use. The build prints `sign-in off, CLERK_PUBLISHABLE_KEY not set`.

| Setting | Value | Used by |
| --- | --- | --- |
| `CLERK_PUBLISHABLE_KEY` | The instance's publishable key (`pk_test_…` or `pk_live_…`) | The build (written to `auth-config.js` for the browser) and `/api/profile` (to know the instance) |
| `CLERK_SECRET_KEY` | The instance's secret key (`sk_…`) | Server only: `/api/profile` fetches Clerk's signing keys with it. Never in the browser, the build, logs or Git |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | As for the server khata | `/api/profile`, `/api/upi` and `/api/khata` read and write profiles and shops after checking the Clerk session |
| `SUPABASE_PUBLISHABLE_KEY` | As for the guest backup | `/api/khata` checks this device's guest session with Supabase Auth before moving its khata onto an account |
| `UPI_ENCRYPTION_KEY` | 32 random bytes as base64, e.g. from `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`. Keep a copy somewhere safe: losing it makes saved UPI IDs unreadable | Server only: `/api/upi` encrypts and decrypts UPI IDs. Never in the browser, the build, logs or Git |

Order, each step only with the owner's explicit go-ahead:

1. In the Clerk dashboard:
   - Email address is the identifier.
   - Email verification code is turned on for sign-up and sign-in, with no password required.
   - Add the site's origins (the Vercel domain and `http://localhost:8080` for development).
2. Apply `supabase/migrations/20261210120000_profiles.sql`, then `20261210130000_profile_upi.sql`, then `20261210150000_merchant_accounts.sql` (after the server khata migrations), then `20261210170000_merchant_staff.sql`. Run `supabase/tests/profiles.sql`, `supabase/tests/profile_upi.sql`, `supabase/tests/merchant_accounts.sql` and `supabase/tests/merchant_staff.sql`; each must finish without an error, and each rolls back.
   Or use the paste-ready files in `supabase/owner-steps/`, in the SQL Editor, in order:
   - `0-catch-up-migrations.sql` applies only the earlier migrations the project is missing and lists them. It leaves out the optional demo-day AI quota.
   - `1-apply-migrations.sql` applies whichever of the five 10 December migrations are missing, including Personal history, and lists them. It stops, changing nothing, if something earlier is missing. Run again, it answers “Nothing to do”.
   - `2-check-migrations.sql` runs `khata_rls.sql` and the five tests above.

   Each apply file is one transaction, so a failure applies nothing. `npm run owner-sql` rebuilds them from `supabase/migrations` and `supabase/tests`, and a test fails if they fall out of date.
3. Set the settings above (Preview and Production), then deploy.
4. The production Frontend API host `clerk.voicesplit.myfingrid.com` is allowed in `lib/csp.js` and the matching `vercel.json` header; a test keeps them equal. Add and verify Clerk's requested DNS records for that host in your DNS provider. A public key alone does not make the hostname resolve. Development instances (`*.clerk.accounts.dev`) are also allowed. `server.mjs` adds a production host from `CLERK_PUBLISHABLE_KEY` by itself.
5. Check on the deployment:
   - sign in with a code;
   - choose an @username;
   - try the same username from a second account and see "That username is taken";
   - sign out, and confirm the device's groups are unchanged;
   - in Business, start a shop with demo data, queue a payout by voice, wait more than 5 minutes, approve, and confirm the PIN is followed by an email code. Approving again within 5 minutes asks only for the PIN;
   - under **Team**, invite a second test account's address, sign in as that account, join as staff, and confirm that Approve, the vendor details form, GST and AutoPay are closed to it. Then remove it as the owner, and confirm its device drops the shop within half a minute.

`/api/khata` reads a signed-in account's verified email addresses from Clerk's Backend API with `CLERK_SECRET_KEY` to match staff invitations. No other setting is needed.

Without `UPI_ENCRYPTION_KEY`, sign-in still works and the UPI ID row says UPI IDs aren't set up on this site yet. `/api/profile`, `/api/upi` and `/api/khata` log only a request id, status, stage and time.

### Local sign-in and account onboarding

The signed-out workspace and mode controls are hidden from initial HTML and the workspace is inert. `public/access-gate.js` intercepts unsigned interactive actions before feature handlers; email/code controls and the skip link remain usable. Sign-in reveals modes and a mark-only header. Sign-out cancels voice/AI entry, closes feature dialogs and returns to the landing page. Workspace tours and initial guest backup wait for sign-in. This is a UI access policy: existing server token/ownership checks remain authoritative, and signing in does not convert a Personal guest snapshot into an account-shared ledger.

Vercel variables do not reach `npm run dev` on your computer. Put a matching **development-instance** `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` in ignored `.env.local`, together with the dedicated Supabase server settings above if testing profiles. Restart the dev server when changing this file. The local server serves only the validated publishable key at `/auth-config.js`; a static build is not required. Do not copy production secrets into source or paste them in chat. A production instance must use its configured production domain rather than localhost.

One email-code form handles sign-in and sign-up. Configure email verification codes for both, with no Clerk-required password/username/name: the Voice Split username is collected by the application after the code. A new or unfinished profile must choose an available username; an optional UPI ID is collected on the same onboarding screen. Returning profiles with a username resume without a second setup or UPI prompt. Closing unfinished setup leaves it available again at the next sign-in/reload. A UPI save failure keeps the input and explains that the username was saved, with retry or blank-to-skip recovery.

### Personal payment QR

Profile → **Show my payment QR** explicitly reveals the signed-in owner's encrypted UPI ID into memory. The QR is generated locally using the bundled QR library; no external QR service receives it. An optional positive INR amount is encoded exactly; otherwise the payer chooses the amount. Editing the amount invalidates the displayed QR until **Update QR**. Close, sign-out and page hiding clear the recipient and links.

**Pay with any UPI app** uses a standard `upi://pay` URI. iPhone/iPad users also get **Open Google Pay** using its documented `gpay://upi/pay` scheme; a compatible installed app is required. Desktop users scan the QR with a phone. The payer checks the actual recipient in their UPI app and authorizes payment there. Formatting does not verify ownership or bank acceptance. There is no payment confirmation/webhook or automatic settlement: opening an app or showing a QR never changes a balance. This Personal feature does not change the simulated Business payment rail.


### Groq microphone transcription

The same server-only `GROQ_API_KEY` enables `/api/transcribe` with `whisper-large-v3` (40-second Vercel function limit, 25-second provider timeout). Configure the key for Preview as well to test PR deployments. Completed microphone recordings are sent only after consent, in a bounded JSON body (2 MB raw audio, below Vercel's body limit), checked by the server, charged against the existing guest AI allowance and passed to Groq without storage. A transcription and any subsequent AI interpretation each consume a use. No quota migration is included. Key-free startup falls back to browser recognition/typing. See [voice setup and privacy](GROQ_SETUP.md#voice-transcription-11-december-2026).


### Clerk Protect and sign-in layout

The app must allow `https://*.protect.clerk.com` in script/frame sources and `https://*.protect.clerk.com:*` in connect sources. Clerk Device Intelligence uses non-default HTTPS ports; allowing only the instance host and Cloudflare Turnstile can block new sign-ups before an email code is sent. Keep `lib/csp.js` and `vercel.json` identical. No inline script/style or eval permission is added, and no Clerk protection is disabled.

A suspicious-action error is a provider refusal, not proof that the email is invalid. The missing CSP sources were confirmed in this app; other causes require checking the matching reference in Clerk Application Logs. The existing `clerk.client.signUp` custom flow is a legacy API: Clerk's newer Challenge suspicious sign-ups currently requires supported UI/hooks, so allowing Device Intelligence alone does not prove that flow can render every newer challenge. Verify the instance's protection mode and a real signup before claiming it fixed. Keep the legacy CAPTCHA container until a deliberate flow migration.

The email and code submit buttons have 16 px clearance from their input, with wrapped error text below. The keyboard focus ring remains visible.

Sources: [Clerk CSP](https://clerk.com/docs/guides/secure/best-practices/csp-headers), [custom-flow challenge requirements](https://clerk.com/docs/js-frontend/guides/development/custom-flows/authentication/bot-sign-up-protection).


### Production sign-in domain

Clerk production keys are bound to `voicesplit.myfingrid.com` and its configured subdomains, not `myfingrid-voice-split.vercel.app` or arbitrary preview/local origins. Production sign-in on an unsupported hostname now shows a link to the configured site before loading Clerk or submitting email. The main site opens separately; the app does not redirect, export, merge or move the old origin's device-local/guest ledger automatically. These origins retain separate browser storage and guest sessions.

Use development Clerk keys for previews/local email-code verification. The production host is derived from the validated publishable-key Frontend API hostname (`clerk.<site>`); no secret or additional provider allowlist bypass is involved. Raw JSON parse failures from an unavailable/misrouted provider become a readable recovery message, without falling through to create another account.

Official guidance: [Clerk on Vercel](https://clerk.com/docs/guides/development/deployment/vercel).

### Email verified but account incomplete

In Production → Users → User & authentication → Password, **Sign-up with password must be off** for the promised email-code-only signup. Email must remain required, with Verify at sign-up and email verification codes enabled. Requiring a password while offering only an email field leaves Clerk in `missing_requirements` even after a correct OTP. On 12 December 2026, the owner approved disabling the signup password requirement; the dashboard was saved and the public instance configuration confirmed `password.required=false`, `email_address.required=true`, `verify_at_sign_up=true`, and `first_factors=["email_code"]`. Optional password addition, Device Trust and other protections were not changed.

The client retains verified signup state and the completed session ID until activation succeeds. Continue retries setup/activation rather than reusing an accepted OTP. It only activates a `complete` result with a real `createdSessionId`. Other requirements remain blocking; no password, profile field or legal consent is invented. After deploying, reload the canonical production site and start a fresh code attempt if an old tab still has the previous client code. Real iPhone OTP-to-onboarding verification still needs a user-controlled email code.

### Signed in, but profiles unavailable

A successful Clerk session does not prove Supabase profile connectivity. On 12 December 2026, production `/api/profile` logs showed 502 at `find`, and the corresponding Supabase `profile_for_clerk` requests returned 401. The installed function and service-role grants were verified; a fictional function probe returned one row inside an explicitly rolled-back transaction. The server credential was re-copied as a complete secret value into Production `SUPABASE_SERVICE_ROLE_KEY`, kept Secret, and main was redeployed. Subsequent production logs confirmed authenticated profile lookup and profile save both returned 200. Supabase may render a secret prefix and remainder separately: copy the entire value, not a displayed prefix or masked preview. Never expose it in client configuration or logs.

The Profile dialog now explains a failed profile load and offers Try again without another sign-in. When the request recovers, an unfinished account gets its username and optional UPI onboarding. A stale email dialog is closed when Clerk reports sign-in. Verify the real deployed request returns success before claiming onboarding works on a device; a successful deployment and SQL function probe alone do not prove the server credential is accepted by the Data API.

### Shared Personal groups and username invitations

Apply `20261211192312_shared_personal_groups.sql` after the existing profiles migration, only with the owner’s release go-ahead. The generated `supabase/owner-steps/1-apply-migrations.sql` includes it and `2-check-migrations.sql` includes its rolled-back checks. This PR does not apply it to the live project. Existing production credentials are reused; no new client secrets or Clerk/Supabase auth settings are needed. `/api/personal-groups` runs in Mumbai and verifies Clerk before a service-only transactional RPC. An absent RPC produces a readable server-update message and does not alter private device groups.

Before public release, test two consenting real accounts: create with an exact username, observe pending access, accept on the second account, and read the accepted group from a second device signed into that account. Test a stranger and a revoked/expired invite. The first release shares group membership only; shared expenses and legacy migration are separate. Use explicit in-app confirmation, never send invitation messages externally on the user’s behalf.

The profile UUID is the stable link; usernames may change. Exact lookups return only account ID, public handle and display name, over authenticated POST requests with a durable limit of 30/minute per profile. Writes allow 20/minute, group capacity is 20 including pending invitations, active groups are capped at 100/account, and incoming pending invites at 100/account. Invitations expire after 7 days. No email, UPI, voice transcript or credential is returned in group records. Poll only while visible; do not expose these server-only tables over a broad Realtime subscription.
