# Demo script and failure drills

A five-minute walk-through for the Scaler Whispr demo, plus the drills to rehearse on the **actual demo laptop and browser** (plan Phase 10). All people and shops are fictional. Nothing here has been timed on the demo laptop yet: fill in the timing table during the rehearsal.

## Before going on stage

- [ ] Chrome on the demo laptop, microphone allowed for the site, volume of notifications off.
- [ ] Open the app in a fresh window (a private window starts with clean fictional demo data).
- [ ] Server khata on? (Only after the owner's setup in [HOSTING.md](HOSTING.md#server-khata-phase-9).) Open **Business** once so the demo shop reaches the cloud, and have the phone on the same page's Wi-Fi with a QR scanner ready.
- [ ] Turn GST on in that window: **Business** → **GST settings & summary** → **Use demo GSTIN** → **Turn on GST**. A fresh window starts with GST off, and then the GST line below previews ₹15,000 with "Not recorded: GST is off" instead of ₹17,700.
- [ ] Tap the Voice button twice (start, then stop). This wakes the AI function, so the first real command doesn't wait for a cold start.
- [ ] Type-instead is the backup for every step below: the same words give the same preview.
- [ ] Optional AutoPay step: the day before, on the demo laptop's browser, open Ramesh → **Collect** → AutoPay ₹2,000 with the debit day set to the demo date → **Customer approves** → **Send pre-debit notice**. The debit can run only 24 hours after the notice, so set it up at least a day ahead (and earlier in the day than the demo slot). Use a normal window, not a private one, so the khata is still there. **Reminders for today** shows Ramesh 7 days overdue only on the day the demo shop is created; a day later it shows Sharma Traders due in 2 days.

## The walk-through

**1. Personal split (about 90 seconds).**

| Say | Show |
|---|---|
| "Create a group called Weekend trip with Priya, Rahul, Amit and Neha" | The group preview, then **Good to go** |
| Pick **Priya** as who's adding. "Split 850 for Uber, I paid, Amit owes 500 and Neha owes the rest" | Amit ₹500, Neha ₹350 (the rest); "said ₹500" on the spoken amounts |
| "I paid 1000 for dinner plus 10% tip. Amit owes 600 and Neha owes 400." | Total ₹1,100, tip spread in proportion: ₹660 and ₹440 |
| Tap **Edit details** → **%** | The split editor with the live footer; **Cancel** |

**2. Business khata (about 2 minutes).** Tap **Business**.

| Say | Show |
|---|---|
| "Sharma Traders ko 15,000 ka maal udhaar diya plus 18% GST" | ₹17,700 with CGST ₹1,350 + SGST ₹1,350, records only; **Good to go** |
| "Sharma ka QR banao" → **Create pay link** | The QR, reference and expiry, plus WhatsApp and SMS reminder links the merchant sends |
| Scan the QR with the phone and tap **Pay (simulated)** (server khata), or open the pay page in a second tab | The laptop settles Sharma Traders to ₹0 without a reload; the UTR starts with SIM |
| "Distributor ko 25,000 settle karna hai" | Payout queued, pending approval; balance unchanged |
| Say "approve" | Refused: approval happens only on the Payouts screen |
| **Open Payouts** → tick → **Approve & send** → app PIN | The simulated bank run and the "Paid against dues" entry |
| **Speak summary** on Aaj Ka Hisaab | Read aloud only because it was tapped |
| Optional: Ramesh's ledger → **Collect** → AutoPay → **Run debit: paid** | ₹2,000 settles Ramesh's oldest udhaar (UTR SIM…); above ₹15,000 the notice would have sent a pay link instead |

Every spoken line in both tables is run word for word by test/demo-readiness.test.js (suite D) with AI off, so these previews come from the rule parser alone and don't depend on Groq or the network. Words outside these tables may need AI or a follow-up question.

**3. Close (30 seconds).** Every save needed a preview and Good to go; the model only copies words and never computes shares; no money moved.

## Failure drills

Run each on the demo laptop before the event. "Automated cover" is what the test suite checks with stand-ins. It is not proof that the real browser behaves the same way.

| Drill | How to cause it | Expected | Automated cover |
|---|---|---|---|
| No internet | Turn Wi-Fi off after the page loads | Voice: "Speech recognition needs a connection. Retry or type." Typed commands still preview through the rule parser, and Personal saves locally; cloud backup reports its own failure. Business with the server khata: the save fails with "nothing was saved" and the preview stays. After a reload with no network, the cached khata opens with saving paused. | speech.test.js (network error), khata-server.test.js (failed save keeps the preview, paused when offline) |
| AI down | Start without `GROQ_API_KEY`, or let Groq answer 429 or time out | The words stay; the rule parser's preview or one focused question; a short notice with no provider text | groq.test.js (fallback notices, 429/timeout, disabled config) |
| Mic denied | Block the microphone in the site settings | "Microphone permission was denied. Allow microphone access in this site's browser settings, or type." **Type instead** works | speech.test.js (not-allowed) |
| Slow Wi-Fi | DevTools → Network → Slow 3G (or a phone hotspot) | AI waits at most 18 seconds, then falls back with the words kept. The server's database calls give up after 5 seconds and the khata functions after 15; nothing is half-saved | groq.test.js (timeouts); khata-server.test.js (database failure saves nothing) |
| Phone pays twice | Tap Pay again on the phone | "Already paid in full."; the laptop doesn't change | khata-server.test.js (second mock-pay is 409) |

## Timings to record

Open DevTools → Network on the laptop. Each `/api/interpret` reply carries a `Server-Timing` header with `input`, `quota`, `groq` and `total` durations in milliseconds; the Timing tab shows them.

| Moment | Rehearsal 1 | Rehearsal 2 |
|---|---|---|
| Press → "Speak now" | | |
| Stop tap → preview (rule parser, no AI call) | | |
| Stop tap → preview (AI path); Server-Timing `groq` / `total` | | |
| Phone Pay → laptop settled | | |

## Finale rehearsal · shared Personal groups

1. Sign in on the canonical site with separate accounts. Use a fresh test group. Invite two known test usernames and let each accept. On the group card, choose **Add expense**.
2. Use **Speak an expense** in the form, or type the fields directly. Say “Priyansh paid ₹900 for dinner, split it across all three of us. Piyush paid ₹500 for repairs, split that between Piyush and Shivam.” Use the actual joined handles or display names in a real group.
3. Read both rows. Change one participant, inspect the recalculation and restore the intended split. **Good to go** saves the batch. Reload on the other device. Priyansh is owed ₹600. Piyush owes ₹50 and Shivam owes ₹550.
4. In this fictional exercise Piyush reports ₹50 using **Settle** and **I’ve paid**. Show that the balance stays pending. Priyansh chooses **Confirm received**. Both accounts then show Piyush settled and ₹550 still owed to Priyansh. In a real ledger report and confirm only actual payments. The demo does not require sending money.
5. To demonstrate the QR separately, the creditor saves a UPI ID in Profile and enables QR sharing in a shared group. An eligible debtor can show the exact amount and recipient. Close the QR before projecting private information.
6. Repeat on iPhone Safari and desktop Chrome with an English, Hindi and Hinglish example. Record the actual review, edits needed and failures. For the timed comparison start at the first entry action and stop at an accurate review ready to save. Use identical bills for manual and voice, recording seconds, corrections and device. Count a correction when a captured field needs changing.

### Five-hour onsite sprint

| Elapsed time | Work |
|---|---|
| 0:00–0:30 | Confirm keynote deliverables and the mentor’s highest-priority issue. |
| 0:30–2:30 | Fix the issue and rerun the shared expense and settlement checks. |
| 2:30–4:00 | Run off-script microphone, correction, interrupted-save and repeat-tap trials on both devices. Record first-time voice and manual times. |
| 4:00–5:00 | Freeze the tested commit, verify the live URL, rehearse, and package what the keynote requires. |
