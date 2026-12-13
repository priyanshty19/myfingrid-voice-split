# myFinGrid Voice Split

An independent, MIT-licensed voice expense-splitting prototype in development. It is separate from the private myFinGrid application.

**Entry flow:** visitors see a public landing page. Sign in with an email code to open the workspace; Personal/Business controls appear only afterward, alongside the logo mark and profile button. Interactive landing actions prompt sign-in. Signing out hides the workspace and cancels active entry. Existing local records are retained. Sign-in requires a configured Clerk instance; key-free local/Docker startup still serves the landing page.

For repository navigation, module ownership, API routes and storage boundaries, see the [codebase map](docs/CODEBASE_MAP.md).

**Status:** the Scaler Whispr expansion ([engineering plan](docs/ENGINEERING_PLAN.md), one pull request per phase) adds a second mode. **Personal** splits group expenses equally, by exact amounts, percentages, shares or "the rest", with tip spread in proportion. **Business** keeps a fictional shop's khata: udhaar and payments by voice, simulated pay links with auto-settlement, payouts queued by voice but approved only with an app PIN, GST records, and a simulated UPI AutoPay with daily reminders. See [Business mode](#business-mode-khata) and the [demo script](docs/DEMO_SCRIPT.md). Earlier: Phase 6 adds verified private guest cloud backup in Mumbai and GitHub-connected Vercel hosting. The phone/desktop interface retains myFinGrid branding and simple group/expense navigation. Phase 4 implements English, Hindi and Hinglish expense commands, speaker selection, browser speech input. The same editable transcript works with typing, device dictation or external Wispr Flow. No embedded Wispr API, speech model download or secret key is required to open and use the main local ledger. Optional cloud backup uses anonymous Auth and a public Supabase publishable key.

In private device groups, choose a fictional member, describe the expense, answer one clarification at a time, review identities and exact equal shares, then explicitly confirm. Selecting a member supplies conversational context and attribution. It does **not** authenticate that person or restrict access. Account-linked shared groups and username invitations now use a separate server-backed path. Accepted members can review shared expense batches, see the group’s balances and report repayments.

## Shared groups and username invitations

Create group now opens an account group review. Find an exact @username, check the matching account, add it to the selected people and choose **Good to go**. The recipient sees an in-app invitation and must accept before joining. Every active member may invite; the inviter or owner can cancel a pending invitation. Accepted groups appear under the same account on another device. Existing private/sample groups are under **On this device**, with their own private creation action; they are not automatically uploaded or linked by matching names.

The main voice button and Type instead route group/invitation commands into the same review, including “Create group Goa and invite @piyush_07”, “Naya group Goa banao aur invite @piyush_07”, and “नया ग्रुप गोवा बनाओ और @piyush_07 को जोड़ो”. Exact account handles are mandatory; unknown or ambiguous names are kept for clarification. Captured words never send an invitation by themselves. Open **Expenses and balances** to speak or type several expenses. Edit each payer, amount and participant list, then choose **Good to go** to save the batch. A verified invited account gets a provisional participant ID, so joined members can review and save its expenses before acceptance. Provisional shares and balances are labelled; accepting grants group access and adopts the same ID without rewriting entries. Payment reports, receipt confirmation and QR access require accepted members. The debtor can report a full or partial payment. Balances update after the recipient confirms receipt. The recipient may opt into showing their payment QR to eligible debtors. Group creation and financial entries have separate reviews.

Hosting requires Clerk, the profile and UPI configuration, and the migrations for [invitations](supabase/migrations/20261211192312_shared_personal_groups.sql), [shared expenses](supabase/migrations/20261212073021_shared_expense_ledger.sql) and [recipient-confirmed settlements](supabase/migrations/20261212073728_shared_settlements.sql). See [verification and rollout](docs/SHARED_GROUPS_VERIFICATION.md) and the [phased plan](docs/SHARED_GROUPS_SETTLEMENT_PLAN.md).

## Development

Use Node.js 22+. Run `npm ci` for tests/build and optional cloud SDK bundling. No environment file or secret key is required for the local main screen. From the repository directory, run `npm start` and open http://localhost:8080. Stop with Ctrl+C. The development server binds to all interfaces; use only on a trusted development network. Docker Compose publishes the same address on loopback only.

```sh
npm ci
npm start
npm test
npm run check
npm run build
docker compose up --build
```

Run `npm run check`, `npm test` and `npm run build` for syntax, domain/conversation/speech/storage/server tests and a static build. [GitHub CI](https://github.com/priyanshty19/myfingrid-voice-split/actions) runs these on Node 22 and starts the actual Docker Compose app without secrets. Docker is unavailable on the development machine; container startup is verified in CI. The repository includes the required `docker-compose.yml` and `Dockerfile`.

The Docker/local Node server exposes `/health` and serves only public web assets. `npm run build` writes a static copy to `dist/`; `npm start` serves `public/`. Local checks used Node 26. Optional `PORT` is documented in `.env.example`; no environment file is needed.

## Hosting and the required Docker file

For the judges, clone this public repo and run:

```sh
docker compose up --build
```

Then open `http://localhost:8080`. The public landing page and health endpoint start without keys, accounts or an environment file. Workspace use requires configured Clerk sign-in. The health endpoint is `http://localhost:8080/health`. Stop with `docker compose down`.

**Yes, this app can also be hosted on Vercel.** `vercel.json` selects a static site, runs `npm run build` and publishes `dist/`. Docker and Vercel use the same browser app. Vercel hosting is an additional demo URL; it does not replace the Docker setup required by the hackathon. The Node server/health endpoint are part of Docker/local startup, not the static Vercel output.

The owner subsequently authorized deployment and GitHub synchronization in Phase 6. The Vercel project is linked to this repository: pushes to `main` deploy production; other branches receive preview builds. See [hosting instructions](docs/HOSTING.md) and the [Phase 6 verification report](docs/PHASE_6_VERIFICATION.md) for the tested commit/status. Each browser/origin keeps a separate guest identity; localhost data is not automatically copied to Vercel.

## Interface

Groups, Activity and About are reachable on phone and desktop. The desktop workspace keeps its group sidebar and a two-column ledger at wide widths. Phones use the group list, one floating Add expense action and frosted bottom navigation. The myFinGrid mark/favicon keep their original asset proportions; glass surfaces have readable, opaque fallbacks.

The expense preview puts identities, shares and **Confirm and save** before voice tools. **Edit details** opens the populated description, amount, date, payer and participant fields and invalidates the old preview. Choose **Update preview** to review the recalculated shares, then **Confirm and save**. Invalid edits cannot save. **Edit words or type a command** reveals the transcript at preview; low/unknown confidence opens it automatically. The rounded page **Hold to speak** button captures on the current screen; after release and transcription, it opens the shared composer with the words. Hold through “Keep holding”, speak after “Speak now”, and release to stop. The page control stays in place during capture. The follow-up control stays in the lower-right popup footer while the form scrolls. Language and dictation-help dropdowns are removed. Read-aloud is disabled completely. No extra selection screens or financial features were added.

## Voice entry and identities

Tap **Tap to speak**, say the command, then tap again to create groups, add members, enter expenses, navigate or check balances. Expenses with a named payer and explicit participants do not require an entry identity. Commands using “I/me”, implied speaker shares (“split with”), and personal balance questions ask **Who’s adding this expense?** Select a name or say it. The selection lasts for the current page session and stays separate from the payer. “I”, “me”, “maine” and “मैंने” refer to this selected member. The historical `you` identifier is displayed as **Guest member**. Before selection, balances remain neutral. The dropdown stays available before entering an expense and locks during an active draft. Switching the person or group requires finishing or explicitly cancelling that draft.

Language follows the words automatically, without a selector. English commands use English prompts, Devanagari text uses Hindi, and Romanized Hindi uses Hinglish. Short names/numeric answers retain the current language. Hindi is written in Devanagari everywhere (owner request, 9 December 2026): spoken or typed Hindi/Hinglish appears in Devanagari with numeric amounts (for example `मैंने 150 रुपये चाय के लिए दिए`), and Hindi and Hinglish sessions get the same Devanagari questions and labels. The parser still reads the Latin form, so names keep their spelling. Conversion is editable, not a translation/spelling model. The app infers transcript presentation language with explicit script/word rules. Groq Whisper, when configured, separately detects the audio language. Browser recognition uses the current transcript language as a hint: initially `en-IN`, and `hi-IN` for Hindi/Hinglish; English and mixed-language recognition depend on the browser and may need typed correction. The rule-based parser also accepts spending on an item, covered bills, cost/bill-first sentences and common Hindi/Hinglish phrasing. “Split equally with Rahul Sharma” includes the selected speaker plus Rahul Sharma; “between”/“among” uses exactly the listed people. Without a configured Groq key, this is a bounded command parser. Optional Groq interpretation accepts freer wording; missing/ambiguous details still clarify and every save needs an editable preview and confirmation.

Browser-recognition fallback troubleshooting (without Groq configured): **Starting microphone** means capture is not yet confirmed; **Microphone connected** appears only after the browser reports audio capture. **Speech detected** and **Waiting for your words** distinguish audio from transcription. Startup without a capture event stops after 12 seconds; held recording is limited to 90 seconds (30 seconds for legacy non-held turns), and release allows at most 5 seconds for final words. If no words return, check this site’s microphone access and Siri availability, then retry or use keyboard dictation in **Your words**. Safari’s Siri dependency is documented by [WebKit](https://webkit.org/blog/11648/new-webkit-features-in-safari-14-1/). These recovery controls do not guarantee successful recognition on every iPhone.


### One Voice button

Try “Create a group called Goa trip with Priya and Rahul Sharma”, “Add Asha Rao to Goa trip”, “Open Goa trip”, or “Flatmates balances simplify karo”. Hindi and Hinglish equivalents are listed in [commands](docs/COMMANDS.md). The app asks one missing detail at a time. Group/member previews have editable names and removable chips; you can also say “rename group to Picnic”, “add Rahul Singh” or “remove Rahul Singh” before saving.

Confirm reviewed changes with **Good to go**, or the corresponding exact phrase from a fresh listening turn. Generic yes/haan never saves. Low/unknown speech confidence requires explicit transcript acceptance. A complete tentative preview combines word acceptance and saving in **Good to go**; incomplete commands use **Good to go**. Group creation plus its first expense can share one combined preview and confirmation. New members never change old expense shares. Speaker identity is needed to resolve personal pronouns or personal balance answers. Named-role expenses can save without creator attribution; payer identity never supplies it.

Membership additions upgrade the saved ledger to schema 2 on confirmation. Existing records/IDs/shares stay intact, and schema 1 remains readable. The Mumbai guest backup accepts both formats. After using schema 2, rollback requires this release or a newer reader; an older reader preserves unsupported data for recovery. Membership removal/renaming of saved people, invitations, payments and destructive voice actions are outside this release.

Browser speech still depends on the device/service. First-use permission can require an extra tap, each follow-up turn uses the same tap-to-start, tap-to-stop button, and actual iPhone Safari accuracy remains unverified. **Enter expense manually** and the editable command box remain available. Read-aloud stays disabled. Optional Groq transcript interpretation is now available; browser speech is unchanged and no paid transcription service was added.

For Priya in Flatmates, try:

> Rahul Sharma paid ₹900 for dinner. Split equally between Rahul Sharma, Rahul Singh and me.

Preview: Added by Priya; Paid by Rahul Sharma; Rahul Sharma, Rahul Singh and Priya each share ₹300. See [command examples and limitations](docs/COMMANDS.md) for Hindi, Hinglish, numbers, corrections and balances.

The page explains external speech processing beside the main **Tap to speak** control, under **Read more** and **Voice & privacy**. First-time visitors get a five-step tour of these controls (Skip, Back, Next; Escape ends it). **About & privacy → Show the quick tour again** replays it. A tap starts capture in place; a second tap stops it, then the popup shows the captured words and preview. A recording that ends by itself (the 90-second limit, an error) opens the popup at once, with no extra tap. A quick double-click does not stop a recording as it starts. The popup microphone works the same way for follow-up turns. A first-use permission prompt may need one more tap. Each turn requests final words when stopped, with a 90-second limit and a 5-second final-result deadline. Partial words are displayed while recording and are interpreted only after it stops or a bounded interruption; uncertain or interim-only words require acceptance. **Cancel entry** discards the draft. Keyboard Space/Enter and screen readers activate the same toggle. Low or unavailable confidence requires checking the editable transcript and choosing **Good to go**, or its distinct spoken equivalent in a new turn. **Enter details manually** uses the same validation, preview and save path.

Save only from a complete preview, using **Confirm and save** or a fresh turn saying exactly `confirm expense`, `खर्च सेव करो` or `kharcha save karo`. Generic yes/haan never saves. A microphone result containing an expense cannot save it. Select an expense to correct it through a new preview. New entries record the selected member as creator; corrections preserve that creator and record the correcting member. Historical entries without attribution show **Added by not recorded**.

Balance questions use validated saved entries only, excluding drafts. Participants and equal-split intent are required; omitted participants never mean everyone. Dates default to today in IST; other/ambiguous dates require an explicit YYYY-MM-DD or the manual date field.

## Change history

Every confirmed Personal change adds a block that is hash-linked to the one before and signed with a key kept in this browser (it can’t be exported). **About & privacy → Change history** shows whether the history verifies, and spots data changed outside the app. It is tamper-evident history, not a cryptocurrency or public blockchain, and needs no login. A reset keeps the history. The cloud backup accepts history that grows, never a rewrite. History before the first block isn’t covered, and an edit keeps only a fingerprint of the old version.

## Split a bill by items

In a group, tap **Split a bill by items** to share a restaurant bill line by line. Mark who was at the meal, who had drinks (🍷) and who is veg (🥗), then add each line as printed. Drinks go to the people drinking, non-veg dishes to non-veg eaters, and everything else to everyone; tap any line to pick people yourself. A drink nobody is marked for asks *Who had this?* Taxes follow what they apply to: VAT on drinks, GST on food, service charge on everything, each shared by what people had (change any of these). Enter the printed total and the review shows whether the shares match it to the paisa; if not, fix a line or accept the difference as a round-off or discount. **Check the split** opens the usual preview, and **Good to go** saves it as an exact split with the bill's lines kept in the expense details.

You can also say or type who had what in the review, for example *Alcohol sirf main aur Asha piyenge, baaki sab mein equal*, *Priya veg hai*, *Kabir doesn’t drink*, *Rahul Singh nahi aaya* or *Prawn curry sirf Asha ne khaya*. If a name isn’t in the group or matches two people, it asks instead of guessing, and nothing changes until you check the split and tap **Good to go**. With **Remember drinks and veg settings** ticked, the group’s next bill starts from these settings; they are saved only on this device, with the bill.

Where the optional Groq key is set, **Scan a bill** reads a photo of the bill into those lines (taking a photo or choosing one). The photo is shrunk on your device, sent to Groq once to be read, and not kept anywhere; one scan counts as one use of the AI allowance. Check every line against the bill: lines whose quantity × price doesn't match are marked *Check amount*, and **Edit** puts any line back in the form to fix it. A PDF bill works too: only its first page is turned into a picture on your device and sent the same way (the PDF itself never leaves your device), so add lines from any other pages yourself.

## Recurring expenses

Each group has **Recurring expenses** for things like rent, Wi-Fi or a weekly dinner. A template keeps the name, how often (weekly or monthly), the start date, who shares it and how (equally, or saved percentages or shares); it never stores an amount or who paid. On each due date the group shows one draft marked *Awaiting payment details*. It changes no balance until you say who paid and how much (“Shivam paid ₹1,200 for Wi-Fi”, or tap **Add who paid**) and confirm the usual preview. You can skip one date, pause and resume (missed dates don’t pile up), or edit a template; edits apply from today on and saved expenses keep their split.

## Sign-in and onboarding

The landing page is public; workspace actions require a Clerk session. **Sign in** (top right) sends a 6-digit code to your email for either sign-in or sign-up. New or unfinished profiles choose a required **@username** and may add an optional UPI ID on the same setup screen. The username identifies you in Voice Split, separate from your sign-in email, Splitwise or UPI ID, and shows beside the member you are adding as. Signing out hides the workspace and preserves saved local records.

You can also add an optional **UPI ID** (like `username@okaxis`) so people can pay you back in their own UPI app. You can skip it, or add, change, show or remove it later in your profile. It is stored encrypted and shown masked. Voice Split doesn't check that it's yours, never sends or requests money with it, and never marks anything as paid.

## Speech privacy and device limitations

Browser recognition may send audio to an external service and may need internet access. The app does not record or store audio. Typed transcripts and unsaved drafts stay in page memory; confirmed descriptions and identities stay in this browser’s local storage. Microphone permission normally requires HTTPS or localhost. Unsupported browsers and denied permissions retain typing/manual entry.

Wispr Flow is optional external dictation into the same text box. Select Hinglish explicitly in Wispr for Romanized Hindi. This app does not call a Wispr API or supply an API key. The app does not synthesize or read responses aloud; prompts and previews remain on screen.

Automated speech doubles verify lifecycle/error handling, not recognition accuracy. Desktop in-app Chromium browser flows and narrow viewport checks passed using typed transcripts. Phase 6 also attempted real desktop Chrome speech with the owner. English was partially misrecognized and correctly gated for review; Hindi-mode entry was completed with user interactions; a real Hinglish result displayed Latin text. Full hands-free recognition accuracy across all modes and actual iPhone Safari/Android Chrome remain unverified. Read-aloud is completely disabled. See the detailed evidence and failures in [Phase 6 verification](docs/PHASE_6_VERIFICATION.md); the [Phase 4 notes](docs/PHASE_4_VERIFICATION.md) remain historical.

## Simplify balances

Open a group, then expand **Simplify balances** under Group balances. It suggests who can pay whom to settle that group while preserving each member’s exact net amount. Suggested payments can route money between different members. No money moves, no payment is recorded and no expense is changed.

The deterministic algorithm produces at most one fewer payment than the number of members with nonzero balances. It does not claim the globally smallest possible number of transfers. Every amount uses integer paise. Suggestions are hidden when saved data is unreadable or another tab changes it; load the latest data before viewing a new plan.

## Private guest cloud backup (optional)

The live configured build uses a dedicated Supabase project in **Mumbai (`ap-south-1`)**. Vercel’s function region is **Mumbai (`bom1`)**; static assets still use Vercel’s global CDN, and browser speech services do not offer an app-controlled India-only processing guarantee.

Clerk sign-in opens the workspace. A separate persisted anonymous Supabase Auth session owns one private Personal ledger snapshot, protected by `auth.uid()` row-level policies. Another guest cannot read/change it. Choosing Priya/Rahul affects attribution only and does not grant cloud access. Groups under **On this device** stay with the original browser. Account-owned shared Personal groups synchronize accepted members and confirmed entries across devices. Account-owned Business shops use the signed-in account instead.

Use **Sign in** for both existing and new accounts: enter your email, then its 6-digit code. New or unfinished accounts choose a required Voice Split username and may add a UPI ID on the same setup screen. Returning users resume without repeating setup. In your profile, **Show my payment QR** displays your own saved UPI ID with an optional INR amount, plus a UPI-app link (and Google Pay on iPhone). Payment is authorized in the payer's app; Voice Split does not confirm payment or settle balances automatically. See [account setup and payment QR](docs/HOSTING.md#local-sign-in-and-account-onboarding) for configuration and limitations.

A local confirmation saves first. The app then backs up only validated confirmed records and shows cloud status under About & privacy. Offline/failed backup does not discard local entries or claim cloud success. Reconnect/retry uploads the latest saved snapshot. Cloud versions use optimistic compare-and-swap; a conflict keeps both copies until an explicitly confirmed cloud restore. Export local JSON first. Drafts, audio and raw transcripts are not backed up.

Cloud rows are limited to 1 MB. Projects can accumulate anonymous users; Supabase’s default anonymous sign-in rate limit remains enabled. Its security advisor reports the deliberately enabled anonymous access policies; owner isolation is verified with real separate sessions. CAPTCHA and account recovery are not implemented for this fictional prototype.

An unconfigured clone/Docker build stays local and displays “Cloud backup not configured” under About. Public build settings: `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Never use a secret/service-role key: the build rejects them. `npm run test:cloud` is an optional live integration check using those public settings; it creates two test guest sessions and a fictional snapshot, so it is not part of the offline test suite.

## Local data

Data uses only `myfingrid-voice-split:v1` in this browser’s local storage. Optional guest Auth/backup is separate from this local key; tokens/backup metadata are not included in JSON export. About & privacy contains JSON export and a separately confirmed reset affecting only this app. Unreadable saved data is preserved and exported as its original text for recovery; new saves are blocked until recovery/reset.

Failed writes keep the preview and do not change the in-memory ledger. A changed storage snapshot blocks stale saves. Web Locks coordinate this app’s saves across tabs where supported; fallback snapshot checks cannot make local storage a transactional database. Unsaved drafts are kept only in memory and are lost on page reload.

## Design and provenance

The interface is a page of the hisaab notebook: ruled paper, ballpoint blue and highlighter over the words you say, with independently written HTML/CSS/JavaScript ([design notes](docs/DESIGN_NOTES.md)). Private app code and history were not copied. At the owner’s subsequent request, the actual myFinGrid logo and favicon are included under `public/assets/brand/`; see its provenance notes. System fonts avoid external requests. Splitwise’s documented group-and-expense flow informed the simpler navigation; no Splitwise assets, screenshots, personal data or code are included. See [design notes](docs/DESIGN_NOTES.md).

The initial commit contains the previously uncommitted standalone scaffold plus repository setup, foundation work and this visual revision. Development used AI assistance. Tests verify the supported behaviors; real-device speech accuracy remains unverified.

## Business mode (Khata)

Tap **Business** at the top (or say "business mode"). The fictional Demo Kirana Store shows what customers owe (Lena hai) and what you owe suppliers (Dena hai). Say or type "Sharma Traders ko 15,000 ka maal udhaar diya", "Ramesh se 4,500 UPI pe aaye" or "Sharma ka QR banao". Every entry opens a preview and saves only on **Good to go**. Payment links, webhooks, payouts and AutoPay are simulated: no money moves, and voice can queue a payout but never approve it. **Reminders for today** lists customers due soon or overdue; the merchant sends each reminder from their own phone. When sign-in is set up, signing in gives your account its own shop: move this device's khata there, start with the demo, or start empty. The shop is then saved on the server and opens on any device where you sign in; signing out removes its copy from this device. Approving a shop's payouts asks for your app PIN and, if you last signed in more than 5 minutes ago, a code emailed to you; the server then approves. The owner can invite staff by email under **Team**: staff record entries and queue payouts, and only the owner approves payouts and changes vendor details, GST and AutoPay. Rules: [KHATA.md](docs/KHATA.md); how the money flows: [PAYMENTS.md](docs/PAYMENTS.md); commands: [COMMANDS.md](docs/COMMANDS.md#business-mode-khata).

## Project map

- `public/`: interface, exact money/ledger logic, multilingual parser, voice state machine, storage and browser speech adapter.
- `public/khata/`: the Business khata: ledger rules, voice flow, mock payment rail, reconciliation, payouts, GST and AutoPay.
- `supabase/`: database migrations (applied only with the owner's go-ahead) and admin SQL checks in `supabase/tests/`.
- `server.mjs`, `api/`, `lib/`, `scripts/`: local/static server, optional authenticated Groq endpoint, and check/build tooling.
- `test/`: ledger, multilingual conversation, speech lifecycle, settlement and server tests.
- `Dockerfile`, `docker-compose.yml`: credential-free container setup, startup verified in GitHub CI.
- `.github/workflows/checks.yml`: syntax, test, build and container startup checks.
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md), [build log](docs/BUILD_LOG.md) and [agent guidance](AGENTS.md).
- [Engineering plan](docs/ENGINEERING_PLAN.md) for the Personal Split and Business Khata expansion, built one phase at a time.

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Source is licensed under [MIT](LICENSE). Source: [priyanshty19/myfingrid-voice-split](https://github.com/priyanshty19/myfingrid-voice-split). Phase 6 hosting and verification status is recorded in [the report](docs/PHASE_6_VERIFICATION.md).

## Third-party software

Cloud Auth/Data access uses pinned `@supabase/supabase-js` and `esbuild` for a local browser bundle. See package-lock.json for exact dependencies. Build output retains upstream license files under `vendor/licenses/`; the browser never fetches SDK code from an external CDN. Only the project URL/publishable key is embedded, never privileged credentials.

### Create a private group

Choose **Create group**, enter its name and 2–20 member names. Press **Add** or Enter after a name, or paste a comma-separated list or one name per line. Names appear as removable chips; any name still in the input is included when you choose **Create group**. Choose who is adding the first expense. Groups and confirmed expenses persist in this browser and use the same optional private guest backup. These names do not invite people or create accounts. Use distinct full names for members with the same first name.

### Fewer voice follow-ups

A complete command can create a group and its first expense in one preview: “Create a group called Party with Priyansh and Piyush and Shivam. Adding as Priyansh. Add transaction done by Priyansh was 900 split equally.” It shows ₹300 per member; one confirmation saves both changes together. Incomplete or ambiguous details still need clarification. For uncertain but complete speech, **Good to go** accepts the transcript and its preview together. Edit the words or details before confirming. See [command examples](docs/COMMANDS.md).

Named transactions such as “Create a group called Test with Priyansh and Piyush and Shivam and add a transaction done by Priyansh worth 900 rupees for buying something” open one preview without a speaker selection. A new group’s first transaction defaults to equal shares across its listed members; an explicit participant subset is preserved. Attribution stays absent unless supplied, and nothing saves until confirmation.

### Optional Groq interpretation

Add **GROQ_API_KEY** as a server-only environment variable in Vercel and redeploy, or put it in the ignored `.env.local` for `npm start`. Use a Groq Free-plan project key; never place it in public assets or chat. No key is required for the main screen, Docker startup or rule-based/manual entry. See [setup and limits](docs/GROQ_SETUP.md).

Groq proposes group/member/expense fields for English, Hindi and Hinglish. The app validates the source evidence and membership, calculates exact shares, shows an editable preview and saves only after explicit confirmation. Production requests use the existing anonymous guest session plus durable Mumbai usage limits. Missing key, provider/quota errors or invalid output retain the original words and fall back. Groq processing is external and is not covered by the Mumbai hosting/storage region promise. No actual provider-language accuracy is claimed from mocked responses.

With Groq configured, one command can include **2–5 expenses in the same group**, including a new group: “Create a group called Tennis with Priyansh, Piyush and Shivam. Add two expenses: Priyansh paid 900 rupees for tennis, split equally among everyone. Piyush paid 500 rupees for dinner, split equally between Piyush and Shivam.” Review every payer and participant list, edit any fields, choose **Update review**, then **Good to go**. One snapshot saves the group and all expenses together; nothing is saved if any item is invalid. Without AI, enter separate expenses manually rather than silently saving part of a multi-expense command.

While the voice button remains held, a normal browser speech-session ending can resume within the same gesture, retaining cumulative words. This is bounded to five resumptions and the original 90-second deadline; release, cancellation, blur and hiding stop it. Permission/network errors are not automatically retried. A cutoff or 800-character limit retains partial words and shows a review warning. Complete expenses stay alongside unfinished ones; a known payer remains selected even if the amount is missing. Unknown amount/participants/method stay blank rather than inheriting another expense, and Good to go stays disabled until all rows are completed. Browser/Safari recognition can still interrupt or fail.


Voice transcription uses Groq **Whisper Large V3** when `GROQ_API_KEY` is configured on the server. Tap to start, tap to stop, then edit the proposed details and choose **Good to go** before anything is saved. English, Hindi and Hinglish use automatic language detection. Microphone audio is sent to Groq after consent and kept only in transient app memory; external processing may occur outside India. Without the key, browser dictation and typing remain available. See [setup, limits and privacy](docs/GROQ_SETUP.md#voice-transcription-11-december-2026).
