import {expenseGroup} from './shared-participants.js';
import {contributionRows} from './personal-contributions.js';
import {personalExpenseWords} from './personal-expense-words.js';
import {hindiCabNarrative,hindiExpenseNotes} from './hindi-group-draft.js';
import {sharedExpenseFields} from './conversation.js';
import {expenseClauses,normalizeExpenseClause} from './shared-expense-clauses.js';
import {isSpokenNumberName} from './numbers.js';
import {isReservedMemberName} from './language.js';
import {today} from './domain.js';
import {toDevanagari} from './hinglish.js';
import {spokenHandles} from './shared-group-voice.js';

export function reviewPeople(group) {
  const members=expenseGroup(group).members;
  return [...members, ...group.invites.filter(person=>!members.some(p=>p.profileId===person.profileId)).map(person=>({...person,pending:true}))];
}
const escape=s=>s.replace(/[.*+?^$\{}()|[\]\\]/gu,'\\$&');
function groupAddresses(text, groupName) {
  const name=escape(groupName.trim());
  const english='(?:in\\s+(?:(?:the\\s+)?group\\s+)?|for\\s+(?:the\\s+)?group\\s+)'+name;
  const hindi=name+'\\s+(?:(?:group|ग्रुप)\\s+)?(?:mein|me|में)';
  const separator='[\\s,:;.!?।]';
  const prefix=new RegExp('^(?:'+english+'|'+hindi+')(?='+separator+'|$)'+separator+'*','iu');
  const suffix=new RegExp('(?:,?\\s+(?:in|for)\\s+(?:the\\s+)?group\\s+)'+name+'[.!?।]*$','iu');
  return {prefix:text.match(prefix)?.[0]||'',suffix:text.match(suffix)?.[0]||''};
}
export function stripGroupIntro(text,groupName) {
  const words=String(text).trim();
  if(!groupName?.trim())return words;
  const {prefix,suffix}=groupAddresses(words,groupName);
  return words.slice(prefix.length,suffix?words.length-suffix.length:undefined).trim();
}
// A purpose containing a group name does not address that group. Resolve the longest
// prefix and suffix separately so two conflicting explicit destinations stay visible.
export function addressedGroups(text,groups) {
  const mentions=groups.map(group=>({group,...groupAddresses(text.trim(),group.name)}));
  const longest=position=>Math.max(0,...mentions.map(mention=>mention[position].length));
  const prefix=longest('prefix'),suffix=longest('suffix');
  return mentions.filter(m=>(prefix&&m.prefix.length===prefix)||(suffix&&m.suffix.length===suffix)).map(m=>m.group);
}
// An expense description can carry the explicit payer as “done by me”.
function attributedExpense(text, tokenPrefix) {
  if(/\b(?:not|never|nahi|nahin|\w+n['’]t)\b|नहीं|नही/iu.test(text))return text;
  const phrase=String.raw`^I\s+(?:had|incurred|made)\s+an?\s+expense\s+of\s+((?:[^.!?।;]|\.(?=\d))+?)\s+(?:for|on)\s+([^.!?।;]+?)\s+(?:done|paid)\s+by\s+(me|myself|${tokenPrefix}[a-z]+)(?=\s*(?:[,.!?;।]|$)|\s+(?:and|split|between|among)\b)`;
  return text.replace(new RegExp(phrase,'iu'), (_,total,purpose,payer)=>{
    const subject=/^(?:me|myself)$/iu.test(payer)?'I':payer;
    return subject+' paid '+total+' for '+purpose;
  });
}

// Draft selections use profile IDs. Only server-issued participant IDs enter saved expenses.
export function sharedExpenseRows(text,group,actor,mappings={}) {
  group=expenseGroup(group);
  const people=reviewPeople(group);
  const aliases=new Map(), handles=new Map(), accounts=new Map();
  let words=spokenHandles(stripGroupIntro(text,group.name));
  let prefix='Accountperson';
  while(words.toLowerCase().includes(prefix.toLowerCase()))prefix+='x';
  const tokens=people.map((person,i)=>prefix+String.fromCharCode(97+i%26).repeat(1+Math.floor(i/26)));
  const members=people.map((p,i)=>{
    const token=tokens[i];
    accounts.set(token.toLowerCase(),p);
    handles.set('@'+p.handle.toLowerCase(),token);
    for(const literal of [p.displayName,p.handle,toDevanagari(p.displayName||p.handle)]){
      if(!literal||isReservedMemberName(literal)||isSpokenNumberName(literal))continue;
      const key=literal.toLowerCase();
      if(!aliases.has(key))aliases.set(key,new Set());
      aliases.get(key).add(token);
    }
    return {id:p.profileId,name:token};
  });
  // A deliberate mapping belongs to this review; a verified @handle always identifies its account.
  const mappedNumbers=new Set();
  for(const [name,profileId] of Object.entries(mappings||{})){
    const index=group.members.findIndex(p=>p.profileId===profileId);
    const key=name.trim().toLowerCase();
    if(index<0||!key||handles.has(key)||isReservedMemberName(key))continue;
    aliases.set(key,new Set([tokens[index]]));
    if(isSpokenNumberName(key))mappedNumbers.add(key);
  }
  const names=[...handles.keys(),...aliases.keys()].sort((a,b)=>b.length-a.length).map(escape).join('|');
  if(names)words=words.replace(new RegExp('(?<![@\\p{L}\\p{M}\\d_])(?:'+names+')(?![\\p{L}\\p{M}\\d_])','giu'),(name,offset,source)=>{
    const key=name.toLowerCase(),matches=aliases.get(key);
    if(mappedNumbers.has(key)){
      const before=source.slice(0,offset),after=source.slice(offset+name.length);
      const payerOrShare=/^\s+(?:paid|spent|covered|owes?|pays?|ne\b|ने(?=\s))/iu.test(after);
      const participant=/(?:\b(?:between|among|with|except|excluding|and|aur)|और)\s*$/iu.test(before)&&
        /^(?:\s*(?:[,.;!?।]|$)|\s+(?:and|aur|equally|evenly)\b|\s+और)/iu.test(after);
      if(!payerOrShare&&!participant)return name;
    }
    return handles.get(key)||(matches?.size===1?[...matches][0]:name);
  });
  const labels=value=>String(value||'').replace(new RegExp(prefix+'[a-z]+','giu'),s=>'@'+accounts.get(s.toLowerCase())?.handle);
  const cab=hindiCabNarrative(words);
  const note=cab&&hindiExpenseNotes(cab.tail,cab.names)?.[0];
  if(note){
    const unknown=cab.names.filter(name=>!accounts.has(name.toLowerCase()));
    const personId=name=>name==='@me'?actor:accounts.get(name.toLowerCase())?.profileId;
    return [{description:note.description,amountText:note.amountText,date:today(),payer:'',
      participants:note.participants.map(personId).filter(Boolean),split:null,
      unresolvedNames:unknown,needsClarification:'',mustReview:false,issue:note.issue||'Who paid for the cab?',
      namedParticipants:cab.names.map(name=>({name,profileId:personId(name)||null})),
      participantsNeedChoice:Boolean(note.issue)}];
  }
  const contributions=contributionRows(words,group,actor,accounts);
  if(contributions)return contributions;
  const rows=expenseClauses(personalExpenseWords(words),prefix).map(chunk=>{
    const normalized=normalizeExpenseClause(attributedExpense(chunk,prefix));
    const count=normalized.text.match(/\ball\s+(two|three|four|five|\d+)\s+of\s+us\b/iu);
    const head=count&&({two:2,three:3,four:4,five:5}[count[1].toLowerCase()]||Number(count[1]));
    const mismatch=Boolean(count&&head!==members.length);
    const phrase=normalized.text.replace(/\bsplit\s+(?:it\s+|that\s+)?(?:equally\s+)?(?:across|among|between)\s+all\s+(?:(?:two|three|four|five|\d+)\s+)?of\s+us\b/giu,'split equally between everyone');
    const session=sharedExpenseFields(phrase,{...group,members},actor);
    const d=session.draft;
    const simpleBetween=/\bsplit (?:that |it )?between\b/iu.test(phrase);
    const unresolvedNames=(session.unresolvedNames||[]).map(labels);
    const ratio=d._split?.ratio;
    const splitUnresolved=!d.split&&(ratio||['split','repair','unequal'].includes(session.field));
    const ratioWeights=!d.split&&!mismatch&&!d.clarification&&!normalized.issue&&!unresolvedNames.length&&
      ratio?.length>=2&&ratio.length<=Math.min(20,members.length)&&ratio.every(weight=>weight>0)&&
      (!d._names?.length||d.participants?.length===ratio.length)?ratio:null;
    const clarification=labels(normalized.issue||d.clarification||'');
    const issue=clarification||(ratioWeights?'Choose who gets each part of the '+ratioWeights.join(':')+' ratio.':mismatch?'Choose participants. The spoken head count differs from the group.':
      unresolvedNames.length?'Which group member did you mean by '+unresolvedNames.join(', ')+'?':
      session.ready||session.field==='method'&&simpleBetween?'':labels(session.detail||session.prompt));
    return {description:labels(d.description).replace(/[,\s]+(?:everyone|everybody|all members)$/iu,'').replace(/[,\s]+$/u,''),amountText:d.amount==null?'':String(d.amount/100),
      date:normalized.date||(d.needsDate?'':d.date||today()),payer:d.paidById||'',participants:mismatch?[]:d.participants||[],
      split:d.split||null,...(ratioWeights?{ratioWeights}:{}),unresolvedNames,needsClarification:clarification,
      mustReview:Boolean(splitUnresolved||!d.split&&!d.method&&d.participants?.length&&!simpleBetween),issue};
  });
  if(rows.length>1&&new Set(rows.map(r=>r.payer)).size>1&&(rows.some(r=>!r.description)||/\b(?:one|same|single)\s+(?:bill|expense)\b|एक ही बिल/iu.test(words))){
    const issue='Are these separate expenses or contributions to one bill? State the bill purpose, contributions and who shared it.';
    for(const row of rows){row.needsClarification=issue;row.issue=issue;}
  }
  return rows;
}
