import { money } from '../domain.js';
import { matchNames } from '../name-match.js';
import { modeCommand } from '../mode.js';
import { parseKhata, isCompleteKhata, khataAmounts, isKhataConfirm, isKhataCancel, methodIn, prepareKhataText, nonEntrySpeech, collectionMoney } from './khata-parse.js';
import { previewKhata, outstanding, KhataError, METHODS, payeeFor, payoutMode } from './khata-domain.js';
import { MODE_LABELS, LIVE as LIVE_PAYOUTS } from './payouts.js';
import { GST_TYPES, gstIn, hsnValid, inclusiveAnswer, rateAnswer, rateProblem, rateText, ratesOn, splitGst } from './gst.js';
import { addDays, parseDue, resolveDue } from './due-dates.js';
import { khataContext } from './khata-fields.js';
import { amountWords, LARGE_AMOUNT, ENTRY_LABELS, METHOD_LABELS, shortDate } from './khata-words.js';
import { khataSummary, summarySentence } from './summary.js';

// Business voice entries (plan section 5): the same contract as the Personal flow. Words become one proposed entry;
// questions fill what is missing; only a complete preview confirmed by a button or an exact phrase is saved.
// Listening tickets go stale on every change, and unclear words must be accepted before they are used.
const indiaDay = now => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
const DUPLICATE_MS = 10 * 60 * 1000, LINK_TWIN_MS = 48 * 60 * 60 * 1000;
const PAYABLE_KINDS = ['vendor', 'both'], RECEIVABLE_KINDS = ['customer', 'both'];
const SIDE = { credit_sale: 'receivable', payment_received: 'receivable', purchase_credit: 'payable', payment_made: 'payable' };
const KIND_FOR = { credit_sale: 'customer', payment_received: 'customer', purchase_credit: 'vendor', payment_made: 'vendor', expense: 'vendor', payout_request: 'vendor' };
const INTENT_CHOICES = [
  ['credit_sale', 'उधार दिया (sold on credit)'], ['payment_received', 'पेमेंट आया (received)'], ['purchase_credit', 'माल लिया उधार (bought on credit)'],
  ['payment_made', 'पेमेंट किया (paid a supplier)'], ['payout_request', 'देना है (queue a payout)'],
];
// A spoken approval is refused (plan section 6.5): it is not a second factor and could be replayed or imitated.
const APPROVE = /\b(?:approve[ds]?|approval|manzoo?r|manjoo?r|sanction|authori[sz]e)\b|मंज़ूर|मंजूर|अप्रूव/iu;
const APPROVE_REFUSED = 'Voice can’t approve or send money. Open Payouts and approve with your app PIN; a spoken “approve” could be replayed or imitated.';
// “Aaj saare distributors ko settle karo”: every vendor (or every vendor with that role) with dues, as a batch to
// review on the Payouts screen. No amount, so it is never an ordinary entry.
export function batchSettle(text, parties) {
  const words = prepareKhataText(text).toLowerCase();
  if (/\d/u.test(words) || !/\b(?:saare|saari|sabhi|sab|all|every)\b/u.test(words) || !/\b(?:settle|pay|payment|chuka\w*)\b/u.test(words)) return null;
  const roleTag = [...new Set(parties.filter(p => p.kind !== 'customer').flatMap(p => p.roleTags))].find(tag => new RegExp(`\\b${tag}(?:s|on)?\\b`, 'u').test(words)) ?? null;
  return roleTag || /\b(?:vendors?|suppliers?|wholesalers?)\b/u.test(words) ? { roleTag } : null;
}
const DUE_CHOICES = [['days:7', 'In 7 days'], ['days:15', 'In 15 days'], ['month_end', 'End of this month'], ['none', 'No due date']];
// A short spoken answer to “what happened?”, by tense.
function intentAnswer(text) {
  const words = prepareKhataText(text).toLowerCase();
  if (/\b(?:dena hai|dene hai|bhej do|karna hai|pay later|payout|baad mein dena)\b/u.test(words)) return 'payout_request';
  if (/\b(?:udhaa?r (?:diya|diye|de diya)|maal diya|credit sale|sold|becha)\b/u.test(words)) return 'credit_sale';
  if (/\b(?:aaya|aaye|aa gaye|mila|mile|jama|received|got)\b/u.test(words)) return 'payment_received';
  if (/\b(?:liya|liye|kharida|bought|purchased?)\b/u.test(words)) return 'purchase_credit';
  if (/\b(?:payment kiya|paid|diya|diye|de diya)\b/u.test(words)) return 'gave';
  return null;
}

export class KhataFlow {
  constructor({ store, now = () => new Date(), newId = () => crypto.randomUUID(), language = 'hinglish' }) {
    Object.assign(this, { store, now, newId, language });
    this.generation = 0; this.revision = 0; this.wordsChanged = false; this.captureNotice = '';
    this.reset();
  }
  reset(message = 'बोलो या लिखो: “शर्मा ट्रेडर्स को 15,000 का माल उधार दिया, 15 दिन बाद ड्यू”।') {
    this.phase = 'entry'; this.d = null; this.question = null; this.preview = null; this.pending = null; this.unverified = false;
    this.largeOk = false; this.message = message; this.detail = ''; this.note = ''; this.requestId = this.newId();
  }
  get state() { return this.store.state; }
  get today() { return indiaDay(this.now()); }
  get choices() { return this.question?.choices ?? []; }
  get dirty() { return Boolean(this.d) || Boolean(this.pending); }
  get large() { return Boolean(this.preview && this.preview.amount >= LARGE_AMOUNT); }
  get canConfirm() { return this.phase === 'preview' && !this.wordsChanged && (!this.large || this.largeOk); }
  ticket() { return { generation: ++this.generation, phase: this.phase, revision: this.revision }; }
  invalidate() { this.generation++; }
  close() { this.phase = 'cancelled'; this.pending = null; this.invalidate(); }

  // The AI is asked only for a fresh entry the rules could not read completely; never for answers to a question.
  canInterpret(text) {
    if (this.phase !== 'entry' || this.control(text)) return false;
    const command = parseKhata(text);
    return command?.intent !== 'non_entry' && !isCompleteKhata(command);
  }
  interpretationContext() { return khataContext(); }
  control(text) { return isKhataCancel(text) || isKhataConfirm(text) || Boolean(modeCommand(text)) || APPROVE.test(text) || Boolean(batchSettle(text, this.state.parties)); }

  // Speech with a ticket. Unclear or unknown confidence keeps the words for review unless they make a full preview.
  receiveSpeech(text, confidence, ticket) {
    if (!ticket || ticket.generation !== this.generation || ['saving', 'saved', 'cancelled'].includes(this.phase)) return {};
    this.invalidate();
    const unclear = confidence === null || !Number.isFinite(confidence) || confidence < 0.65;
    return this.submit(text, ticket, unclear);
  }
  receiveInterpretation(result, text, ticket, uncertain = false) {
    if (!ticket || ticket.generation !== this.generation || ['saving', 'saved', 'cancelled'].includes(this.phase)) return {};
    this.invalidate();
    const [first, ...more] = result?.entries ?? [];
    if (!first || nonEntrySpeech(text)) return this.submit(text, ticket, uncertain);
    this.pending = null;
    const action = this.start({ ...first }, text, uncertain);
    if (more.length) this.note = `I heard ${more.length + 1} entries; this is the first. Say the next one after saving.`;
    return action;
  }

  // Typed or spoken words. Short answers fill the open question; anything else starts a new entry.
  submit(text, ticket = { phase: this.phase, revision: this.revision }, unclear = false) {
    if (typeof text !== 'string' || !text.trim() || text.length > 800 || ['saving', 'saved', 'cancelled'].includes(this.phase)) return {};
    text = text.trim();
    // Cancel drops the draft; the dialog stays ready for the next entry.
    if (isKhataCancel(text)) { this.reset('Cancelled. Nothing was saved. Say or type the next entry.'); this.invalidate(); return { cancel: true }; }
    // Never a confirmation either: an open payout preview stays as it is.
    if (APPROVE.test(text)) {
      if (this.dirty) { this.message = APPROVE_REFUSED; this.detail = 'Nothing was approved. Your entry is kept.'; } else { this.reset(APPROVE_REFUSED); this.detail = 'Nothing was approved or sent.'; }
      return { refused: 'approve' };
    }
    if (isKhataConfirm(text)) {
      if (this.phase === 'preview' && ticket.phase === 'preview' && ticket.revision === this.revision && !this.pending && !this.unverified && !unclear) return this.confirm();
      this.message = this.unverified || unclear ? 'Check the words, then tap “Words are correct · Good to go”.' : 'Nothing to save yet. Finish the entry first.';
      return {};
    }
    if (nonEntrySpeech(text)) {
      // Exact negative answers to these questions change an option on an existing draft.
      // An entire negated transaction must never be used as an affirmative answer.
      const field = this.question?.field, words = prepareKhataText(text).toLowerCase();
      if (field === 'repeat' && /^(?:no|nahi)$/u.test(words)) return this.apply('repeat:no');
      if (field === 'due' && /^(?:no|no due date|koi nahi|nahi)$/u.test(words)) return this.apply('due:none');
      if (field?.startsWith('gst-') && /^(?:without gst|no gst|bina gst|gst nahin?)$/u.test(words)) return this.apply('gst:none');
      const safe = parseKhata(text);
      if (safe.intent === 'non_entry') {
        const message = { negative: 'This describes a payment that did not happen.', question: 'Check the party ledger to see whether a payment was recorded.', conditional: 'This describes a possible payment.' }[safe.reason];
        this.reset(message);
        this.detail = 'Nothing was recorded. To record a payment, state who paid and the amount.';
        this.invalidate();
        return { refused: 'non-entry' };
      }
      return this.start(safe, text, unclear);
    }
    const mode = modeCommand(text);
    if (mode) {
      if (this.dirty) { this.message = 'Finish or cancel this entry before switching mode.'; return {}; }
      return { navigate: 'mode', mode };
    }
    // Accepting unclear words: the same words, unchanged, a second time.
    if (this.pending) {
      if (text === this.pending.text) unclear = false;
      this.pending = null;
    }
    // An unclear answer to an open question waits for the words to be checked; the draft is kept.
    if (unclear && this.phase === 'clarification' && this.question) {
      this.pending = { text }; this.message = 'Check these words. Edit them if needed, then tap Continue.'; this.revision++;
      return { review: true };
    }
    if (this.phase === 'clarification' && this.question) {
      const answered = this.answer(text);
      if (answered) return answered;
    }
    return this.begin(text, unclear);
  }
  begin(text, unclear) {
    const batch = unclear ? null : batchSettle(text, this.state.parties);
    if (batch) { this.reset('Vendor dues are listed on the Payouts screen. Check them, then tap Queue. Approving still needs your app PIN.'); this.detail = 'Nothing was saved.'; return { payouts: batch }; }
    const command = parseKhata(text);
    if (!command || command.intent === 'unknown') {
      if (unclear) return this.hold(text);
      this.reset('I could not read an entry there. Try “रमेश से 4,500 UPI पे आए” or type it.');
      this.detail = `Heard: “${text}”`;
      return {};
    }
    return this.start(command, text, unclear);
  }
  hold(text) {
    this.d = null; this.question = null; this.preview = null; this.phase = 'entry';
    this.pending = { text }; this.message = 'Check these words. Edit them if needed, then tap Continue.'; this.revision++;
    return { review: true };
  }

  // A proposed command (rules or AI) becomes the draft; questions fill the gaps.
  start(command, text, unclear) {
    this.requestId = this.newId(); this.note = ''; this.detail = ''; this.largeOk = false;
    if (['collect_request', 'reminder_request'].includes(command.intent)) {
      const moneyFields = collectionMoney(text);
      command = { ...command, ...moneyFields, uncertain: [...(command.uncertain ?? []).filter(f => f !== 'amount'), ...moneyFields.uncertain] };
    }
    this.d = { ...command, words: text, uncertain: [...(command.uncertain ?? [])], partyId: null, newParty: null, settle: null, dueOn: undefined, repeatOk: false, gaveAs: null, gst: gstIn(prepareKhataText(text)) };
    if (this.d.amounts?.length > 1 && this.d.amount === null) this.d.uncertain = this.d.uncertain.filter(f => f !== 'amount');
    this.unverified = unclear;
    return this.advance();
  }
  ask(field, message, choices = [], detail = '') {
    if (this.unverified) return this.hold(this.d.words);
    this.phase = 'clarification'; this.question = { field, choices }; this.message = message; this.detail = detail; this.preview = null; this.revision++;
    return { question: true };
  }
  party() { return this.d.partyId ? this.state.parties.find(p => p.id === this.d.partyId) : this.d.newParty; }

  advance() {
    const d = this.d;
    if (d.intent === 'summary_query') {
      if (d.period) return this.summary(d.period);
      this.reset('Choose a report for today, yesterday, the day before yesterday, this or last week, or this or last month.');
      return {};
    }
    // “Sharma ka QR banao”, “Ramesh ko reminder bhejo”: open the collect screen for that customer. Nothing is sent.
    if (d.intent === 'collect_request' || d.intent === 'reminder_request') {
      if (!d.partyId) { const asked = this.resolveParty(); if (asked) return asked; }
      if (d.amount === null && (d.uncertain.includes('amount') || d.amounts.length > 1)) {
        return this.ask('amount', 'How much should this payment link request? Say one amount in rupees.');
      }
      const party = this.party(), remind = d.intent === 'reminder_request';
      if (!['customer', 'both'].includes(party.kind)) { this.reset(`Payment links and reminders are for customers; ${party.displayName} is a ${party.kind}.`); return {}; }
      const words = prepareKhataText(d.words);
      if (parseDue(words) || /\b(?:tomorrow|next week|next month)\b/iu.test(words)) {
        this.reset(`Simulated pay links expire after seven days. To request ${d.amount === null ? 'the outstanding balance' : money(d.amount)} from ${party.displayName} with that expiry, repeat the request without a date.`); return {};
      }
      const due = outstanding(this.state, party.id, 'receivable');
      if (d.amount !== null && due === 0) { this.reset(`Nothing is due from ${party.displayName}.`); return {}; }
      if (d.amount !== null && d.amount > due) {
        return this.ask('amount', `${party.displayName} owes ${money(due)}. Choose an amount up to that balance or cancel.`);
      }
      this.reset(remind ? `Reminder for ${party.displayName}: tap WhatsApp or SMS, then send it yourself.` : `Pay link for ${party.displayName}.`);
      return { collect: party.id, remind, ...(d.amount === null ? {} : { amount: d.amount }) };
    }
    if (d.intent === 'reversal') return this.reversal();
    if (!d.intent || d.uncertain.includes('intent')) {
      return this.ask('intent', `What happened${d.amount ? ` with ${money(d.amount)}` : ''}? दिया, लिया, आया या देना है?`, INTENT_CHOICES.map(([value, label]) => ({ value: `__k:intent:${value}`, label })));
    }
    if (d.intent !== 'party_balance_query' && (d.amount === null || d.uncertain.includes('amount'))) {
      const options = (d.amounts?.length > 1 ? d.amounts : d.amount !== null ? [{ paise: d.amount }] : []).map(a => ({ value: `__k:amount:${a.paise}`, label: `${money(a.paise)} · ${amountWords(a.paise)}` }));
      return this.ask('amount', options.length > 1 ? 'Which amount is this entry? One entry at a time.' : 'Kitne rupaye? Say or type the amount.', options);
    }
    if (d.intent !== 'expense' && !d.partyId && !d.newParty) {
      const asked = this.resolveParty();
      if (asked) return asked;
    }
    if (d.intent === 'party_balance_query') return this.balance();
    const party = this.party();
    if (d.intent === 'gave') {
      const asked = this.resolveGave(party);
      if (asked) return asked;
    }
    if (party && !this.d.newParty) {
      const kinds = d.intent === 'payout_request' || d.intent === 'expense' || SIDE[d.intent] === 'payable' ? PAYABLE_KINDS : RECEIVABLE_KINDS;
      if (!kinds.includes(party.kind)) {
        const what = d.intent === 'payout_request' ? 'Payouts go to vendors' : kinds === PAYABLE_KINDS ? 'Purchases and supplier payments need a vendor' : 'उधार and money received need a customer';
        return this.ask('party', `${what}, and ${party.displayName} is a ${party.kind}. Choose another name or say it again.`, [], 'Nothing was saved.');
      }
    }
    if (d.uncertain.includes('method')) {
      return this.ask('method', 'How was it paid?', [...METHODS.map(m => ({ value: `__k:method:${m}`, label: METHOD_LABELS[m] })), { value: '__k:method:none', label: 'Not said' }]);
    }
    if (d.uncertain.includes('date')) {
      return this.ask('date', 'When did this happen?', [{ value: '__k:date:0', label: 'Today' }, { value: '__k:date:1', label: 'Yesterday' }, { value: '__k:date:2', label: 'Day before yesterday' }]);
    }
    if ((d.intent === 'credit_sale' || d.intent === 'purchase_credit') && d.dueOn === undefined) {
      if (d.due && !d.uncertain.includes('due')) {
        const on = d.due.kind ? resolveDue(d.due, this.today) : null;
        if (on) d.dueOn = on;
        else return this.ask('due', d.due.ask === 'festival' ? `“${d.due.phraseText}”: which date is that? Choose or say a date.` : `Which due date is “${d.due.phraseText}”?`, DUE_CHOICES.map(([value, label]) => ({ value: `__k:due:${value}`, label })));
      } else if (d.uncertain.includes('due')) return this.ask('due', 'When is it due?', DUE_CHOICES.map(([value, label]) => ({ value: `__k:due:${value}`, label })));
      else d.dueOn = null;
    }
    if (d.settlesAll && !d.settle && SIDE[d.intent] && (d.intent === 'payment_received' || d.intent === 'payment_made')) {
      const owed = this.d.newParty ? 0 : outstanding(this.state, this.d.partyId, SIDE[d.intent]);
      const gap = owed - d.amount;
      if (gap > 0) return this.ask('settle', `You said hisaab clear, but ${party.displayName} owes ${money(owed)}. ${money(d.amount)} leaves ${money(gap)}.`, [
        { value: '__k:settle:discount', label: `Discount ${money(gap)}` }, { value: '__k:settle:keep', label: `Keep ${money(gap)} due` }, { value: '__k:settle:edit', label: 'Edit amount' }]);
      if (gap < 0) return this.ask('settle', `You said hisaab clear, but only ${money(owed)} is due. The extra ${money(-gap)} would be an advance.`, [
        { value: '__k:settle:advance', label: `Keep ${money(-gap)} as advance` }, { value: '__k:settle:edit', label: 'Edit amount' }]);
      d.settle = 'exact';
    }
    if (d.gst) { const asked = this.resolveGst(); if (asked) return asked; }
    const repeat = d.repeatOk ? null : this.repeated();
    if (repeat) {
      return this.ask('repeat', repeat, [{ value: '__k:repeat:yes', label: 'Add again' }, { value: '__k:repeat:no', label: 'Cancel' }]);
    }
    return this.showPreview();
  }

  // Exact name or alias, then a role tag, then sound-alike suggestions to tap, then a new customer or vendor.
  resolveParty() {
    const d = this.d, parties = this.state.parties;
    const kind = d.intent === 'gave' ? null : KIND_FOR[d.intent] ?? null;
    // Questions and pay links only look people up; new customers come from entries.
    const lookupOnly = ['collect_request', 'reminder_request', 'party_balance_query'].includes(d.intent);
    const fresh = name => lookupOnly ? [] : [kind !== 'vendor' && { value: `__k:new:customer:${name}`, label: `New customer: ${name}` }, kind !== 'customer' && { value: `__k:new:vendor:${name}`, label: `New vendor: ${name}` }].filter(Boolean);
    const pick = list => list.map(p => ({ value: `__k:party:${p.id}`, label: `${p.displayName} · ${p.kind}` }));
    const role = d.roleText ?? (d.partyText && !/\s/u.test(d.partyText.trim()) ? d.partyText.trim().toLowerCase().replace(/s$/u, '') : null);
    const tagged = role ? parties.filter(p => p.roleTags.some(tag => tag === role || tag === role.replace(/s$/u, ''))) : [];
    if (d.partyText) {
      const { exact, suggestions } = matchNames(prepareKhataText(d.partyText), parties.map(p => ({ id: p.id, name: p.displayName, aliases: p.aliases, party: p })));
      if (exact.length === 1 && !d.uncertain.includes('party')) { d.partyId = exact[0].id; return null; }
      if (exact.length > 1) return this.ask('party', `Which ${d.partyText}?`, pick(exact.map(e => e.party)));
      if (!exact.length && tagged.length === 1 && !d.uncertain.includes('party')) { d.partyId = tagged[0].id; return null; }
      const options = [...pick([...exact.map(e => e.party), ...suggestions.map(s => s.person.party), ...tagged].filter((p, i, all) => all.indexOf(p) === i)), ...fresh(d.partyText.trim())];
      if (!options.length) { this.reset(`${d.partyText} is not in your khata.`); return {}; }
      return this.ask('party', exact.length || suggestions.length || tagged.length ? `Did you mean one of these for “${d.partyText}”?` : `${d.partyText} is not in your khata yet. Add them?`, options);
    }
    if (d.roleText) {
      if (tagged.length === 1) { d.partyId = tagged[0].id; return null; }
      if (tagged.length > 1) return this.ask('party', `Which ${d.roleText} वाले?`, pick(tagged));
      return this.ask('party', `No vendor is tagged “${d.roleText}”. Say their name.`);
    }
    return this.ask('party', 'Kiske saath? Say the customer or vendor name.');
  }
  // “X ko 1,200 diya” without “udhaar”: a customer took goods on credit; a vendor was paid against dues or for a service.
  resolveGave(party) {
    const d = this.d;
    if (d.gaveAs) { d.intent = d.gaveAs; return null; }
    const choices = [{ value: '__k:gave:credit_sale', label: 'उधार दिया (customer)' }, { value: '__k:gave:payment_made', label: 'Paid against dues (vendor)' }, { value: '__k:gave:expense', label: 'Expense (vendor service)' }];
    if (this.d.newParty) {
      d.intent = this.d.newParty.kind === 'customer' ? 'credit_sale' : 'expense';
      return null;
    }
    if (party.kind === 'customer') { d.intent = 'credit_sale'; return null; }
    const owed = outstanding(this.state, party.id, 'payable');
    if (party.kind === 'vendor' && owed === 0) { d.intent = 'expense'; return null; }
    if (party.kind === 'vendor' && owed >= d.amount) { d.intent = 'payment_made'; return null; }
    return this.ask('gave', `What was ${money(d.amount)} to ${party.displayName} for?${owed ? ` You owe them ${money(owed)}.` : ''}`, party.kind === 'vendor' ? choices.slice(1) : choices);
  }
  repeated() {
    const d = this.d, since = this.now().getTime() - DUPLICATE_MS, type = d.intent, amount = this.tax()?.total ?? d.amount;
    if (!d.partyId) return null;
    const recent = time => Date.parse(time) >= since, again = 'Looks like a repeat of an entry from the last 10 minutes. Add again?';
    if (type === 'payout_request') return this.state.payouts.some(p => p.partyId === d.partyId && p.amount === amount && recent(p.createdAt)) ? again : null;
    if (this.state.entries.some(e => e.partyId === d.partyId && e.amount === amount && e.type === type && e.status !== 'void' && recent(e.createdAt))) return again;
    // The same UPI money may already be in from a payment link (up to 48 hours back, like the webhook's own twin check).
    const linked = type === 'payment_received' && (!d.method || d.method === 'upi') && this.state.entries.find(e => e.partyId === d.partyId && e.amount === amount && e.type === type
      && e.status !== 'void' && ['webhook', 'simulation'].includes(e.source) && this.now().getTime() - Date.parse(e.createdAt) <= LINK_TWIN_MS);
    return linked ? `${money(amount)} already came in by UPI on a payment link (${shortDate(linked.occurredOn)}). Add it again?` : null;
  }
  // GST said in the words (plan section 5.5): only on sales, purchases and expenses, and only while a GSTIN is saved.
  // A missing rate, a removed slab (“12% was removed…”), inside-or-on-top and a bad HSN length become questions.
  gstOn() { return Boolean(this.d.gst && GST_TYPES.includes(this.d.intent) && this.state.merchant.gstin); }
  resolveGst() {
    const d = this.d, g = d.gst, on = addDays(this.today, -(d.daysAgo ?? 0));
    if (!this.gstOn()) return null;
    const none = { value: '__k:gst:none', label: 'Without GST' }, rates = list => list.map(bp => ({ value: `__k:gst:rate:${bp}`, label: rateText(bp) }));
    if (g.rateBp === null) return this.ask('gst-rate', 'Which GST rate?', [...rates(ratesOn(on)), none]);
    const problem = rateProblem(g.rateBp, on);
    if (problem) { g.rateBp = null; return this.ask('gst-rate', problem.message, [...rates(problem.choices), none]); }
    if (g.inclusive === null) return this.ask('gst-mode', `Is GST inside ${money(d.amount)}, or added on top?`, [
      { value: '__k:gst:inclusive', label: `GST included in ${money(d.amount)}` }, { value: '__k:gst:exclusive', label: `Add ${rateText(g.rateBp)} on top` }, none]);
    if (g.hsn !== null && !hsnValid(g.hsn)) return this.ask('gst-hsn', 'An HSN code has 4, 6 or 8 digits. Say it again, or skip it.', [{ value: '__k:gst:hsn', label: 'Skip HSN' }, none]);
    return null;
  }
  // The entry total and its tax record, once rate and inside-or-on-top are known. Unknown place of supply: same state.
  tax() {
    const d = this.d, g = d.gst;
    if (!this.gstOn() || g.rateBp === null || g.inclusive === null || d.amount === null) return null;
    const split = splitGst({ amount: d.amount, rateBp: g.rateBp, inclusive: g.inclusive, interState: g.interState === true });
    const record = { rateBp: g.rateBp, inclusive: g.inclusive, taxable: split.taxable, cgst: split.cgst, sgst: split.sgst, igst: split.igst, treatment: g.interState ? 'inter_state' : 'intra_state' };
    if (g.hsn && hsnValid(g.hsn)) record.hsn = g.hsn;
    return { total: split.total, record };
  }
  gstText(tax) {
    const t = tax.record, parts = t.treatment === 'inter_state' ? `IGST ${money(t.igst)}` : `CGST ${money(t.cgst)} + SGST ${money(t.sgst)}`;
    return `${rateText(t.rateBp)} ${t.inclusive ? 'included' : 'added'} · taxable ${money(t.taxable)} · ${parts}${t.hsn ? ` · HSN ${t.hsn}` : ''}`;
  }

  // Answers to the open question, by tap (__k: values, only those offered) or by words.
  choose(value) {
    if (this.phase !== 'clarification' || !this.choices.some(c => c.value === value)) return {};
    this.invalidate();
    return this.apply(value.slice(4));
  }
  apply(answer) {
    const d = this.d, [field, ...rest] = answer.split(':'), value = rest.join(':');
    const clear = name => { d.uncertain = d.uncertain.filter(f => f !== name); };
    switch (field) {
      case 'intent': d.intent = value; clear('intent'); break;
      case 'amount': d.amount = Number(value); clear('amount'); break;
      case 'party': d.partyId = value; d.newParty = null; clear('party'); break;
      case 'new': {
        const [kind, ...name] = value.split(':');
        d.newParty = { id: `p-${this.newId()}`, displayName: name.join(':').trim().slice(0, 80), kind, aliases: [], roleTags: d.roleText && /^[a-z][a-z-]{1,23}$/u.test(d.roleText) ? [d.roleText] : [] };
        d.partyId = null; clear('party'); break;
      }
      case 'gave': d.gaveAs = value; break;
      case 'method': d.method = value === 'none' ? null : value; clear('method'); break;
      case 'date': d.daysAgo = Number(value); clear('date'); break;
      case 'due': {
        clear('due');
        if (value === 'none') d.dueOn = null;
        else if (value === 'month_end') d.dueOn = resolveDue({ kind: 'month_end', n: null }, this.today);
        else d.dueOn = addDays(this.today, Number(value.split(':')[1]));
        break;
      }
      case 'settle':
        if (value === 'edit') { d.settle = null; d.amount = null; break; }
        d.settle = value; break;
      case 'gst': {
        const [what, rate] = value.split(':');
        if (what === 'none') d.gst = null;
        else if (what === 'rate') d.gst.rateBp = Number(rate);
        else if (what === 'hsn') d.gst.hsn = null;
        else d.gst.inclusive = what === 'inclusive';
        break;
      }
      case 'repeat':
        if (value === 'no') { this.reset('Not added again. Nothing was saved.'); return { cancel: true }; }
        d.repeatOk = true; break;
      case 'ledger': return { partyBalance: value };
      default: return {};
    }
    return this.advance();
  }
  answer(text) {
    const field = this.question.field, d = this.d, words = prepareKhataText(text);
    // A full new command while a question is open starts over instead of being read as an answer.
    const fresh = parseKhata(text);
    if (isCompleteKhata(fresh) && !['party'].includes(field)) return null;
    const offered = this.choices.find(c => c.label.toLowerCase() === words.trim().toLowerCase());
    if (offered) return this.apply(offered.value.slice(4));
    if (field === 'intent') { const intent = intentAnswer(text); return intent ? this.apply(`intent:${intent}`) : this.again(); }
    if (field === 'amount' && ['collect_request', 'reminder_request'].includes(d.intent)) {
      const { amount } = collectionMoney(words);
      return amount === null ? this.again('Say one positive rupee amount, such as “750 rupees”.') : this.apply(`amount:${amount}`);
    }
    if (field === 'amount' || (field === 'settle' && d.amount === null)) {
      const found = khataAmounts(words);
      if (found.length !== 1) return this.again('Say one amount, like “4,500”.');
      d.amount = found[0].paise; d.uncertain = d.uncertain.filter(f => f !== 'amount'); return this.advance();
    }
    if (field === 'party') {
      if (isCompleteKhata(fresh)) return null;
      d.partyId = null; d.newParty = null;
      d.partyText = fresh?.partyText ?? text.replace(/\s+(?:ko|se|ne|ka|ki|ke)$/iu, '').trim(); d.roleText = fresh?.roleText ?? null; d.uncertain = d.uncertain.filter(f => f !== 'party');
      return this.advance();
    }
    if (field === 'method') { const method = methodIn(text); return method ? this.apply(`method:${method}`) : this.again(); }
    if (field === 'due') {
      if (/^(?:no|none|no due date|koi nahi|nahi)$/iu.test(words.trim())) return this.apply('due:none');
      const due = parseDue(words), on = due?.kind ? resolveDue(due, this.today) : /^20\d\d-\d\d-\d\d$/u.test(words.trim()) && words.trim() >= this.today ? words.trim() : null;
      if (!on) return this.again('Say a due date like “15 दिन बाद” or “महीने के एंड तक”, or tap a choice.');
      d.dueOn = on; d.uncertain = d.uncertain.filter(f => f !== 'due'); return this.advance();
    }
    if (field === 'gave') { const intent = intentAnswer(text); return intent === 'credit_sale' || intent === 'expense' ? this.apply(`gave:${intent}`) : /expense|kharcha|service/iu.test(words) ? this.apply('gave:expense') : /dues|payment/iu.test(words) ? this.apply('gave:payment_made') : this.again(); }
    if (field.startsWith('gst-') && /^(?:without gst|no gst|bina gst|gst nahi|gst nahin)$/iu.test(words.trim())) return this.apply('gst:none');
    if (field === 'gst-rate') { const rate = rateAnswer(words); if (rate === null) return this.again('Say a rate like “18%”, or tap a choice.'); d.gst.rateBp = rate; return this.advance(); }
    if (field === 'gst-mode') { const inclusive = inclusiveAnswer(words); return inclusive === null ? this.again('Say “GST milake” if it is inside the amount, or “plus GST” to add it.') : this.apply(`gst:${inclusive ? 'inclusive' : 'exclusive'}`); }
    if (field === 'gst-hsn') {
      const code = /^(?:hsn\s*)?(\d{4}|\d{6}|\d{8})$/iu.exec(words.trim())?.[1];
      if (code) { d.gst.hsn = code; return this.advance(); }
      return /^(?:skip|no|nahi|chhodo)$/iu.test(words.trim()) ? this.apply('gst:hsn') : this.again();
    }
    if (field === 'repeat') return /^(?:yes|haan|add again|phir se)$/iu.test(words.trim()) ? this.apply('repeat:yes') : /^(?:no|nahi|cancel)$/iu.test(words.trim()) ? this.apply('repeat:no') : this.again();
    return null;
  }
  again(hint = 'Tap a choice, or say it again.') { this.detail = hint; this.revision++; return {}; }

  payoutRoom(partyId) {
    const waiting = this.state.payouts.reduce((sum, p) => p.partyId === partyId && LIVE_PAYOUTS.includes(p.status) ? sum + p.amount : sum, 0);
    return { waiting, room: (partyId ? outstanding(this.state, partyId, 'payable') : 0) - waiting };
  }
  // Builds the save request and checks it against the ledger. A failure keeps the draft and says why.
  request() {
    const d = this.d, party = this.party(), createdAt = this.now().toISOString(), occurredOn = addDays(this.today, -(d.daysAgo ?? 0));
    const request = { requestId: this.requestId, entries: [], newParties: d.newParty ? [d.newParty] : [], payouts: [] };
    const partyId = party?.id ?? null;
    if (d.intent === 'payout_request') {
      // One payout may be an advance (shown in the preview), but payouts never stack past what the vendor is owed:
      // with one already waiting, a second can only cover what is left.
      const { waiting, room } = this.payoutRoom(partyId);
      if (waiting && d.amount > room) throw new KhataError('payout-limit', room > 0 ? `${party.displayName} is owed ${money(room)} more after ${money(waiting)} already waiting for approval. Queue at most that.` : `Nothing more is owed to ${party.displayName}: ${money(waiting)} is already waiting for approval.`);
      request.payouts.push({ id: `q-${this.requestId}`, partyId, amount: d.amount, requestedOn: this.today, createdAt, source: 'voice' });
      return request;
    }
    const tax = this.tax();
    const entry = { id: `k-${this.requestId}`, type: d.intent, partyId: d.intent === 'expense' && !party ? null : partyId, amount: tax?.total ?? d.amount, occurredOn, createdAt, source: 'voice' };
    if (tax) entry.tax = tax.record;
    if ((d.intent.startsWith('payment') || d.intent === 'expense') && d.method) entry.method = d.method;
    if ((d.intent === 'credit_sale' || d.intent === 'purchase_credit') && d.dueOn) entry.dueOn = d.dueOn < occurredOn ? occurredOn : d.dueOn;
    if (d.item) entry.item = d.item.slice(0, 60);
    if (d.quantity) entry.quantity = d.quantity.slice(0, 40);
    if (d.reference) entry.reference = d.reference.slice(0, 40);
    if (d.intent === 'expense') entry.description = (d.description ?? (party ? `Paid ${party.displayName}` : 'Expense')).slice(0, 120);
    request.entries.push(entry);
    if (d.settle === 'discount') {
      const owed = outstanding(this.state, partyId, SIDE[d.intent]);
      request.entries.push({ id: `k-${this.requestId}-discount`, type: 'adjustment', side: SIDE[d.intent], partyId, amount: owed - d.amount, occurredOn, createdAt, source: 'voice', description: 'Discount: hisaab clear' });
    }
    return request;
  }
  showPreview() {
    const d = this.d, party = this.party();
    let request, result;
    try { request = this.request(); result = previewKhata(this.state, request); }
    catch (error) {
      if (!(error instanceof KhataError)) throw error;
      return this.ask('repair', error.message, [{ value: '__k:settle:edit', label: 'Edit amount' }], 'Nothing was saved. Change the words or cancel.');
    }
    const after = result.parties.find(p => p.id === party?.id);
    // A payout above what the vendor is owed shows its extra as an advance before anyone approves it.
    const advance = d.intent === 'payout_request' ? Math.max(0, d.amount - Math.max(0, this.payoutRoom(party?.id).room)) : Object.values(result.advance ?? {}).reduce((a, b) => a + b, 0);
    const settled = result.allocations.reduce((sum, a) => request.entries.some(e => e.id === a.paymentId) ? sum + a.amount : sum, 0);
    const amount = request.entries[0]?.amount ?? d.amount, tax = this.tax();
    // GST said but not recorded is shown, so “plus GST” never quietly becomes a smaller entry.
    const gst = tax ? this.gstText(tax) : !d.gst ? null : !GST_TYPES.includes(d.intent) ? 'Not recorded: GST goes on the sale or purchase, not the payment.' : 'Not recorded: GST is off. Add your GSTIN under GST settings.';
    this.preview = {
      request: { ...request, expectedVersions: result.expectedVersions }, label: d.intent === 'payout_request' ? ENTRY_LABELS.payout_request : ENTRY_LABELS[d.intent],
      party: party ? `${party.displayName}${d.newParty ? ` · new ${party.kind}` : ''}` : null, amount, amountText: money(amount), amountWords: amountWords(amount),
      method: d.method ? METHOD_LABELS[d.method] : null, due: request.entries[0]?.dueOn ? shortDate(request.entries[0].dueOn) : null, item: d.item,
      date: request.entries[0]?.occurredOn && request.entries[0].occurredOn !== this.today ? shortDate(request.entries[0].occurredOn) : null,
      discount: d.settle === 'discount' ? money(request.entries[1].amount) : null, settled: settled ? money(settled) : null, advance: advance ? money(advance) : null,
      balance: after ? { before: after.before, after: after.after } : null,
      payout: d.intent === 'payout_request', payee: d.intent === 'payout_request' ? this.payeeText(party, d.amount) : null, words: d.words,
      gst, placeOfSupply: tax && d.gst.interState === null ? 'Not known, so CGST + SGST. Add “IGST” to your words for another state.' : null,
    };
    this.phase = 'preview'; this.question = null; this.revision++;
    this.message = d.intent === 'payout_request' ? 'Check the payout request. It needs approval on the Payouts screen before any money moves.' : 'Check the entry, then tap Good to go.';
    this.detail = '';
    return { preview: true };
  }
  // Where the money would go, from the vendor's saved details only; the sentence never supplies bank details.
  payeeText(party, amount) {
    const payee = party && !this.d.newParty ? payeeFor(this.state, party.id) : null;
    if (!payee) return 'No saved bank or UPI details yet. Add them on Payouts before approval.';
    const mode = payoutMode(payee, amount);
    return `${payee.label} · ${mode ? MODE_LABELS[mode] : 'over the UPI limit, needs bank details'} (saved details)`;
  }
  confirm(fromButton = false) {
    if (this.phase !== 'preview' || !this.preview || this.wordsChanged || this.pending) return {};
    if (this.unverified && !fromButton) { this.message = 'Check the words, then tap “Words are correct · Good to go”.'; return {}; }
    if (this.large && !this.largeOk) { this.message = `Tick the box to confirm ${this.preview.amountText} (${this.preview.amountWords}).`; return {}; }
    this.unverified = false; this.phase = 'saving';
    return { save: true, request: structuredClone(this.preview.request) };
  }
  saved() {
    const done = this.preview?.payout ? 'Payout request queued for approval. No money was sent.' : `${this.preview?.label ?? 'Entry'} saved.`;
    this.reset(`${done}${this.note ? ` ${this.note}` : ''} Say or type the next entry.`);
    this.invalidate();
    return {};
  }
  // A failed save keeps the draft. A changed balance rebuilds the preview from the latest ledger.
  failed(error) {
    this.phase = 'preview';
    if (error?.code === 'conflict' && this.d) { this.requestId = this.newId(); const action = this.showPreview(); this.message = 'Balance changed since preview. Review again.'; return action; }
    this.message = 'Not saved. Your entry is kept; try again.'; this.detail = error?.message ?? '';
    return {};
  }

  summary(period) {
    const sentence = summarySentence(khataSummary(this.state, this.today, { period }), this.language === 'en' ? 'en' : 'hi');
    this.reset(sentence); this.detail = 'Nothing was saved.';
    return { summary: period };
  }
  balance() {
    const party = this.party();
    if (!party || this.d.newParty) { this.reset(`${this.d.partyText ?? 'That name'} is not in your khata.`); return {}; }
    const b = party.balance;
    const id = party.id;
    this.reset(b > 0 ? `${party.displayName}: लेना है ${money(b)}.` : b < 0 ? `${party.displayName}: देना है ${money(-b)}.` : `${party.displayName}: hisaab clear, nothing due.`);
    this.question = { field: 'ledger', choices: [{ value: `__k:ledger:${id}`, label: `Open ledger: ${party.displayName}` }] };
    this.phase = 'clarification';
    return { partyBalance: id, quiet: true };
  }
  // “Pichli entry galat thi”: reverses the latest voice or manual entry that is still standing.
  reversal() {
    const last = [...this.state.entries].reverse().find(e => e.status !== 'void' && e.type !== 'reversal' && e.type !== 'adjustment' && ['voice', 'manual'].includes(e.source));
    if (!last) { this.reset('There is no entry to undo.'); return {}; }
    const party = this.state.parties.find(p => p.id === last.partyId);
    Object.assign(this.d, { intent: 'reversal', amount: last.amount, partyId: last.partyId, original: last });
    const createdAt = this.now().toISOString();
    const request = { requestId: this.requestId, entries: [{ id: `k-${this.requestId}`, type: 'reversal', reversesId: last.id, partyId: last.partyId, amount: last.amount, occurredOn: this.today, createdAt, source: 'voice', description: `Reverses: ${ENTRY_LABELS[last.type]}` }] };
    let result;
    try { result = previewKhata(this.state, request); }
    catch (error) { if (!(error instanceof KhataError)) throw error; this.reset(error.message); this.detail = 'Nothing was saved.'; return {}; }
    const after = result.parties.find(p => p.id === party?.id);
    this.preview = {
      request: { ...request, expectedVersions: result.expectedVersions }, label: `Undo: ${ENTRY_LABELS[last.type]}`, party: party?.displayName ?? null, amount: last.amount,
      amountText: money(last.amount), amountWords: amountWords(last.amount), method: null, due: null, item: last.item ?? null, date: shortDate(last.occurredOn),
      discount: null, settled: null, advance: null, balance: after ? { before: after.before, after: after.after } : null, payout: false, words: this.d.words,
    };
    this.phase = 'preview'; this.question = null; this.revision++;
    this.message = 'This marks the last entry void and undoes its settlements. Tap Good to go to confirm.';
    return { preview: true };
  }
}
