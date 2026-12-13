import { amountIn, parseMoney, withoutCurrencyAmounts, sharedTotal, numberToken } from './numbers.js';
import { today, validateDraft, money, balances } from './domain.js';
import { computeSplit, SplitError } from './split-engine.js';
import { balanceView } from './balance-view.js';
import { matchNames } from './name-match.js';
import { clean, digits, memberName, matchMember, participantNames, mentionedGroups, prompt, previewText, isConfirm, isCancel, isAccept, isBalanceQuery, isSelfReference, selfNamed, inHindi } from './language.js';
export { matchMember, isConfirm, isCancel, previewText };
export const namedGroup=(text,groups)=>{const found=mentionedGroups(text,groups);return found.length===1?found[0]:null;};
const equal = text => !/\bnot\s+(?:split\s+)?(?:equally|evenly)|barabar\s+(?:mat|nahi)|बराबर\s+(?:मत|नहीं)/iu.test(text) && /\b(?:equal(?:ly)?|evenly|barabar|samaan)\b|बराबर|समान/iu.test(text);
const METHOD_HELP='Say who owes what, for example “Amit owes 500 and Neha owes the rest”, or say equally.';
const everyone = text => /^(?:everyone|everybody|all of us|all members|sab|sabhi|sab log|सभी|सब|सब लोग)$/iu.test(clean(text));
function namesIn(text,group,actorId) {
  if(/\b(?:everyone|everybody|all members|all of us|sabhi|sab log)\b|सभी|सब लोग/iu.test(text))return ['everyone'];
  let withOnly=false;
  let value=text.match(/\b(?:between|among)\s+(.+?)(?=[।!?;]|\.(?!\d)|\s+(?:equally|evenly|paid by|in the|in group|in flatmates|in goa|in studio)|$)/iu)?.[1];
  if(!value){
    const before=text.match(/(.+?)\s+(?:ke\s+|के\s+)?(?:beech|बीच|mein|में)\s+(?:barabar|बराबर|equally|evenly|samaan|समान)/iu)?.[1];
    // The list starts after the expense words: a verb (“diye”), a purpose (“khane ke liye,”), or a money phrase before
    // a comma (“₹500 ka add karna hai, Piyush aur Tyagi …”), which can never be a name.
    if(before)value=before.split(/[।.!?;]/u).at(-1).replace(/^.*?(?:^|\s)(?:diye|diya|kiye|kiya|paid|spent|covered|दिए|दिये|दिया|किए|किया)(?=[\s,]|$)[\s,]*(?:(?:aur|and|और)\s+)?/iu,'')
      .replace(/^.*?(?:^|\s)(?:ke\s+liye|के\s+लिए)(?=[\s,]|$)[\s,]*(?:(?:aur|and|और)\s+)?/iu,'')
      .split(/\s*,\s*/u).filter(part=>!/[\p{N}₹]/u.test(part)).join(', ');
  }
  if(!value){value=text.match(/\bwith\s+(.+?)(?=[।!?;]|\.(?!\d)|\s+(?:equally|evenly|paid by|in the|in group|in flatmates|in goa|in studio)|$)/iu)?.[1];withOnly=Boolean(value);}
  if(!value)return null;
  let names=value.replace(/^.*?\bbetween\s+/i,'').replace(/^[,:\s]+|[,:\s]+$/gu,'').split(/\s*(?:,|&|\band\b|\baur\b|और)\s*/iu).map(s=>s.trim()).filter(Boolean);
  names=participantNames(names,group,actorId);
  const includesSpeaker=names.some(name=>{const matches=group?matchMember(name,group,actorId):[];return isSelfReference(name) || (matches.length===1 && matches[0].id===actorId);});
  if(withOnly && !includesSpeaker){
    if(!/\b(?:split|share|divide)\b[^।!?;]*\bwith\s/iu.test(text))return null;
    names.push('me');
  }
  return names;
}
function cleanDescription(text){
  return withoutCurrencyAmounts(text)
    .replace(/^.*?\s+(?:ne|ने)\s+/iu,'')
    .replace(/^(?:.*?\s)?(?:maine|mene|मैंने|मैने)\s+(?:(?:hi|bhi|ही|भी)\s+)?/iu,'')
    .replace(/^(?:the|a|an)\s+/iu,'')
    .replace(/\s+(?:kaa? bill|का बिल|bill)$/iu,'')
    .replace(/^[,:\s]+|[,:\s]+$/gu,'')
    .replace(/^(?:(?:ka|ki|ke|का|की|के)\s+)?(?:(?:kharcha|expense|खर्च|खर्चा)\s+)?(?:add|jod|likh|ऐड|एड|जोड़|जोड|लिख)[\p{L}\p{M}]*(?:\s+(?:karna|karni|karo|kar\s+do|kariye|kar\s+dijiye|dijiye|do|hai|hain|है|हैं|करना|करनी|करो|कर\s+दो|दो))*(?:\s+|$)/iu,'')
    .replace(/\s+/gu,' ').trim();
}
function descriptionIn(text) {
  const end='(?=[।!?;—–]|,\\s*[^,;.!?।]*\\b(?:paid|spent|covered)\\b|\\.(?!\\d)|\\s+(?:and\\s+it|that)\\s+is\\s+(?:to|going to)\\b|\\s+(?:split|divide|share|spread|between|among|with|paid by|equally|evenly|in flatmates|in goa|in studio)|$)';
  const after=text.match(new RegExp('(?:\\bfor\\s+|description(?: to| is)?\\s+)(.+?)'+end,'iu'))?.[1];
  if(after)return cleanDescription(after);
  const named=text.match(new RegExp('\\bin the name of\\s+(.+?)'+end,'iu'))?.[1];
  if(named)return cleanDescription(named.replace(/\s+and\s*$/iu,''));
  const on=text.match(new RegExp('\\bon\\s+(?!today\\b|20\\d\\d-)(.+?)'+end,'iu'))?.[1];
  if(on && !/^(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|christmas|diwali|eid|holi|my birthday|the \d|\d)/iu.test(on))return cleanDescription(on);
  const bill=text.match(/(?:^|[।.!?;])\s*(.+?)\s+(?:bill\s+(?:was|is)|costs?|kaa? bill|का बिल)\s+/iu)?.[1];
  if(bill)return cleanDescription(bill);
  // “… khane ke liye, Piyush aur Tyagi …”: a comma may follow; a split said first (“… ke beech barabar”) is not the purpose.
  const before=text.match(/(.+?)\s+(?:ke liye|के लिए|pe|par|पर|पे)(?=[\s,]|$)/iu)?.[1];
  return before?cleanDescription(before.split(/[।.!?;]/u).at(-1).replace(/^.*(?:^|\s)(?:barabar|बराबर|equally|evenly|baanto|baanta|बांटो)(?=\s|$)/iu,'')):null;
}
// ---- Split grammar. Each phrase names people and a literal value; the split engine does all arithmetic.
// Matched phrases are blanked before the total, description, payer and between-list are read.
// Verbs, connectors and money words never count as part of a name, so “Amit pays” captures just Amit.
const NOT_NAME='(?:owes?|owed|pays?|paid|will|has|have|should|needs?|must|shares?|covers?|takes?|gets?|picks|ka|ke|ki|ko|ne|each|the|rest|remaining|remainder|baaki|baki|bacha|and|aur|dega|degi|denge|dengi|dena|dene|deni|is|for|to|by|on|in|at|of|with|plus|split|spent|percent|per|cent|rupees?|rupaye|bucks|ratio|except|excluding|without|chhod|chhodkar|और|को|ने|के|का|की)';
const WORD=`(?!${NOT_NAME}(?![\\p{L}\\p{M}]))[\\p{L}\\p{M}][\\p{L}\\p{M}'’-]*`,NAME=`${WORD}(?:\\s+${WORD}){0,2}`;
const NAMES=`${NAME}(?:\\s*,\\s*(?:and\\s+|aur\\s+)?${NAME}|\\s+(?:and|aur|&|और)\\s+${NAME})*`;
const RUN=`${numberToken}(?:[ -]+(?!and\\b)${numberToken}|[ -]+and[ -]+${numberToken})*`;
const MONEY=`(?:₹\\s*|\\brs\\.?\\s*|\\binr\\s*|\\brupees?\\s+)?(${RUN})(?:\\s*(?:rupees?|rupaye|bucks)\\b|\\s*\\/-)?`;
const PCT='(\\d{1,3}(?:\\.\\d{1,2})?)\\s*(?:%|percent\\b|per\\s*cent\\b|pratishat\\b|प्रतिशत)';
const OWE='(?:owes?|pays?|will\\s+(?:owe|pay|give)|ha(?:s|ve)\\s+to\\s+(?:pay|give)|should\\s+(?:pay|give)|needs?\\s+to\\s+pay|must\\s+pay|share(?:\\s+is)?)';
const PAYS='(?:owes?|pays?|will\\s+pay|ha(?:s|ve)\\s+to\\s+pay|should\\s+pay|covers?|takes?|gets?|picks\\s+up)';
const REST='(?:the\\s+)?(?:rest|remaining(?:\\s+amount)?|remainder|baaki|baki|bacha\\s+hua)';
const WILL_PAY='(?:dega|degi|denge|dengi|dena\\s+hai|dene\\s+hain?|deni\\s+hai)';
const SHARE_COUNT={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,ek:1,do:2,teen:3,chaar:4,char:4,paanch:5};
const STOP=/^(?:and|aur|और|but|while|then|also|plus|so|the|that|for|with|of|to|split|paid|bill|total|only|is|was|baaki|baki)$/iu;
const tokens=(raw,start)=>[...raw.matchAll(/\S+/gu)].map(m=>({text:m[0],start:start+m.index,end:start+m.index+m[0].length}));
const bare=text=>text.replace(/['’]s$/u,'');
// The person in a captured run of words: the longest known name nearest the verb; otherwise capitalised
// words, otherwise the single nearest word. Strict phrases (no verb) skip anyone who is not a member.
function pickName(raw,start,group,actorId,{forward=false,strict=false}={}){
  const list=tokens(raw,start);
  const known=text=>isSelfReference(text)||Boolean(group&&matchMember(bare(text),group,actorId).length);
  const runs=list.map((_,i)=>forward?list.slice(0,list.length-i):list.slice(i)).filter(run=>!STOP.test(run[forward?run.length-1:0].text));
  const run=runs.find(r=>known(r.map(w=>w.text).join(' ')));
  const value=r=>({name:bare(r.map(w=>w.text).join(' ')),start:r[0].start,end:r.at(-1).end});
  if(run)return value(run);
  if(strict)return null;
  const kept=list.filter(w=>!STOP.test(w.text));if(!kept.length)return null;
  const capital=runs.map(r=>r.filter(w=>!STOP.test(w.text))).find(r=>r.length&&r.every(w=>/^\p{Lu}/u.test(w.text)));
  return value(capital||[forward?kept[0]:kept.at(-1)]);
}
function namePieces(raw,start){
  const pieces=[];let from=0;
  for(const sep of raw.matchAll(/\s*,\s*(?:and\s+|aur\s+)?|\s+(?:and|aur|&|और)\s+/giu)){pieces.push({raw:raw.slice(from,sep.index),start:start+from});from=sep.index+sep[0].length;}
  return [...pieces,{raw:raw.slice(from),start:start+from}];
}
const percentValue=text=>Math.round(Number(text)*100);
// Digits may carry a trailing comma from speech punctuation (“500, and”).
const cash=raw=>parseMoney(raw.replace(/[,\s-]+$/u,''));
function splitIn(text,group,actorId){
  const found={clauses:[],excluded:[],ratio:null,tip:null,equal:false},spans=[];
  const free=([a,b])=>!spans.some(([x,y])=>a<y&&x<b);
  const scan=(source,handle)=>{for(const m of text.matchAll(new RegExp(source,'giud')))handle(m);};
  // People are in group 1. `all` takes every listed name (each/rest lists); otherwise only the one beside the verb.
  // Listed names further from the verb must be members or capitalised, so “pizza and Amit” keeps only Amit.
  const people=(m,{all=false,forward=false,strict=false}={})=>{
    const pieces=namePieces(m[1],m.indices[1][0]),ordered=forward?pieces:[...pieces].reverse(),picked=[];
    for(const [i,p] of ordered.entries()){
      if(i&&!all)break;
      const name=pickName(p.raw,p.start,group,actorId,{forward,strict:strict||i>0&&!/^\p{Lu}/u.test(p.raw.trim())});
      if(!name){if(i)break;return null;}
      picked.push(name);
    }
    return forward?picked:picked.reverse();
  };
  // A phrase's span starts at the chosen name when the names lead, so earlier words (“for Uber”) stay readable.
  const spanOf=(m,picked)=>{
    const [s,e]=m.indices[1],end=m.index+m[0].length;
    return [s===m.index?Math.min(...picked.map(p=>p.start)):m.index,e===end?Math.max(...picked.map(p=>p.end)):end];
  };
  const add=(m,picked,make)=>{
    if(!picked)return;const span=spanOf(m,picked);if(!free(span))return;
    spans.push(span);for(const p of picked)found.clauses.push({name:p.name,at:p.start,...make()});
  };
  const exclude=(m,options)=>{
    const picked=people(m,{all:true,...options});if(!picked)return;const span=spanOf(m,picked);if(!free(span))return;
    spans.push(span);found.excluded.push(...picked.map(p=>p.name));
  };
  const whole=(m,apply,replacement)=>{const span=[m.index,m.index+m[0].length,replacement];if(free(span)){spans.push(span);apply();}};
  scan(`(?:\\bplus\\s+|\\+\\s*|\\bwith\\s+|\\band\\s+|\\baur\\s+)(?:a\\s+)?(?:${PCT}|${MONEY})\\s+(?:tip|service\\s+charge|tax|gst)\\b`,m=>{
    if(!found.tip)whole(m,()=>{found.tip=m[1]?{basisPoints:percentValue(m[1])}:{amount:cash(m[2])};});
  });
  const ratioValues=String.raw`\d{1,3}(?:\s*(?::|is\s+to|to|-)\s*\d{1,3})+(?![\p{N}:-]|\.\d)`;
  const ratioLabel=String.raw`(?:\bratio\b|\banupaat\b|अनुपात)`;
  const ratioIntro=String.raw`(?:\bunequally\s+)?(?:\bin\s+(?:(?:the|a)\s+)?)?`;
  scan(String.raw`${ratioIntro}${ratioLabel}\s+(?:(?:of|mein|में)\s+)?(${ratioValues})|${ratioIntro}(?<![\p{N}.:-])(${ratioValues})\s+(?:(?:ke|के)\s+)?${ratioLabel}(?:\s+(?:mein|में))?`,m=>{
    if(!found.ratio)whole(m,()=>{found.ratio=(m[1]||m[2]).split(/\s*(?::|is\s+to|to|-)\s*/iu).map(Number);});
  });
  scan('\\b(?:fifty[\\s-]fifty|half[\\s-](?:and[\\s-])?half|aadha[\\s-]aadha|adha[\\s-]adha)\\b|\\b50\\s*[-:]\\s*50\\b',m=>whole(m,()=>{found.equal=true;},' equally '));
  scan(`${REST}\\s+(?:is\\s+|will\\s+be\\s+)?(?:split|divided|shared)\\s+(?:equally\\s+|evenly\\s+)?(?:between|among)\\s+(${NAMES})`,m=>add(m,people(m,{all:true,forward:true}),()=>({kind:'rest'})));
  scan(`(${NAMES})\\s+(?:(${PAYS}|share(?:\\s+is)?|ka|ke|ki)\\s+)?${PCT}`,m=>{const value=percentValue(m[3]);add(m,people(m,{strict:!m[2]}),()=>({kind:'percent',value}));});
  scan(`(${NAMES})\\s+(each\\s+)?${OWE}\\s+${MONEY}(\\s+each\\b)?`,m=>{const value=cash(m[3]);add(m,people(m,{all:Boolean(m[2]||m[4])}),()=>({kind:'amount',value}));});
  scan(`(${NAMES})\\s+${PAYS}\\s+(?:for\\s+)?${REST}`,m=>add(m,people(m,{all:true}),()=>({kind:'rest'})));
  scan(`${REST}\\s+(?:is\\s+(?:on|for|with|by)\\s+|goes\\s+to\\s+|by\\s+|on\\s+|for\\s+|to\\s+)?(${NAMES})`,m=>add(m,people(m,{all:true,forward:true,strict:true}),()=>({kind:'rest'})));
  scan(`(${NAMES})\\s+${REST}`,m=>add(m,people(m,{all:true,strict:true}),()=>({kind:'rest'})));
  scan(`(${NAMES})\\s+(?:ko\\s+)?${MONEY}\\s+${WILL_PAY}`,m=>{const value=cash(m[2]);add(m,people(m),()=>({kind:'amount',value}));});
  // “Kabir ke saath” means “with Kabir” (saath is also sixty), so this short form needs digits.
  scan(`(${NAMES})\\s+(?:ke|ka|ki)\\s+(?:₹\\s*|\\brs\\.?\\s*)?(\\d[\\d,]*(?:\\.\\d{1,2})?k?)(?![\\p{L}\\p{N}])`,m=>{const value=cash(m[2]);add(m,people(m,{strict:true}),()=>({kind:'amount',value}));});
  scan(`(${NAMES})\\s+(?:(?:gets?|takes?|has|pays?(?:\\s+for)?)\\s+)?(\\d{1,3}|${Object.keys(SHARE_COUNT).join('|')})\\s+(?:shares?|parts?|portions?|hisse|hissa)\\b`,m=>{
    const value=SHARE_COUNT[m[2].toLowerCase()]??Number(m[2]);add(m,people(m),()=>({kind:'shares',value}));
  });
  scan(`\\b(?:except(?:\\s+for)?|excluding|exclude|but\\s+not|not\\s+including|other\\s+than|leaving\\s+out|minus|everyone\\s+but)\\s+(${NAMES})`,m=>exclude(m,{forward:true}));
  scan(`\\bwithout\\s+(${NAMES})`,m=>exclude(m,{forward:true,strict:true}));
  scan(`(${NAMES})\\s+(?:ko\\s+|को\\s+)?(?:chhod\\s*kar|chhod\\s*ke|ke\\s+alaa?wa|ke\\s+siwa|छोड़कर|छोड़कर|के\\s+अलावा)`,m=>exclude(m,{}));
  // Spoken order decides the order of people in the split.
  found.clauses=found.clauses.sort((a,b)=>a.at-b.at).map(({at,...c})=>c);
  return {...found,spans:spans.sort((a,b)=>a[0]-b[0])};
}
const blank=(text,spans)=>{let out='',at=0;for(const [a,b,replacement=' ; '] of spans){out+=text.slice(at,a)+replacement;at=b;}return out+text.slice(at);};
const unsupportedSplit=text=>/\b(?:not\s+(?:split\s+)?equally|do not split|don[’']t split|barabar\s+(?:mat|nahi)|percent(?:age)?|unequal(?:ly)?|alag alag)\b|%|बराबर\s+(?:मत|नहीं)|प्रतिशत|असमान|अलग अलग|split.*\b(?:half|third|quarter)\b/iu.test(text);
const tipOn=(base,tip)=>tip.amount??Math.floor((base*tip.basisPoints+5000)/10000);
const withTotal=(draft,value)=>draft._tip?{...draft,_base:value,amount:value+tipOn(value,draft._tip)}:{...draft,amount:value};
// Merges new phrases with earlier ones. People are indexes into _names, so the member question still applies.
function mergeSplit(draft,list,found,group){
  const old=draft._split,prior=draft._names||[];
  const base=list ?? (old?prior.slice(0,old.listCount):draft._names ?? (draft.participants&&group?draft.participants.map(id=>memberName(group.members.find(m=>m.id===id))):[]));
  const names=[...base];
  if(!names.length&&(found.excluded.length||old?.excluded.length))names.push('everyone');
  const listCount=names.length;
  const same=(a,b)=>{
    if(clean(a)===clean(b)||isSelfReference(a)&&isSelfReference(b))return true;
    if(!group)return false;
    const x=matchMember(a,group,draft.actorId),y=matchMember(b,group,draft.actorId);
    return x.length===1&&y.length===1&&x[0].id===y[0].id;
  };
  const at=name=>{const i=names.findIndex(n=>same(n,name));return i<0?names.push(name)-1:i;};
  const clauses=[];
  for(const c of [...(old?.clauses||[]).map(c=>c.id?c:{...c,name:prior[c.index]}),...found.clauses]){
    const item={...(c.id?{id:c.id}:{index:at(c.name)}),kind:c.kind,...(c.value===undefined?{}:{value:c.value})};
    const k=clauses.findIndex(x=>item.id?x.id===item.id:x.index===item.index);
    if(k>=0)clauses.splice(k,1);
    clauses.push(item);
  }
  const excluded=[...new Set([...(old?.excluded||[]).map(i=>prior[i]),...found.excluded].map(at))];
  return {_names:names,_split:{listCount,clauses,excluded,ratio:found.ratio??old?.ratio??null}};
}
// “Piyush naam se”, “Piyush ke naam par”, “पीयूष के नाम से”: the expense goes in Piyush's name, so Piyush paid.
// The name is the longest of the 1–3 words before it that is one member; otherwise the last word, unless that is a
// filler (“hai”, “karna”), so the payer question can offer “Did you mean …?”. “Mere/apne naam se” is the speaker.
const NAAM=/((?:[\p{L}\p{M}'’.-]+\s+){1,4})(?:naam|naame|nam|नाम)\s+(?:se|say|par|pe|पर|से|पे)(?![\p{L}\p{M}])/iu;
const NAAM_FILLER=/^(?:ke|ki|ka|के|की|का|hai|hain|है|हैं|add|karna|karni|karo|kar|do|dena|ek|yeh|ye|is|iss|us|uss|kharcha|expense|rupaye|rupees?|rupay|group|sab|sabke)$/iu;
function naamPayer(text,group,actorId){
  const m=NAAM.exec(text);if(!m)return null;
  const words=m[1].trim().split(/\s+/u),end=m.index+m[0].length,from=word=>m.index+m[1].lastIndexOf(word);
  while(words.length&&/^(?:ke|ki|ka|के|की|का)$/iu.test(words.at(-1)))words.pop();
  if(!words.length)return null;
  const last=words.at(-1);
  if(isSelfReference(last)||/^(?:apne|apni|अपने|अपनी)$/iu.test(last))return {payer:'me',span:[from(last),end]};
  for(let n=Math.min(3,words.length);n>0;n--){
    const picked=words.slice(-n),name=picked.join(' ');
    if(!picked.some(w=>NAAM_FILLER.test(w))&&group&&matchMember(name,group,actorId).length===1)return {payer:name,span:[from(picked[0]),end]};
  }
  // No name before it (“… add karna hai naam se …”): only the phrase is blanked, and the payer is asked as usual.
  return NAAM_FILLER.test(last)?{payer:null,span:[m.index+m[1].length,end]}:{payer:last,span:[from(last),end]};
}
function parseFields(text,draft,group,strict=false) {
  const next={...draft};
  // “main yani ki Sahu ne kiya”: the speaker's own name stands for “main”, so Sahu is the payer.
  const self=selfNamed(text);if(self)text=text.slice(0,self.start)+self.name+text.slice(self.end);
  // Read “X naam se” first and blank it, so the name is neither the description nor a participant.
  const naam=naamPayer(text,group,draft.actorId);if(naam)text=blank(text,[[...naam.span,' ']]);
  const found=splitIn(text,group,draft.actorId),named=found.clauses.length>0||found.ratio!==null;
  text=found.spans.length?blank(text,found.spans):text;
  if(unsupportedSplit(text)&&(!named||strict)){
    if(!strict)throw Object.assign(new Error(METHOD_HELP),{field:'method'});
    next.clarification='How should this split work? '+METHOD_HELP;
  }
  if(strict){
    const names=found.clauses.map(c=>clean(c.name));
    if(new Set(names).size!==names.length||found.ratio&&found.clauses.length){
      next.clarification='I heard competing allocations. Specify one share per person using one split method.';
    }
    if(named&&(found.equal||equal(text))&&(found.clauses.some(c=>c.kind!=='rest')||found.ratio?.some(weight=>weight!==found.ratio[0]))){
      next.clarification='Should this be equal, or should each person pay the specified share? Choose one in the words and update the review.';
    }
    if(found.excluded.some(name=>names.includes(clean(name)))||
       found.excluded.length&&/\b(?:including|include)\b/iu.test(text)){
      next.clarification='Which people should share this bill? I heard both an inclusion and an exclusion.';
    }
  }
  if(/\b(?:except|excluding|exclude|without|not including|not everyone|everyone but|chhodkar|chhod ke)\b|छोड़कर|छोड़कर|के अलावा/iu.test(text))throw Object.assign(new Error('Choose the exact participants in the manual form.'),{field:'participants'});
  const dates=[...digits(text).matchAll(/\b20\d\d-\d\d-\d\d\b/g)];
  if(dates.length===1){next.date=dates[0][0];next.needsDate=false;}
  else if(dates.length>1)next.needsDate=true;
  else if(/\b(?:yesterday|tomorrow|last week|kal|parso|parson|pichle|agle|somvaar|somwar|mangalwar|budhwar|guruwar|shukrawar|shanivar|ravivar|last night|last month|next week|dated|date is|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|january|february|march|april|may|june|july|august|september|october|november|december|christmas|diwali|eid|holi|my birthday|the \d|\d))\b|कल|परसों|पिछले|अगले|तारीख|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार/iu.test(text))next.needsDate=true;
  const total=strict?sharedTotal(text):{amount:amountIn(text)};
  const amount=total.amount;
  if(total.issue)next.clarification=total.issue;
  if(amount!==null)next.amount=amount;
  const description=descriptionIn(text);if(description)next.description=description;
  else if(!next.description&&amount!==null&&/\btransaction\s+(?:done|paid)\s+by\b/iu.test(text))next.description='Shared expense';
  const payer=text.match(/\b(?:paid by|payer(?: to| is)?)\s+(.+?)(?=[।,.!?;]|\s+(?:split|between|for|on)|$)/iu)?.[1]
    || naam?.payer
    || text.match(/\btransaction\s+(?:done|paid)\s+by\s+(.+?)\s+(?:was|is|of|worth)\s+/iu)?.[1]
    || text.match(/\btransaction\s+(?:(?:worth|of)\s+)?\d[\d,.]*\s+(?:done|paid)\s+by\s+(.+?)(?=\s+(?:that\s+is|split|for|on)\b|[।,.!?;]|$)/iu)?.[1]
    || text.match(/\btransaction\s+by\s+(.+?)(?=\s+(?:rupees?\b|rupaye\b|₹|rs\.?\s|inr\s|रुपये))/iu)?.[1]
    || text.match(/\btransaction?\s+to\s+be\s+added\s+(?:into|to)\s+(?:it|this group|the group)\s+is\s+by\s+(.+?)\s+(?:that\s+is\s+(?:of\s+)?|of\s+|worth\s+)/iu)?.[1]
    // A relative clause after the amount: “3000 ka kharcha hua jo ki Sahu ne kiya”, “500 ka bill jo maine diya”.
    || text.match(/(?:^|[\s,])(?:jo|jise|jisko)\s+(?:(?:ki|kee|कि)\s+)?(?:([^।.!?;,:]+?)\s+(?:ne|ने)|(maine|mene|humne|hamne|मैंने|मैने))\s+(?:kiya|kiye|ki|diya|diye|di|bhara|bhare|bhari|chukaya|pay\s+kiya|किया|किए|दिया|दिए|भरा)(?![\p{L}\p{M}])/iu)?.slice(1).find(Boolean)
    || text.match(/(?:^|[।.!?;,:])\s*(?:please\s+)?(?:add (?:an? )?expense\s*[:,-]?\s*)?([^।.!?;,:]+?)\s+(?:paid|spent|covered|ne|ने)\s+/iu)?.[1]
    || (/(?:^|[।.!?;,:]|\bke liye\s+|के लिए\s+)(?:maine|mene|मैंने|मैने)\s/iu.test(text)?'me':null)
    // “2000 rupaye maine diye”, “Flatmates mein maine 150 rupaye chai ke liye diye”: “maine” before a paying verb in the
    // same clause, wherever it falls. A “ko” (given to someone) or “nahi” in between is not paying for the expense.
    || (/(?:^|[\s,])(?:maine|mene|मैंने|मैने)\s+(?:(?!(?:ko|को|nahi|nahin|नहीं)\s)[^\s।.!?;,:]+\s+){0,8}(?:diye|diya|di|kiya|kiye|bhara|bhare|chukaya|pay\s+kiya|paid|दिए|दिया|दी|किया|किए|भरा)(?![\p{L}\p{M}])/iu.test(text)?'me':null)
    || text.match(/(?:^|[।.!?;,:—–])\s*([^।.!?;,:—–]+?)\s+(?:paid|spent|covered)(?=\s*(?:[,.;!?।—–]|$))/iu)?.[1];
  if(payer){next._payer=payer.trim();next.paidById=null;}
  const names=namesIn(text,group,draft.actorId);if(names){next._names=names;next.participants=null;}
  if(named||found.excluded.length){
    Object.assign(next,mergeSplit(draft,names,found,group));next.participants=null;next.method=null;delete next.split;
  }else if(found.equal||equal(text)){
    next.method='equal';delete next.split;
    if(next._split?.clauses.length||next._split?.ratio){next._split={...next._split,clauses:[],ratio:null};next.participants=null;}
  }else if(names&&next.split){delete next.split;next.method=null;}
  if(found.tip)next._tip=found.tip;
  if(next._tip){
    if(amount!==null)next._base=amount;else if(next._base==null)next._base=next.amount;
    if(next._base)next.amount=next._base+tipOn(next._base,next._tip);
  }
  return next;
}
function question(draft,field,language,choices=[],detail='') {return {draft,field,ready:false,choices,prompt:prompt(field,language),detail};}
// The split question offers every way to split. An unequal one then asks for the numbers, with an example built
// from this expense's people (the payer last, taking the rest), and reads short replies like “Tyagi 200, Piyush 300”.
const UNEQUAL=['exact','percent','shares'];
const METHOD_LABELS={equal:['Split equally','बराबर बांटो'],exact:['Unequal amounts','अलग-अलग रकम'],percent:['By percentage','प्रतिशत से'],shares:['By shares','हिस्सों से']};
const inLanguage=(list,language)=>list[inHindi(language)?1:0];
const methodChoices=(language,except=null)=>['equal',...UNEQUAL].filter(k=>k!==except).map(k=>({label:inLanguage(METHOD_LABELS[k],language),value:k==='equal'?'equally':`__method:${k}`}));
function unequalExample(draft,group,kind,language){
  const ids=[...(draft.participants||[])];
  if(ids.length<2)return '';
  if(ids.includes(draft.paidById))ids.push(...ids.splice(ids.indexOf(draft.paidById),1));
  const names=ids.map(id=>memberName(group.members.find(m=>m.id===id))),shown=names.length>4?[...names.slice(0,3),names.at(-1)]:names,more=names.length>4?'…, ':'';
  let parts;
  if(kind==='exact'){
    const part=i=>Math.max(100,Math.floor((draft.amount||0)*(names.length===2?0.4:i===0?0.3:0.1)/1000)*1000);
    parts=shown.map((n,i)=>i===shown.length-1?`${more}${n} ${inLanguage(['the rest','बाकी'],language)}`:`${n} ${money(part(i))}`);
  }else if(kind==='percent'){
    const first=names.length===2?60:names.length===3?50:40,other=Math.floor((100-first)/(names.length-1)),last=100-first-other*(names.length-2);
    parts=shown.map((n,i)=>`${i===shown.length-1?more:''}${n} ${i===0?first:i===shown.length-1?last:other}%`);
  }else parts=shown.map((n,i)=>`${i===shown.length-1?more:''}${n} ${i===0?2:1}`);
  return `${inLanguage(['For example','जैसे'],language)} “${parts.join(', ')}”.`;
}
function unequalQuestion(draft,group,kind,language,detail=''){
  return {...question(draft,'unequal',language,methodChoices(language,kind),detail||unequalExample(draft,group,kind,language)),prompt:prompt(`unequal_${kind}`,language),splitKind:kind};
}
// Short replies to that question become the worded split the parser reads: “Tyagi 200” → “Tyagi owes 200”, and for
// percentages and shares the unit is added. A part that is already worded (“Piyush the rest”, “Tyagi owes 200”) stays.
const WORDED=/\b(?:owes?|pays?|paid|will|has|have|should|must|needs?|share|gets?|takes?|covers?|dega|degi|denge|dena|deni|diye|diya|rest|baaki|baki|remaining)\b/iu;
function unequalWords(kind,text){
  return text.split(/(\s*(?:,(?!\d{2,3}(?!\d))|;|\band\b|\baur\b|और)\s*)/iu).map(part=>{
    const m=/^(\p{L}[\p{L}\p{M}.' ]*?)\s*[:=–-]?\s*((?:₹|rs\.?|inr)\s*)?(\d[\d,]*(?:\.\d{1,2})?k?)\s*(%|percent|rupees?|rupaye|rs\.?|shares?|parts?|hisse|hissa)?$/iu.exec(part.trim());
    if(!m||WORDED.test(m[1]))return part;
    const who=m[1].replace(/\s+(?:ka|ke|ki|ko|का|के|की|को)$/iu,''),unit=m[4]||'';
    if(kind==='percent')return /%|percent/iu.test(unit)?part:`${who} ${m[3]}%`;
    if(kind==='shares')return /share|part|hiss/iu.test(unit)?part:`${who} ${m[3]} shares`;
    return /%|share|part|hiss/iu.test(unit)?part:`${who} owes ${m[2]||''}${m[3]}`;
  }).join('');
}
const choicesFor = members => members.map(m=>({label:memberName(m),value:m.id}));
// An unknown name: sound-alike members first as “Did you mean …?” taps (never applied silently), then everyone else.
export function memberChoices(name,group,candidates=[]){
  if(candidates.length)return choicesFor(candidates);
  const {exact,suggestions}=matchNames(name||'',group.members.map(m=>({id:m.id,name:memberName(m)})));
  const liked=[...exact,...suggestions.map(s=>s.person)].map(p=>group.members.find(m=>m.id===p.id));
  return [...liked.map(m=>({label:`Did you mean ${memberName(m)}?`,value:m.id,suggested:true})),...choicesFor(group.members.filter(m=>!liked.includes(m)))];
}
// “Use ₹X as the total” is offered only when every named person has a fixed amount.
function partsTotal(draft){
  const s=draft._split;
  if(!s?.clauses.length||s.ratio||s.excluded.length||s.clauses.some(c=>c.kind!=='amount'||c.index===undefined))return 0;
  const covered=new Set(s.clauses.map(c=>c.index));
  if(draft._names.some((name,i)=>everyone(name)||!covered.has(i)))return 0;
  const total=s.clauses.reduce((sum,c)=>sum+c.value,0);
  return Number.isSafeInteger(total)&&total<=1_000_000_000?total:0;
}
// Names → member ids. Listed names keep the repeated-name check; split phrases and “everyone” merge silently.
function resolveSplitPeople(draft,group,language){
  const s=draft._split,ids=[];
  for(let i=0;i<draft._names.length;i++){
    if(everyone(draft._names[i])){ids.push(null);continue;}
    const candidates=matchMember(draft._names[i],group,draft.actorId);
    if(candidates.length!==1)return {question:{...question(draft,'member',language,memberChoices(draft._names[i],group,candidates),draft._names[i]),nameIndex:i}};
    ids.push(candidates[0].id);
  }
  const listed=[],excluded=new Set(s.excluded.map(i=>ids[i]));
  for(let i=0;i<ids.length;i++){
    if(s.excluded.includes(i))continue;
    for(const id of ids[i]===null?group.members.map(m=>m.id):[ids[i]]){
      if(listed.includes(id)){if(ids[i]!==null&&i<s.listCount&&!ids.slice(0,i).includes(null)&&ids.indexOf(id)<i)return {question:question({...draft,_names:null,_split:null},'participants',language,[],'A participant was repeated.')};continue;}
      listed.push(id);
    }
  }
  const people=listed.filter(id=>!excluded.has(id));
  if(!people.length)return {question:question({...draft,_names:null,_split:null},'participants',language,[],'Nobody is left to share this expense.')};
  return {draft:{...draft,participants:people,_ids:ids,_listed:people}};
}
const SPLIT_KEY={amount:['exact','amount'],percent:['percent','basisPoints'],shares:['shares','weight']};
// Turns the spoken phrases into a stored split. People without a value share “the rest” and are marked assumed.
function buildSplit(draft,group,language){
  const s=draft._split,ids=draft._ids||[],participants=[...(draft._listed||draft.participants)];
  const {split:_old,_assumed:_was,...plain}=draft;
  if(!s.clauses.length&&!s.ratio)return {draft:{...plain,participants,method:'equal'}};
  const kinds=new Set(s.clauses.filter(c=>c.kind!=='rest').map(c=>c.kind));if(s.ratio)kinds.add('shares');
  if(kinds.size>1)return {question:question(draft,'method',language,[],'Use one kind of split: amounts, percentages or shares.')};
  const [method,key]=SPLIT_KEY[[...kinds][0]||'amount'],values=new Map(),rest=new Set(),assumed=[];
  for(const c of s.clauses){
    const id=c.id??ids[c.index];if(!id)continue;
    if(!participants.includes(id))participants.push(id);
    if(c.kind==='rest'){values.delete(id);rest.add(id);}else{rest.delete(id);values.set(id,c.value);}
  }
  if(s.ratio){
    const listed=draft._listed||draft.participants;
    if(s.ratio.length!==listed.length)return {question:question(draft,'repair',language,[],`Say one ratio number for each of the ${listed.length} people.`)};
    listed.forEach((id,i)=>values.set(id,s.ratio[i]));
  }
  for(const id of participants)if(!values.has(id)&&!rest.has(id)){assumed.push(id);if(method==='shares')values.set(id,1);else rest.add(id);}
  const entries=participants.map(id=>values.has(id)?{memberId:id,[key]:values.get(id)}:{memberId:id,rest:true});
  const extra=method==='exact'&&draft._tip&&draft._base?draft.amount-draft._base:0;
  let split={method,entries,...(extra?{extra}:{})};
  try{computeSplit(draft.amount,split,draft.paidById);}
  catch(error){
    if(!(error instanceof SplitError))return {question:question(draft,'repair',language,[],error.message)};
    // Plan rule: when named amounts fall short and the payer is not named, the payer keeps the rest (shown as assumed).
    if(draft.sharedReview||error.code!=='under'||!draft.paidById||participants.includes(draft.paidById))return {question:splitQuestion({...draft,participants,method,split},error,{participants,values,method,group,language})};
    participants.push(draft.paidById);assumed.push(draft.paidById);split={...split,entries:[...entries,{memberId:draft.paidById,rest:true}]};
  }
  return {draft:{...plain,participants,method,split,_assumed:assumed}};
}
function splitQuestion(draft,error,{participants,values,method,group,language}){
  const name=id=>memberName(group.members.find(m=>m.id===id)),percent=bp=>`${bp/100}%`;
  const ask=(detail,choices=[])=>question(draft,'split',language,choices,detail);
  if(error.code==='under')return ask(`${money(error.assigned)} of ${money(error.total)} is assigned. Who pays the other ${money(error.left)}?`,
    participants.map(id=>({label:`${name(id)} pays the other ${money(error.left)}`,value:`__split:set:amount:${id}:${(values.get(id)||0)+error.left}`})));
  if(error.code==='over')return ask(`The amounts add up to ${money(error.assigned)}, more than the ${money(error.total)} total.`,[{label:`Use ${money(error.assigned)} as the total`,value:`__split:total:${error.assigned}`}]);
  if(error.code==='percent-under'){
    const people=draft.paidById&&!participants.includes(draft.paidById)?[draft.paidById,...participants]:participants;
    return ask(`The percentages add up to ${percent(error.assigned)}. Who takes the other ${percent(error.left)}?`,
      people.map(id=>({label:`Give the other ${percent(error.left)} to ${name(id)}`,value:`__split:set:percent:${id}:${(values.get(id)||0)+error.left}`})));
  }
  if(error.code==='percent-over')return ask(`The percentages add up to ${percent(error.assigned)}. Say them again so they make 100%.`);
  if(error.code==='zero-share'&&method==='exact')return ask(`The named amounts already make ${money(error.total)}, so nothing is left for “the rest”.`);
  return ask(error.message);
}
export function advance(draft,groups,language='en') {
  const group=groups.find(g=>g.id===draft.groupId);
  if(!group)return question(draft,'group',language,groups.map(g=>({label:g.name,value:g.id})));
  if(!draft.actorId&&(isSelfReference(draft._payer||'')||draft._names?.some(isSelfReference)))return question(draft,'identity',language,choicesFor(group.members));
  if(!draft.amount){const parts=partsTotal(draft);return question(draft,'amount',language,parts?[{label:`Use ${money(parts)} as the total`,value:`__split:total:${parts}`}]:[]);}
  if(!draft.description?.trim())return question(draft,'description',language);
  if(!draft.paidById){
    const candidates=draft._payer?matchMember(draft._payer,group,draft.actorId):[];
    if(candidates.length===1)draft={...draft,paidById:candidates[0].id};
    else return question(draft,'payer',language,draft._payer?memberChoices(draft._payer,group,candidates):choicesFor(group.members),draft._payer || '');
  }
  if(!draft.participants){
    if(!draft._names?.length)return question(draft,'participants',language,[{label:'Everyone in this group',value:'everyone'}]);
    if(draft._split){const resolved=resolveSplitPeople(draft,group,language);if(resolved.question)return resolved.question;draft=resolved.draft;}
    else if(draft._names.length===1&&everyone(draft._names[0]))draft={...draft,participants:group.members.map(m=>m.id)};
    else{
      const participants=[];
      for(let i=0;i<draft._names.length;i++){
        const candidates=matchMember(draft._names[i],group,draft.actorId);
        if(candidates.length!==1)return {...question(draft,'member',language,memberChoices(draft._names[i],group,candidates),draft._names[i]),nameIndex:i};
        if(participants.includes(candidates[0].id))return question({...draft,_names:null},'participants',language,[],'A participant was repeated.');
        participants.push(candidates[0].id);
      }
      draft={...draft,participants};
    }
  }
  if(draft._split){const built=buildSplit(draft,group,language);if(built.question)return built.question;draft=built.draft;}
  if(!draft.method)return question(draft,'method',language,methodChoices(language));
  if(draft.needsDate)return question(draft,'date',language);
  try{validateDraft(draft,groups);}catch(error){return question(draft,'repair',language,[],error.message);}
  return {draft,field:null,ready:true,choices:[],prompt:prompt('preview',language),detail:''};
}
// The conversational flow asks for one field at a time. An editable shared review also needs
// the known payer and split even when an earlier question (for example, purpose) is unanswered.
export function sharedExpenseFields(text,group,actorId){
  const initial={groupId:group.id,actorId,date:today(),sharedReview:true};
  let draft;
  try{draft=parseFields(text,initial,group,true);}
  catch(error){return question(initial,error.field||'amount','en',[],error.message);}
  const resolve=name=>matchMember(name,group,actorId);
  const missing=[draft._payer,...(draft._names||[])].filter(name=>name&&!everyone(name)&&resolve(name).length!==1);
  if(draft._payer)draft.paidById=resolve(draft._payer).length===1?resolve(draft._payer)[0].id:null;
  if(!missing.some(name=>draft._names?.includes(name))&&draft._names?.length){
    if(draft._split){
      const resolved=resolveSplitPeople(draft,group,'en');
      if(resolved.question)return {...resolved.question,unresolvedNames:missing};
      draft=resolved.draft;
      if(draft._split.ratio&&draft._names.some(everyone)){
        return {...question(draft,'split','en',[],'Choose who gets each ratio part.'),unresolvedNames:missing};
      }
      const built=buildSplit(draft,group,'en');
      if(built.question)return {...built.question,unresolvedNames:missing};
      draft=built.draft;
    }else{
      const ids=draft._names.flatMap(name=>everyone(name)?group.members.map(p=>p.id):resolve(name).map(p=>p.id));
      if(new Set(ids).size===ids.length)draft.participants=ids;
    }
  }
  return {...advance(draft,[group]),unresolvedNames:[...new Set(missing)]};
}
export function begin(text,groupId,groups,requestId,expense=null,actorId=null,language='en') {
  const draft=expense?{...expense,participants:[...expense.participants],editId:expense.id,baseVersion:expense.version,requestId,actorId:actorId||undefined,method:expense.split?.method||'equal'}:{groupId,requestId,actorId:actorId||undefined,amount:null,description:'',paidById:null,participants:null,date:today(),method:null};
  if(expense&&mentionedGroups(text,groups).some(g=>g.id!==expense.groupId))return question(draft,'repair',language,[],prompt('finish',language));
  try{return advance(parseFields(text,draft,groups.find(g=>g.id===draft.groupId)),groups,language);}catch(error){return question(draft,error.field || 'amount',language,[],error.message);}
}
export function answer(session,text,groups,language='en') {
  let draft={...session.draft};const group=groups.find(g=>g.id===draft.groupId);
  // Split fixes come only from the offered buttons; typed look-alikes are ignored.
  const fix=session.choices?.some(c=>c.value===text)&&/^__split:(total|set):(.+)$/u.exec(text);
  if(fix){
    if(fix[1]==='total')return advance(withTotal(draft,Number(fix[2])),groups,language);
    const [kind,id,value]=fix[2].split(':');
    return advance({...draft,participants:null,_split:{...draft._split,clauses:[...draft._split.clauses,{id,kind,value:Number(value)}]}},groups,language);
  }
  // An unequal way to split, from the offered buttons only, asks for the numbers.
  const way=session.choices?.some(c=>c.value===text)&&/^__method:(exact|percent|shares)$/u.exec(text);
  if(way)return unequalQuestion(draft,group,way[1],language);
  if(text.startsWith('__split:')||text.startsWith('__method:'))return {...session};
  if(session.field==='unequal')text=unequalWords(session.splitKind,text);
  try{
    // Read every supplied field before asking the next question; a reply may be a complete expense.
    draft=parseFields(text,draft,group);
    switch(session.field){
      case 'amount':if(draft.amount===session.draft.amount)draft=withTotal(draft,amountIn(text) ?? soleNumber(text) ?? parseMoney(text));break;
      case 'description':if(!descriptionIn(text))draft.description=text.trim();break;
      case 'payer':case 'member':{
        if(session.field==='payer'&&draft._payer!==session.draft._payer)break;
        if(session.field==='member'&&draft._names!==session.draft._names)break;
        const matches=matchMember(text,group,draft.actorId);
        if(matches.length!==1)return {...session,choices:memberChoices(text,group,matches),detail:text};
        if(session.field==='payer')draft.paidById=matches[0].id;
        else{draft._names=[...draft._names];draft._names[session.nameIndex]=memberName(matches[0]);}
        break;
      }
      case 'participants':if(draft._names!==session.draft._names)break;draft._names=namesIn(text,group,draft.actorId) || text.split(/\s*(?:,|&|\band\b|\baur\b|और)\s*/iu);draft.participants=null;if(draft._split)draft._split=null;break;
      case 'method':if(draft.method||draft._split!==session.draft._split)break;if(!/^(?:yes|haan|han|हाँ|हां)$/u.test(clean(text)))return question(draft,'method',language,methodChoices(language),METHOD_HELP);draft.method='equal';break;
      case 'unequal':if(draft.method||draft._split!==session.draft._split)break;return unequalQuestion(session.draft,group,session.splitKind,language,`${inLanguage(['Say each name with their part.','हर नाम के साथ उसका हिस्सा बोलें।'],language)} ${unequalExample(session.draft,group,session.splitKind,language)}`);
      case 'split':if(JSON.stringify(draft)===JSON.stringify(session.draft))return {...session};break;
      case 'date':draft.date=digits(text).trim();draft.needsDate=false;break;
      default:if(JSON.stringify(draft)===JSON.stringify(session.draft))return {...session,prompt:prompt(session.ready?'preview':'repair',language),detail:prompt('repair',language)};
    }
    return advance(draft,groups,language);
  }catch(error){return {...session,prompt:prompt(session.field || 'repair',language),detail:error.message};}
}
export function balanceText(state,groupId,actorId,language='en') {
  const group=state.groups.find(g=>g.id===groupId),rows=balances(state,groupId);
  if(!rows.some(m=>m.id===actorId))throw new Error('Select your identity in this group first.');
  const mine=rows.find(m=>m.id===actorId);
  // Same words and signs as the screen (balance-view.js): “You receive +₹240”, “You owe −₹120”, “Settled”.
  const line=(m,self)=>{
    if(inHindi(language))return m.net===0?'हिसाब बराबर':`${m.net<0?(self?'आपको देना है':'देना'):(self?'आपको मिलना है':'मिलना')} ${money(Math.abs(m.net))}`;
    const view=balanceView(m.net,self);return m.net===0?view.label:`${self?view.label:view.label.toLowerCase()} ${view.amount}`;
  };
  return `${group.name}. ${memberName(mine)}: ${line(mine,true)}. `+rows.filter(m=>m.id!==actorId).map(m=>`${memberName(m)}: ${line(m,false)}`).join('. ');
}

// Owns conversational state only; persistence remains in the existing ledger controller.
export class VoiceFlow {
  constructor({groups,groupId,actors=new Map(),requestId,expense=null,language='en'}) {
    Object.assign(this,{groups,groupId,actors,requestId,expense,language});
    this.phase='entry';this.session=null;this.pending=null;this.queued=null;this.generation=0;this.revision=0;
    this.actorId=actors.get(groupId) || null;
    if(!this.actorId)this.phase='identity';
    this.message=prompt(this.phase,language);this.detail='';
  }
  get group(){return this.groups.find(g=>g.id===this.groupId);}
  get draft(){return this.session?.draft;}
  get choices(){return this.phase==='identity'?choicesFor(this.group.members):this.phase==='group'?this.groups.map(g=>({label:g.name,value:g.id})):this.session?.choices || [];}
  get dirty(){return Boolean(this.session || this.queued || this.expense);}
  ticket(){return {generation:++this.generation,phase:this.phase,revision:this.revision};}
  invalidate(){this.generation++;}
  receiveSpeech(text,confidence,ticket){
    if(!ticket || ticket.generation!==this.generation || ['saved','cancelled','saving'].includes(this.phase))return {};
    this.invalidate();
    if(this.pending&&isAccept(text))return this.acceptTranscript();
    if(confidence===null || !Number.isFinite(confidence) || confidence<.65){this.pending={text,ticket};this.message=prompt('review',this.language);return {};}
    return this.submit(text,ticket);
  }
  acceptTranscript(edited){if(edited!==undefined&&this.pending)this.pending.text=edited;const pending=this.pending;if(!pending)return {};this.pending=null;return this.submit(pending.text,pending.ticket);}
  setLanguage(language){this.invalidate();this.pending=null;this.language=language;this.message=prompt(this.phase==='clarification'?this.session.field:this.phase,this.language);}
  choose(value){
    if(this.phase==='identity')return this.selectIdentity(value,true);
    const choice=this.choices.find(c=>c.value===value);if(!choice)return {};
    if(value.startsWith('__split:')||value.startsWith('__method:'))return this.phase==='clarification'?this.parse(value):{};
    // A “Did you mean …?” tap answers with that member's name.
    const member=this.group?.members.find(m=>m.id===value);
    const text=['payer','member'].includes(this.session?.field)?(member?memberName(member):choice.label):value;
    return this.submit(text);
  }
  selectIdentity(text,byId=false){
    const matches=byId?this.group.members.filter(m=>m.id===text):matchMember(text,this.group);
    if(matches.length!==1){this.message=prompt('identity',this.language);this.detail=text;return {};}
    this.actorId=matches[0].id;this.actors.set(this.groupId,this.actorId);this.phase='entry';this.message=prompt('entry',this.language);this.detail='';
    if(this.session?.field==='identity'){
      this.session=advance({...this.session.draft,actorId:this.actorId},this.groups,this.language);this.revision++;
      this.phase=this.session.ready?'preview':'clarification';this.message=this.session.prompt;this.detail=this.session.detail;
      return this.session.ready?{preview:true}:{};
    }
    if(this.queued){const text=this.queued;this.queued=null;return this.submit(text,undefined,Boolean(this.groupResolved));}
    return {identity:true};
  }
  editPreview(){
    if(this.phase!=='preview' || this.pending)return null;
    const value=structuredClone(this.draft);this.invalidate();
    this.phase='entry';this.session=null;this.queued=null;this.message=prompt('entry',this.language);this.detail='';
    return value;
  }
  manual(draft){
    if(draft.groupId!==this.groupId)throw new Error('Choose this draft’s group.');
    // The split editor sets method and, for a non-equal split, split; it is checked exactly like a spoken one.
    // Spoken-only working fields are dropped: an edited split has explicit values, so nothing is assumed.
    const {split,_split:_phrases,_assumed,_ids,_listed,_tip,_base,...plain}=draft,method=draft.method||'equal';
    const value={...plain,actorId:this.actorId||undefined,method,...(method!=='equal'&&split?{split}:{})};validateDraft(value,this.groups);
    this.session={draft:value,field:null,choices:[],ready:true,manual:true};this.phase='preview';this.revision++;this.pending=null;this.detail='';this.message=prompt('preview',this.language);return {preview:true};
  }
  submit(text,ticket={phase:this.phase,revision:this.revision},skipGroup=false){
    if(typeof text!=='string' || !text.trim() || text.length>800)return {};
    if(['saved','cancelled','saving'].includes(this.phase))return {};
    if(isCancel(text)){this.phase='cancelled';this.pending=null;this.invalidate();this.message=prompt('cancelled',this.language);return {cancel:true};}
    if(isConfirm(text)){
      if(this.phase==='preview'&&ticket.phase==='preview'&&ticket.revision===this.revision&&!this.pending){this.phase='saving';return {save:true,draft:structuredClone(this.draft)};}
      this.message=prompt('early',this.language);return {};
    }
    if(this.pending){if(isAccept(text))return this.acceptTranscript();this.message=prompt('review',this.language);return {};}
    if(/^(?:new expense|start again|naya kharcha|नया खर्च)/iu.test(text)&&this.dirty){this.message=prompt('finish',this.language);return {};}
    const mentioned=skipGroup?[]:mentionedGroups(text,this.groups);
    if(!skipGroup && (mentioned.length>1 || (!mentioned.length && /\bin (?:group )?[a-z][a-z ]*$/iu.test(text)))){
      if(this.dirty&&this.phase!=='group'){this.message=prompt('finish',this.language);return {};}
      this.groupQuestion=true;this.queued=text;this.message=prompt('group',this.language);this.phase='group';return {};
    }
    if(this.phase==='group'){
      const found=this.groups.find(g=>g.id===text || clean(g.name)===clean(text));
      if(!found){this.message=prompt('group',this.language);return {};}
      this.groupResolved=true;this.groupId=found.id;this.actorId=this.actors.get(found.id)||null;this.phase=this.actorId?'entry':'identity';
      const queued=this.queued;this.queued=null;
      if(!this.actorId){this.queued=queued;this.message=prompt('identity',this.language);return {};}
      return this.submit(queued || '',undefined,true);
    }
    if(mentioned.length===1 && mentioned[0].id!==this.groupId){
      if(this.expense||this.dirty){this.message=prompt('finish',this.language);return {};}
      this.groupId=mentioned[0].id;this.actorId=this.actors.get(this.groupId)||null;this.phase=this.actorId?'entry':'identity';
    }
    if(this.phase==='identity'){
      if(matchMember(text,this.group).length===1)return this.selectIdentity(text);
      if(amountInSafely(text)!==null || isBalanceQuery(text) || /paid|spent|split|खर्च|बांट|kharcha|baant/iu.test(text))this.queued=text;
      this.message=prompt('identity',this.language);this.detail=text;return {};
    }
    if(isBalanceQuery(text)){
      if(this.dirty){this.message=prompt('finish',this.language);return {};}
      return {balance:true,groupId:this.groupId,actorId:this.actorId};
    }
    return this.parse(text);
  }
  parse(text){
    const result=this.session?answer(this.session,text,this.groups,this.language):begin(text,this.groupId,this.groups,this.requestId,this.expense,this.actorId,this.language);
    this.session=result;this.phase=result.ready?'preview':result.field==='identity'?'identity':'clarification';this.revision++;this.message=result.prompt;this.detail=result.detail || '';
    return result.ready?{preview:true}:{};
  }
  saved(){this.phase='saved';this.message=prompt('saved',this.language);this.invalidate();}
  failed(message){this.phase='preview';this.message=prompt('failed',this.language);this.detail=message;}
  close(){this.phase='cancelled';this.pending=null;this.invalidate();}
}
function amountInSafely(text){try{return amountIn(text);}catch{return null;}}
// Answering “how much?”, one plain number among other words is the amount (“Shivam ne 1200 diye”).
function soleNumber(text){const found=text.match(/(?<![\p{L}\p{N}.,])\d[\d,]*(?:\.\d{1,2})?(?![\p{L}\p{N}])/gu);return found?.length===1?parseMoney(found[0]):null;}


// Item totals come from the invoice. Reuse the expense grammar without inferring a bill payer.
export function invoiceAllocation(text,{group,actorId,amount,payerId=null}){
  text=text.replace(/\b(?:ka|ke|ki)\s+(?=baaki\b|baki\b|rest\b)/giu,'');
  const draft=parseFields(text,{groupId:group.id,actorId,amount,paidById:payerId,description:'Invoice item',sharedReview:true},group,true);
  if(draft.clarification)throw Error(draft.clarification);
  if(draft.amount!==amount||draft._tip)throw Error('Keep the item total unchanged. Add or correct a bill line separately.');
  if(draft._payer)throw Error('Say who paid the whole bill separately from an item allocation.');
  if(!draft._names?.length)throw Error('Who shared this item? Say the people or everyone explicitly.');
  if(draft._split){
    const resolved=resolveSplitPeople(draft,group,'en');if(resolved.question)throw Error(resolved.question.detail||resolved.question.prompt);
    const built=buildSplit(resolved.draft,group,'en');if(built.question)throw Error(built.question.detail||built.question.prompt);
    return {people:built.draft.participants,split:built.draft.split||null};
  }
  const ids=draft._names.flatMap(name=>{if(everyone(name))return group.members.map(p=>p.id);const matches=matchMember(name,group,actorId);if(matches.length!==1)throw Error('Which member is “'+name+'”?');return [matches[0].id];});
  if(new Set(ids).size!==ids.length)throw Error('A participant was repeated.');
  if(draft.method!=='equal')throw Error('Should this item be equal, exact amounts, percentages or a ratio?');
  return {people:ids,split:null};
}
