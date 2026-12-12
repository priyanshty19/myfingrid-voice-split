import {numberToken, parseMoney} from './numbers.js';
import {today} from './domain.js';

const moneyRun=String.raw`(?:(?:₹|rs\.?|inr)\s*)?(?!and\b)${numberToken}(?:[ -]+(?!and\b)${numberToken}|\s+and\s+${numberToken})*(?:\s+(?:rupees?|rupaye|रुपये|रुपए))?`;
const word=String.raw`(?!(?:and|then|aur|for|split|between|with|of|the)\b|और(?=\s))[@\p{L}][\p{L}\p{M}\p{N}_]*`;
const words=String.raw`${word}(?:\s+${word}){0,2}`;
const englishPayer=String.raw`(?:${words})\s+(?:paid|spent|covered)\b`;
const payer=String.raw`(?:${englishPayer}|(?:${words})\s+(?:ne\b|ने(?=\s))|maine\b|मैंने)`;
const separators=String.raw`(?:[.!?।;,]\s*|\s+(?:and(?: then)?|then|aur|और|फिर)\s+)`;
const moneyAnywhere=new RegExp(String.raw`(?<![\p{L}\p{N}@_])${moneyRun}`,'iu');
const paidClause=new RegExp(String.raw`^(?:${englishPayer}\s+(?=${moneyRun}|for\s+[^.!?।;,]+?(?:worth|costs?|₹|rupaye|rupees?)\s*(?=${moneyRun}))|(?:${words}\s+(?:ne|ने)|maine|मैंने)\s+[^.!?।;]*?(?:diye|diya|दिए|दिये|दिया|kharch|खर्च|bharwaya))`,'iu');
const hasScope=/\b(?:split|share|divide|between|among|across|with|owes?|pays?|except|excluding|including|each|rest|ratio)\b|%/iu;
const monthOrDatePart=/\b(?:january|february|march|april|may|june|july|august|september|october|november|december|group of|party of|table|room|flight|order|train|ratio)\s*$/iu;
const trailingScope=/[,;.]?\s*(?:split|divide|share)\s+(?:(?:them|both|it|that)\s+)?(?:equally\s+|evenly\s+)?(?:between|among|across|with)\s+[^.!?।;]+[.!?।]?$/iu;

function segmentPayers(text,tokenPrefix){
  const boundary=new RegExp(separators+'(?='+payer+')|\\s+(?=(?:'+tokenPrefix+'[a-z]+|I)\\s+(?:paid|spent|covered|ne\\b|ने(?=\\s)))','giu');
  let start=0;
  const parts=[];
  for(const match of text.matchAll(boundary)){
    const previous=text.slice(start,match.index),next=match.index+match[0].length;
    if(moneyAnywhere.test(previous)&&paidClause.test(text.slice(next))){
      parts.push(previous.trim());start=next;
    }
  }
  parts.push(text.slice(start).trim());
  return parts;
}

// An omitted repeated payer is inherited only when another amount has its own purpose.
// A final explicit “split equally between …” scopes a coordinated list uttered by that payer.
export function expenseClauses(text,tokenPrefix){
  const clauses=segmentPayers(text,tokenPrefix);
  const who=clause=>clause.match(new RegExp('^('+englishPayer+')\\s+','iu'))?.[1].toLowerCase();
  const commonScope=clauses.at(-1).match(trailingScope)?.[0];
  if(commonScope&&clauses.length>1&&who(clauses[0])&&clauses.every(c=>who(c)===who(clauses[0]))){
    for(let i=0;i<clauses.length-1;i++)if(!hasScope.test(clauses[i]))clauses[i]+=' '+commonScope;
  }
  return clauses.flatMap(clause=>{
    const boundary=new RegExp(String.raw`(?:,(?!\d)\s*(?:and\s+)?|\s+(?:and(?: then)?|as well as|plus|then|aur|और)\s+|\s+)(?:(?:another|a further|an additional|an extra)\s+)?(?=(${moneyRun})\s+(?:for|on)\s+)`,'giu');
    const fragments=[];
    let start=0;
    for(const match of clause.matchAll(boundary)){
      try{parseMoney(match[1]);}catch{continue;}
      const earlier=clause.slice(start,match.index);
      if(!moneyAnywhere.test(earlier)||monthOrDatePart.test(earlier)||!/\b(?:for|on)\s+\S/iu.test(earlier)||
         /(?:₹|\brs\.?|\binr|\band|\bplus|\bor|\bya|या)\s*$/iu.test(earlier))continue;
      fragments.push(earlier);start=match.index+match[0].length;
    }
    fragments.push(clause.slice(start));
    const who=fragments[0].match(new RegExp('^('+englishPayer+')\\s+','iu'));
    if(fragments.length===1||!who||!moneyAnywhere.test(fragments[0]))return [clause];
    const scope=fragments.at(-1).match(trailingScope)?.[0]||'';
    return fragments.map((f,i)=>(i?who[1]+' ':'')+f+(i<fragments.length-1&&!hasScope.test(f)?' '+scope:''));
  });
}

export function normalizeExpenseClause(source){
  let text=source.trim();
  // Dictated commas after totals are punctuation. Preserve separators inside Indian-formatted amounts.
  text=text.replace(/(\d),(?!\d)/gu,'$1 ,');
  let date=null;
  const pastDay=/\byesterday\b/iu.test(text)||(/\bkal\b|कल/u.test(text.toLowerCase())&&/(?:diye|kiye|bharwaya|paid|spent|दिए|किए|भरवाया)/iu.test(text));
  if(pastDay&&!/\b(?:today|tomorrow|20\d\d-\d\d-\d\d)\b|आज/iu.test(text)){
    date=today(new Date(Date.now()-86400000));
    text=text.replace(/\byesterday\b|\bkal\b|कल/giu,'').trim();
  }
  // A purpose or relative date before the payer forms part of this expense.
  text=text.replace(new RegExp(String.raw`^for\s+(.+?)\s*,?\s+(${englishPayer})\s+(${moneyRun})`,'iu'),'$2 $3 for $1');
  const correction=new RegExp(String.raw`(?:[.,;]\s*|\s+)(?:actually|sorry|correction)\s*[, :]?\s*(${moneyRun})(?=\s*(?:[.,;!?।]|$|split\b|for\b))`,'iu');
  const amended=text.match(correction);
  if(amended){
    const before=text.slice(0,amended.index);
    const original=before.match(new RegExp(String.raw`\b(?:paid|spent|covered|split|worth)\s+(${moneyRun})`,'iud'));
    const extraAmounts=original&&before.slice(original.indices[1][1]).match(/\d|₹|percent|owes?|shares?/iu);
    if(original&&!extraAmounts){
      text=before.slice(0,original.indices[1][0])+amended[1]+before.slice(original.indices[1][1])+text.slice(amended.index+amended[0].length);
    }else return {text,date,issue:'Which amount should change to '+amended[1]+'? Edit the words and update the review.'};
  }
  // A rupee value preceding the act of paying, buying fuel or spending, in either script.
  const valueBefore=new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_@])(${moneyRun})(?=\s+(?:(?:kharch|खर्च)\s+(?:kiye|kiya|किए|किया)|diye\b|diya\b|दिए|दिया|दिये))`,'giu');
  text=text.replace(valueBefore,(literal)=>{
    try{return '₹'+String(parseMoney(literal)/100);}catch{return literal;}
  });
  text=text.replace(new RegExp(String.raw`(${moneyRun})\s+(?:ka|की|का)\s+([\p{L}\p{M}]+)\s+(?:bharwaya|kharida|khareeda|भरवाया|खरीदा)`,'giu'),'$1 rupaye $2 ke liye diye');
  text=text.replace(/(?:usme\s+se|उसमें\s+से)\s+(\d+(?:\.\d+)?)\s+(?:sirf|सिर्फ)\s+([\p{L}\p{M}]+)\s+(?:ke\s+hain?|के\s+हैं)/giu,'$2 owes $1');
  text=text.replace(/(?:sirf|सिर्फ)\s+(.+?)\s+(?:mein|में)\s+(?:baant\s+do|baanto|बांटो|बाँटो)/giu,'split equally between $1');
  text=text.replace(/(?:sab(?:hi)?|सब|सभी)\s+(?:mein|me|में)\s+(?:(?:barabar|बराबर|equally)\s+)?(?:baant\s+do|baanto|banto|बांट\s+दो|बाँट\s+दो|बांटो|बाँटो)/giu,'split equally between everyone');
  text=text.replace(/\b(?:but\s+)?([\p{L}\p{M}]+)\s+(?:did\s+not|didn[’']t)\s+(?:eat|join|participate)\b/giu,'except $1');
  return {text,date,issue:''};
}
