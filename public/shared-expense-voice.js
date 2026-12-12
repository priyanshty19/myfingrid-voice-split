import {sharedExpenseFields} from './conversation.js';
import {expenseClauses,normalizeExpenseClause} from './shared-expense-clauses.js';
import {isSpokenNumberName} from './numbers.js';
import {isReservedMemberName} from './language.js';
import {today} from './domain.js';
import {toDevanagari} from './hinglish.js';
import {spokenHandles} from './shared-group-voice.js';

export function reviewPeople(group) {
  return [...group.members, ...group.invites.map(person=>({...person,pending:true}))];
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
// Draft selections use profile IDs. Acceptance creates a new membership ID but keeps the person's profile ID.
export function sharedExpenseRows(text,group,actor,mappings={}) {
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
  const rows=expenseClauses(words,prefix).map(chunk=>{
    const normalized=normalizeExpenseClause(chunk);
    const count=normalized.text.match(/\ball\s+(two|three|four|five|\d+)\s+of\s+us\b/iu);
    const head=count&&({two:2,three:3,four:4,five:5}[count[1].toLowerCase()]||Number(count[1]));
    const mismatch=Boolean(count&&head!==members.length);
    const phrase=normalized.text.replace(/\bsplit\s+(?:it\s+|that\s+)?(?:equally\s+)?(?:across|among|between)\s+all\s+(?:(?:two|three|four|five|\d+)\s+)?of\s+us\b/giu,'split equally between everyone');
    const session=sharedExpenseFields(phrase,{...group,members},actor);
    const d=session.draft;
    const simpleBetween=/\bsplit (?:that |it )?between\b/iu.test(phrase);
    const unresolvedNames=(session.unresolvedNames||[]).map(labels);
    const splitUnresolved=!d.split&&['split','repair','unequal'].includes(session.field);
    const clarification=labels(normalized.issue||d.clarification||'');
    const issue=clarification||(mismatch?'Choose participants. The spoken head count differs from the group.':
      unresolvedNames.length?'Which group member did you mean by '+unresolvedNames.join(', ')+'?':
      session.ready||session.field==='method'&&simpleBetween?'':labels(session.detail||session.prompt));
    return {description:labels(d.description).replace(/[,\s]+(?:everyone|everybody|all members)$/iu,'').replace(/[,\s]+$/u,''),amountText:d.amount==null?'':String(d.amount/100),
      date:normalized.date||(d.needsDate?'':d.date||today()),payer:d.paidById||'',participants:mismatch?[]:d.participants||[],
      split:d.split||null,unresolvedNames,needsClarification:clarification,
      mustReview:Boolean(splitUnresolved||!d.split&&!d.method&&d.participants?.length&&!simpleBetween),issue};
  });
  if(rows.length>1&&new Set(rows.map(r=>r.payer)).size>1&&(rows.some(r=>!r.description)||/\b(?:one|same|single)\s+(?:bill|expense)\b|एक ही बिल/iu.test(words))){
    const issue='Are these separate expenses or contributions to one bill? Specify each expense and its purpose. A single expense supports one payer.';
    for(const row of rows){row.needsClarification=issue;row.issue=issue;}
  }
  return rows;
}
