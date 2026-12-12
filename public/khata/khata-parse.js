import { numberToken, parseMoney } from '../numbers.js';
import { clean, digits, isConfirm, isCancel } from '../language.js';
import { toHinglish } from '../hinglish.js';
import { parseDue, decimalMoney } from './due-dates.js';

// Rule-based fast path for Business voice entries (plan sections 5.1–5.2). It reads Hinglish and simple English
// into the same shape as the AI's khata_command entry, so both paths are checked and resolved the same way.
// The tense decides the intent: diya/liya/aaye = done; dena hai/karna hai/bhej do = to do; no verb = ask.
const B = '(?<![\\p{L}\\p{M}\\p{N}])', E = '(?![\\p{L}\\p{M}\\p{N}])';
const pattern = (list, flags = 'iu') => new RegExp(`${B}(?:${list})${E}`, flags);
const GAVE = 'de\\s+diya|de\\s+diye|de\\s+di|diya|diye|diyaa|dia|di|gave|given|sold';
const GOT = 'aa\\s+gaye|aa\\s+gaya|aa\\s+gye|aa\\s+gayi|aagaye|aaye|aaya|aye|aya|mil\\s+gaye|mil\\s+gaya|mile|mila|mili|jama\\s+kar\\s+diye|jama\\s+kar\\s+diya|jama\\s+kiye|jama\\s+kiya|jama\\s+hue|jama\\s+hua|jama|wapas\\s+kiye|wapas\\s+kiya|wapas\\s+aaye|lauta\\s+diye|lauta\\s+diya|received|got';
const TOOK = 'le\\s+liya|le\\s+liye|liya|liye|li|kharida|kharide|khareeda|khareede|mangwaya|mangaya|bought|purchased|took';
const TODO = 'dena\\s+hai|dena\\s+h|dene\\s+hain|dene\\s+hai|deni\\s+hai|karna\\s+hai|karne\\s+hain|bhejna\\s+hai|bhej\\s+do|bhej\\s+dena|de\\s+do|kar\\s+do|chukana\\s+hai|chuka\\s+do|pay\\s+karna\\s+hai|pay\\s+kar\\s+do|need\\s+to\\s+pay|have\\s+to\\s+pay|has\\s+to\\s+pay|must\\s+pay|to\\s+settle';
const CREDIT = 'udhaar|udhar|udhaari|udhari|credit|baad\\s+(?:mein|me|mai)\\s+(?:dega|degi|denge|dengi|de\\s+dega|dena\\s+hai)|on\\s+credit';
const GOODS = 'maal|saman|samaan|stock|goods';
const SETTLES_ALL = '(?:purana|pichla|pura|poora|sara|saara)\\s+hisaa?b(?:\\s+(?:clear|saaf|barabar|khatam|settle|chukta))?|hisaa?b\\s+(?:clear|saaf|barabar|khatam|settle|chukta)|(?:pura|poora|full)\\s+(?:settle|clear|payment)|full\\s+and\\s+final|sab\\s+clear|khata\\s+clear|account\\s+clear|baaki\\s+clear|chukta';
const METHODS = [['card', 'credit\\s+card|debit\\s+card|card|swipe'], ['upi', 'upi|g\\s?pay|google\\s+pay|phone\\s?pe|paytm|bhim|online|qr'], ['cash', 'cash|nakad|nagad|naqad|nakdi|nagdi'], ['bank', 'neft|imps|rtgs|bank\\s+transfer|bank|account\\s+(?:mein|me|main)|transfer'], ['cheque', 'cheque|check|chek|chq']];
const EXPENSES = [['Rent', 'kiraya|kiraaya|kiraye|rent'], ['Electricity', 'bijli(?:\\s+ka)?(?:\\s+bill)?|light\\s+bill|electricity'], ['Chai-paani', 'chai[-\\s]?paani|chai[-\\s]?pani|chai|nashta|snacks'], ['Fuel', 'petrol|diesel|fuel'], ['Salary', 'salary|tankhwah|tankha|pagaar|mazdoori|labour|labor|wages'], ['Expense', 'kharcha|kharch|kharche|expenses?']];
const PREVIOUS = 'pichh?a?le|pichhla|pichhala';
const WEEK = 'hafte|hafta|haphate|haphte';
const MONTH = 'mahine|mahina';
const SUMMARY = '(?:aaj|kal|para?so[nm]?|(?:is|'+PREVIOUS+')\\s+(?:'+WEEK+'|'+MONTH+')|din)\\s+ka\\s+hisaa?b|aaj\\s+kitna|kitna\\s+udhaa?r\\s+baaki|kitna\\s+settle|aaj\\s+ki\\s+(?:summary|report)|(?:today|yesterday)(?:[’\']s)?\\s+(?:summary|hisaa?b|report)|(?:daily\\s+)?summary(?:\\s+for\\s+today)?|aaj\\s+ka\\s+summary';
const BALANCE = '(?:ka|ki|ke)\\s+(?:kitna|kitne|balance|hisaa?b|khaa?ta|baaki|bakaya|udhaa?r|ledger)';
const COLLECT = '(?:qr|payment\\s+link|pay\\s+link|link)\\s+(?:banao|bhejo|bana\\s+do|bhej\\s+do|send|create|generate)|(?:send|create|make)\\s+(?:a\\s+)?(?:payment\\s+|pay\\s+)?(?:link|qr)|collect\\s+payment';
const REMIND = 'reminder|yaad\\s+dila(?:o|do)?|tagada|paise\\s+maang(?:o|na)?|remind';
const REVERSAL = '(?:pichli|pichhli|picchli|last|previous|aakhri|akhri|abhi\\s+wali)\\s+entry\\s+(?:galat|cancel|hatao|hata\\s+do|delete|undo|wapas|radd|reverse)|(?:undo|cancel|reverse|delete)\\s+(?:the\\s+)?(?:last|previous)\\s+entry|entry\\s+galat\\s+(?:thi|hai|ho\\s+gayi)';
const ROLE_SUFFIX = /^(?:wale|wala|waale|waala|wali|waali|walo|walon|vale|vala|waley)$/iu;
// Words that end a name when reading backwards from ko/se/ne/ka (fillers, verbs, money, goods, time).
const STOP = new Set(('maine mene humne hamne hum main mai mein me aaj kal parso abhi aur and phir then toh to ki ka ke ne se ko hai hain tha the bhi i we today yesterday ok okay haan please a an is '
  + 'um umm uh uhh hmm hmmm erm acha accha achha '
  + 'maal saman samaan stock goods udhaar udhar udhari udhaari credit wapas baaki baad purana hisaab hisab clear due payment pay link qr reminder paise paisa entry din hafte mahine week month '
  + 'diya diye di de dena liya liye li le lena aaye aaya mile mila jama bheja bhej kiya kiye kar karo gave paid received got pay from for on of with by my our sold bought '
  + 'cash nakad nagad upi bank cheque card online rupaye rupaya rupees rs inr hazaar hazar lakh crore sau pe par').split(' '));

const isNumberWord = word => { try { parseMoney(word); return true; } catch { return false; } };
function tokens(text) {
  return [...text.matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’&-]*|[0-9][0-9,.]*k?|[^\s\p{L}\p{M}\p{N}]+/gu)].map(m => ({
    text: m[0], lower: m[0].toLowerCase(), start: m.index, kind: /^[\p{L}\p{M}]/u.test(m[0]) ? 'word' : /^[0-9]/u.test(m[0]) ? 'number' : 'punct',
  }));
}
const nameWord = token => token?.kind === 'word' && !STOP.has(token.lower) && !isNumberWord(token.lower);
// Up to four name words right before (or after) a marker word, stopping at fillers, verbs, money and punctuation.
function walk(list, from, step) {
  const found = [];
  for (let i = from; i >= 0 && i < list.length && found.length < 4 && nameWord(list[i]); i += step) found.push(list[i]);
  return step < 0 ? found.reverse() : found;
}
function person(words) {
  if (!words.length) return null;
  // “Transport wale”, “doodh wala”: a role, matched against vendors’ role tags.
  if (words.length > 1 && ROLE_SUFFIX.test(words.at(-1).text)) return { partyText: null, roleText: words.slice(0, -1).map(w => w.lower).join(' ') };
  return { partyText: words.map(w => w.text).join(' '), roleText: null };
}
function before(list, marker) {
  for (const [i, token] of list.entries()) if (token.lower === marker) { const found = person(walk(list, i - 1, -1)); if (found) return found; }
  return null;
}
function after(list, text, source) {
  const m = text.match(pattern(source));
  if (!m) return null;
  const end = m.index + m[0].length, start = list.findIndex(token => token.start >= end);
  return start < 0 ? null : person(walk(list, start, 1));
}
function earliest(pairs, text) {
  return pairs.map(([value, source]) => ({ value, index: text.search(pattern(source)) })).filter(f => f.index >= 0).sort((a, b) => a.index - b.index)[0]?.value ?? null;
}
function mask(text, phrase) {
  if (!phrase) return text;
  const index = text.toLowerCase().indexOf(phrase.toLowerCase());
  return index < 0 ? text : text.slice(0, index) + ' '.repeat(phrase.length) + text.slice(index + phrase.length);
}

// Every amount in a Khata sentence, in spoken order. Due phrases, dates and reference numbers are not amounts;
// quantities (“50 bags”) are skipped; a small number word (“bhej do”, “ek baar”) needs a rupee cue.
const RUN = `${numberToken}(?:[ -]+(?!and${E})${numberToken}|[ -]+and[ -]+${numberToken})*`;
const QUANTITY = new RegExp(`^\\s*(?:bags?|bori|boriyan|bore|kg|kgs|kilo|kilos|packets?|pieces?|pcs|dabbe|dabba|cartons?|litres?|liters?|ltr|quintals?|tons?|tonne|units?|nos|dozen|darjan|items?|box|boxes|baje|minutes?|ghante|hours?|saal|years?)${E}`, 'iu');
export function khataAmounts(input, { collection = false } = {}) {
  let text = digits(String(input ?? '')).normalize('NFC');
  text = mask(text, parseDue(text)?.phraseText);
  text = text.replace(/(?<![\p{L}\p{N}])(?:utr|ref(?:erence)?|invoice|bill)\s*(?:no\.?|number|#)?\s*[a-z0-9-]{4,}/giu, m => ' '.repeat(m.length));
  // Dates are not amounts, but a decimal with a multiplier or rupee cue is: “4.5k”, “4.5 hazaar”, “₹99.50” (not 4 May).
  text = text.replace(/(?<![\p{N}])(?:20\d\d-\d\d-\d\d|\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?)(?![\p{N}])/gu, (m, at, whole) => decimalMoney(m, whole.slice(0, at), whole.slice(at + m.length)) ? m : ' '.repeat(m.length));
  // Rates (“18% GST”, “5 percent”) and HSN codes are never amounts.
  text = text.replace(/(?<![\p{L}\p{N}])hsn\s*(?:code|no\.?|number)?\s*[:#-]?\s*\d+/giu, m => ' '.repeat(m.length));
  text = text.replace(/(?<![\p{N}.,])\d{1,3}(?:\.\d{1,2})?\s*(?:%|percent(?!\p{L})|per\s+cent(?!\p{L})|pratishat(?!\p{L}))/giu, m => ' '.repeat(m.length));
  const found = [];
  for (const m of text.matchAll(new RegExp(`${B}(${RUN})${E}`, 'giu'))) {
    const raw = m[1].replace(/[,\s]+$/u, ''), rest = text.slice(m.index + m[0].length), lead = text.slice(0, m.index);
    let paise;
    try { paise = parseMoney(raw); } catch { continue; }
    if (QUANTITY.test(rest)) continue;
    const cued = /(?:₹|\brs\.?|\binr|\brupees?)\s*$/iu.test(lead) || /^\s*(?:rupaye|rupaya|rupees?|rs\b|\/-)/iu.test(rest);
    // On a payment link “only fifty” names the amount; “ek link” counts a link
    // and the final “do” in “bhej do” is an instruction, not two rupees.
    const linkAmount = collection && !(/^(?:do|one|ek)$/iu.test(raw) && (
      /\b(?:bhej|bana|kar|nikaal|nikal)\s*$/iu.test(lead) || /^\s*(?:payment\s+|pay\s+)?(?:links?|qr)\b/iu.test(rest)));
    if (!/\d/u.test(raw) && paise < 10000 && !cued && !linkAmount) continue;
    if (/(?:peti|khokha|khoka)$/iu.test(raw) && !cued && !/^\s*(?:ka|ki|ke|diya|diye|aaye|mile|jama|udhaa?r|dena|bhej)/iu.test(rest)) continue;
    found.push({ paise, raw, index: m.index });
  }
  return found;
}

export const isKhataConfirm = text => isConfirm(text) || /^(?:good to go|confirm|confirm entry|save entry|save karo|save kar do|haan save karo|entry save karo|khata save karo|theek hai save karo)$/u.test(clean(text));
export const isKhataCancel = text => isCancel(text) || /^(?:cancel entry|rehne do|chhodo|chhod do|mat karo|band karo)$/u.test(clean(text));
export const QUERY_INTENTS = new Set(['summary_query', 'party_balance_query', 'collect_request', 'reminder_request', 'reversal']);

const PERIOD_WORDS = [
  ['day_before_yesterday', 'day before yesterday|para?so[nm]?'],
  ['last_week', `(?:last|previous) week|(?:${PREVIOUS}) (?:${WEEK})`],
  ['last_month', `(?:last|previous) month|(?:${PREVIOUS}) (?:${MONTH})`],
  ['this_week', `this week|is (?:${WEEK})|(?:${WEEK}) ka`],
  ['this_month', `this month|is (?:${MONTH})|(?:${MONTH}) ka`],
  ['yesterday', 'kal|yesterday'], ['today', 'aaj|today'],
];
export function periodOf(text) {
  let remaining = text.toLowerCase().replace(/\s+/gu, ' ');
  const found = new Set();
  for (const [period, words] of PERIOD_WORDS) {
    remaining = remaining.replace(pattern(words, 'giu'), () => { found.add(period); return ' '; });
  }
  if (found.size > 1 || parseDue(remaining) || /\d/u.test(remaining) || pattern('tomorrow|upcoming|next|previous|last|past|since|before|between|quarter|year|week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december').test(remaining)) return null;
  return found.size ? [...found][0] : 'today';
}

// Devanagari is read in Latin letters with Western digits, the same text the rules and the AI checks see.
export const prepareKhataText = input => digits(/[ऀ-ॿ]/u.test(input) ? toHinglish(input) : input).normalize('NFC');
export const methodIn = text => earliest(METHODS, prepareKhataText(text));
export const expenseLabel = text => earliest(EXPENSES, prepareKhataText(text));

// Dictation can omit punctuation. Check both the original question mark and the spoken
// grammar before treating a payment as a statement, even if the model proposes an entry.
export function nonEntrySpeech(input) {
  const text = prepareKhataText(input).toLowerCase().replaceAll('’', "'");
  if (/\bna\s+(?:di(?:ya|ye|yaa)|aaye|mile|mila|pay|bhej|kiya)\b/iu.test(text) || pattern("no|not|never|(?:did|do|does|is|are|was|were|has|have|had|can|could|would|should|wo)n'?t|nahin?|naheen|nhi|mat|bina|without").test(text)) return 'negative';
  const futurePayment = /\b(?:will|going to|expect(?:s|ed)? to|yet to|waiting to)\s+(?:pay|receive|send|collect|get)\b/iu.test(text)
    || pattern('den?ge|dega|degi|milenge|aayenge').test(text);
  // A credit sale can legitimately say when the customer will pay.
  if ((futurePayment && !(pattern(CREDIT).test(text) && pattern(GAVE).test(text)))
      || /\b(?:looks? like|seems? like|i think|lagta hai|lagtaa hai)\b/iu.test(text) ||
      pattern("if|unless|suppose|supposing|possibly|promised|expected|expecting|maybe|might|would|could|perhaps|hypothetically|agar|yadi|kaash|shayad|shaayad|hota|hotaa").test(text)) return 'conditional';
  if (/\b(?:right|sahi hai|correct)\s*[!.।]*$/iu.test(text) || /[?？]/u.test(input) || pattern("kyaa?|whether").test(text) ||
      /^(?:did|do|does|has|have|had|was|were|is|are|can|should|will|how|when|what|who|why)\b/iu.test(text.trim())) return 'question';
  return null;
}

// An unrecognised or malformed money phrase on a link needs clarification. Omitting
// it would turn the merchant's partial collection into a request for every open debt.
export function collectionMoney(words) {
  const text = prepareKhataText(words);
  const amounts = khataAmounts(text, { collection: true });
  const invalid = /(?:%|\b(?:half|quarter|portion|partial|percent|aadha|aadhi|hissa|pratishat)\b|[$€£]|\b(?:dollars?|usd|euros?|pounds?)\b|[-−]\s*(?:₹\s*)?\d|\b(?:minus|negative|zero|shunya)\b)/iu.test(text) || /(?<![\w.,])0+(?:\.0+)?(?![\w.,])/u.test(text) ||
    (amounts.length === 0 && /[0-9₹]|\b(?:rupees?|rupaye|inr|rs)\b/iu.test(text));
  return { amounts, amount: amounts.length === 1 && !invalid ? amounts[0].paise : null,
    uncertain: invalid || amounts.length > 1 ? ['amount'] : [] };
}

export function parseKhata(input) {
  if (typeof input !== 'string' || !input.trim()) return null;
  const sourceText = input.trim();
  const text = prepareKhataText(sourceText);
  const list = tokens(text);
  const command = { intent: 'unknown', partyText: null, roleText: null, amount: null, amounts: [], method: null, item: null, due: null, settlesAll: false, period: null, daysAgo: 0, description: null, sourceText, uncertain: [] };
  const has = source => pattern(source).test(text);
  const amounts = khataAmounts(text);
  const partyFor = () => before(list, 'ko') || before(list, 'ka') || before(list, 'ki') || before(list, 'ke') || after(list, text, 'to|for|of');
  const blocked = nonEntrySpeech(sourceText);
  if (has(SUMMARY) && (!blocked || blocked === 'question')) {
    return { ...command, intent: 'summary_query', period: periodOf(text) };
  }
  if (!amounts.length && (!blocked || blocked === 'question')) {
    const m = text.match(pattern(BALANCE));
    const owner = m && person(walk(list, list.findIndex(t => t.start >= m.index) - 1, -1));
    const english = after(list, text, 'how\\s+much\\s+(?:does|do)') || (has('balance\\s+(?:of|for)|ledger\\s+(?:of|for)') ? after(list, text, 'balance\\s+(?:of|for)|ledger\\s+(?:of|for)') : null);
    if (owner || english) return { ...command, intent: 'party_balance_query', ...(owner || english) };
  }
  if (blocked) return { ...command, intent: 'non_entry', reason: blocked };
  if (has(REVERSAL)) return { ...command, intent: 'reversal' };
  if (/^(?:please\s+)?collect\b/iu.test(text) || has(COLLECT) || (has('link|qr') && has('send|create|generate|make|bhejo|bhej|banao|bana'))) {
    return { ...command, intent: 'collect_request', ...(partyFor() || after(list, text, 'from') || after(list, text, 'send')), ...collectionMoney(sourceText) };
  }
  if (has(REMIND)) return { ...command, intent: 'reminder_request', ...partyFor(), ...collectionMoney(sourceText) };
  command.amounts = amounts;
  command.amount = amounts.length === 1 ? amounts[0].paise : null;
  command.method = earliest(METHODS, text);
  command.settlesAll = has(SETTLES_ALL);
  const gave = has(GAVE), got = has(GOT), took = has(TOOK), todo = has(TODO), goods = has(GOODS);
  const credit = pattern(CREDIT).test(text.replace(/credit\s+card/giu, 'card'));
  const ko = before(list, 'ko'), se = before(list, 'se'), ne = before(list, 'ne');
  const expense = earliest(EXPENSES, text);
  // “Paid Raju 500” or “paid 500 to Raju” pays a person; “paid 500 for rent” is an expense.
  const paidTo = has('paid') && !expense ? after(list, text, 'paid') || after(list, text, 'to') : null;
  let intent = null, party = null;
  // “Udhaar diya, kal tak dena hai”: the customer pays later, so it stays a credit sale with a due date.
  if (todo && ko && !(took && (se || goods)) && !(gave && (credit || goods))) { intent = 'payout_request'; party = ko; }
  else if (took && se && (credit || goods || todo)) { intent = 'purchase_credit'; party = se; }
  else if (se && (got || took)) { intent = 'payment_received'; party = se; }
  else if (ne && took && (credit || goods)) { intent = 'credit_sale'; party = ne; }
  else if (ne && (gave || got)) { intent = 'payment_received'; party = ne; }
  else if (ko && (gave || credit)) { intent = credit || goods ? 'credit_sale' : 'gave'; party = ko; }
  // Simple English forms.
  else if (has('received|got') && has('from')) { intent = 'payment_received'; party = after(list, text, 'from'); }
  else if (has('(?:need|have|has|must|should)\\s+to\\s+(?:pay|settle)')) { intent = 'payout_request'; party = after(list, text, 'pay|settle\\s+with|settle') || after(list, text, 'to'); }
  else if (has('bought|purchased') && (credit || goods || has('from'))) { intent = 'purchase_credit'; party = after(list, text, 'from'); }
  else if (has('gave|given|sold') && credit) { intent = 'credit_sale'; party = after(list, text, 'gave') || after(list, text, 'to'); }
  else if (paidTo) { intent = 'gave'; party = paidTo; }
  else if ((expense || has('spent')) && command.amount !== null) intent = 'expense';
  else if (todo) intent = 'payout_request';
  else if (ko || se || ne) party = ko || se || ne; // a name and maybe an amount, but no verb: ask “Diya ya dena hai?”
  else if (command.amount !== null) party = person(walk(list, 0, 1)); // “Sharma Traders 15000”
  if (intent === 'expense' && !party) command.description = expense ?? 'Expense';
  if (!intent && !party && command.amount === null) return { ...command, intent: 'unknown' };
  Object.assign(command, { intent, ...party });
  if (intent === 'credit_sale' || intent === 'purchase_credit') command.due = parseDue(text);
  // The item sold or bought: “15,000 ka maal”.
  const amount = amounts.length === 1 ? amounts[0] : null;
  const item = amount && text.slice(amount.index + amount.raw.length).match(/^\s*(?:rupaye|rupees|rs)?\s*(?:ka|ki|ke)\s+([\p{L}\p{M}-]+)/iu)?.[1];
  if (item && !/^(?:udhaa?r|hisaa?b|payment|bhugtan|cash|upi|paise|paisa)$/iu.test(item)) command.item = item.toLowerCase();
  else if (goods) command.item = text.match(pattern(GOODS))[0].toLowerCase();
  // “Kal” with a done verb is yesterday; “kal tak” is a due date, read above.
  const past = gave || got || took;
  if (past && !/kal|parso/iu.test(command.due?.phraseText ?? '')) command.daysAgo = has('parso|parson') ? 2 : has('kal|yesterday') ? 1 : 0;
  if (amounts.length > 1) command.uncertain.push('amount');
  return command;
}

// Complete enough to skip the AI (plan decision 3): a known intent with its amount and someone (or an expense).
export function isCompleteKhata(command) {
  if (!command || command.intent === 'unknown') return false;
  if (QUERY_INTENTS.has(command.intent)) return true;
  return Boolean(command.intent && command.amount !== null && (command.partyText || command.roleText || command.intent === 'expense'));
}
