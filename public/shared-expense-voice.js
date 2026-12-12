import {begin} from './conversation.js';
import {today} from './domain.js';
import {toDevanagari} from './hinglish.js';
import {spokenHandles} from './shared-group-voice.js';

export function reviewPeople(group) {
  return [...group.members, ...group.invites.map(person=>({...person,pending:true}))];
}
// Draft selections use profile IDs. Acceptance creates a new membership ID but keeps the person's profile ID.
export function sharedExpenseRows(text,group,actor) {
  const people=reviewPeople(group);
  const aliases=new Map();
  let words=spokenHandles(String(text));
  let prefix='Accountperson';
  while(words.toLowerCase().includes(prefix.toLowerCase()))prefix+='x';
  const token=i=>prefix+String.fromCharCode(97+i);
  const members=people.map((p,i)=>{
    for(const alias of [p.displayName,p.handle,'@'+p.handle,toDevanagari(p.displayName||p.handle)]) {
      if(!alias)continue;
      const key=alias.toLowerCase();
      if(!aliases.has(key))aliases.set(key,new Set());
      aliases.get(key).add(i);
    }
    return {id:p.profileId,name:token(i)};
  });
  const escape=s=>s.replace(/[.*+?^$\{}()|[\]\\]/gu,'\\$&');
  if(people.length) {
    const names=[...aliases.keys()].sort((a,b)=>b.length-a.length).map(escape).join('|');
    words=words.replace(new RegExp('(?<![@\\p{L}\\p{M}\\d_])(?:'+names+')(?![\\p{L}\\p{M}\\d_])','giu'),name=>{
      const matches=aliases.get(name.toLowerCase());
      return matches.size===1?token([...matches][0]):name;
    });
  }
  const payer='(?:[\\p{L}\\p{M}@_0-9]+(?:\\s+[\\p{L}\\p{M}]+){0,2}\\s+(?:paid|spent|ne\\b|ने(?=\\s))|maine\\b|मैंने)';
  const boundary=new RegExp('(?:[.!?।;]\\s*|,?\\s+(?:and(?: then)?|then|aur|और|फिर)\\s+)(?='+payer+')','giu');
  // Speech recognition can omit both the pause and the conjunction between two bills.
  const nextPayer=new RegExp('\\s+(?=(?:'+prefix+'[a-t]|I)\\s+(?:paid|spent|ne\\b|ने(?=\\s)))','giu');
  const chunks=words.split(boundary).flatMap(clause=>clause.split(nextPayer)).map(s=>s.trim()).filter(Boolean);
  return (chunks.length?chunks:['']).map(chunk=>{
    // A stated head count must agree with the reviewed roster before "all" can select it.
    const count=chunk.match(/\ball\s+(two|three|four|five|\d+)\s+of\s+us\b/iu);
    const head=count&&({two:2,three:3,four:4,five:5}[count[1].toLowerCase()]||Number(count[1]));
    const mismatch=count&&head!==members.length;
    const normalized=mismatch?chunk:chunk.replace(/\bsplit\s+(?:it\s+|that\s+)?(?:equally\s+)?(?:across|among|between)\s+all\s+(?:(?:two|three|four|five|\d+)\s+)?of\s+us\b/giu,'split equally between everyone');
    const session=begin(normalized,group.id,[{...group,members}],'review',null,actor);
    const d=session.draft;
    const labels=value=>String(value||'').replace(new RegExp(prefix+'([a-t])','giu'),(_,letter)=>'@'+people[letter.toLowerCase().charCodeAt(0)-97]?.handle);
    return {description:labels(d.description), amountText:d.amount==null?'':String(d.amount/100),date:d.needsDate?'':d.date||today(),
      payer:d.paidById||'',participants:mismatch?[]:d.participants||[],split:d.split||null,
      mustReview:Boolean(!session.ready && (session.field==='repair' || session.field==='method' && !/\bsplit (?:that |it )?between\b/iu.test(chunk))),
      issue:mismatch?'Choose participants. The spoken head count differs from the group.':
        session.ready||session.field==='method'&&/\bsplit (?:that |it )?between\b/iu.test(chunk)?'':labels(session.detail||session.prompt)};
  });
}
