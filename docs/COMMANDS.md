# Voice Split command guide

## Shared Personal groups

After signing in, open an account group and tap **Speak in this group**. Wait for **Speak now**, speak, then tap **Stop and review**. **Type instead** uses the same group. “I” identifies the signed-in member. Use **Edit words**, **Speak again** or **Edit details** to correct the review. **Good to go** saves the batch.

| Say | Expected review or action |
| --- | --- |
| “I paid 900 for dinner and 500 for snacks, split equally between everyone.” | Two expenses, same payer, ₹1,400 total. |
| “I paid 900 for dinner, Piyush pays 70% and Shivam pays 30%.” | ₹630 for Piyush and ₹270 for Shivam. A 70/50 allocation requires a correction. |
| “Split 850 for Uber, I paid, Piyush owes 500 and Shivam owes the rest.” | One expense, with ₹500 and ₹350 in shares. |
| “Yesterday I paid 900 for dinner, split equally between everyone.” | One expense dated yesterday in IST. |
| “Maine dinner ke liye 900 diye, sab mein barabar baanto.” | ₹900 paid by the speaker and divided equally. |
| “मैंने खाने के लिए नौ सौ दिए, सब में बराबर बाँट दो।” | ₹900 divided equally across the joined members. |
| “Change the second expense to 600.” | Only the second bill changes in an active review. |
| “Remove Shivam from the dinner.” | Recalculates that bill with the remaining participants. |
| “How much do I owe Piyush?” | Opens group balances. |
| “I paid Piyush 500.” | Asks whether to review an expense or a repayment. |
| “Sahoo gave me 1000 rupees.” | Checks for a matching pending payment to the signed-in recipient. The recipient confirms receipt separately. |

Use a display name from **Profile** or an exact @username. For an unknown or colliding name, choose the intended joined account in the review. The mapping applies to the current review. A pending invitee can stay in a draft until they accept. A statement such as “Piyush ne 500 diye aur maine 900 diye” needs clarification about the bills and allocation.

For the three-member dinner and repair example, optional Business commands and interruption drills, see the [demo script](DEMO_SCRIPT.md).

## Private groups on this device

The following legacy examples use the **On this device** directory and its fictional members. Open the private group first and choose a speaker for first-person expenses. The page microphone uses a tap to start and a second tap to stop. English controls are available alongside Hindi and Hinglish input.

Browser recognition needs a language hint and uses the current transcript language: initially `en-IN`, and `hi-IN` for Hindi/Hinglish. This is not guaranteed automatic audio-language identification. English/mixed recognition depends on the browser; review or type corrections. External device/Wispr dictation still works in the same text box, without an embedded API.

## Addition (Flatmates, adding as Priya)

English:
> Rahul Sharma paid nine hundred rupees for dinner. Split equally between Rahul Sharma, Rahul Singh and me.

Hindi:
> राहुल शर्मा ने नौ सौ रुपये खाने के लिए दिए। राहुल शर्मा और राहुल सिंह और मैं के बीच बराबर बांटो।

Hinglish:
> Rahul Sharma ne nau sau rupaye dinner ke liye diye. Rahul Sharma aur Rahul Singh aur me ke beech barabar baanto.

Mixed script:
> Rahul Sharma paid ₹९०० for खाना. Split equally between राहुल शर्मा, Rahul Singh and me.

All yield ₹900, paid by Rahul Sharma, with Rahul Sharma/Rahul Singh/Priya sharing ₹300. Priya remains the speaker and creator. Typed descriptions keep their original script; spoken Hindi is shown in Devanagari (see “Hindi in Devanagari” below). A spoken “Rahul” requires choosing Sharma or Singh; unknown people must be explicitly resolved to a member, never silently replaced.

## Natural wording

With Priya selected, these examples now open a complete preview:

- `I spent 450 rupees on lunch. Split it evenly with Rahul Sharma.` Priya paid; Rahul Sharma and Priya share ₹225 each.
- `The dinner bill was ₹900. I paid it. Share it equally between Rahul Sharma and me.` Priya paid; the two listed people share ₹450 each.
- `Rahul Sharma covered ₹900 for dinner; divide equally among Rahul Sharma, Rahul Singh and me.` Added by Priya, paid by Rahul Sharma, three ₹300 shares.
- `Maine dinner pe 900 rupaye kharch kiye. Rahul Sharma aur mere beech barabar baant do.` Priya paid; two ₹450 shares.
- `₹500 ka add karna hai Amit naam se khane ke liye, Amit aur Neha ke beech barabar` (also “Amit ke naam par/pe”, “अमित के नाम से”). Amit paid ₹500 for “khane”; two ₹250 shares. “Mere/apne naam se” is the speaker. A name that isn't in the group is asked, never guessed.
- `राहुल शर्मा ने रात के खाने का बिल ९०० रुपये दिया। राहुल शर्मा, राहुल सिंह और मेरे बीच बराबर बाँट दो।` Rahul Sharma paid; three ₹300 shares.
- `चाय के लिए मैंने डेढ़ सौ रुपये दिए। राहुल शर्मा और मेरे बीच बराबर बांट दो।` Priya paid ₹150; two ₹75 shares.

The explicit phrase **split/share/divide equally with** includes the selected speaker unless already named. **Between/among** uses exactly the listed people. A companion mentioned without split intent does not establish a complete split. Missing participants or equal-split intent still require clarification. Unknown names and ambiguous Rahuls still ask for a choice. “Everyone except Rahul Singh” splits equally among the other members. “Split unequally” or “don’t split equally” without amounts still asks how to split. Multiple totals, including amounts without currency labels, are rejected.

### Edit before confirming

From any complete preview, choose **Edit details**. The form retains description, amount, date, payer and participant selections. Change any of them, then choose **Update preview** to recalculate exact shares. The previous confirmation is invalidated. Only **Confirm and save** (or a fresh exact confirmation phrase) saves the revised preview. Invalid values leave the editor open; corrected values clear old validation errors.

## Smart split

With a group of Priya, Rahul, Amit and Neha, adding as Priya, these open a complete preview without AI:

| Say or type | Result |
| --- | --- |
| `Split 850 for Uber, I paid, Amit owes 500 and Neha owes the rest` | Amit ₹500, Neha ₹350 (the rest). Priya paid and owes nothing. |
| `Maine Uber ke liye 850 rupaye diye, Amit 500 dega, baaki Neha degi` | The same, in Hinglish. |
| `I paid 850 for Uber. Amit owes 500.` | Amit ₹500; Priya keeps the other ₹350, marked **Assumed**. |
| `I paid 1200 for dinner. Amit and Neha owe 300 each, the rest is on me.` | Amit ₹300, Neha ₹300, Priya ₹600. |
| `I paid 1000 for dinner. Amit owes 500 and the rest is split equally between Neha and me.` | Amit ₹500, Neha ₹250, Priya ₹250. |
| `I paid 1000 for dinner. Amit pays 60% and Neha 40%.` | Split by percentage: ₹600 and ₹400. “Neha pays the rest” works too. |
| `I paid 900 for dinner, split in the ratio 2:1 between Amit and Neha` / `Amit gets 2 shares and Neha 1 share` | Split by shares: ₹600 and ₹300. |
| `I paid 1000 for dinner plus 10% tip. Amit owes 600 and Neha owes 400.` | Total ₹1,100; the tip is spread in proportion: ₹660 and ₹440. |
| `I paid 900 for pizza. Split equally among everyone except Rahul.` / `Rahul ko chhodkar sab mein barabar baanto` | Equal split among the other three. |
| `I paid 600 for cab, split fifty-fifty with Amit.` | Equal split, ₹300 each. |

- When the words don't say how to split, the app asks “Should this be split equally?” with four buttons: **Split equally**, **Unequal amounts**, **By percentage** and **By shares** (in Hindi and Hinglish too: Alag-alag rakam, Percentage se, Hisson se). An unequal choice asks for the numbers with an example using that expense's people, and takes short replies: `Tyagi 200, Piyush 300`, `Tyagi 150, Neha 100, Piyush baaki`, `Piyush 50, Tyagi 30, Neha 20` (percent) or `Tyagi 2, Neha 1, Piyush 1` (shares). Amounts that don't add up get the usual “who pays the other ₹…?” buttons.
- People listed in a “between” list without their own amount share “the rest” and are marked **Assumed** in the preview.
- When the amounts don’t add up, one question offers a fix to tap: “Amit pays the other ₹150”, “Use ₹900 as the total”, or “Give the other 10% to Neha”. You can also say the amounts again. If you give every amount but no total, the app offers “Use ₹850 as the total”.
- Unknown names still ask for a member. “Kabir ke saath” means “with Kabir”, so it is never read as an amount.
- Corrections keep the saved split. **Edit details**, the manual form and the multi-expense review share one split editor: tick who shares it, choose **Equal**, **Exact**, **%** or **Shares**, and type each person's part. The line under the rows says what is left ("₹50 left to assign"), what is over, or "Adds up ✓" / "100% ✓". **Split the rest equally** marks everyone without a value as "the rest". On Exact, a tip is spread in proportion. The editor uses the same checks as voice, so an edited split saves exactly like a spoken one.
- A spoken preview shows "said ₹500" next to amounts you said, plus "the rest" and **Assumed** badges. **How your words were read** (collapsed) colours the amounts, the payer, other people, "the rest" and what it was for. Typed-in details have no words to show, so it is hidden.
- A name that isn't in the group but sounds like a member offers "Did you mean Neha?" first. Nothing is applied until you tap it.
- With Groq configured, freer wording such as `Priya covered the 1200 hotel. Amit gives back 700 and Neha handles the remaining part` is read as literal shares (Amit 700, Neha the rest) and the app does the maths. When the rule parser can read the split itself, no AI call is made.
- Out of scope: per-dish splits, more than one payer, other currencies.

## Focused answers

- Amount: `150`, `₹१,२००.५०`, `one hundred and twenty`, `नौ सौ`, `dedh sau` (150), `dhai hazaar` (2500), `saadhe teen sau` (350), `सवा सौ` (125), `paune teen sau` (275).
- Payer/member: a full member name or a displayed choice. `me`, `maine`, `मैंने` resolve to the speaker, not the current payer.
- Participants: `Rahul Sharma and me`, `राहुल शर्मा और मैं`, or explicitly `everyone`, `sabhi`, `सभी` / the Everyone button. Missing participants never default to the group.
- Split method: `equally`, `barabar`, `बराबर`, Split equally, or who owes what (`Amit owes 500, Neha the rest`). A yes/haan answer to this specific question accepts equal splitting, but **never saves**.
- Date: `2026-11-27`, Devanagari equivalent, or the manual date field. Today defaults to the IST date. `kal`, `कल`, weekdays and other detected non-today expressions ask for an exact date.

Amounts must be positive, at most ₹1 crore, and exact to two decimal places. Ambiguous choices, repeated scales, extra precision and multiple currency amounts in a single expense require clarification. Number-word aliases are explicit (common Hindi/Roman spellings), not arbitrary transliteration. Unsupported spellings ask for digits. Exact, percentage and share splits are described under Smart split below. Spoken “200 rupees and 50 paise” is deliberately rejected: enter `200.50`.

## Review, save, cancel and repair

When speech confidence is low or absent, a complete command shows its tentative preview alongside the words. **Good to go** accepts that transcript and confirms the displayed result in one click. Editing the words requires Continue to rebuild the preview first. Incomplete commands still require **Good to go** before clarification. Alternatively start another listening turn and say `use these words`, `यही शब्द इस्तेमाल करो` or `yehi shabd istemal karo`. Only a complete preview can be confirmed; microphone output alone never saves.

At preview, click **Confirm and save**, or start a fresh microphone turn and say exactly:

- `confirm expense`
- `खर्च सेव करो`
- `kharcha save karo`

Generic `yes`, `haan`, `हाँ` never saves. A combined expense plus confirmation is not a save command. Review shares and identities before confirming. Use **Edit details** for manual changes; the old preview becomes invalid until reviewed again.

Cancel with **Cancel entry**, the close button/Escape, or `cancel`, `cancel expense`, `रद्द करो`, `cancel karo`. Nothing is saved. Each microphone turn must start with the microphone button; recognition never automatically restarts.

## Balances and corrections

Ask `What do I owe?`, `मेरा हिसाब`, or `kitna dena hai`. `What do I owe in Goa weekend?` requires a separate speaker selection there. Answers use saved records only. Finish/cancel any active expense first.

Open a saved expense and choose **Correct expense**, then say `amount to 1200`, `राशि १२०० रुपये`, or `description to dinner`. Review every field/share, then explicitly confirm again. Participants can be changed with `split equally between Rahul Sharma and me`; payer with `paid by Rahul Singh`. For other repairs use the manual fields. The expense keeps its original creator; the selected speaker becomes its corrector. Historical records with no creator stay unattributed.

Speaker choice is remembered per group only until page reload. “Guest member” is the existing member previously displayed as “You”; its stored ID is unchanged. Switching does not authenticate anyone. This fictional device-local ledger is open to whoever can access that browser.

## Workspace commands from Voice

Tap the microphone, speak after “Speak now”, tap again, then review the words and respond to one clarification at a time. The same box accepts typed commands. English controls remain available throughout.

| Task | English | Hindi / Hinglish |
| --- | --- | --- |
| Create group | Create a group called Goa trip with Priya and Rahul Sharma | Goa trip naam ka group banao. Priya aur Rahul Sharma ko add karo. / गोवा यात्रा नाम का ग्रुप बनाओ। प्रिया और राहुल शर्मा को जोड़ो। |
| Create group (any tense, name after the verb) | — | Ek naya group banega Bengaluru ka, usme Piyush aur Tyagi honge. / नया ग्रुप बनेगा बेंगलुरु का और उसमें प्रिया और राहुल शर्मा होंगे। ("mera" or "main" among the members: the app asks for real names) |
| An expense with no group named | Rahul Sharma paid 900 for dinner → **New group** | The which-group question lists the groups plus **New group**: name it, add members, and the same words become its first expense |
| Add members | Add Asha Rao and Kabir Sen to Flatmates | Flatmates mein Asha Rao aur Kabir Sen ko add karo / Flatmates में आशा राव और कबीर सेन को जोड़ो |
| Open group | Open Flatmates | Flatmates kholo |
| Simplify | Simplify balances in Flatmates | Flatmates balances simplify karo |
| Navigate | Show groups / Open activity / Privacy | Groups dikhao / Activity dikhao |
| Switch mode | Business mode / Switch to business / Personal mode | Khata mode / Vyapar mode on karo / Khata kholo / बिज़नेस मोड / पर्सनल मोड |
| Correct expense | Change Dinner at home to 900 rupees | Select a matching saved expense when asked; the existing multilingual amount clarification then applies. |
| Edit draft group | Rename group to Picnic / Add Rahul Singh / Remove Rahul Singh | Group ka naam Picnic rakho / Rahul Singh ko add karo / Rahul Singh ko hatao |

Save only after preview: **confirm group**, **group save karo**, **ग्रुप सेव करो**; or **confirm members**, **members save karo**, **सदस्य सेव करो**. Existing expense confirmation phrases remain unchanged. Say a full name for removal from the pending list; existing saved people cannot be removed by voice. Group names resolve literally or through existing explicit aliases, without fuzzy guessing. A create-group command can include its first equal expense in the same turn. Both changes share one editable preview and one save; other combinations still need separate commands.

Mode commands are whole sentences only: “Sharma ka khata kholo” or a group named Business never switches modes. The header **Personal | Business** switch does the same by tap and is remembered on this device. An open draft blocks a mode change until it is finished or cancelled.

Speech recovery: “group Party with …” can open a reviewed group draft when recognition drops “create”. An unseparated string such as “Priyansh Piyush Shivam” asks whether each word is a member. Choose **Each word is a member** or say **separate names**; full names can instead be entered individually. A mixed unfamiliar list such as “Alex Kim and Sam” offers **Keep full names**. Explicit commas keep full-name boundaries. Recognition spellings stay editable and are never silently corrected. Low/unknown confidence requires explicit acceptance. Complete tentative previews can use **Good to go**; incomplete or ambiguous words still use **Good to go** without saving.

## Create a group and split in one command

> Create a group called Party with Priyansh and Piyush and Shivam. Adding as Priyansh. Add transaction done by Priyansh was 900 split equally.

This previews Party with three ₹300 shares. Both the group and expense save together after confirmation. No separate group confirmation is needed. You can also add the expense in a second turn while the group preview remains unsaved. “I want to create a group with Piyush and Priyansh and Shivam with name Test” is supported.

In this combined command, an unqualified equal split refers to the explicitly listed new group members. Use “between Asha and Kabir” for a subset. Ordinary expense commands still need explicit participants. A missing description uses the editable label **Shared expense** for the combined flow or “transaction done by…” phrasing. The payer is never assumed to be the speaker; if Adding as is missing, creator attribution stays unrecorded. Only personal pronouns/implied speaker shares and personal balances require choosing a speaker. Unknown/ambiguous people, amounts, dates and unsupported splits still ask focused questions. Clarification replies fill all supplied fields together.

### A trip told as a story

> main abhi ek trip per ja raha hun Guwahati Tyagi ke sath uske liye ek naya group banega aur sath mein 3000 ka kharcha hua hai jo ki main yani ki Sahu ne kiya hai

This previews a new group **Guwahati Trip** with Sahu and Tyagi, and its first expense: ₹3000 for “Guwahati trip”, paid and added by Sahu, ₹1,500 each. Both save together after **Good to go**.

- The group name comes from the place and the spoken trip word (“Guwahati trip”, “Goa ki trip”, “trip to Goa”, “trip par ja raha hun Guwahati”, or “Goa ja raha hun” → Goa). A name you say outright (“Bengaluru trip ka naya group banao”) is kept as said.
- Members are the people before “ke sath/saath” or after “with”, plus your own name when you give it: “main yani ki Sahu”, “I, Sahu”, “mera naam Sahu hai”, “my name is Sahu”. That name is also who's adding the expense, and “main/maine” then means you.
- If you name only your friends (“Main Rahul ke saath Goa ja raha hun …”), the review asks you to add your own name too.
- The amount needs a money word: “3000 ka kharcha”, “500 ka bill”, “₹3000” or “3000 rupaye”. A bare “3000” is still asked.
- The payer can come after the amount: “… jo ki Sahu ne kiya”, “… jo maine diya”, “2000 rupaye maine diye”.
- English works too: “I'm going on a trip to Goa with Rahul and Priya, create a new group. I, Asha, paid 3000 rupees for the hotel.”

While you speak, the words appear under the page heading as you say them. Hindi words are shown in Devanagari; English words get a **हिंदी** line under them, for reading only.

### Named payer without another identity question

> Create a group called Test with Priyansh and Piyush and Shivam and add a transaction done by Priyansh worth 900 rupees for buying something

This shows one ₹900 preview with three ₹300 shares, Paid by Priyansh and Added by not recorded. No identity dropdown blocks the preview. For a new group’s first transaction, an omitted method defaults to equal shares and an omitted participant list uses that new group’s explicitly listed members. A named subset is retained. Explicit unsupported splits/exclusions never use this default. Ordinary expense commands still need participants and split intent. Names are never inferred as the speaker merely because they paid. Use Adding as if you want creator attribution; “I/me/maine” still requires a selected speaker. The manual form and Edit details support unattributed entries too.

The page notice (**Read more**, and **Voice & privacy**) explains external browser speech processing before microphone access. No app popup is needed to enable the main voice button. A first-use browser permission prompt can interrupt the first tap; allow access, then tap again. The popup microphone uses the same tap to start, tap to stop for follow-ups. Escape or switching to another tab discards an unfinished page capture (moving focus to another window no longer does). Errors appear for review as soon as they happen; empty speech never saves anything.

Narrative English is also supported: “So I want to create a group and it will contain Priyansh and Piyush and Shivam and it will be named as Test two and currently only transaction to be added into it is by Priyansh that is of 900 rupees for dinner and it is to be split equally.” This previews the new group and expense instead of asking for an existing group. The spoken group name remains literal (e.g. `test to` is not silently changed to `Test 2`). The explicit speech-service variant `transactio` is accepted for this transaction clause; member names still use exact/explicit alias matching. A corrected full group command can also recover a pending “Which group?” question.

Member introductions and transaction requests can be combined naturally: “I want to create a group named test with members including Priyansh and Piyush and Shivam and need to add a transaction by Priyansh rupees 900 for dinner that is to be spread equal.” This previews three members and three ₹300 shares. “Need/want/have to add,” optional I/we before that request, currency-first rupees/rupaye/रुपये amounts, and spread equal/equally are recognized. Request wording such as “I want to add” does not identify the payer; “I paid” and “by me” still need speaker context. The description remains dinner, and creator attribution stays absent unless supplied.

## Multiple expenses in one command (Groq)

“Create a group called Tennis with Priyansh, Piyush and Shivam. Add two expenses: Priyansh paid 900 rupees for tennis, split equally among everyone. Piyush paid 500 rupees for dinner, split equally between Piyush and Shivam.”

The review shows ₹300 each for tennis and ₹250 each for Piyush/Shivam for dinner. Up to five expenses can target one new or existing group. Each card has editable description, amount, date, payer and participant checkboxes. Update review recalculates exact shares; Good to go saves all items (and a new group) in one local snapshot. Missing/ambiguous names, dates or unsupported methods block the batch until edited. Cancellation, model output, generic yes/haan and dirty/stale previews do not save. A failed write retains the full review for retry; there is no partially saved group.

Hindi: “यात्रा ग्रुप बनाओ आशा और कबीर के साथ। दो खर्च जोड़ो। आशा ने १५० रुपये चाय के लिए दिए, सभी में बराबर बांटो। कबीर ने ५०० रुपये खाने के लिए दिए, आशा और कबीर में बराबर बांटो।”

Hinglish: “Picnic group banao Asha aur Kabir ke saath. Do kharche add karo. Asha ne dedh sau rupaye chai ke liye diye, sabhi mein barabar baanto. Kabir ne paanch sau rupaye dinner ke liye diye, Asha aur Kabir mein barabar baanto.”

If recording stops during a second expense (for example “transaction done by Shivam for the purpose of boating to be SP”), its known payer/description stay in a separate row. The first expense stays intact. Fill the missing amount, equal-split choice and participants, then Update review. Good to go remains disabled until the entire review is valid. A displayed capture warning identifies a recording/length interruption; it does not claim that missing audio was recovered.

## Business mode (Khata)

Say “Sharma ko 1000 ka payment link bhejo” to review a simulated ₹1,000 request against that party’s outstanding balance. A negative report (“Ramesh ne 2000 nahi diye”) or a payment question creates no positive receipt. “Kal ka hisaab” uses yesterday’s IST calendar date for activity. Current outstanding is shown separately.


Switch with the **Business** button or say "business mode". Tap to speak on the page (tap again to stop), or tap **type an entry**. Each preview needs **Good to go** (or "good to go", "confirm", "haan save karo" spoken as a fresh turn). "Cancel" or "rehne do" drops the draft.

| Say or type | Result on the demo shop |
|---|---|
| Sharma Traders ko 15,000 ka maal udhaar diya, 15 din baad due | Udhaar diya ₹15,000 (pandrah hazaar), due in 15 days; Sharma ₹32,000 → ₹47,000 |
| Ramesh se 4,500 UPI pe aa gaye, purana hisaab clear | Ramesh owes ₹5,200, so: Discount ₹700 / Keep ₹700 due / Edit amount |
| Transport wale ko 1,200 cash diya | Expense ₹1,200, Raju Transport (tagged transport), cash |
| Distributor ko 25,000 settle karna hai | Payout request ₹25,000 to ABC Distributors, pending approval; balance unchanged |
| Aaj kitna udhaar baaki hai aur kitna settle hua? | The Aaj Ka Hisaab sentence; nothing saved |
| Sharma ka kitna baaki hai | "Sharma Traders: Lena hai ₹32,000" and an Open ledger button |
| Sharma Traders 15000 | Asks: diya, liya, aaya ya dena hai? |
| Naveen ko 2000 ka maal udhaar diya | Offers New customer: Naveen |
| pichli entry galat thi | Previews undoing the latest entry |

English ("Received 2,000 from Pooja Stores on UPI", "Need to pay ABC Distributors 10000") and Hindi script ("शर्मा ट्रेडर्स को 15000 का माल उधार दिया") work too; a Hindi-script name may come back as a suggestion to tap.

Tap any customer or vendor on the Khata home for their ledger, newest first. **Speak summary** on the Aaj Ka Hisaab card reads it aloud only when tapped.

AI error codes in Business mode: K1 unreadable result, K2 the entry's words weren't an unchanged part of what you said, K3 a name or role wasn't in your words, K4 the amount, K5 the payment method, K6 the due phrase, K7 the item or reference, K8 the date. Any of these falls back to the rules with your words kept.

### Collect money (simulated)

| Say, type or tap | Result on the demo shop |
|---|---|
| Sharma ka QR banao | Opens Collect for Sharma Traders; Create pay link shows the QR, reference and expiry |
| Ramesh ko reminder bhejo | Opens Collect for Ramesh with WhatsApp and SMS buttons; you send the message yourself |
| ABC ka QR banao | Refused: links and reminders are for customers |
| A customer's ledger → **Collect ₹X** | Same Collect screen |
| Demo console → **Partial payment** | Half the link is settled (oldest udhaar first); the rest stays due and the link shows Partly paid |
| Demo console → **Duplicate webhook** | "Duplicate webhook ignored. Nothing changed." |
| Demo console → **Full payment** | Balance goes to ₹0; settled rows flash once; the link shows Paid in full |
| Demo console → **Unknown payer** | ₹777 waits in Unidentified receipts on the Khata home: Assign to a customer or Ignore |
| Open the pay link in another tab → **Pay (simulated)** | Same as Full payment; the first tab updates by itself |
| Scan the QR with a phone → **Pay (simulated)** (only once the server khata is on; see HOSTING.md) | Same as Full payment; the laptop settles live, with no reload |

Every simulated payment is a signed event with a UTR starting `SIM`. Nothing reaches a bank or UPI app.

### Vendor payouts (simulated)

| Say, type or tap | Result on the demo shop |
|---|---|
| Distributor ko 25,000 settle karna hai | Preview: payout ₹25,000 to ABC Distributors · A/c ••4321 · IMPS (saved details). Good to go queues it; nothing is paid |
| approve payout / payout manzoor karo | "Voice can't approve or send money…"; nothing changes |
| Aaj saare distributors ko settle karo | Opens Payouts with ABC Distributors' dues not yet in a payout; tap Queue |
| Khata home → **Open Payouts** → **Approve & send** | Asks for the app PIN (set it the first time), then sends to the simulated bank; ABC goes from Dena ₹30,000 to ₹5,000 |
| Payouts → tick **The next payout fails at the bank**, then approve | Failed · Beneficiary bank declined (simulated); the khata is unchanged |
| Payouts → **Vendor bank and UPI details** | Add a UPI ID or bank account for a vendor; usable after 24 hours |

### AutoPay and reminders (simulated)

Tap only; there are no voice commands for AutoPay.

| Tap | Result on the demo shop |
|---|---|
| Khata home → **Reminders for today** → a customer | Opens Collect for that customer (due in 2 days, due today, or 1 or 7 days overdue) |
| Collect → AutoPay ₹8,000, day 10 → **Set up AutoPay** | Waiting for the customer to approve with their UPI PIN |
| **Customer approves (UPI PIN)** → **Send pre-debit notice** | Notice for the next debit day; "The debit can run from …" at least 24 hours later |
| **Run debit: paid** (once that time has come) | AutoPay UPI payment with a SIM UTR; the oldest udhaar settles |
| **Run debit: declined** | Nothing changes; the next notice is for next month |
| AutoPay ₹20,000 → approve → **Send pre-debit notice** | No debit: a pay link for what the customer owes goes out instead (above ₹15,000) |
| **Pause**, **Resume**, **Cancel AutoPay** | Pause or cancel withdraws an open notice |

### GST (records only)

First turn GST on: Khata home → **GST settings & summary** → **Use demo GSTIN** → **Turn on GST**.

| Say or type | Result on the demo shop |
|---|---|
| Sharma Traders ko 15,000 ka maal udhaar diya plus 18% GST | Preview ₹17,700 · GST 18% added · taxable ₹15,000 · CGST ₹1,350 + SGST ₹1,350 · place of supply not known |
| Sharma Traders ko 11,800 ka maal udhaar diya GST milake | "Which GST rate?" → 18% → ₹11,800 with taxable ₹10,000, CGST ₹900 + SGST ₹900 |
| ABC Distributors se 10,000 ka maal liya 12% GST | "12% was removed on 22 Sep 2025. 5% or 18%?" → 18% → "Is GST inside ₹10,000, or added on top?" |
| Sharma Traders ko 5,000 udhaar GST 5% alag IGST | ₹5,250 · IGST ₹250 |
| … HSN 12345 | "An HSN code has 4, 6 or 8 digits." Say 1006, or Skip HSN |
| Ramesh se 4,500 UPI pe aaye 18% GST ke saath | Saves ₹4,500; GST not recorded on a payment |
| any GST question → Without GST | Saves the spoken amount with no tax |

### Hindi in Devanagari

Wherever Hindi is written or spoken, it is shown in Devanagari (owner request, 9 December 2026).

- Questions, labels and answers: a Hinglish session uses the same Devanagari wording as Hindi, for example **पैसे किसने दिए? पूरा नाम बताएं।** and **ग्रुप: … खर्च: … बराबर बंटवारा**.
- Your words: `Maine 150 rupaye chai ke liye diye`, spoken or typed, shows as **मैंने 150 रुपये चाय के लिए दिए** in the live words, in **Your words** and in **How your words were read**. Devanagari from the Hindi recognizer is kept as heard.
- Business: `Sharma Traders ko 15,000 ka maal udhaar diya, 15 din baad due` shows as **शर्मा ट्रेडर्स को 15,000 का माल उधार दिया, 15 दिन बाद ड्यू**; the card says **उधार दिया ₹15,000 · पंद्रह हज़ार**; the home shows **लेना है / देना है** and **आज का हिसाब** with a Devanagari summary.
- The app still reads the Latin words. If you edit the Devanagari words, words you kept map back to their original spelling (Sahu, Tyagi, Guwahati); new Devanagari words are read as Hindi.
- Common words and English loanwords (trip, payment, traders, due) come from a word list; other words, mostly names, are spelled letter by letter, so a name can look slightly off.
- Saved group names, member names and descriptions keep the spelling they were saved in, so matching them by voice keeps working. English stays English.


## Shared account groups and invitations

These route before the private ledger parser and keep editable Review + Good to go:

- English: “Create a group named Goa Trip and invite @piyush_07 and @shivam_11.”
- Hinglish: “Naya group Goa Trip banao aur invite @piyush_07 and @shivam_11.”
- Hindi: “नया ग्रुप गोवा बनाओ और @piyush_07 और @shivam_11 को जोड़ो।”
- Existing shared group: “Invite @piyush_07 to Goa Trip.”
- Spoken handle: “Create group Goa and invite at piyush underscore zero seven.” Check the resolved @username before confirming.
- Incoming invitation: “Accept invitation for Goa Trip” / “Decline invitation for Goa Trip.” The invitation review still requires Good to go.

A name alone does not select a real account. Type/find the exact username if speech loses its spelling. Shared membership and financial changes have separate reviews. Confirm the invitations and open the joined group for expenses. Pending invitations do not become active members or balances. The microphone remains tap-to-start/tap-to-stop; simulated transcripts do not prove actual microphone accuracy.

### A trip introduction that names a new group

“Mei ek bangalore trip pe ja rha hu group ka naam hoga scaler and मैं प्यूश, हेमंग ,शौर्य और प्रियांज, अम तीनों कैब करके हजार रुपे में आते हैं, हमारा स्प्लिट एक़ुअल है।”

This opens a new **scaler** group review, including when an existing group has that name. Match the four captured names to their exact accounts. The cab draft retains ₹1,000 and leaves the payer open. The phrase “तीनों” conflicts with four friends plus the speaker, so the participants need an explicit selection. Invitation acceptance and expense confirmation still apply.

## Personal audit examples

- “Maine breakfast ke liye 215 aur toll ke liye 85 diye, dono sab mein barabar baanto” prepares two bills with their common explicit speaker and group scope.
- “Maine ferry ke liye 315 diye, Dev ka share 115 aur baaki Kabir ka” retains both allocations.
- “Dusra expense 600 kar do”, “Shivam ko dinner se hata do”, “Actually repairs ka payment Shivam ne kiya tha”, and “Pehle wale mein 100 tip add karo” change only the targeted bill.
- “For the 1000 hotel bill, I paid 700 and Dev paid 300, split equally between everyone” shows two contribution entries, reconciled to one bill's total shares.
- “Maine Piyush ko 350 rupaye wapas diye” opens repayment review. “Mujhe Shivam se 350 rupaye mile” reviews an existing incoming payment report.
- “Ek group Pondicherry naam ka jisme meine 1000 rupay khrcha kia and ye Hemang, Priyansh, Shivam and Piyush m divide hoga equally” opens new-group review. Resolve the exact invited accounts and supply the missing expense purpose. An unseparated name list asks for clarification.


## Shared Personal invoice conversation

Inside an accepted shared group, choose **Scan or read an invoice**. Scan a photo/PDF or read each printed line's charged total. With fictional joined members Asha, Kabir and Meera:

> Add paneer 500 split between Asha and Kabir in ratio 2:1; add rice 200 split equally between everyone; GST 5% on food; total 735; paid by Asha.

Follow-ups: “Paneer 600”, “Rice split equally between Kabir and Meera”, or “split the whole bill Asha pays 50% and Kabir pays 25% and Meera pays 25%”. A whole-bill allocation requires “split by items” before changing individual shares. A changed printed total must reconcile before confirmation. Duplicate named items need first/second or an explicit “add another”. Voice and typing change the open draft only. **Check the split** opens the editable shared review; **Good to go** saves it once.

The parser asks about unsupported words rather than promising arbitrary conversation. Read the line's charged total, not a unit-price multiplication. Multiple payers on a single invoice require clarification. PDF scanning reads page 1 only. Close/reopen can retain one editor draft in the same tab; reload before the shared review handoff can lose it.
