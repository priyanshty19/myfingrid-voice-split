import {groupExpenseNotes} from './group-expense-notes.js';
import {namedGroupConversation,declaredGroupConversation} from './personal-group-words.js';
import {hindiGroupIntro,hindiExpenseNotes} from './hindi-group-draft.js';
import {exactHandle,sharedGroupName} from './shared-group-rules.js';
const fold=s=>String(s??'').normalize('NFKC').toLowerCase().trim().replace(/[।.!?]+$/gu,'').replace(/\s+/gu,' ');
const CREATE=/(?:\b(?:create|make|start)\b.*\bgroup\b|\b(?:naya|new)\s+group\b|\bgroup\b.*\b(?:banao|bana do|banado|banana)\b|(?:नया\s*)?ग्रुप.*(?:बनाओ|बना दो|बनाना)|(?:बनाओ|बना दो).*ग्रुप)/iu;
const INVITE=/(?:\binvite\b|\badd\b|\bjodo\b|\bjoro\b|जोड़ो|जोड़ो|शामिल|आमंत्रित)/iu;
const FINANCE=/(?:₹|\brupees?\b|\bpaid\b|\bpay\b|\btransaction\b|\bexpense\b|\bsplit\b|\bkharcha\b|\bsettle\b|\bowe\b|\bbalances?\b|खर्च|रुपए|रुपये|भुगतान|बाँट|बांट)/iu;
export function spokenHandles(text){
  // Literal handles and an explicitly spoken “at username” only; no approximate name matching.
  let source=text.replace(/(?:\bat|एट)\s+(?=[a-z0-9_])/giu,'@').replace(/\bunderscore\b|अंडरस्कोर/giu,'_');
  const digits={zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',शून्य:'0',एक:'1',दो:'2',तीन:'3',चार:'4',पांच:'5',पाँच:'5',छह:'6',सात:'7',आठ:'8',नौ:'9'};
  const names=Object.keys(digits).join('|');
  source=source.replace(new RegExp('(_\\s*)((?:(?:'+names+')\\s+)*(?:'+names+'))(?=\\s|[.!?।,]|$)','giu'),(_,prefix,words)=>prefix.trim()+words.trim().split(/\s+/u).map(word=>digits[word.toLowerCase()]).join(''));
  return source.replace(/(@[a-z0-9]+)\s*_\s*([a-z0-9]+)/giu,'$1_$2');
}
function handlesOf(text){
  const source=spokenHandles(text);
  const found=[...source.matchAll(/@\s*([a-z0-9]+(?:\s*_\s*[a-z0-9]+)*)/giu)];
  return found.map(m=>exactHandle(m[1].replace(/\s/gu,'')));
}
// Routing is conservative: anything resembling a shared account command stays out of the local ledger parser.
export function sharedVoiceCommand(text,{groups=[],invitations=[],selectedGroupId=null}={}){
  const words=String(text??'').trim(),norm=fold(words),declared=declaredGroupConversation(words),named=namedGroupConversation(words),create=Boolean(named||declared)||CREATE.test(words)||/(?:\bgroup\s+ka\s+naam\s+(?:hoga|rahega)\s+|ग्रुप\s+का\s+नाम\s+(?:होगा|रहेगा)\s+)/iu.test(words),invite=INVITE.test(words);
  const response=/\b(?:accept|join|decline|reject)\b|स्वीकार|अस्वीकार|मंजूर/iu.test(words)&&/\binvit(?:e|ation)\b|निमंत्रण|आमंत्रण/iu.test(words);
  const matches=groups.filter(g=>norm.includes(fold(g.name)));
  if(/\b(?:private|device|local)\s+group\b|निजी\s+ग्रुप/iu.test(words))return null;
  if(FINANCE.test(words)&&!create&&!response&&!invite&&(matches.length||/\bshared\s+group\b/iu.test(words)))return {kind:'unsupported',handles:[],blocked:true,issue:'Open Expenses and balances in the intended shared group to review this command.'};
  if(!create&&!response&&!invite)return null;
  if(!create&&!response&&!selectedGroupId&&!matches.length&&!words.includes('@')&&!/\busername\b|\binvite\b|यूज़रनेम|यूजरनेम|आमंत्रित/iu.test(words))return null;
  const result={kind:response?'respond':create?'create':'invite',handles:[],name:'',groupId:null,inviteId:null,decision:null,issue:'',blocked:false,needsPeople:false};
  if(/\b(?:do not|don['’]t|never|mat|nahi|nahin|if|agar|maybe)\b|मत|नहीं|अगर|शायद/iu.test(words)){
    result.blocked=true;result.issue='This command does not authorize a membership change. State the action you want to review.';return result;
  }
  if(declared){
    try{result.name=sharedGroupName(declared.name);}catch{result.blocked=true;result.issue='What should the group be called?';return result;}
    result.spokenPeople=declared.names.filter(name=>name.split(/\s+/u).length<=3);result.needsPeople=Boolean(result.spokenPeople.length);result.needsIntent=declared.needsIntent;
    try{result.handles=handlesOf(declared.names.join(' '));if(new Set(result.handles).size!==result.handles.length)throw Error('A username was repeated.');}catch(error){result.blocked=true;result.issue=error.message;return result;}
    if(declared.names.some(name=>name.split(/\s+/u).length>3)||!declared.names.length){result.blocked=true;result.issue='The member list and expense details are not clearly separated. Edit the words and update the review.';}
    if(declared.tail){
      result.expenseNotes=groupExpenseNotes(declared.tail,declared.names,declared.participants);
      if(result.expenseNotes.length>10){result.blocked=true;result.issue='Review up to ten expenses at a time.';return result;}
    }
    if(result.needsIntent)result.issue='Did you mean to create a new group? The group introduction was unclear. Your words and expense are kept.';
    return result;
  }
  if(named){
    try{result.name=sharedGroupName(named.name);}catch{result.blocked=true;result.issue='Enter the shared group name.';return result;}
    result.spokenPeople=named.names;
    result.expenseNotes=named.notes;
    result.needsPeople=true;
    result.blocked=Boolean(named.issue)||!named.names.length;
    result.issue=named.issue;
    return result;
  }
  const intro=create?hindiGroupIntro(words):null;
  if(intro?.names.length){
    try{result.name=sharedGroupName(intro.name);}catch{result.issue='Enter the shared group name.';}
    result.spokenPeople=intro.names;
    result.needsPeople=intro.names.length>0;
    result.expenseNotes=hindiExpenseNotes(intro.tail,intro.names);
    if(/नहीं|नही|मत\s|शायद|अगर|[?]|\b(?:nahi|nahin|mat|if|maybe|not)\b|don['’]t/iu.test(words) || (intro.tail&&!result.expenseNotes) || new Set(intro.names).size!==intro.names.length || intro.names.some(name=>!/^([\p{L}\p{M}]+)(?: [\p{L}\p{M}]+)*$/u.test(name))){
      result.blocked=true;
      result.issue='Review the people and expense details in your words before continuing.';
    }
    return result;
  }
  if(FINANCE.test(words)){result.blocked=true;result.issue='This review creates groups and invitations only. Keep expense or payment details for the next step; nothing has been saved.';return result;}
  if(response){
    if(/\b(?:not|don’t|don't|mat|nahi|nahin)\b|मत|नहीं/iu.test(words)){result.blocked=true;result.issue='Choose Accept or Decline explicitly from the invitation list.';return result;}
    const candidates=invitations.filter(i=>norm.includes(fold(i.groupName)));
    if(candidates.length!==1){result.issue='Choose the invitation you want to respond to below.';return result;}
    result.inviteId=candidates[0].id;result.decision=/\b(?:decline|reject)\b|अस्वीकार/iu.test(words)?'decline':'accept';return result;
  }
  try{result.handles=handlesOf(words);}catch(error){result.blocked=true;result.issue=error.message;return result;}
  if(new Set(result.handles).size!==result.handles.length){result.blocked=true;result.issue='A username was repeated. Review the people once each.';return result;}
  if(create){
    let name=words.match(/\bgroup\s+(?:named|called|name)\s+(.+?)(?=\s+(?:and\s+)?(?:invite|with|including|add|members?|aur|और)\b|$)/iu)?.[1]
      ??words.match(/\b(?:create|make|start)\s+(?!(?:a\s+)?(?:new\s+)?group\b)(?:a\s+)?(.+?)\s+group\b/iu)?.[1]
      ??words.match(/^(?:कृपया\s+)?(.+?)\s+नाम\s+(?:का|से)\s+ग्रुप/u)?.[1]
      ??words.match(/^(?!नया\s+ग्रुप)(.+?)\s+ग्रुप\s+(?:बनाओ|बना दो)/u)?.[1]
      ??words.match(/(?:create|make|start)\s+(.+?)\s+(?:naam ka|नाम का)\s+group/iu)?.[1]
      ??words.match(/^(.+?)\s+naam ka\s+group/iu)?.[1]
      ??words.match(/^(.+?)\s+naam ka\s+group\s+banao/iu)?.[1]
      ??words.match(/\bgroup\s+(?!and\b|invite\b|with\b|add\b|including\b|members?\b)(?:(?:named|called|name)\s+)?(.+?)(?=\s+(?:and\s+)?(?:invite|with|including|add|members?|aur|और)\b|$)/iu)?.[1]
      ??words.match(/ग्रुप\s+(?:नाम\s+)?(.+?)(?=\s+(?:में|बनाओ|बना दो|और|के साथ|सदस्य|सदस्यों)|$)/u)?.[1]
      ??words.match(/^(.+?)\s+(?:नाम का\s+)?ग्रुप/u)?.[1];
    if(name){name=name.replace(/\s+(?:banao|bana do|banado|banana|banaye|bana do please)$/iu,'').replace(/^नाम\s+/u,'').trim();try{result.name=sharedGroupName(name);}catch{}}
    if(!result.name)result.issue='What should the shared group be called?';
  }else{
    const selected=groups.find(g=>g.id===selectedGroupId);
    if(selected)result.groupId=selected.id;
    else if(matches.length>1)result.issue='Choose one shared group for these invitations.';
    else if(matches.length===1)result.groupId=matches[0].id;
    else if(groups.length===1)result.groupId=groups[0].id;
    else result.issue='Choose the shared group to invite people to.';
  }
  if(!result.handles.length&&(invite||/\bwith\b|\bincluding\b|\bmembers\b|के साथ/iu.test(words))){result.needsPeople=true;result.issue ||= 'Enter the exact @usernames of the people to invite. Names alone do not link accounts.';}
  // Account commands must be fully explained by their group, exact handles and command words.
  // An extra unhandled name keeps the whole review blocked instead of silently dropping that person.
  let residue=fold(spokenHandles(words)).replace(/@\s*[a-z0-9]+(?:\s*_\s*[a-z0-9]+)*/giu,'');
  for(const name of [result.name,...(selectedGroupId&&result.kind==='invite'?groups.filter(group=>group.id===selectedGroupId):groups).map(group=>group.name)].filter(Boolean).sort((a,b)=>b.length-a.length))residue=residue.replaceAll(fold(name),'');
  residue=residue.replace(/\b(?:i|want|would|like|to|a|the|this|please|create|make|start|new|naya|group|named|called|name|invite|with|including|add|members|people|and|aur|them|mein|me|ko|karo|kar|do|banao|bana|banado|banana|naam|ka|jodo|joro)\b|कृपया|नया|ग्रुप|नाम|का|से|बनाओ|बना दो|बनाना|के साथ|में|और|को|जोड़ो|जोड़ो|शामिल|आमंत्रित|सदस्यों|सदस्य|करो/giu,'').replace(/[\s,.;:&!।]+/gu,'');
  if(result.handles.length&&residue){result.blocked=true;result.issue='Some words could not be matched to the group or exact @usernames. Edit your words so everyone to invite is explicit.';}
  return result;
}
