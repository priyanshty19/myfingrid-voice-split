import {normalizeSplit} from './split-engine.js';
import {sharedExpenseFields} from './conversation.js';
import {expenseClauses,normalizeExpenseClause} from './shared-expense-clauses.js';
import {personalExpenseWords} from './personal-expense-words.js';
import {numericAmounts,sharedTotal} from './numbers.js';
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/gu,'\\$&');
const self=/^(?:me|my|mine|I|mera|mere|मेरा|मेरे)$/iu;

// An explicit relative payment clause may restate the same bill total. Check both
// totals before collapsing that repetition; amounts without this relation remain separate.
function restatedBill(source,participants){
  const text=numericAmounts(source),relation=text.match(/[,;]?\s+(?:jiska|जिसका|for which|whose)\s+/iu);
  if(!relation)return null;
  const head=text.slice(0,relation.index),tail=text.slice(relation.index+relation[0].length);
  // Earlier purposes or payer claims need their own reconciliation, never replacement by the explanation.
  if(/\b(?:for|paid|payment)\b|ke liye|के लिए|भुगतान/iu.test(head))return null;
  const ratio=head.match(/(\d{1,3}(?:\s*(?::|-|to)\s*\d{1,3})+)\s+(?:(?:ke|के)\s+)?(?:ratio|anupaat|अनुपात)(?:\s+(?:mein|में))?|(?:in\s+(?:a\s+)?)?ratio\s+(\d{1,3}(?:\s*(?::|-|to)\s*\d{1,3})+)/iu);
  if(!ratio)return null;
  let payment=tail.replace(/^(?:(?:main|full|entire|poora|pura|पूरा|मुख्य)\s+)?(?:payment|भुगतान)\s+(.+?)\s+(?:kiya|किया)(?:\s+(?:tha|hai|था|है))?\s+/iu,(_,payer)=>(/^(?:maine|meine|मैंने)$/iu.test(payer)?'I':payer.replace(/\s+(?:ne|ने)$/iu,''))+' paid ')
    .replace(/^(.+?)\s+made\s+(?:the\s+)?(?:full\s+|entire\s+)?payment\s+of\s+/iu,'$1 paid ');
  const money=String.raw`(\d[\d,.]*(?:\s*(?:rupees?|rupaye?|rupay|रुपये|रुपए))?)`;
  payment=payment.replace(new RegExp('^(.+? paid)\\s+'+money+'\\s+(.+?)\\s+(?:ke liye|के लिए)[।.!]*$','iu'),'$1 $2 for $3');
  if(!/^.+?\s+paid\s+/iu.test(payment))return null;
  const weights=(ratio[1]||ratio[2]).split(/\s*(?::|-|to)\s*/iu).map(Number);
  const known={text:payment,ratio:weights,participants:participants?.length&&new Set(participants).size===participants.length?[...participants]:[]};
  let first,second;try{first=sharedTotal(head.replace(ratio[0],''));second=sharedTotal(payment);}catch{return {...known,amountUnclear:true,issue:'State a positive bill total before saving.'};}
  if(first.issue||second.issue||!first.amount||first.amount!==second.amount)return {...known,amountUnclear:true,issue:'The original bill and repeated payment total need clarification. Check the total before saving.'};
  if(/\b(?:equal(?:ly)?|barabar)\b|बराबर/iu.test(head))return {...known,issue:'I heard both equal and ratio splits. Choose one allocation.'};
  if(!participants?.length||participants.length!==weights.length||new Set(participants).size!==participants.length)return {...known,issue:'Choose one ratio part for each person in the spoken order.'};
  try{return {...known,split:normalizeSplit({method:'shares',entries:participants.map((memberId,i)=>({memberId,weight:weights[i]}))})};}
  catch(error){return {...known,issue:error.message};}
}

function billWords(source,names){
  let text=numericAmounts(source);
  if(/\b(?:not|never|didn['’]t|don['’]t)\b|नहीं|नही|मत\s/iu.test(text))return {text,issue:'Clarify whether this payment was actually made, and by whom.'};
  text=text.replace(/^I\s+(?:want|need|would like)\s+to\s+(?:make|create|add|record)\s+(?:a\s+)?(?:split|expense|transaction|bill)\s+(?:of\s+)?(.+?)\s+for\s+(.+?)\s+(?:done|paid)\s+by\s+(.+?)(?=\s+(?:split|ratio)\b|$)/iu,
    (_,total,purpose,payer)=>(self.test(payer)?'I':payer)+' paid '+total+' for '+purpose);
  text=text.replace(/^(?:main|mai|मैं)\s+(.+?)\s+(?:ka|का)\s+(?:split|स्प्लिट)\s+(.+?)\s+(?:ke liye|के लिए)\s+(?:karna chahta hoon|करना चाहता हूँ)\s+(?:payment|भुगतान)\s+(.+?)\s+(?:kiya|किया)\s+(?:hai|है)\s+/iu,
    (_,total,purpose,payer)=>(/^(?:maine|meine|मैंने)$/iu.test(payer)?'I':payer.replace(/\s+(?:ne|ने)$/iu,''))+' paid '+total+' for '+purpose+' ');
  text=text.replace(/\bsplit is to be done (?:into|in)\b/giu,'split in').replace(/अनुपात/gu,'ratio');
  // Normalize grammar only. The original source remains attached to the draft.
  text=text.replace(/^(maine|meine|mene|मैंने|मैने|humne|hamne|हमने)\s+(\d[\d,.]*(?:\s*(?:rupaye?|rupees?|रुपए|रुपये))?)\s+(?:(?:pay|पे|खर्च)\s+)?(?:kare|kiye|kiya|diye|करे|किए|किया|दिए)(?:\s+(?:hain|hai|है|हैं))?\s+(.+?)\s+(?:ke liye|के लिए)(?=\s|[,;.!।]|$)/iu,
    (_,payer,total,purpose)=>(/^(?:humne|hamne|हमने)$/iu.test(payer)?'We':'I')+' paid '+total+' for '+purpose);
  text=text.replace(/(\d{1,3}(?:\s*(?::|to)\s*\d{1,3})+)\s+(?:ratio|anupaat|अनुपात)(?:\s+(?:mein|में))?/giu,'in ratio $1');
  const ratio=text.match(/\bratio\s+(?:of\s+)?(\d{1,3}(?:\s*(?::|to)\s*\d{1,3})+)/iu);
  if(!ratio)return {text};
  if(/\b(?:equal(?:ly)?|evenly|barabar|samaan)\b|(?<![\p{L}\p{M}])(?:बराबर|समान)(?![\p{L}\p{M}])/iu.test(text))return {text:text.slice(0,ratio.index),issue:'I heard both equal and ratio splits. Choose one allocation.',ratio:ratio[1].split(/\s*(?::|to)\s*/iu).map(Number)};
  const weights=ratio[1].split(/\s*(?::|to)\s*/iu).map(Number),tail=text.slice(ratio.index+ratio[0].length);
  const people=[...names,'me','my','mine','I','mera','mere','मेरा','मेरे'].sort((a,b)=>b.length-a.length).map(escape).join('|');
  const pattern=new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_@])(${people})\s+(?:(?:ka|ke|ki|का|के|की|share(?: is)?|['’]s)\s+)?(\d{1,3})(?![\p{L}\p{M}\p{N}])`,'giu');
  const reverse=new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_@])(\d{1,3})\s+(${people})(?![\p{L}\p{M}\p{N}_@])`,'giu');
  const candidates=[[pattern,false],[reverse,true]].map(([expression,reversed])=>{
    const pairs=[...tail.matchAll(expression)].map(m=>({name:self.test(m[reversed?2:1])?'@me':m[reversed?2:1],weight:Number(m[reversed?1:2])}));
    const residue=tail.replace(expression,' ').replace(/\b(?:and|aur|mein)\b|और|में|[\s,.;!।]/giu,'');
    return {pairs,complete:!residue&&pairs.length===weights.length&&new Set(pairs.map(p=>p.name.toLowerCase())).size===pairs.length&&pairs.every((p,i)=>p.weight===weights[i])};
  });
  if(candidates.every(c=>!c.pairs.length))return {text};
  const chosen=candidates.find(c=>c.complete)||candidates[0],pairs=chosen.pairs,consistent=chosen.complete;
  // Repeated named weights are evidence for the ratio, not another bill or rupee allocation.
  const head=text.slice(0,ratio.index).replace(/[\s,]+(?:(?:and|aur|और)\s+)?(?:(?:woh|wo|vo|वो|it|that)\s+)?(?:(?:unequally|unequal|asamaan|असमान)\s+)?(?:split|बंटेगा|बाँटेंगे|बांटेंगे)\s*(?:(?:hoga|honge|होंगे|होगा)\s+)?(?:in\s*)?$/iu,'').replace(/\s+in\s*$/iu,'').trim();
  if(!consistent)return {text:head,issue:'The ratio and named shares disagree. Check each person’s part.',ratio:weights};
  try{return {text:head,split:normalizeSplit({method:'shares',entries:pairs.map(p=>({memberId:p.name,weight:p.weight}))}),ratio:weights};}
  catch(error){return {text:head,issue:error.message,ratio:weights};}
}

// Reuse the shared parser and split engine; partial fields survive a model rejection.
export function groupExpenseNotes(tail,names,explicitParticipants){
  const members=[...names,'@me'].map(id=>({id,name:id})),group={id:'spoken-group',name:'New group',members};
  return expenseClauses(tail,'spokenmember').map((source,index)=>{
    const scope=index===0?explicitParticipants:undefined;
    const normalized=restatedBill(source,scope)||billWords(source,names),clause=normalizeExpenseClause(personalExpenseWords(normalized.text));
    const unsafeScope=/\b(?:repay|settle|except|excluding|without|chhodkar|wapas|paid back|give back)\b|वापस/iu.test(source+' '+clause.text);
    const facts=unsafeScope?clause.text.split(/\b(?:split|share|divide)\b/iu)[0]:clause.text;
    const session=sharedExpenseFields(facts,group,'@me'),d=session.draft;
    const count=clause.text.match(/\ball\s+(two|three|four|five|\d+)\s+of\s+us\b/iu),head=count&&({two:2,three:3,four:4,five:5}[count[1].toLowerCase()]||Number(count[1]));
    const mismatch=Boolean(head&&head!==members.length);
    const all=/\b(?:everyone|all|sab|sabhi)\b|(?<![\p{L}\p{M}])(?:सब|सभी)(?![\p{L}\p{M}])/iu.test(clause.text);
    const unsupported=Boolean(normalized.issue||d.clarification||clause.issue||unsafeScope);
    const split=normalized.split||d.split;
    const participants=unsupported||mismatch?normalized.participants||[]:normalized.split?normalized.split.entries.map(p=>p.memberId):d.participants?.length?d.participants:all?members.map(p=>p.id):scope||[];
    const problem=normalized.issue||d.clarification||clause.issue;
    const issue=mismatch?'The spoken head count differs from the named members. Choose who shared this expense.':problem?'Restate the unclear expense detail. '+problem:unsafeScope?'Restate who shared this expense and how to split it.':
      (!d.amount?'What exact amount was spent?':!d.description?'What was this expense for?':!d.paidById?'Who paid this expense?':!participants.length?'Who shared this expense?':!split&&!d.method?'Should this expense be split equally or unequally?':'');
    return {...(!d.paidById&&/^(?:we|humne|hamne|हमने)$/iu.test(d._payer||'')?{payerNeedsChoice:true}:{}),description:d.description||'',amountText:normalized.amountUnclear||d.amount==null?'':String(d.amount/100),payer:d.paidById||'',participants,
      ...(split&&!unsupported?{split}:{}),...(normalized.ratio?{ratio:normalized.ratio}:{}),
      sourceText:source,mustReview:unsupported||mismatch||!split&&!d.method,issue};
  });
}
