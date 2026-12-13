import {expenseGroup} from './shared-participants.js';
import {receiptMatches} from './receipt-split.js';
import {personalCorrectionWords,purposeAliases} from './personal-correction-words.js';
import {balances, canonicalJson, money, today, validateDraft} from './domain.js';
import {numericAmounts,parseMoney} from './numbers.js';
import {prepareWords} from './auto-language.js';
import {shownWords,sourceWords} from './hinglish.js';
import {receiptSender} from './shared-receipt-voice.js';

// Preserve exact @usernames when displaying Hindi or Hinglish while keeping the speaker's
// spelling available for identity resolution. Presentation is scoped to the open dialog.
export function sharedWords(raw='') {
  const {language}=prepareWords(raw);
  if(language==='en')return {raw,source:raw,shown:raw};
  const parts=raw.split(/(@[a-z0-9_]+)/giu);
  const convert=(part,format)=>part.startsWith('@')?part:part.replace(/\S(?:[\s\S]*\S)?/u,format);
  const source=parts.map(part=>convert(part,numericAmounts)).join('');
  const shown=source.split(/(@[a-z0-9_]+)/giu).map(part=>convert(part,text=>shownWords(text,language,text))).join('');
  return {raw,source,shown};
}
export function editedSharedWords(value,representation){
  return value===representation.shown?representation.raw:sourceWords(value,representation.source,representation.shown);
}

export const personLabel = person => (person.displayName ? person.displayName + ' · ' : '') + '@' + person.handle + (person.pending ? ' (provisional)' : '');
export const mapSplit = (split, convert) => split ? {...split, entries: split.entries.map(entry => ({...entry, memberId: convert(entry.memberId)}))} : null;

export function mapReceipt(receipt,convert){
  if(!receipt)return undefined;
  return {...receipt,items:receipt.items.map(item=>({...item,people:item.people.map(convert),...(item.split?{split:mapSplit(item.split,convert)}:{})})),...(receipt.allocation?{allocation:mapSplit(receipt.allocation,convert)}:{})};
}

export function itemFromRow(row, group) {
  group=expenseGroup(group);
  if (row.reviewConflicts?.length) throw Error('Your edits and the new words differ. Choose which '+row.reviewConflicts[0].label+' to use.');
  if (row.needsClarification) throw Error(row.needsClarification);
  if (row.unresolvedNames?.length) throw Error('Which member did you mean by “' + row.unresolvedNames[0] + '”?');
  if (row.ratioWeights?.length) throw Error('Choose who gets each part of the '+row.ratioWeights.join(':')+' split.');
  if (row.mustReview) throw Error(row.issue || 'Choose the split for this expense.');
  const member = profile => {
    const joined = group.members.find(person => person.profileId === profile);
    if (joined) return joined.id;
    if (group.invites.some(person => person.profileId === profile)) throw Error('Waiting for invitation acceptance. Keep this draft and review it after they join.');
    throw Error('Choose a joined member for the payer and every share.');
  };
  const split = mapSplit(row.split, member);
  const item = {description: row.description.trim(), amount: parseMoney(row.amountText), paidById: member(row.payer),
    participants: row.participants.map(member), date: row.date, ...(split ? {split} : {}),
    ...(row.receipt?{receipt:mapReceipt(row.receipt,member)}:{}),
    ...(row.editId ? {editId: row.editId, baseVersion: row.baseVersion} : {})};
  const shares=validateDraft({...item, groupId: group.id}, [group]);
  if(item.receipt&&!receiptMatches({...item,shares},group.members.map(p=>p.id)))throw Error('Invoice details changed. Reopen the invoice to reconcile its lines and split.');
  return item;
}

// Both the confirmation button and its submit handler run this validation. An acknowledgement retry
// can only resend the exact previously reviewed command, including the request and group identifiers.
export function expenseSubmission(review, group) {
  if (!Array.isArray(review.rows) || !review.rows.length || review.rows.length > 10) throw Error('Review between one and ten expenses.');
  const command = {action:'saveExpenses', requestId:review.requestId, groupId:group.id, version:review.version,
    items:review.rows.map(row => itemFromRow(row, group))};
  if (review.payload && canonicalJson(review.payload) !== canonicalJson(command)) throw Error('This saved request differs from its review. Refresh the ledger to check the previous save.');
  return command;
}

export function reviewImpact(rows, group, history = null) {
  group=expenseGroup(group);
  const reviewed = rows.map(row => {
    const item = {...itemFromRow(row, group), groupId:group.id};
    return {...item, shares:validateDraft(item, [group])};
  });
  const positions = expenses => balances({groups:[group], expenses}, group.id);
  const replaced = new Set(reviewed.map(item => item.editId).filter(Boolean));
  if (replaced.size && !history) throw Error('Load the current ledger to compare this correction.');
  const previous = (history || []).filter(item => replaced.has(item.id));
  if (previous.length !== replaced.size || previous.some(item => reviewed.find(draft => draft.editId === item.id).baseVersion !== item.revision)) {
    throw Error('This expense was corrected elsewhere. Reopen it from the ledger.');
  }
  const current = history && positions(history);
  const projected = positions([...(history || []).filter(item => !replaced.has(item.id)), ...reviewed]);
  return {items:reviewed, total:reviewed.reduce((sum, item) => sum + item.amount, 0),
    members:projected.map((person, index) => ({...person, before:current?.[index].net, impact:person.net - (current?.[index].net || 0)}))};
}

const ordinals = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth'];
const fold = text => String(text || '').normalize('NFKC').trim().toLowerCase();
const escaped = text => text.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&');

function targetExpense(words, rows, choice) {
  if (choice !== undefined) {
    if (!rows[choice]) throw Error('That expense is no longer in this review.');
    return choice;
  }
  const mentioned=ordinals.map((word,index)=>new RegExp('\\b'+word+'\\b','iu').test(words)?index:-1).filter(index=>index>=0);
  if(mentioned.length>1)throw Error('Choose one expense to change at a time.');
  const ordinal=mentioned[0]??-1;
  const numbered = words.match(/\b(?:expense|bill|one)\s*#?(\d+)\b/iu);
  const index = numbered ? Number(numbered[1])-1 : ordinal;
  if (ordinal >= 0 || numbered) {
    if (!rows[index]) throw Error('There is no such expense in this review.');
    return index;
  }
  const named = rows.flatMap((row,i)=>{
    if(!row.description)return [];
    const variants=purposeAliases.find(aliases=>aliases.includes(fold(row.description)))||[row.description.trim()];
    return variants.some(name=>new RegExp('(?<![\\p{L}\\p{M}\\p{N}])'+escaped(name)+'(?![\\p{L}\\p{M}\\p{N}])','iu').test(words))?[i]:[];
  });
  if (named.length === 1) return named[0];
  if (rows.length === 1 && !/\b(?:from|for|on)\s+(?:the\s+)?(?!bill\b|expense\b|first\b|second\b|third\b)\S+/iu.test(words)) return 0;
  return null;
}

// Corrections are narrowly scoped edits to a single existing row. Unrecognised corrections stay
// in the editor for clarification and never become new expenses by accident.
export function reviewCorrection(words, rows, group, mappings = {}, choice) {
  group=expenseGroup(group);
  const text = personalCorrectionWords(words);
  // A short answer to a missing field fills only that field. Re-parsing it as a whole
  // expense would clear the previously understood people, purpose and split.
  let standaloneAmount;
  try{standaloneAmount=parseMoney(text);}catch{ /* More than an amount was spoken. */ }
  const payerAnswer=receiptSender(text,group.members);
  if(standaloneAmount!==undefined||payerAnswer){
    const field=payerAnswer?'payer':'amountText';
    const missing=rows.flatMap((row,index)=>!row[field]?[index]:[]);
    if(!missing.length)throw Error('Say which expense and detail to change, or edit the field below.');
    const index=choice??(missing.length===1?missing[0]:null);
    if(index===null)return {choose:true};
    if(!missing.includes(index))throw Error('That expense already has a '+(payerAnswer?'payer.':'total.'));
    return {index,patch:{[field]:payerAnswer?payerAnswer.profileId:String(standaloneAmount/100)}};
  }
  const date = /^change yesterday to today(?:\s+(?:for|on)\s+.+)?$/iu.test(text);
  const remove = text.match(/^remove\s+(.+?)\s+from\s+(.+)$/iu);
  const payer = text.match(/^(?:actually\s+)?(.+?)\s+paid\s+for\s+(?:the\s+)?[^₹\d]+$/iu);
  const amount = text.match(/^change\s+.+?\s+to\s+(.+)$/iu) || (!payer && text.match(/^(?:actually|sorry)\s+(.+)$/iu));
  const tip = text.match(/^add\s+(.+?)\s+(?:as\s+)?(?:a\s+)?tip\s+to\s+/iu);
  const equal = /^split\s+(?:(?:the|this|that|it)\s+)?(?:(?:first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth)\s+)?(?:one|bill|expense)?\s*equally$/iu.test(text);
  if (!(date || remove || payer || amount || tip || equal)) {
    if (/^(?:change|remove|actually|correct|add\s+.+?\s+as\s+tip)\b/iu.test(text)) throw Error('Choose the expense and edit the detail, or say the correction again.');
    return null;
  }
  if (/\b(?:and|then|also)\s+(?:change|add|remove|split|update|switch)\b/iu.test(text)) throw Error('Apply one change at a time so you can review each calculation.');
  const yesterday=today(new Date(Date.now()-86400000));
  const days=date?rows.flatMap((row,i)=>row.date===yesterday?[i]:[]):[];
  const index = date && choice===undefined && days.length===1 ? days[0] : targetExpense(text, rows, choice);
  if (index === null) return {choose:true};
  const row = rows[index], patch = {};
  if (date) {
    if (row.date !== yesterday) throw Error('This expense is dated ' + row.date + '. Check its date under Edit details.');
    patch.date = today();
  } else if (payer || remove) {
    const who = (payer || remove)[1].trim();
    const person = who.startsWith('@') ? receiptSender(who, group.members) :
      group.members.find(p => p.profileId === Object.entries(mappings).find(([key]) => fold(key) === fold(who))?.[1]) || receiptSender(who, group.members);
    if (!person) throw Error('Which joined member is “' + who + '”? Use their exact @username.');
    if (payer) patch.payer = person.profileId;
    else {
      if (!row.participants.includes(person.profileId)) throw Error(personLabel(person) + ' is already outside this split.');
      patch.participants = row.participants.filter(id => id !== person.profileId);
      if (!patch.participants.length) throw Error('Choose who shared this expense before removing its only participant.');
      if (row.split) patch.split = {...row.split,entries:row.split.entries.filter(entry => entry.memberId !== person.profileId)};
    }
  } else if (equal) {
    patch.split = null;
    patch.ratioWeights = null;
    patch.ratioAssignments = null;
    patch.mustReview = false;
    patch.issue = '';
  } else {
    const added = parseMoney((tip || amount)[1]);
    if (tip && row.split?.method === 'exact') patch.split = {...row.split,extra:(row.split.extra || 0) + added};
    const total = tip ? parseMoney(row.amountText) + added : added;
    patch.amountText = String(total / 100);
    parseMoney(patch.amountText);
  }
  return {index, patch};
}

// Anchor retries to the previous purposes before using unchanged ordering. Keep explicit field
// edits and manually-added rows. If dictation omitted a prior bill, retain it for deliberate removal.
export function mergeReviewedRows(rows, parsed, sourceRows) {
  const result = [], used = new Set();
  const matching = parsed.map(next => {
    const indexes = rows.flatMap((row,index) => {
      const original = sourceRows.get(row);
      return original && next.description && fold(original.description) === fold(next.description) ? [index] : [];
    });
    return indexes.length === 1 ? indexes[0] : -1;
  });
  if (parsed.length !== rows.length && matching.includes(-1) && rows.some((row, i) => sourceRows.has(row) && !matching.includes(i) && row.amountText)) {
    throw Error('Which expense changed? Give its purpose or position, or edit its details.');
  }
  parsed.forEach((next,index) => {
    let prior = matching[index];
    if (prior < 0 && parsed.length === rows.length && !matching.includes(index) && sourceRows.has(rows[index])) prior = index;
    if (prior < 0 || used.has(prior)) {result.push(next);sourceRows.set(next, structuredClone(next));return;}
    used.add(prior);
    const row = rows[prior], original = sourceRows.get(row);
    const merged = {...next,reviewConflicts:[]};
    const fields = {purpose:['description'],amount:['amountText'],payer:['payer'],date:['date'],split:['split','participants','mustReview','ratioWeights']};
    for(const [label,keys] of Object.entries(fields)){
      const select = source => Object.fromEntries(keys.map(key => [key,source[key]]));
      const priorValue=select(row), heardValue=select(next), previousWords=select(original);
      if(!keys.some(key=>row.editedFields?.includes(key)) && canonicalJson(priorValue)===canonicalJson(previousWords))continue;
      Object.assign(merged,structuredClone(priorValue));
      if(canonicalJson(heardValue)!==canonicalJson(priorValue) &&
          (row.reviewConflicts?.some(c=>c.label===label) || canonicalJson(heardValue)!==canonicalJson(previousWords))){
        merged.reviewConflicts.push({label,manual:priorValue,heard:heardValue});
      }
    }
    if(merged.ratioWeights?.length&&canonicalJson(merged.ratioWeights)===canonicalJson(row.ratioWeights)&&
        canonicalJson(merged.participants)===canonicalJson(row.participants)){
      merged.ratioAssignments=structuredClone(row.ratioAssignments);
    }
    if (row.editedFields) merged.editedFields = [...row.editedFields];
    if (row.editId) Object.assign(merged,{editId:row.editId,baseVersion:row.baseVersion});
    sourceRows.set(merged, structuredClone(next));result.push(merged);
  });
  return [...result, ...rows.filter((_,index) => !used.has(index))];
}
export const positionText = value => value > 0 ? 'is owed ' + money(value) : value < 0 ? 'owes ' + money(-value) : 'settled';
