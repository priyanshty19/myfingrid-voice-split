import {expenseGroup} from './shared-participants.js';
import {reviewPeople} from './shared-expense-voice.js';
import {validateInterpretation} from './ai-fields.js';
import {isSelfReference,normalizedName} from './language.js';
import {parseMoney} from './numbers.js';
import {today} from './domain.js';
import {normalizeSplit,computeSplit} from './split-engine.js';
import {toDevanagari} from './hinglish.js';
import {sharedGroupName} from './shared-group-rules.js';
const all=name=>/^(?:everyone|all members)$/iu.test(name);
export function sharedAIContext(text,groups,group,actor){
 if(group)group=expenseGroup(group);
 const members=group?.members||[],name=p=>p.displayName||'@'+p.handle;
 return {mode:'shared_personal',transcript:text,today:today(),groups:(group?[group]:[]).map(g=>({id:g.id,name:g.name})),contextGroup:group?{id:group.id,name:group.name,members:members.map(p=>({name:name(p)})),speaker:members.find(p=>p.profileId===actor)?name(members.find(p=>p.profileId===actor)):null}:null};
}
function extractedSplit(expense,resolve){
 if(!expense.shares||!['exact','percent','shares'].includes(expense.splitMethod))return null;
 const key={exact:'amount',percent:'basisPoints',shares:'weight'}[expense.splitMethod];
 return normalizeSplit({method:expense.splitMethod,entries:expense.shares.map(s=>({memberId:resolve(s.nameText),...(s.kind==='rest'?{rest:true}:{[key]:expense.splitMethod==='shares'?Number(s.valueText):parseMoney(s.valueText)})}))});
}
export function mergeSharedAIFields(old,proposed){
 if(old.length>proposed.length)throw Error('An expense could not be verified. Keep all rows and edit the missing details.');
 return proposed.map((input,i)=>{
  const row=structuredClone(input),before=old[i];if(!before)return row;
  if(before.ratioWeights)throw Error('Choose who gets each ratio part in the review.');
  if(before.payerNeedsChoice&&row.payer)throw Error('The payer is unclear. Choose who paid this expense.');
  if(before.payerNeedsChoice)row.payerNeedsChoice=true;
  if(before.amountText&&row.amountText&&parseMoney(before.amountText)!==parseMoney(row.amountText))throw Error('The amount interpretations differ. Check expense '+(i+1)+'.');
  if(before.payer&&row.payer&&before.payer!==row.payer)throw Error('The payer interpretations differ. Check expense '+(i+1)+'.');
  if(before.participants?.length&&row.participants?.length&&!before.unresolvedNames?.length&&JSON.stringify([...before.participants].sort())!==JSON.stringify([...row.participants].sort()))throw Error('The participant interpretations differ. Review the named people.');
  const allocation=split=>JSON.stringify({...normalizeSplit(split),entries:normalizeSplit(split).entries.sort((a,b)=>a.memberId.localeCompare(b.memberId))});
  if(before.split&&row.split&&allocation(before.split)!==allocation(row.split))throw Error('The share interpretations differ. Check expense '+(i+1)+'.');
  for(const key of ['description','amountText','payer','date'])if(!row[key]&&before[key]&&!(key==='date'&&row.dateNeedsReview))row[key]=before[key];
  if(!row.participants.length&&before.participants?.length)row.participants=[...before.participants];
  if(!row.split&&before.split)row.split=structuredClone(before.split);
  row.unresolvedNames=[...new Set([...(before.unresolvedNames||[]),...(row.unresolvedNames||[])])];return row;
 });
}
export function sharedAIResult(value,text,group,actor,mappings={}){
 if(group)group=expenseGroup(group);
 const verified=validateInterpretation(value,text),items=verified.expenses?.length?verified.expenses:verified.expense?[verified.expense]:[];
 if(!['create_group','expense'].includes(verified.kind))return null;
 const participants=group?reviewPeople(group):[];
 const resolve=name=>{
  if(!name)return null;if(isSelfReference(name))return actor;
  if(mappings[name]&&participants.some(p=>p.profileId===mappings[name]))return mappings[name];
  const matches=participants.filter(p=>[p.displayName,p.handle,'@'+p.handle,toDevanagari(p.displayName||p.handle)].filter(Boolean).some(n=>normalizedName(n)===normalizedName(name)));
  return matches.length===1?matches[0].profileId:null;
 };
 if(verified.kind==='create_group'){
  const names=verified.memberNames.filter(n=>!isSelfReference(n)),notes=items.map(e=>{
   const literal=n=>isSelfReference(n)?'@me':n;let split=null,issue='';
   try{split=extractedSplit(e,literal);if(split&&e.amountText)computeSplit(parseMoney(e.amountText),split,literal(e.payerText||''));}catch(error){issue=error.message;}
   return {description:e.description||'',amountText:e.amountText||'',payer:literal(e.payerText||''),participants:split?split.entries.map(s=>s.memberId):e.participantTexts?.flatMap(n=>all(n)?[...names,'@me']:[literal(n)])||[],split,sourceText:e.sourceText||text,
    mustReview:Boolean(issue||e.splitMethod!=='equal'&&!split),issue:issue||(e.splitMethod!=='equal'&&!split?'Review the split method and each share before saving.':!e.payerText?'Who paid this expense?':'')};
  });
  return {kind:'create',name:verified.groupName?sharedGroupName(verified.groupName):'',spokenPeople:names,handles:[],needsPeople:names.length>0,needsIntent:!/(?:\b(?:create|make|start|new|naya|banao|banega)\b|बनाओ|बनाना|नया|नाम होगा)/iu.test(text),expenseNotes:notes,blocked:!names.length||!verified.groupName,issue:!names.length?'Who should join this group?':!verified.groupName?'What should the new group be called?':''};
 }
 if(!group)throw Error('Choose the shared group for this expense.');
 if(verified.groupName&&normalizedName(verified.groupName)!==normalizedName(group.name))throw Error('This recording belongs to '+group.name+'. Open the other group explicitly.');
 return {kind:'expense',rows:items.map(e=>{
  const unresolved=[],person=name=>{const id=resolve(name);if(!id&&name)unresolved.push(name);return id;};
  const row={description:e.description||'',amountText:e.amountText||'',payer:person(e.payerText)||'',participants:(e.participantTexts||[]).flatMap(n=>all(n)?group.members.map(p=>p.profileId):[person(n)]).filter(Boolean),split:null,dateNeedsReview:Boolean(e.dateText&&!/^20\d\d-\d\d-\d\d$/u.test(e.dateText)),date:e.dateText?/^20\d\d-\d\d-\d\d$/u.test(e.dateText)?e.dateText:'':today(),issue:'',mustReview:false,needsClarification:'',unresolvedNames:[]};
  if(e.shares&&['exact','percent','shares'].includes(e.splitMethod)){
   try{row.split=extractedSplit(e,person);row.participants=row.split.entries.map(p=>p.memberId);if(e.amountText)computeSplit(parseMoney(e.amountText),row.split,row.payer);}catch(error){row.mustReview=true;row.issue=error.message;}
  }else if(e.splitMethod!=='equal'){row.mustReview=true;row.issue='Choose the split method and each participant explicitly.';}
  row.unresolvedNames=[...new Set(unresolved)];return row;
 })};
}
