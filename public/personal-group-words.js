import {numericAmounts,parseMoney} from './numbers.js';

function expenseContinuation(text){
  const english=String.raw`I(?:['’]ve|\s+have)?\s+(?:(?:paid|spent|covered|incurred)\b|(?:added|made|done|recorded)\s+(?:(?:a|an|the)\s+)?(?:expense|transaction|bill|payment)\b|(?:want|need|would like)\s+to\s+(?:make|create|add|record)\s+(?:(?:a|an|the)\s+)?(?:split|expense|transaction|bill|payment)\b)`;
  const hindi=String.raw`(?:main|mai|maine|meine|मैं|मैंने)\s+(?=[\d०-९]|(?:ek|एक)?\s*(?:split|expense|खर्च|स्प्लिट))`;
  return text.match(new RegExp(String.raw`\s+(?:and|aur|और)\s+((?:${english}|${hindi})[\s\S]*)$`,'iu'));
}


export function namedGroupConversation(source) {
  const words=numericAmounts(source.trim());
  const match=words.match(/(?:^|\s)(?:(?:ek|एक|a|new|naya)\s+)?(?:group|ग्रुप)\s+(.+?)\s+(?:naam ka|नाम का)\s+(?:jisme|jis mein|jismein|जिसमें)\s+([\s\S]+)$/iu);
  if(!match)return null;
  const name=match[1].trim(),body=match[2];
  const instruction=body.match(/^(?:maine|meine|mene|मैंने)\s+(.+?)\s+(?:rupay|rupaye|rupees?|रुपए|रुपये)\s+(?:khrcha|kharcha|kharch|खर्च)\s+(?:kia|kiya|kiye|किया|किए)\s+(?:and|aur|और)\s+(?:ye|yeh|यह|ये)\s+(.+?)\s+(?:m|mein|me|में)\s+(?:divide|split|बंटेगा|बाँटो)\s+(?:(?:hoga|होगा)\s+)?(?:equally|equal|barabar|बराबर)[।.!]*$/iu);
  if(!instruction)return {name,names:[],notes:null,issue:'Which people should be invited, and what expense should be reviewed?'};
  let amount;
  try{amount=parseMoney(instruction[1]);}catch{return {name,names:[],notes:null,issue:'What is the expense total?'};}
  const names=instruction[2].split(/\s*(?:,|\band\b|\baur\b|और)\s*/iu).map(s=>s.trim()).filter(Boolean);
  const ambiguous=names.some(n=>n.split(/\s+/u).length>2);
  return {name,names,
    notes:[{description:'',amountText:String(amount/100),payer:'@me',participants:names}],
    issue:ambiguous?'Separate each person’s name with “and” or a comma, then update the review.':''
  };
}

// Relative clauses can name the group, its ordered participants and the bill in one sentence.
// A damaged action word keeps the literal candidate, but never authorizes creation.
function relativeGroupConversation(source){
  const match=source.match(/(?:group\s+(?:named|called|name|ka\s+naam)|ग्रुप\s+(?:का\s+)?नाम)\s+(.+?)\s+(?:where|in which|jisamen|jisme[n]?|jismein|जिसमें)\s+([\s\S]+)$/iu);
  if(!match)return null;
  const body=numericAmounts(match[2]),boundary=body.search(/\b(?:split|share|paid|spent)\b|\d[\d,.]*\s*(?:[-:]|rupees?\b|rupaye?\b|रुपये|रुपए)|खर्च/iu);
  if(boundary<0)return null;
  const list=body.slice(0,boundary).trim().replace(/\s+(?:ne|ने)$/iu,'').replace(/[ ,]+$/u,'');
  const all=list.split(/\s*(?:,|\band\b|\baur\b|और)\s*/iu).map(n=>n.trim()).filter(Boolean);
  const isSelf=n=>/^(?:I|me|myself|main|mai|maine|meine|मैं|मैंने)$/iu.test(n);
  if(!all.length)return null;
  return {name:match[1].replace(/\s+(?:hai|hoga|है|होगा)$/iu,'').trim(),names:all.filter(n=>!isSelf(n)),
    participants:all.map(n=>isSelf(n)?'@me':n),tail:match[2],includesSelf:all.some(isSelf),
    needsIntent:!/\b(?:create|make|start|naya|new)\b|नया|बनाओ|बना दो|बनाना/iu.test(source.slice(0,match.index))};
}

// A compact naming statement may use a damaged creation verb. Preserve its literal facts,
// but require a separate new-group confirmation unless the action was explicit.
function compactGroupConversation(source){
  const naming=source.match(/(?:\bgroup\s+(?:ka\s+naam|name)(?![\p{L}\p{M}])|ग्रुप\s+(?:का\s+)?नाम)\s*(?:(?:will be|is|hoga|rahega|hai|होगा|रहेगा|है)\s+)?(.+?)(?=[.!।;]|\s+(?:usme[n]?|isme[n]?|उसमें|इसमें|with|including|between)\s)/iu);
  if(!naming)return null;
  const rest=source.slice(naming.index+naming[0].length).replace(/^[.!।;\s]+/u,'');
  const financial=expenseContinuation(rest)||rest.match(/(?:\s+(?:and|aur|और)\s+|[.!।;]\s*)((?:(?:I|we)\s+(?:have\s+)?(?:paid|spent|covered)|(?:maine|meine|mene|humne|hamne|मैंने|हमने)\s|[^.!।;]+?\s+(?:paid|spent|ने)\s)[\s\S]*)$/iu);
  const intro=(financial?rest.slice(0,financial.index):rest).trim();
  const body=intro.replace(/^(?:(?:usme[n]?|isme[n]?|उसमें|इसमें|with|including|between)\s+)/iu,'');
  const invited=body.match(/^(?:add|invite|include|जोड़ो)\s+(.+?)[.!।;]*$/iu)?.[1]
    ||body.match(/^(.+?)\s+(?:(?:ko|को)\s+)?(?:add|ऐड|आड|शामिल)\s*(?:(?:hoga|honge|karo|kar do|होगा|होंगे|करो|कर दो))?[.!।;]*$/iu)?.[1]
    ||(/^(?:with|including|between)\s/iu.test(intro)?body.replace(/[.!।;]+$/u,''):null);
  if(!invited)return null;
  const all=invited.split(/\s*(?:,|\band\b|\baur\b|और)\s*/iu).map(n=>n.trim()).filter(Boolean);
  const self=n=>/^(?:I|me|myself|main|mai|मैं)$/iu.test(n);
  const explicit=/\b(?:create|make|start|naya|new)\b|नया|बनाओ|बना दो|बनाना/iu.test(source.slice(0,naming.index));
  return {name:naming[1].trim(),names:all.filter(n=>!self(n)),tail:financial?.[1]||'',includesSelf:all.some(self),needsIntent:!explicit};
}

// Naming + a declared member list identify a group story even when ASR damages the group noun.
// A missing action/trip cue stays a focused intent question rather than selecting an existing ledger.
export function declaredGroupConversation(source){
  const relative=relativeGroupConversation(source);if(relative)return relative;
  const compact=compactGroupConversation(source);if(compact)return compact;
  const compound=source.match(/\b(?:create|make|start)\s+(?:a\s+)?(?:new\s+)?group\s+(?:named|called)\s+(.+?)\s+and\s+(?:(?:create|add|record)\s+)?(?:a\s+)?(?:shared\s+)?expense\s+(?:between|among)\s+(.+?)[.!।]\s*([\s\S]+)$/iu);
  if(compound){
    const all=compound[2].split(/\s*(?:,|\band\b)\s*/iu).map(n=>n.trim()).filter(Boolean);
    const names=all.filter(n=>!/^(?:I|me|myself)$/iu.test(n));
    return {name:compound[1].trim(),names,tail:compound[3],includesSelf:names.length!==all.length,participants:[...names,...(names.length!==all.length?['@me']:[])],needsIntent:false};
  }
  const listed=source.match(/\b(?:create|make|start)\s+(?:a\s+)?(?:new\s+)?group\s+(?:named|called)\s+(.+?)\s+(?:and\s+)?(?:between|with|including|add|invite)\s+([^.!।]+)(?:[.!।]\s*([\s\S]*))?$/iu);
  if(listed){
    const continuation=expenseContinuation(listed[2]);
    const list=(continuation?listed[2].slice(0,continuation.index):listed[2]).trim().replace(/\s+(?:on|in|to)\s+(?:it|the group|this group)$/iu,'');
    const people=list.split(/\s*(?:,|\band\b)\s*/iu).map(n=>n.trim()).filter(Boolean),self=n=>/^(?:I|me|myself)$/iu.test(n);
    return {name:listed[1].replace(/[,;]+$/u,'').trim(),names:people.filter(n=>!self(n)),tail:[continuation?.[1],listed[3]].filter(Boolean).join(' '),includesSelf:people.some(self),needsIntent:false};
  }
  const naming=source.match(/(?:name\s+(?:will be|is)|naam\s+(?:hoga|rahega)|नाम\s+(?:होगा|रहेगा))\s+(.+?)(?=[।.!]|\s+(?:उस|इस|us|is)\s|\s+(?:members|people|लोग)\s)/iu)||source.match(/नाम\s+(.+?)\s+(?:होगा|रहेगा|है)(?=[।.!])/u);
  if(!naming)return null;
  const rest=source.slice(naming.index+naming[0].length).replace(/^[।.!\s]+/u,'');
  const people=rest.match(/(?:members\s+(?:will be|are)|people\s+(?:will be|are)|log\s+(?:honge|rahenge)|लोग\s+(?:होंगे|रहेंगे))\s+([\s\S]+)$/iu);
  if(!people)return null;
  const continuation=expenseContinuation(people[1]);
  const parts=continuation?[people[1].slice(0,continuation.index),continuation[1]]:people[1].split(/\s+(?:and|aur|और)\s+(?=(?:I\s+(?:paid|spent)|maine\b|meine\b|मैंने\s|[@\p{L}][\p{L}\p{M}\d_]*(?:\s+[@\p{L}][\p{L}\p{M}\d_]*){0,2}\s+(?:paid|spent|covered|ne|ने)\s))/iu);
  const allNames=parts[0].replace(/[।.!]+$/u,'').split(/\s*(?:,|\band\b|\baur\b|और)\s*/iu).map(n=>n.trim()).filter(Boolean);
  const names=allNames.filter(n=>!/^(?:I|me|main|mai|मैं|मुझे)$/iu.test(n));
  const tail=parts.slice(1).join(' और ');
  return {name:naming[1].trim(),names,tail,includesSelf:allNames.length!==names.length,
    needsIntent:/\b(?:existing|already)\b|पहले से|मौजूदा/iu.test(source)||!/(?:\b(?:trip|group|create|make|start|naya|new)\b|ट्रिप|ग्रुप|यात्रा|बनाओ|बनाना)/iu.test(source.slice(0,naming.index))};
}
