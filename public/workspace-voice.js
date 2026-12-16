import {VoiceFlow,advance,begin} from './conversation.js';
import {clean, isCancel, isConfirm, isBalanceQuery, isMultiExpenseCommand, isSelfReference, participantNames, mentionedGroups, matchMember, normalizedName, prompt, selfNamed, inHindi} from './language.js';
import {addMemberNames} from './member-entry.js';
import {commitGroup,commitMembers,commitDraft} from './domain.js';
import {parseMoney} from './numbers.js';
import {batchItemId,validateBatchDraft} from './expense-batch.js';
import {validateInterpretation} from './ai-fields.js';
import {computeSplit} from './split-engine.js';
import {modeCommand} from './mode.js';
import {mentions} from './recurring.js';

// The line under a recurring draft: which one it is, or that members changed and the split needs a look.
function recurringNote(due,language,example=false){
  const hindi=inHindi(language);
  if(due.review)return hindi?'इसे सेट करने के बाद ग्रुप के सदस्य बदले हैं। सेव करने से पहले देखें कि यह किस-किस में बँटेगा।':'Members changed since this was set up. Review who shares it before saving.';
  return hindi?`हर बार वाला “${due.name}”, ${due.dueDate} का।${example?' जैसे “Shivam ne ₹1,200 diye”.':''}`:`Recurring “${due.name}” due ${due.dueDate}.${example?' Say it like “Shivam paid ₹1,200”.':''}`;
}
const CLAUSE_VALUE={amount:parseMoney,percent:v=>Math.round(Number(v)*100),shares:Number};
// AI shares become the same name list and split phrases the rule parser makes, so the calculator and its questions run unchanged.
function aiSplit(value){
  if(!value.shares?.length)return null;
  const names=[],key=name=>isSelfReference(name)?'me':normalizedName(name);
  const at=name=>{const i=names.findIndex(n=>key(n)===key(name));return i<0?names.push(name)-1:i;};
  for(const name of value.participantTexts||[])at(name);
  const listCount=names.length,clauses=value.shares.map(s=>({index:at(s.nameText),kind:s.kind,...(s.kind==='rest'?{}:{value:CLAUSE_VALUE[s.kind](s.valueText)})}));
  return {_names:names,_split:{listCount,clauses,excluded:[],ratio:null}};
}
// A saved split, written back as literal AI shares (a tip on an exact split becomes each person's final amount).
function sharesOf(draft,name){
  const split=draft.method&&draft.method!=='equal'?draft.split:null;if(!split)return null;
  if(split.extra)return computeSplit(draft.amount,split,draft.paidById).map(s=>({nameText:name(s.memberId),kind:'amount',valueText:(s.amount/100).toFixed(2)}));
  const kind={exact:'amount',percent:'percent',shares:'shares'}[split.method];
  return split.entries.map(e=>({nameText:name(e.memberId),kind:e.rest?'rest':kind,valueText:e.rest?null:split.method==='exact'?(e.amount/100).toFixed(2):split.method==='percent'?String(e.basisPoints/100):String(e.weight)}));
}
const trim = text => text.trim().replace(/^[,।.!\s]+|[,।.!\s]+$/gu,'');
const list = text => {
  if(/\b(?:paid|spent|split|confirm|rupees|kharcha)\b|खर्च|पुष्टि/iu.test(text))throw Error('The member list still contains expense words. Check the words below or edit the member list; nothing has been saved.');
  return addMemberNames([],trim(text).replace(/\s+(?:ko\s+)?add\s+karo$|\s+को\s+जोड़ो$|\s+ko\s+jodo$/iu,'').split(/\s*(?:,|\band\b|\baur\b|और|\r?\n)\s*/iu).map(trim).filter(Boolean).join(','));
};
function groupParts(name,names){
  names=names.replace(/^(?:members?\s+)?including\s+/iu,'');
  const boundary=names.search(/(?:[.!।;]\s*|\s+(?:and then|then|and|aur|फिर|और)\s+)(?=(?:(?:(?:I|we)\s+)?(?:need|want|have|would like)\s+to\s+)?(?:add|track|record|log)\s+(?:an?\s+)?(?:expense|transaction)|(?:currently\s+)?(?:the\s+)?(?:only\s+)?transaction?\b|split\b|divide\b|adding as\b|I (?:am|paid|spent)\b|[\p{L} ]+?\s+(?:paid|spent|covered)\b|maine\b|मैंने|खर्च)/iu);
  const expenseText=boundary<0?'':trim(names.slice(boundary)).replace(/^(?:and then|then|and|aur|फिर|और)\s+/iu,'').replace(/^(?:(?:I|we)\s+)?(?:need|want|have|would like)\s+to\s+(?=(?:add|track|record|log)\b)/iu,'');
  return {kind:'group',name:trim(name),names:boundary<0?names:names.slice(0,boundary),expenseText};
}
// The name comes before the verb (“Goa trip naam ka group banao”) or after it (“group banega Bengaluru ka”). Members may
// follow usme/isme/jisme: “usme Priya aur Rahul honge”, or “usme mera aur Tyagi ka flight booking…”, where the same
// people also stay in the expense words.
function hindiGroup(before,rest){
  let name=before;
  for(let previous;previous!==name;)name=(previous=name).replace(/^(?:ek|एक)\s+|(?:^|\s+)(?:naya|nayaa|nai|naii|new|naam\s+ka|nam\s+ka|ka|ke\s+liye|wala|vala|नया|नई|नाम\s+का|का|के\s+लिए|वाला)$/iu,'').trim();
  if(!name){
    const after=rest.match(/^(?:(?:jiska|jisaka|जिसका)\s+(?:naam|नाम)\s+)?([^\s,.!।]+(?:\s+(?!(?:aur|और)(?:\s|$))[^\s,.!।]+){0,3})\s+(?:naam\s+(?:ka|se)|ke\s+liye|ka|नाम\s+(?:का|से)|के\s+लिए|का)(?=[\s.,!।]|$)[.,!।]?\s*(.*)$/iu);
    if(after){name=after[1];rest=after[2];}
  }
  rest=trim(rest||'').replace(/^(?:aur|और)\s+/iu,'');
  const members=rest.match(/^(?:usa?me[ni]*|us\s+mein|isa?me[ni]*|is\s+mein|jisa?me[ni]*|jis\s+mein|उसमें|इसमें|जिसमें)\s+(.+?)\s+(?:(honge|hain|rahenge|hai|ko\s+(?:add\s+karo|jodo)|होंगे|हैं|रहेंगे|को\s+जोड़ो)|(ka|ke|ki|का|के|की))(?=[\s.,!।]|$)[.,!।]?\s*(.*)$/iu);
  if(!members)return groupParts(name,rest);
  return {kind:'group',name:trim(name),names:members[1],expenseText:trim(members[2]?members[4]:`${members[1]} ${members[3]} ${members[4]}`)};
}
// A trip told as a story (owner's report, 9 December 2026): “main abhi ek trip per ja raha hun Guwahati Tyagi ke sath
// uske liye ek naya group banega aur sath mein 3000 ka kharcha hua hai jo ki main yani ki Sahu ne kiya hai”.
// The place names the group (“Guwahati Trip”); people before “ke sath” or after “with” are members; a speaker who
// names themself (“main yani ki Sahu”) is a member and this draft's speaker. Every name is copied from the words,
// and the editable review shows all of it before anything is saved.
const STORY=/^(?:main|mai|mein|me|mera|mere|maine|hum|ham|humne|hamne|abhi|ab|aaj|kal|ek|naya|nayaa|nayi|trip|tour|yatra|yaatra|safar|par|per|pe|ja|jaa|raha|rahe|rahi|hun|hu|hoon|hain|hai|tha|the|ki|ka|ke|ko|se|aur|and|uske|iske|unke|liye|lie|sath|saath|sang|group|with|to|on|a|an|i|we|am|are|is|was|going|go|went|for|my|our|gaye|gaya|gayi|jayenge|jaenge|nikle|nikla|chale|chala|yani|yaani|matlab|jo|ne|so|then|also|bhi|wahan|vahan|yahan|banega|banao|banana|bana|usake|isake|unake|create|make|start|new|please|ho|hoga|honge)$/iu;
// Romanized Devanagari spells a long a as “aa” (“rahaa”, “jaa”, “nayaa”), so story words are also checked without it.
const storyWord=word=>STORY.test(word)||STORY.test(word.replace(/aa/giu,'a'));
const TRIP=/^(?:trip|tour|yatra|yaatra|safar|vacation|holiday)$/iu;
const title=word=>word.charAt(0).toLocaleUpperCase('en-IN')+word.slice(1);
// A group name that reads like a sentence (“main abhi ek trip per ja raha hun …”) rather than a name.
const storyName=name=>!name||name.split(/\s+/u).length>4||/(?:^|\s)(?:main|mai|hum|ham|ja|jaa|raha|rahe|rahi|sath|saath|uske|iske|going)(?=\s|$)/iu.test(name);
function storyGroup(value,rest){
  const self=selfNamed(value),words=[...value.matchAll(/[\p{L}\p{M}][\p{L}\p{M}'’-]*|[,.;!?।]/gu)].map(m=>({text:m[0],at:m.index,end:m.index+m[0].length}));
  const free=i=>Boolean(words[i])&&/^[\p{L}\p{M}]/u.test(words[i].text)&&!storyWord(words[i].text)&&!(self&&words[i].at>=self.start&&words[i].end<=self.end);
  // The place: “Guwahati trip”, “Goa ki trip”, “trip to Goa”, “trip par ja raha hun Guwahati”, or “Goa ja raha hun”.
  let place=-1;const trip=words.findIndex(w=>TRIP.test(w.text));
  if(trip>=0){
    let i=trip-1;while(i>=0&&/^(?:ki|ka|ke)$/iu.test(words[i].text))i--;
    if(free(i))place=i;
    else for(let j=trip+1;j<Math.min(words.length,trip+7)&&place<0&&!/^[,.;!?।]$/u.test(words[j].text);j++)if(free(j))place=j;
  }else{
    const going=words.findIndex((w,i)=>/^(?:ja|jaa)$/iu.test(w.text)&&/^(?:raha|rahe|rahi)$/iu.test(words[i+1]?.text||'')||/^going$/iu.test(w.text)&&/^to$/iu.test(words[i+1]?.text||''));
    if(going>=0){const i=/^going$/iu.test(words[going].text)?going+2:going-1;if(free(i))place=i;}
  }
  // Companions: the names before “ke/ki sath|saath|sang”, back to the place or a story word, or after “with”.
  const people=[];
  const collect=(from,step)=>{
    const found=[[]];
    for(let i=from;i!==place&&words[i];i+=step){
      if(/^(?:aur|and|,)$/iu.test(words[i].text)){found.push([]);continue;}
      if(!free(i))break;
      found.at(-1)[step<0?'unshift':'push'](words[i].text);
    }
    if(step<0)found.reverse();
    for(const name of found)if(name.length&&name.length<=3)people.push(name.map(title).join(' '));
  };
  words.forEach((w,i)=>{
    if(/^(?:ke|ki)$/iu.test(w.text)&&/^(?:sath|saath|sang)$/iu.test(words[i+1]?.text||''))collect(i-1,-1);
    else if(/^with$/iu.test(w.text))collect(i+1,1);
  });
  if(place<0&&!people.length)return null;
  const speaker=self&&self.name.split(/\s+/u).map(title).join(' ');
  const names=[...new Map([speaker,...people].filter(Boolean).map(name=>[name.toLowerCase(),name])).values()];
  // The expense is the sentence that holds the amount, after the group words when they come first.
  const amountSentences=text=>text.split(/[;!?।]|\.(?!\d)/u).filter(part=>/\d/u.test(part)).join('. ').trim();
  const expenseText=(amountSentences(rest)||amountSentences(value)).replace(/^(?:(?:aur|and|also|plus)\s+)*(?:(?:sath|saath)\s+(?:mein|me|hi)\s+|along\s+with\s+(?:that|it|this)\s+|bhi\s+)?/iu,'');
  const name=place<0?'':trip>=0?`${title(words[place].text)} ${title(words[trip].text)}`:title(words[place].text);
  return {kind:'group',name,names:names.join(', '),expenseText,speaker:speaker||null,askSelf:!speaker&&/(?:^|\s)(?:main|mai|maine|mene|i|i'm|hum|ham|we)(?=\s|$)/iu.test(value),label:place<0?null:trip>=0?`${title(words[place].text)} ${words[trip].text.toLowerCase()}`:null};
}
export function workspaceIntent(text){
  const value=trim(text).replace(/^(?:(?:so|okay|ok|well)[,\s]+)+/iu,'').replace(/^(?:(?:(?:I\s+)?want to|I would like to|I'd like to|can you|could you|please)\s+)+/iu,'');
  const mode=modeCommand(value);
  if(mode)return {kind:'mode',target:mode};
  const narrative=value.match(/^(?:create|make|start)\s+(?:(?:a|new|a new)\s+)?group\s+(?:and\s+)?(?:it\s+will\s+contain|that\s+contains|containing)\s+(.+?)\s+and\s+(?:it\s+will\s+be\s+(?:named|called)|its\s+name\s+(?:will\s+be|is))\s+(?:as\s+)?(.+)$/iu);
  if(narrative){const parts=groupParts('',narrative[2]);return {...parts,name:trim(parts.names),names:narrative[1]};}
  let named=value.match(/^(?:create|make|start)\s+(?:(?:a|new|a new)\s+)?group\s+with\s+(.+?)\s+(?:with\s+(?:the\s+)?name|named|called)\s+(.+)$/iu);
  if(named){const parts=groupParts('',named[2]);return {...parts,name:trim(parts.names),names:named[1]};}
  const namedMembers=value.match(/^(?:create|make|start)\s+(?:(?:a|new|a new)\s+)?group\s+with\s+(?:the\s+)?name\s+(.+?)\s+and\s+(?:(?:I|we)\s+)?(?:want|would like)(?:\s+to add)?\s+members\s+(.+)$/iu);
  if(namedMembers)return groupParts(namedMembers[1],namedMembers[2]);
  let m=value.match(/^(?:please\s+)?(?:create|make|start)\s+(?:(?:a|new|a new)\s+)?group(?:\s+(?:called|named|name(?:\s+is)?))?(?:\s+(.*))?$/iu);
  if(m){const body=m[1]||'',separator=/(?:^|\s+)(?:with|including)\s+|\s+and\s+(?:(?:I|we)\s+)?(?:want|would like|need)\s+to\s+add\s+(?!(?:an?\s+)?(?:expense|transaction)\b)|[.!।]\s*(?:add|members?\s*(?:are|:))\s+/iu.exec(body);return groupParts(separator?body.slice(0,separator.index):body,separator?body.slice(separator.index+separator[0].length):'');}
  // Speech can omit the opening verb; a group name plus an explicit member list still needs review.
  m=value.match(/^(?:a\s+)?group\s+(?:(?:called|named)\s+)?(.+?)\s+(?:with|including)\s+(.+)$/iu);
  if(m)return groupParts(m[1],m[2]);
  // Hindi and Hinglish, in any tense: “Goa trip naam ka group banao”, “ek naya group banega Bengaluru ka”, “नया ग्रुप बनाना है”.
  // A story that asks for a new group part-way through: “I'm going on a trip to Goa with Rahul, create a new group …”.
  m=value.match(/^(.+?)[\s,.;!।]+(?:so\s+|please\s+)*(?:create|make|start)\s+(?:a\s+)?(?:new\s+)?group\b(?:\s+for\s+(?:it|this|that|us|the\s+trip))?[\s,.;!।]*(.*)$/iu);
  if(m){const story=storyGroup(value,m[2]);if(story)return story;}
  m=value.match(/^(.*?)\s*(?:group|ग्रुप|समूह)\s+(?:ban(?:aa?|e)[\p{L}\p{M}]*|बन[\p{L}\p{M}]*)(?:\s+(?:do|lo|hai|hain|dijiye|दो|लो|है|हैं|दीजिए))?(?:[.!।,]\s*|\s+|$)(.*)$/iu);
  if(m){const parts=hindiGroup(m[1],m[2]);return storyName(parts.name)&&storyGroup(value,m[2])||parts;}
  m=value.match(/^(?:add|include)\s+(.+?)\s+to\s+(?:the\s+)?(?:group\s+)?(.+)$/iu);
  if(m&&!/\b(?:transaction?|expense)\b/iu.test(m[1]))return {kind:'members',names:m[1],target:trim(m[2])};
  m=value.match(/^(.+?)\s+(?:mein|me|में)\s+(.+?)\s+(?:ko\s+|को\s+)?(?:add karo|jodo|जोड़ो|शामिल करो)$/iu);
  if(m)return {kind:'members',names:m[2],target:trim(m[1])};
  if(/^(?:show|open)\s+(?:my\s+|all\s+)?groups$|^(?:groups? dikhao|ग्रुप दिखाओ)$/iu.test(value))return {kind:'groups'};
  if(/^(?:show |open )?activity$|^(?:activity dikhao|गतिविधि दिखाओ)$/iu.test(value))return {kind:'activity'};
  if(/^(?:show |open )?(?:about|privacy|help)$/iu.test(value))return {kind:'about'};
  if(/\b(?:simplify|simplification)\b|balances?\s+(?:asaan|saral)|सरल/iu.test(value))return {kind:'simplify',target:value};
  m=value.match(/^(?:open|show|go to)\s+(?:the\s+)?(?:group\s+)?(.+)$/iu) || value.match(/^(.+?)\s+(?:kholo|dikhao|खोलो|दिखाओ)$/iu);
  if(m&&!isBalanceQuery(value))return {kind:'open',target:trim(m[1])};
  if(/^(?:correct|change|edit|update)\b|^(?:सुधारो|बदलो)/iu.test(value))return {kind:'correction',text:value};
  return {kind:isBalanceQuery(text)||/\b(?:paid|pay|spent|covered|bill|cost|split|expense|kharcha|kharch|maine|mene)\b|खर्च|दिए|दिया|बांट|बाँट|\d/u.test(clean(text))?'expense':'unknown'};
}
const NEW_GROUP='new-group',EXPENSE_ROUTES=['expense','aiExpense','aiBatch'];
const confirmations={group:/^(?:confirm group|group save karo|ग्रुप सेव करो)$/iu,members:/^(?:confirm members|members save karo|सदस्य सेव करो)$/iu};
export const isWorkspaceConfirmation = text => isConfirm(text)||Object.values(confirmations).some(regex=>regex.test(clean(text)));
const words={
  welcome:['What would you like to do? Create a group, add members, add an expense or check balances.','क्या करना है? ग्रुप बनाएं, सदस्य जोड़ें, खर्च जोड़ें या बैलेंस देखें।'],
  groupName:['What should the group be called?','ग्रुप का नाम क्या रखें?'],
  members:['Who should be added? Say full names separated by “and”.','किसे जोड़ना है? पूरे नाम बोलें।'],
  group:['Which group?','कौन सा ग्रुप?'],
  groupOrNew:['Which group? Or choose New group.','कौन सा ग्रुप? या नया ग्रुप (New group) चुनें।'],
  review:['Review the group and names, then confirm.','ग्रुप और नाम जांचें, फिर पुष्टि करें।'],
  unknown:['Say a group name from the list, or type it.','सूची से ग्रुप का नाम बोलें या लिखें।']
};
export class WorkspaceFlow extends VoiceFlow {
  constructor(options){super(options);this.due=options.due||[];this.recurringChoice=null;this.ledger=options.state;this.contextGroup=Boolean(options.contextGroup);this.mode=options.expense?'expense':'route';this.operation=null;this.actionField=null;this.actionChoices=[];if(this.mode==='route'){this.phase='entry';this.say('welcome');}}
  say(key){this.message=words[key][inHindi(this.language)?1:0];}
  get dirty(){return Boolean(this.batch||this.operation)||super.dirty;}
  get choices(){return this.mode==='expense'?super.choices:this.actionChoices;}
  get workspaceAction(){return this.operation;}
  canInterpret(text=''){return !this.pending&&!this.expense&&!this.session&&!this.operation&&!(text&&this.dueFor(text).length)&&!['preview','saving','saved','cancelled'].includes(this.phase)&&!isConfirm(text)&&!isCancel(text)&&!isBalanceQuery(text)&&!['groups','activity','about','open','simplify','correction','mode'].includes(workspaceIntent(text).kind)&&!(text&&this.ruleSplit(text));}
  // Rule parser first for spoken splits (plan decision 3): split phrases are read locally, with no AI call.
  ruleSplit(text){
    try{const candidate=Object.assign(Object.create(Object.getPrototypeOf(this)),structuredClone({...this}));candidate.submit(text);return Boolean(candidate.draft?._split);}
    catch{return false;}
  }
  receiveInterpretation(value,text,ticket,uncertain=false){
    if(ticket?.generation!==this.generation||!this.canInterpret())return {};
    const proposal=validateInterpretation(value,text),before=structuredClone({...this});
    const candidate=Object.assign(Object.create(Object.getPrototypeOf(this)),structuredClone(before));
    candidate.applyingAI=true;
    const action=candidate.applyInterpretation(proposal,text);candidate.applyingAI=false;
    if(proposal.kind==='unknown')return {};
    const actors=this.actors;Object.assign(this,candidate);this.actors=actors;this.invalidate();
    if(uncertain){this.pending={text,ticket,ai:true,previewed:this.phase==='preview',before,message:this.message};this.message=this.phase==='preview'?'Are these words correct? Check the AI-assisted preview, then confirm and save. Nothing is saved yet.':prompt('review',this.language);}
    else if(this.actorId)this.actors.set(this.groupId,this.actorId);
    return action;
  }
  applyInterpretation(value,text){
    this.aiProposal=value;this.aiText=text;
    if(value.kind==='create_group'){
      this.mode='group';this.operation={kind:'group',requestId:this.requestId,name:'',memberNames:[]};
      this.aiBatch=value.expenses?.length?value.expenses:null;this.aiExpense=value.expense;this.expenseText=value.expense||this.aiBatch?text:'';
      const explicit=workspaceIntent(text);
      return this.updateAction(value.groupName||(explicit.kind==='group'?explicit.name:''),value.memberNames);
    }
    const explicit=value.groupName?this.findGroup(value.groupName):null;
    const group=this.contextGroup?this.group:explicit&&mentionedGroups(text,this.groups).some(g=>g.id===explicit.id)?explicit:null;
    if(value.kind==='add_members'){
      const intent={kind:'members',names:value.memberNames};return group?this.routeTo(intent,group):this.askGroup(intent);
    }
    if(value.expenses?.length)return group?this.populateBatch(value.expenses,text):this.askGroup({kind:'aiBatch',proposal:value,text});
    if(!value.expense)throw Error('No proposed expense.');
    if(!group)return this.askGroup({kind:'aiExpense',proposal:value,text});
    this.groupId=group.id;this.actorId=this.actors.get(group.id)||null;this.mode='expense';return this.populateAIExpense(value.expense,text,value.speakerText);
  }
  populateAIExpense(value,text,speakerText=this.aiProposal?.speakerText,{partialBatch=false}={}){
    if(speakerText){const people=matchMember(speakerText,this.group);if(people.length!==1)throw Error('Clarify the speaker’s full name.');if(this.actorId&&this.actorId!==people[0].id)throw Error('Finish the draft before switching speaker.');this.actorId=people[0].id;}
    const sourceSession=this.aiManual?null:begin(text,this.groupId,this.groups,this.requestId,null,this.actorId,this.language);
    const source=this.aiManual?{date:value.dateText,needsDate:false}:sourceSession.draft;
    const compound=this.operation?.kind==='group';
    const sourcePayer=source._payer&&matchMember(source._payer,this.group,this.actorId),modelPayer=value.payerText&&matchMember(value.payerText,this.group,this.actorId);
    if(sourcePayer?.length===1&&modelPayer?.length===1&&sourcePayer[0].id!==modelPayer[0].id)throw Error('Payer disagrees with the explicit words.');
    // The rules' own split phrases win; otherwise the model's literal shares are used.
    const modelSplit=source._split?null:aiSplit(value),split=source._split?{_names:source._names,_split:source._split}:modelSplit;
    const draft={groupId:this.groupId,requestId:this.requestId,actorId:this.actorId||undefined,amount:value.amountText?parseMoney(value.amountText):source.amount,description:value.description||source.description||(compound?'Shared expense':''),paidById:null,participants:null,_payer:isSelfReference(source._payer||'')?source._payer:value.payerText||source._payer,_names:sourceSession?.detail==='A participant was repeated.'?[]:split?split._names:participantNames(source._names,this.group,this.actorId,value.participantTexts)||(compound&&!partialBatch?['everyone']:null),method:split?null:value.splitMethod||source.method||(compound&&!partialBatch?'equal':null),...(split?{_split:split._split}:{}),...(source._tip?{_tip:source._tip,_base:source._base}:{}),date:source.date,needsDate:source.needsDate||Boolean(value.dateText&&!/^20\d\d-\d\d-\d\d$/.test(value.dateText))};
    if(value.dateText&&/^20\d\d-\d\d-\d\d$/.test(value.dateText)){if(!this.aiManual&&!text.includes(value.dateText))draft.needsDate=true;else draft.date=value.dateText;}
    this.session=value.splitMethod==='unsupported'?{draft:{...draft,method:null},ready:false,field:'method',choices:[],prompt:prompt('unsupported',this.language),detail:''}:advance(draft,this.groups,this.language);
    this.mode='expense';this.phase=this.session.ready?'preview':this.session.field==='identity'?'identity':'clarification';this.message=this.session.prompt;this.detail=this.session.detail;this.revision++;
    return this.session.ready?{preview:true}:{};
  }
  manual(draft){
    const action=super.manual(draft);
    if(this.aiExpense){const name=id=>this.group.members.find(member=>member.id===id)?.name;this.aiManual=true;const shares=sharesOf(draft,name);this.aiExpense={amountText:(draft.amount/100).toFixed(2),description:draft.description,payerText:name(draft.paidById),participantTexts:draft.participants.map(name),splitMethod:shares?draft.split.method:'equal',shares,dateText:draft.date};}
    return action;
  }
  resolveBatchNames(draft){
    const value={...draft};
    value._names=participantNames(value._names,this.group,value.actorId);
    if(!value.paidById&&value._payer){const matches=matchMember(value._payer,this.group,value.actorId);if(matches.length===1)value.paidById=matches[0].id;}
    if(!value.participants&&value._names?.length){
      if(value._names.length===1&&/^(?:everyone|all members|sabhi|सभी)$/iu.test(value._names[0]))value.participants=this.group.members.map(m=>m.id);
      else{const matches=value._names.map(name=>matchMember(name,this.group,value.actorId));if(matches.every(people=>people.length===1)){const ids=matches.map(people=>people[0].id);if(new Set(ids).size===ids.length)value.participants=ids;}}
    }
    return value;
  }
  populateBatch(items,text){
    const root=this.operation?.requestId||this.requestId,drafts=[],errors=[];let needsIdentity=false;
    for(const [index,item] of items.entries()){
      this.requestId=batchItemId(root,index);
      const words=item.sourceText.replace(/\b(?:among|between)\s+(?:(?:all|the)\s+)*(?:group\s+)?members\b/giu,'between everyone');
      const partial=item.amountText===null,explicitSplit=/\b(?:equal(?:ly)?|evenly|barabar|samaan|between|among|with|beech|mein)\b|बराबर|समान|बीच|में/iu.test(words);
      const value=partial&&!explicitSplit?{...item,participantTexts:null,splitMethod:null,shares:null}:item;
      this.populateAIExpense(value,words,undefined,{partialBatch:partial});
      const draft=this.resolveBatchNames(this.draft);drafts.push(structuredClone(draft));
      try{validateBatchDraft(draft,this.groups);errors.push('');}catch(error){errors.push(this.session.field==='identity'?this.session.prompt:error.message);}
      needsIdentity ||= this.session.field==='identity';
    }
    this.requestId=root;this.session=null;this.mode='batch';this.phase='preview';
    this.batch={drafts,errors,needsIdentity,groupSnapshot:structuredClone(this.group),dirty:false,groupError:''};this.actionChoices=[];
    this.message='Review every expense, then choose Good to go.';this.detail='';return {batchPreview:true};
  }
  selectIdentity(text,byId=false){
    if(!this.batch)return super.selectIdentity(text,byId);
    const matches=byId?this.group.members.filter(m=>m.id===text):matchMember(text,this.group);
    if(matches.length!==1||this.actorId&&this.actorId!==matches[0].id)return {};
    if(this.batch.dirty){this.detail='Update review before selecting who is adding.';return {};}
    this.markBatchEdited();this.actorId=matches[0].id;this.actors.set(this.groupId,this.actorId);this.batch.needsIdentity=false;
    this.batch.drafts=this.batch.drafts.map((draft,index)=>{const session=advance({...draft,actorId:this.actorId},this.groups,this.language);this.batch.errors[index]=session.ready?'':session.detail||session.prompt;this.batch.needsIdentity ||= session.field==='identity';return this.resolveBatchNames(session.draft);});
    this.batch.dirty=false;return {batchPreview:true};
  }
  batchValue(){return {requestId:this.requestId,operation:this.operation?structuredClone(this.operation):null,groupSnapshot:structuredClone(this.batch.groupSnapshot),drafts:structuredClone(this.batch.drafts)};}
  markBatchEdited(){if(!this.batch||['saving','saved','cancelled'].includes(this.phase))return;this.pending=null;this.batch.dirty=true;this.invalidate();this.revision++;}
  updateBatch(drafts){
    if(!this.batch||['saving','saved','cancelled'].includes(this.phase)||drafts.length!==this.batch.drafts.length)throw Error('This review expired.');
    this.markBatchEdited();
    this.batch.drafts=drafts.map((value,index)=>({...value,groupId:this.groupId,requestId:batchItemId(this.requestId,index),actorId:this.actorId||undefined}));
    this.batch.errors=this.batch.drafts.map(d=>{try{validateBatchDraft(d,this.groups);return '';}catch(error){return error.message;}});
    this.batch.needsIdentity=false;this.batch.dirty=false;this.message='Review the updated shares, then choose Good to go.';return {batchPreview:true};
  }
  updateBatchGroup(name,names){
    if(this.operation?.kind!=='group'||['saving','saved','cancelled'].includes(this.phase))return {};
    this.markBatchEdited();const old=this.group;
    try{
      const op={...this.operation,name,memberNames:Array.isArray(names)?names:addMemberNames([],names)},staged=commitGroup(this.ledger,op),group=staged.groups.at(-1);
      const remap=id=>id?group.members.find(m=>normalizedName(m.name)===normalizedName(old.members.find(n=>n.id===id)?.name||''))?.id:null;
      if(this.batch.drafts.some(d=>d.paidById&&!remap(d.paidById)||d.participants?.some(id=>!remap(id)))||this.actorId&&!remap(this.actorId))throw Error('Update the expense payer/participants before removing that member.');
      this.batch.drafts=this.batch.drafts.map(d=>({...d,paidById:remap(d.paidById),participants:d.participants?.map(remap),actorId:remap(d.actorId)||undefined}));
      this.actorId=remap(this.actorId);this.groups=staged.groups;this.operation=op;this.batch.groupSnapshot=structuredClone(group);this.batch.groupError='';
    }catch(error){this.batch.groupError=error.message;}
    return {batchPreview:true};
  }
  receiveSpeech(text,confidence,ticket){
    if(ticket?.generation===this.generation&&!this.pending&&!['saving','saved','cancelled'].includes(this.phase)&&!isWorkspaceConfirmation(text)&&!isCancel(text)&&(confidence===null||!Number.isFinite(confidence)||confidence<.65)){
      // A complete tentative preview lets the same explicit click approve the words and the result.
      const before=structuredClone({...this}),candidate=Object.assign(Object.create(Object.getPrototypeOf(this)),structuredClone(before));
      const action=candidate.submit(text,ticket);
      if(candidate.phase==='preview'&&(action.preview||action.workspacePreview)){
        const actors=this.actors;Object.assign(this,candidate);this.actors=actors;this.invalidate();
        this.pending={text,ticket,previewed:true,before};this.message='Are these words correct? Check the preview, then confirm and save. Nothing is saved yet.';
        return action;
      }
    }
    return super.receiveSpeech(text,confidence,ticket);
  }
  acceptTranscript(edited){
    const pending=this.pending;
    if(!pending?.previewed&&!pending?.ai)return super.acceptTranscript(edited);
    if(edited!==undefined&&edited!==pending.text){
      const actors=this.actors,revision=this.revision,generation=this.generation;
      Object.assign(this,pending.before);this.actors=actors;this.revision=revision+1;this.generation=generation+1;this.pending=null;
      return this.submit(edited);
    }
    this.pending=null;if(this.actorId)this.actors.set(this.groupId,this.actorId);
    this.message=pending.ai?pending.message:this.mode==='expense'?prompt('preview',this.language):words.review[inHindi(this.language)?1:0];
    return this.phase!=='preview'?{}:this.mode==='expense'?{preview:true}:{workspacePreview:true};
  }
  confirmPreview(text){
    if(this.wordsChanged)return {};
    if(this.pending){
      if(!this.pending.previewed)return {};
      if(text!==this.pending.text)return this.acceptTranscript(text);
      this.acceptTranscript(text);
    }
    return this.submit(this.batch||this.mode==='expense'?'confirm expense':this.operation?.kind==='members'?'confirm members':'confirm group');
  }
  submitTranscript(text){
    this.wordsChanged=false;
    if(this.pending)return this.acceptTranscript(text);
    const intent=workspaceIntent(text);
    if(this.operation?.kind==='group'&&this.mode==='expense'&&intent.kind==='group'){
      this.mode='group';this.session=null;this.groupWords(intent);
      return this.updateAction(intent.name,intent.names);
    }
    return this.submit(text);
  }
  parse(text){
    let action=super.parse(text);
    if(this.operation?.kind==='group'&&this.expenseText&&!this.draft.description&&this.draft.amount){
      this.session=advance({...this.draft,description:this.expenseLabel||'Shared expense'},this.groups,this.language);
      this.phase=this.session.ready?'preview':'clarification';this.message=this.session.prompt;this.detail=this.session.detail;
      action=this.session.ready?{preview:true}:{};
    }
    const field=this.session?.field;
    if(['member','payer'].includes(field)&&this.detail&&matchMember(this.detail,this.group,this.actorId).length===0){
      this.detail=`${this.detail} is not in ${this.group.name}. Say cancel, then “Add [full name] to ${this.group.name}”, confirm the member and retry this expense.`;
    }
    if(this.recurring&&this.draft?.requestId===this.recurring.draft.requestId&&!this.detail)this.detail=recurringNote(this.recurring,this.language);
    return action;
  }
  // The words that come with a new group: its first expense, the speaker who named themself, and the trip label.
  groupWords(intent){this.aiExpense=null;this.expenseText=intent.expenseText;this.speakerName=intent.speaker||null;this.expenseLabel=intent.label||null;this.askSelf=Boolean(intent.askSelf);}
  startGroupExpense(){
    const staged=commitGroup(this.ledger,this.operation),group=staged.groups.at(-1);
    const actorName=this.groupId===group.id&&this.actorId&&this.group?.members.find(member=>member.id===this.actorId)?.name;
    this.groups=staged.groups;this.groupId=group.id;this.requestId=this.operation.requestId+'-expense';this.contextGroup=true;this.mode='expense';this.session=null;this.queued=null;
    this.actorId=actorName?group.members.find(member=>normalizedName(member.name)===normalizedName(actorName))?.id:null;
    // A speaker who named themself (“main yani ki Sahu”) is that member of the new group.
    if(!this.actorId&&this.speakerName)this.actorId=group.members.find(member=>normalizedName(member.name)===normalizedName(this.speakerName))?.id||null;
    if(this.actorId)this.actors.set(group.id,this.actorId);
    this.phase=this.actorId?'entry':'identity';
    if(this.aiBatch)return this.populateBatch(this.aiBatch,this.aiText);
    if(this.aiExpense)return this.populateAIExpense(this.aiExpense,this.aiText);
    let text=this.expenseText.replace(/\b(?:between|among)\s+(?:them|it|us|(?:all\s+)?(?:the\s+)?(?:group members|members))\b/giu,'between everyone');
    // A new group's first transaction defaults to the app's equal split, visibly reviewed before saving.
    if(!/\b(?:split|divide|share|equal(?:ly)?|evenly|barabar|samaan|unequal(?:ly)?|percent(?:age)?)\b|%|बराबर|बांट|बाँट|असमान|प्रतिशत/iu.test(text))text+='. Split equally';
    // In a single create-and-split command, an unqualified equal split targets that new group's explicit member list.
    if(/\b(?:split|divide|share|spread)\b.*\b(?:equal(?:ly)?|evenly)\b|barabar|बराबर/iu.test(text)&&!(/\b(?:between|among|with|beech|mein)\b|बीच|में/u.test(text)))text+=' between everyone';
    const identity=text.match(/^(?:I am|I'm|adding as|main|मैं)\s+([^.!।]+)[.!।]\s*(.+)$/iu);
    if(identity){const matches=matchMember(identity[1].replace(/\s+(?:hoon|hun|हूँ|हूं)$/iu,''),group);if(matches.length===1){this.selectIdentity(matches[0].id,true);text=identity[2];}}
    return this.submit(text,undefined,true);
  }
  // A due recurring expense (recurring.js): name, participants, split rule and date are known; only payer and total are asked.
  prefillRecurring(due){
    this.mode='expense';this.groupId=due.groupId;this.actorId=this.actors.get(due.groupId)||null;this.requestId=due.draft.requestId;this.recurring=due;
    this.session=advance({...structuredClone(due.draft),actorId:this.actorId||undefined},this.groups,this.language);
    this.phase=this.session.ready?'preview':this.session.field==='identity'?'identity':'clarification';
    const ask=['amount','payer'].includes(this.session.field);
    this.message=ask?(inHindi(this.language)?`${due.name}: किसने दिए और कितने?`:`${due.name}: who paid, and how much?`):this.session.prompt;
    this.detail=recurringNote(due,this.language,ask);this.revision++;return {};
  }
  // Fresh words that name a waiting recurring draft (“Shivam paid ₹1,200 for Wi-Fi”) fill that draft instead of starting
  // a new expense. Two or more matches (say, two months of Wi-Fi) ask which one; nothing is guessed. Null when none match.
  dueFor(text){return this.session||this.batch||this.pending||this.expense||!['route','expense'].includes(this.mode)?[]:this.due.filter(due=>(!this.contextGroup||due.groupId===this.groupId)&&mentions(text,due.name));}
  takeRecurring(text){
    if(this.session||this.batch||this.pending||this.expense||!['route','expense'].includes(this.mode)||!this.due.length)return null;
    const found=this.dueFor(text);
    if(!found.length){this.recurringChoice=null;return null;}
    if(found.length===1){this.prefillRecurring(found[0]);return this.submit(text);}
    this.mode='route';this.recurringChoice={text,found};this.phase='clarification';this.revision++;
    this.actionChoices=found.map((due,i)=>({label:`${due.name} · due ${due.dueDate}`,value:`__recurring:${i}`}));
    const hindi=inHindi(this.language);this.message=hindi?`कौन-सा ${found[0].name}?`:`Which ${found[0].name}?`;this.detail=hindi?'यह भुगतान किस तारीख़ का है, चुनें।':'Choose the date this payment is for.';return {};
  }
  choose(value){
    if(this.pending||['saving','saved','cancelled'].includes(this.phase))return {};
    if(this.recurringChoice&&/^__recurring:\d+$/u.test(value)){
      const {text,found}=this.recurringChoice,picked=found[Number(value.slice(12))];if(!picked)return {};
      this.recurringChoice=null;this.actionChoices=[];this.prefillRecurring(picked);return this.submit(text);
    }
    if(this.memberWords&&value==='separate-member-words')return this.updateAction(this.operation.name,[...this.memberWords]);
    if(this.memberWords&&value==='keep-member-names')return this.updateAction(this.operation.name,[...this.memberNamesHeard]);
    if(this.memberWords&&value==='enter-full-names'){
      this.memberWords=null;this.actionChoices=[];this.say('members');this.detail='Add one full name at a time below, or separate names with “and”.';return {};
    }
    if(this.mode==='expense')return super.choose(value);return this.submit(value);
  }
  findGroup(text){const exact=this.groups.find(g=>g.id===text||clean(g.name)===clean(text));if(exact)return exact;const found=mentionedGroups(text,this.groups);return found.length===1?found[0]:null;}
  askGroup(intent){
    const canCreate=EXPENSE_ROUTES.includes(intent.kind);
    this.routeIntent=intent;this.mode='target';this.phase='clarification';this.say(canCreate?'groupOrNew':'group');
    this.actionChoices=[...this.groups.map(g=>({label:g.name,value:g.id})),...(canCreate?[{label:'New group',value:NEW_GROUP}]:[])];return {};
  }
  // “New group” on the which-group question: ask the new group's name and members, then the same words become its
  // first expense (one combined preview, as when the command itself creates the group).
  newGroupFor(intent){
    this.actionChoices=[];this.mode='group';this.operation={kind:'group',requestId:this.requestId,name:'',memberNames:[]};
    this.aiBatch=intent.kind==='aiBatch'?intent.proposal.expenses:null;this.aiExpense=intent.kind==='aiExpense'?intent.proposal.expense:null;
    if(intent.kind!=='expense')this.aiText=intent.text;
    this.expenseText=intent.text;
    return this.updateAction('','');
  }
  routeTo(intent,group){
    this.groupId=group.id;this.actorId=this.actors.get(group.id)||null;this.contextGroup=true;this.actionChoices=[];
    if(['open','simplify'].includes(intent.kind)){this.mode='route';this.phase='entry';this.say('welcome');return {navigate:intent.kind,groupId:group.id};}
    if(intent.kind==='aiBatch')return this.populateBatch(intent.proposal.expenses,intent.text);
    if(intent.kind==='aiExpense'){this.mode='expense';return this.populateAIExpense(intent.proposal.expense,intent.text,intent.proposal.speakerText);}
    if(intent.kind==='members'){
      this.mode='members';this.operation={kind:'members',requestId:this.requestId,groupId:group.id,baseVersion:group.version??1,memberNames:[]};
      return this.updateAction('',intent.names);
    }
    this.mode='expense';this.phase=this.actorId?'entry':'identity';return this.submit(intent.text);
  }
  updateAction(name,names){
    if(this.batch)return this.updateBatchGroup(name,names);
    if(['saving','saved','cancelled'].includes(this.phase))return {};
    if(this.memberWords&&Array.isArray(names)&&names.length===0)names=this.memberNamesHeard.join(' and ');
    const compound=this.operation?.kind==='group'&&Boolean(this.expenseText);
    if(compound)this.mode='group';
    this.invalidate();this.pending=null;this.revision++;this.detail='';this.actionChoices=[];this.memberWords=null;this.memberNamesHeard=null;
    try{
      if(this.mode==='group')this.operation.name=trim(name).normalize('NFKC').replace(/\s+/gu,' ');
      const parsed=typeof names==='string'?list(names):addMemberNames([],names.join(','));
      const multiword=parsed.filter(name=>/\s/u.test(name)),knownFullName=name=>this.groups.some(group=>group.members.some(member=>normalizedName(member.name)===normalizedName(name)));
      const unclear=(parsed.length===1&&multiword.length>0) || (typeof names==='string'&&!/[,\r\n]/u.test(names)&&parsed.some(name=>!/\s/u.test(name))&&multiword.some(name=>!knownFullName(name)));
      if(this.mode==='group'&&typeof names==='string'&&unclear){
        this.operation.memberNames=[];this.memberNamesHeard=parsed;this.memberWords=parsed.flatMap(name=>name.split(/\s+/u));this.phase='clarification';this.actionField='members';
        this.say('members');this.detail=`I heard “${parsed.join(' and ')}”. Is each word a separate person? Full names can contain spaces.`;
        this.actionChoices=[{label:'Each word is a member',value:'separate-member-words'},parsed.length>1?{label:'Keep full names',value:'keep-member-names'}:{label:'Enter full names instead',value:'enter-full-names'}];return {};
      }
      this.operation.memberNames=parsed;
      if(this.mode==='group'&&(!this.operation.name||this.operation.name.length>60||this.groups.some(g=>g.id!=='group-'+this.operation.requestId&&clean(g.name)===clean(this.operation.name)))){
        this.actionField='name';this.phase='clarification';this.say('groupName');
        if(this.operation.name)this.detail='Use a new group name in 1–60 characters.';return {};
      }
      if(this.operation.memberNames.length<(this.mode==='group'?2:1)){
        this.actionField='members';this.phase='clarification';this.say('members');
        // “Main Rahul ke saath Goa ja raha hun …” names only the friend; the speaker is a member too.
        if(this.mode==='group'&&this.askSelf)this.detail='Add your own name too.';return {};
      }
      if(this.mode==='group')commitGroup(this.ledger,this.operation);else commitMembers(this.ledger,this.operation);
      this.actionField=null;
      if(compound)return this.startGroupExpense();
      this.phase='preview';this.say('review');return {workspacePreview:true};
    }catch(error){if(this.applyingAI&&this.mode==='expense')throw error;this.phase='clarification';this.actionField='members';this.detail=error.message;this.say('members');return {};}
  }
  submit(text,ticket={phase:this.phase,revision:this.revision},skipGroup=false){
    if(typeof text!=='string'||!text.trim()||text.length>800||['saving','saved','cancelled'].includes(this.phase))return {};
    if(isCancel(text))return super.submit(text,ticket,skipGroup);
    const recurring=this.takeRecurring(text);if(recurring)return recurring;
    if(this.pending){if(/^(?:use these words|yehi shabd istemal karo|यही शब्द इस्तेमाल करो)$/iu.test(clean(text)))return this.acceptTranscript();this.message=prompt('review',this.language);return {};}
    if(this.batch){
      if(isConfirm(text)&&this.phase==='preview'&&ticket.phase==='preview'&&ticket.revision===this.revision&&!this.wordsChanged&&!this.batch.dirty&&!this.batch.errors.some(Boolean)&&!this.batch.groupError){this.phase='saving';return {saveBatch:true,batch:this.batchValue()};}
      this.message='Review all expenses and choose Good to go, or cancel.';return {};
    }
    if(this.mode==='expense'){
      const next=workspaceIntent(text);
      if(['group','members','groups','activity','about','open','simplify','correction','mode'].includes(next.kind)&&!(next.kind==='correction'&&this.dirty)){
        if(this.dirty){this.message=prompt('finish',this.language);return {};}
        this.mode='route';return this.submit(text,ticket,skipGroup);
      }
      if(this.phase==='identity'&&next.kind==='expense'&&!isConfirm(text)&&!isBalanceQuery(text)&&!text.split(/[\s,।.!?;]+/u).some(isSelfReference)){
        const parsed=begin(text,this.groupId,this.groups,this.requestId,this.expense,null,this.language);
        if(parsed.field!=='identity'){this.phase='entry';return this.parse(text);}
      }
      return super.submit(text,ticket,skipGroup||this.contextGroup);
    }
    if(isWorkspaceConfirmation(text)){
      if(this.operation&&confirmations[this.mode]?.test(clean(text))&&this.phase==='preview'&&ticket.phase==='preview'&&ticket.revision===this.revision){this.phase='saving';return {saveWorkspace:true,operation:structuredClone(this.operation)};}
      this.message=prompt('early',this.language);return {};
    }
    if(this.mode==='group'||this.mode==='members'){
      if(this.mode==='group'){
        const revised=workspaceIntent(text);
        if(revised.kind==='group'){this.groupWords(revised);return this.updateAction(revised.name,revised.names);}
        if(workspaceIntent(text).kind==='expense'&&this.phase==='preview'){this.expenseText=text;return this.startGroupExpense();}
      }
      if(this.memberWords&&/^(?:each word is a member|separate names|alag alag naam|अलग अलग नाम)$/iu.test(clean(text)))return this.choose('separate-member-words');
      if(this.phase==='preview'||/^(?:add|remove|rename|change(?: the)? group name|group ka naam)\b/iu.test(text)||/^ग्रुप का नाम/u.test(text)||/(?:ko add karo|को जोड़ो|ko hatao|को हटाओ)$/iu.test(trim(text))){
        let edit=text.match(/^(?:rename(?: the)? group to|change(?: the)? group name to|group ka naam)\s+(.+?)(?:\s+rakho)?$/iu)||text.match(/^ग्रुप का नाम\s+(.+?)\s+रखो$/u);
        if(edit&&this.mode==='group')return this.updateAction(edit[1],this.operation.memberNames);
        edit=text.match(/^add\s+(.+)$/iu)||text.match(/^(.+?)\s+(?:ko add karo|को जोड़ो)$/iu);
        if(edit){try{return this.updateAction(this.operation.name||'',addMemberNames(this.operation.memberNames,list(edit[1]).join(',')));}catch(error){this.detail=error.message;return {};}}
        edit=text.match(/^remove\s+(.+)$/iu)||text.match(/^(.+?)\s+(?:ko hatao|को हटाओ)$/iu);
        if(edit){const index=this.operation.memberNames.findIndex(name=>clean(name)===clean(edit[1]));if(index<0){this.detail='Say the full name of a new member shown in this preview.';return {};}
          return this.updateAction(this.operation.name||'',this.operation.memberNames.filter((_,i)=>i!==index));}
        this.message='Say “add” or “remove” with a full name, edit below, or confirm.';return {};
      }
      return this.updateAction(this.actionField==='name'?text:this.operation.name,this.actionField==='members'?text:this.operation.memberNames);
    }
    if(this.mode==='target'){
      if(EXPENSE_ROUTES.includes(this.routeIntent?.kind)&&(text===NEW_GROUP||/^(?:new group|nay?aa? group|नया ग्रुप)$/iu.test(clean(text))))return this.newGroupFor(this.routeIntent);
      if(workspaceIntent(text).kind==='group'){this.mode='route';this.phase='entry';this.actionChoices=[];return this.submit(text,ticket,skipGroup);}
      const group=this.findGroup(text);if(!group){this.say('unknown');return {};}
      return this.routeTo(this.routeIntent,group);
    }
    if(this.mode==='correction'){
      const matches=this.correctionCandidates.filter(e=>e.id===text||clean(e.description)===clean(text));
      if(matches.length!==1){this.message='Choose one expense to correct.';return {};}
      const expense=matches[0];this.expense=expense;this.mode='expense';this.groupId=expense.groupId;this.actorId=this.actors.get(this.groupId)||null;this.phase=this.actorId?'entry':'identity';this.contextGroup=true;
      return super.submit(this.correctionText);
    }
    if(isMultiExpenseCommand(text)){this.message='Multiple expenses need AI interpretation. Retry the command or enter each expense manually; nothing has been saved.';return {};}
    const intent=workspaceIntent(text);
    if(intent.kind==='unknown'){this.say('welcome');this.detail='Try “Create a group called Goa trip with Priya and Rahul Sharma”.';return {};}
    if(['groups','activity','about'].includes(intent.kind)){this.say('welcome');return {navigate:intent.kind};}
    // Switching modes is navigation only. An open draft blocks it above (“finish or cancel this draft”).
    if(intent.kind==='mode'){this.say('welcome');return {navigate:'mode',mode:intent.target};}
    if(intent.kind==='group'){
      this.mode='group';this.operation={kind:'group',requestId:this.requestId,name:'',memberNames:[]};
      this.groupWords(intent);
      return this.updateAction(intent.name,intent.names);
    }
    if(intent.kind==='correction'){
      const target=this.findGroup(text),groupId=target?.id||(this.contextGroup?this.groupId:null);
      const all=this.ledger.expenses.filter(e=>!groupId||e.groupId===groupId),named=all.filter(e=>clean(text).includes(clean(e.description)));
      this.correctionCandidates=named.length?named:all;this.correctionText=text;this.mode='correction';this.phase='clarification';
      this.actionChoices=this.correctionCandidates.map(e=>({label:`${e.description} · ${e.date} · ${this.groups.find(g=>g.id===e.groupId).name}`,value:e.id}));
      if(named.length===1)return this.submit(named[0].id);
      this.message=all.length?'Which expense should change?':'There are no saved expenses to correct.';return {};
    }
    const explicitGroup=this.findGroup(intent.target||text);
    if(['members','open','simplify'].includes(intent.kind)){
      if(explicitGroup)return this.routeTo(intent,explicitGroup);
      if(this.contextGroup&&(intent.kind==='simplify'||/^(?:this|this group|the group|current group)$/iu.test(intent.target)))return this.routeTo(intent,this.group);
      return this.askGroup(intent);
    }
    if(!explicitGroup&&!this.contextGroup)return this.askGroup({kind:'expense',text});
    const group=this.contextGroup?this.group:explicitGroup;
    this.mode='expense';this.groupId=group.id;this.actorId=this.actors.get(group.id)||null;this.phase=this.actorId?'entry':'identity';
    const identity=text.match(/(?:^|[.!।,]\s*)(?:I am|I'm|adding as|main|मैं)\s+([^.!।]+)[.!।]\s*(.+)$/iu);
    if(identity){const matches=matchMember(identity[1].replace(/\s+(?:hoon|hun|हूँ|हूं)$/iu,''),group);if(matches.length===1){this.selectIdentity(matches[0].id,true);return super.submit(identity[2]);}}
    // “… jo ki main yani ki Sahu ne kiya”: the speaker names themself, so this fresh draft is theirs.
    const self=selfNamed(text),speaker=self&&matchMember(self.name,group);
    if(speaker?.length===1)this.selectIdentity(speaker[0].id,true);
    return this.submit(text,ticket,skipGroup);
  }
}

// Build both changes in memory; the controller persists this snapshot once, after one complete preview.
export function commitWorkspaceExpense(state,operation,draft){
  if(operation?.kind!=='group'||draft.groupId!=='group-'+operation.requestId||draft.requestId!==operation.requestId+'-expense'||draft.editId)throw Error('This combined preview expired. Start again.');
  return commitDraft(commitGroup(state,operation),draft);
}
