import {expenseGroup} from './shared-participants.js';
import {abortable} from './abortable.js';
import {sharedAIContext,sharedAIResult,mergeSharedAIFields} from './shared-ai-fields.js';
import {createSettlementControls,settlementMovements} from './shared-settlement-ui.js';
import {receiptTotal} from './receipt-split.js';
import {parseMoney} from './numbers.js';
import {balances,money,simplifyBalances,splitEqual,today} from './domain.js';
import {normalizeSplit} from './split-engine.js';
import {sharedFinanceIntent} from './shared-finance-intent.js';
import {outgoingPayment,receivedPayment,receiptSender} from './shared-receipt-voice.js';
import {addressedGroups,reviewPeople,sharedExpenseRows,stripGroupIntro} from './shared-expense-voice.js';

import {editedSharedWords, sharedWords, expenseSubmission, itemFromRow, mapSplit, mapReceipt, mergeReviewedRows, personLabel as accountLabel, positionText, reviewCorrection, reviewImpact} from './shared-expense-review.js';
export {itemFromRow} from './shared-expense-review.js';

function rememberEdit(row,...fields){
  row.editedFields=[...new Set([...(row.editedFields||[]),...fields])];
}
const explicitGroupAddress=words=>/^(?:in|for)\s+(?:the\s+)?group\s+|\s+in\s+(?:the\s+)?group\s+.+$/iu.test(words);
const blank=()=>({description:'',amountText:'',payer:'',participants:[],split:null,date:today(),issue:''});

export function createSharedLedger({doc,client,getProfile,groups,openDialog,uuid,startVoice,onSaved,storage,onInvite,onInvoice,interpret,onCreate,trace=()=>{}}){
  const $=id=>doc.getElementById(id), dialog=$('sharedLedgerDialog'), body=$('sharedLedgerBody'), status=$('sharedLedgerStatus');
  let model=null,loading=0;
  const cancelAI=m=>{if(m?.aiController)m.aiController.abort();if(m){m.aiController=null;m.interpreting=false;}};
  function label(person){
    if(!person)return '';
    const entry=Object.entries(model?.review?model.mappings||{}:{}).filter(([,id])=>id===person.profileId).at(-1);
    return accountLabel(entry?{...person,displayName:entry[0]}:person);
  }
  const el=(tag,text='')=>{const node=doc.createElement(tag);node.textContent=text;return node;};
  function button(text,action,primary=false){const b=el('button',text);b.type='button';b.className=primary?'button primary':'button';b.onclick=action;return b;}
  // Layout only: an element keeps its full text; laying it out swaps that text for the same words in parts, so each
  // person’s share takes their highlighter and figures line up on the right.
  function shareMarks(shares,who){
    const list=el('p',shares.map(s=>who(s.memberId)+' '+money(s.amount)).join(' · '));list.className='share-marks';
    list.replaceChildren(...shares.map((share,i)=>{const mark=el('span'),gap=el('span',i?' · ':'');gap.className='sr-only';mark.className='share-mark';mark.append(gap,el('span',who(share.memberId)+' '),el('strong',money(share.amount)));return mark;}));
    return list;
  }
  function positionRow(name,text,net){
    const row=el('p',name+' · '+text),gap=el('span',' · ');gap.className='sr-only';row.className='ledger-balance '+(net>0?'receive':net<0?'owe':'settled');
    row.replaceChildren(el('span',name),gap,el('strong',text));return row;
  }
  function field(parent,text,input){input.setAttribute('aria-label',text);const l=el('label',text);l.className='ledger-field';l.append(input);parent.append(l);}
  const active=m=>model===m&&m.owner===getProfile()?.id;
  const key=m=>'voicesplit:shared-review:'+m.owner+':'+m.group.id;
  function read(m){
    try{
      const draft=JSON.parse(storage?.getItem(key(m))||'null');
      if(!draft||!Array.isArray(draft.rows))return null;
      // Older drafts could retain a split error alongside a confirmable equal allocation.
      for(const row of draft.rows){
        if(row.issue&&!row.split&&!Object.hasOwn(row,'needsClarification'))row.mustReview=true;
      }
      return draft;
    }catch{return null;}
  }
  function persist(m){try{storage?.setItem(key(m),JSON.stringify(m.review));return Boolean(storage);}catch{return false;}}
  function clear(m){try{storage?.removeItem(key(m));}catch{}}
  function lock(m,state){m.saving=state;body.inert=state;$('closeSharedLedger').disabled=state;}
  function fresh(m){
    if(!active(m)||m.saving||m.review.payload)return;
    cancelAI(m);m.offerMic=false;
    if(m.micButton)m.micButton.hidden=true;
    m.review.requestId=uuid();m.review.payload=null;persist(m);
  }
  function sectionTitle(text){$('sharedLedgerTitle').textContent=text;}
  const payments=createSettlementControls({doc,client,body,status,active,button,el,uuid,load,lock,onSaved});
  function close(){payments.hideQr();if(model?.saving)return;cancelAI(model);model=null;dialog.close();}
  $('closeSharedLedger').onclick=close;
  dialog.addEventListener('cancel',event=>{if(model?.saving)event.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open){payments.hideQr();cancelAI(model);model=null;body.replaceChildren();status.textContent='';}});
  function show(m){payments.hideQr();cancelAI(model);model=m;lock(m,false);if(!dialog.open)openDialog(dialog);body.replaceChildren();sectionTitle(m.group.name);status.textContent='';}
  async function load(m,paint=true){
    const turn=++loading;
    try{const result=await client.call({action:'ledger',groupId:m.group.id});
      if(!active(m)||turn!==loading)return false;
      m.group=expenseGroup(result.group);m.hasHistory=true;m.expenses=result.expenses;m.settlements=result.settlements||[];m.shareQr=Boolean(result.shareQr);
      if(paint&&!m.review&&!m.payment)detail(m);
      return true;
    }catch(err){if(active(m)&&turn===loading){status.textContent=err.message;if(paint&&!m.review)body.replaceChildren(button('Retry',()=>load(m)));}return false;}
  }
  function start(m,rows,retained=null){
    if(retained?.version===null&&!retained.payload)retained.version=m.group.version;
    m.review=retained||{requestId:uuid(),version:m.group.version,rows,payload:null};
    m.sourceRows=new WeakMap(m.review.rows.map(row=>[row,structuredClone(row)]));
    m.review.mappings ||= Object.create(null);
    m.mappings=m.review.mappings;
    if(!retained&&!m.offerMic)persist(m);
    trace('expense_review',{rows:m.review.rows,groupId:m.group.id});
    edit(m);
  }
  function finishReview(m){
    m.review=null;m.heard='';m.originalWords='';m.wordBuffer='';m.choiceWords='';m.lastCorrection='';
    m.editingWords=false;m.wordChanges=false;m.detailsOpen=false;m.sourceRows=null;m.mappings=null;m.refreshImpact=null;m.ai=null;
  }
  function renderInput(parent,title,value,change,type='text'){
    const input=el('input');input.type=type;input.value=value||'';input.oninput=()=>change(input.value);field(parent,title,input);return input;
  }
  function updateWords(m, words, choice, asTranscript=false){
    cancelAI(m);
    if(!active(m)||m.saving||m.review.payload)return;
    try {
      if(!words.trim())throw Error('Enter the words for this expense.');
      if(words.length>800)throw Error('Keep this command within 800 characters.');
      const addressed=addressedGroups(words,groups());
      if(addressed.some(group=>group.id!==m.group.id)||!addressed.length&&explicitGroupAddress(words))throw Error('This review belongs to '+m.group.name+'. Remove the other group name or open its ledger.');
      if(!asTranscript&&m.heard){
        const names=[...new Set(m.review.rows.flatMap(row=>row.unresolvedNames||[]))];
        const answer=receiptSender(words,m.group.members);
        if(names.length===1&&answer){
          m.mappings[names[0]]=answer.profileId;
          updateWords(m,m.heard,undefined,true);return;
        }
      }
      const correction=asTranscript?null:reviewCorrection(words,m.review.rows,m.group,m.mappings,choice);
      if(correction?.choose){
        m.choiceWords=words;edit(m);status.textContent='Which expense do you want to change?';return;
      }
      if(correction){
        const row=m.review.rows[correction.index];
        Object.assign(row,correction.patch);rememberEdit(row,...Object.keys(correction.patch));
        m.lastCorrection=words;
      }else{
        if(m.ai?.text!==words)m.ai=null;
        const intent=sharedFinanceIntent(stripGroupIntro(words,m.group.name));
        if(receivedPayment(words)||(intent&&intent!=='expense'))throw Error('This review edits expenses. To check balances or report a payment, finish or keep this draft and return to the group.');
        const parsed=m.ai?.text===words?sharedAIResult(m.ai.value,words,m.group,m.owner,m.mappings).rows:sharedExpenseRows(words,m.group,m.owner,m.mappings);
        const merged=mergeReviewedRows(m.review.rows,parsed,m.sourceRows);
        if(merged.length>10)throw Error('Review up to ten expenses at a time.');
        m.review.rows=merged;m.heard=words;m.lastCorrection='';
        m.originalWords??=words;
      }
      trace('review_updated',{transcript:words,rows:m.review.rows,groupId:m.group.id});
      m.editingWords=false;m.wordChanges=false;m.wordBuffer='';m.choiceWords='';fresh(m);edit(m);
      if(!correction&&!m.ai)void understand(m,words);
    }catch(err){
      trace('review_update_failed',{transcript:words,message:err.message});
      m.wordBuffer=words;m.wordChanges=true;m.editingWords=true;m.choiceWords='';edit(m);status.textContent=err.message;
    }
  }
  function showWords(m){
    if(m.heard){
      const heard=el('p',sharedWords(m.heard).shown);heard.className='heard';body.append(el('h3','What I heard'),heard);
      if(m.originalWords&&m.originalWords!==m.heard){
        const original=el('details');original.append(el('summary','Original recording'),el('p',sharedWords(m.originalWords).shown));body.append(original);
      }
    }
    if(m.lastCorrection)body.append(el('p','Latest correction · '+sharedWords(m.lastCorrection).shown));
    const retry=button('Speak again',()=>{
      if(!active(m)||m.saving||m.review.payload)return;
      startVoice(m.group.id,m.group.name,{
        onReview:({text,captureNotice})=>{
          if(!active(m)||!dialog.open)return;
          if(captureNotice){m.wordBuffer=text;m.wordChanges=true;m.editingWords=true;edit(m);status.textContent=captureNotice;return;}
          updateWords(m,text);
        },
        onCancel:()=>{if(active(m))status.textContent='Your review is still open.';}
      });
    });
    if(m.choiceWords){
      body.append(el('p','Which expense do you want to change?'));
      m.review.rows.forEach((row,i)=>body.append(button('Expense '+(i+1)+' · '+row.description,()=>updateWords(m,m.choiceWords,i))));
    }
    if(!m.editingWords){
      body.append(button(m.heard?'Edit words':'Type a correction',()=>{
        m.wordBuffer=m.heard||'';m.editingWords=true;edit(m);m.wordsInput?.focus();
      }),retry);
      return;
    }
    const representation=sharedWords(m.wordBuffer||'');
    const words=el('textarea');m.wordsInput=words;words.value=representation.shown;words.maxLength=800;
    words.oninput=()=>{m.wordBuffer=words.value;m.wordChanges=true;m.refreshImpact();};
    field(body,'Words or correction',words);
    body.append(button('Update review',()=>updateWords(m,editedSharedWords(words.value,representation))),button('Cancel word changes',()=>{
      m.editingWords=false;m.wordChanges=false;m.choiceWords='';edit(m);
    }),retry);
  }
  function assignRatio(m,row,card,people,changed){
    const candidates=people.filter(person=>!row.participants.length||row.participants.includes(person.profileId));
    const picks=row.ratioWeights.map((_,i)=>row.ratioAssignments?.[i]||'');
    card.append(el('p','Ratio '+row.ratioWeights.join(':')));
    const feedback=el('p');feedback.className='field-hint';feedback.setAttribute('aria-live','polite');
    function splitForPicks(){
      const current=reviewPeople(m.group);
      if(picks.some(id=>!id||!candidates.some(person=>person.profileId===id)||!current.some(person=>person.profileId===id))){
        throw Error('Choose a group participant for every part.');
      }
      return normalizeSplit({method:'shares',entries:picks.map((memberId,i)=>({memberId,weight:row.ratioWeights[i]}))});
    }
    const editable=()=>active(m)&&!m.saving&&!m.review?.payload&&m.review?.rows.includes(row)&&row.ratioWeights?.length;
    const apply=button('Apply ratio',()=>{
      if(!editable())return;
      try{
        row.split=splitForPicks();row.participants=[...picks];row.ratioWeights=null;row.ratioAssignments=null;
        row.mustReview=false;row.issue='';changed('split','participants','ratioWeights','mustReview');edit(m);
      }catch(err){feedback.textContent=err.message;}
    });
    function refresh(){
      if(picks.some(id=>!id)){apply.disabled=true;feedback.textContent='';return;}
      try{splitForPicks();apply.disabled=false;feedback.textContent='';}
      catch(err){apply.disabled=true;feedback.textContent=err.message;}
    }
    row.ratioWeights.forEach((weight,i)=>{
      const select=el('select'),placeholder=el('option','Choose participant');placeholder.value='';select.append(placeholder);
      for(const person of candidates){const option=el('option',label(person));option.value=person.profileId;select.append(option);}
      select.value=picks[i];select.onchange=()=>{
        if(!editable())return;
        picks[i]=select.value;row.ratioAssignments=[...picks];fresh(m);refresh();m.refreshImpact();
      };
      field(card,weight+' parts · person '+(i+1),select);
    });
    card.append(feedback,apply);refresh();
  }
  function edit(m){
    body.replaceChildren();sectionTitle('Review expenses · '+m.group.name);status.textContent='';
    const people=reviewPeople(m.group),review=m.review;
    if(onInvoice&&review.rows.length===1&&review.rows[0].receipt){body.append(button('Edit invoice by voice',()=>{try{const row=review.rows[0],member=id=>m.group.members.find(p=>p.profileId===id)?.id;const receipt=mapReceipt(row.receipt,member);close();onInvoice(m.group,{receipt,amount:receiptTotal(receipt),paidById:member(row.payer),description:row.description,date:row.date});}catch(err){status.textContent=err.message;}}));}
    if(m.offerMic){
      sectionTitle('Add expense · '+m.group.name);
      m.micButton=button('Speak an expense',()=>{close();startVoice(m.group.id,m.group.name);},true);m.micButton.className='button primary mic';
      body.append(m.micButton);
    }
    const names=[...new Set([...review.rows.flatMap(row=>row.unresolvedNames||[]),...Object.keys(m.mappings)])];
    if(names.length){
      const matching=el('section');matching.append(el('h3','Match names to group accounts'));
      matching.append(el('p','Choose who each name refers to. Provisional participants can share expenses; their invitation controls account access.'));
      for(const name of names){
        if(!m.heard&&!review.rows.some(row=>row.namedParticipants?.some(p=>p.name===name))){
          matching.append(el('p','Type the expense again with the exact @username to finish matching “'+name+'”.'));
          continue;
        }
        const select=el('select'),placeholder=el('option','Choose a group participant');placeholder.value='';select.append(placeholder);
        for(const member of m.group.members){const option=el('option',label(member));option.value=member.profileId;select.append(option);}
        select.value=m.mappings[name]||'';
        select.onchange=()=>{
          if(!m.group.members.some(member=>member.profileId===select.value))return;
          m.mappings[name]=select.value;
          if(m.heard)updateWords(m,m.heard,undefined,true);
          else{
            for(const row of review.rows){
              if(!row.namedParticipants)continue;
              row.unresolvedNames=row.namedParticipants.filter(p=>!p.profileId&&!m.mappings[p.name]).map(p=>p.name);
              if(!row.participantsNeedChoice)row.participants=[...new Set([m.owner,...row.namedParticipants.map(p=>p.profileId||m.mappings[p.name]).filter(Boolean)])];
            }
            fresh(m);edit(m);
          }
        };
        field(matching,'Who is “'+name+'” in '+m.group.name+'?',select);
        if(onInvite&&!m.mappings[name])matching.append(button('Invite '+name+' to this group',()=>{
          if(!active(m)||m.saving||m.review.payload)return;
          if(!persist(m)){status.textContent='Keep this review open. Draft storage is unavailable.';return;}
          close();onInvite(m.group.id,name);
        }));
      }
      body.append(matching);
    }
    const summary=el('section');summary.className='ledger-summary';summary.setAttribute('aria-live','polite');
    body.append(summary);
    const submit=button('Good to go',()=>confirm(m,review),true);
    body.append(submit);
    const details=el('details');details.open=m.offerMic||!!m.detailsOpen||review.rows.some(row=>{
      try{itemFromRow(row,m.group);return false;}catch{return true;}
    });
    details.ontoggle=()=>{m.detailsOpen=details.open;};
    details.append(el('summary','Edit details'));
    const cards=[];
    function refreshImpact(){
      for(const paint of cards)paint();
      summary.replaceChildren();
      try{
        submit.textContent='Good to go';
        if(m.checkingMembers)throw Error('Refreshing members and balances…');
        if(m.interpreting)throw Error('Understanding your words. You can continue with editable details instead.');
        if(m.wordChanges||m.choiceWords)throw Error('Update your words or cancel the correction before saving.');
        if(!review.payload&&(review.needsRefresh||review.version!==m.group.version))throw Error('This group changed after the review. Refresh members and check the latest shares.');
        if(m.group.members.some(p=>p.pending))summary.append(el('p','Provisional participants have no group access until they accept. These shares are recorded by the joined members.'));
        const history=m.hasHistory?[...m.expenses.map(e=>({...e,groupId:m.group.id})),...settlementMovements(m.settlements,m.group.id)]:null;
        const impact=reviewImpact(review.rows,m.group,history);
        summary.append(el('h3',impact.items.length+' expense'+(impact.items.length===1?'':'s')+' · '+money(impact.total)));
        const who=id=>label(m.group.members.find(p=>p.id===id));
        for(const item of impact.items){
          summary.append(el('strong',item.description+' · '+money(item.amount)),
            el('p','Paid by '+who(item.paidById)+' · '+item.shares.length+' participant'+(item.shares.length===1?'':'s')),
            shareMarks(item.shares,who));
        }
        summary.append(el('strong','Impact of these expenses'));
        for(const p of impact.members)summary.append(positionRow(label(p),positionText(p.impact),p.impact));
        if(history){
          const projection=el('details');projection.append(el('summary','Current and projected balances'));
          for(const p of impact.members)projection.append(el('p',label(p)+' · Current: '+positionText(p.before)+' → Projected: '+positionText(p.net)));
          summary.append(projection);
        }
        submit.disabled=Boolean(review.payload||m.saving||m.interpreting);
      }catch(err){
        const first=review.rows.findIndex(row=>{try{itemFromRow(row,m.group);return false;}catch{return true;}});
        const used=new Set(review.rows.flatMap(row=>[row.payer,...row.participants,...(row.split?.entries||[]).map(entry=>entry.memberId)]));
        const pending=m.group.invites.filter(p=>used.has(p.profileId)&&!m.group.members.some(member=>member.profileId===p.profileId));
        if(pending.length)submit.textContent='Waiting for '+pending.map(p=>'@'+p.handle).join(', ')+' to join';
        summary.append(el('strong',first>=0?'Check expense '+(first+1):'Review needed'),el('p',err.message));submit.disabled=true;
        if(!review.payload&&(pending.length||review.needsRefresh||review.version!==m.group.version))summary.append(button('Refresh members',()=>rebase(m)));
      }
    }
    m.refreshImpact=refreshImpact;
    review.rows.forEach((row,index)=>{
      const card=el('fieldset');card.append(el('legend','Expense '+(index+1)));details.append(card);
      const hint=el('p');hint.className='field-hint';card.append(hint);
      for(const conflict of row.reviewConflicts||[]){
        const resolve=(fields,keepManual)=>{
          if(!active(m)||m.saving||review.payload)return;
          Object.assign(row,structuredClone(fields));
          row.reviewConflicts=row.reviewConflicts.filter(other=>other!==conflict);
          if(keepManual)rememberEdit(row,...Object.keys(fields));
          else row.editedFields=(row.editedFields||[]).filter(key=>!Object.hasOwn(fields,key));
          fresh(m);edit(m);
        };
        const valueText=value=>{
          if(conflict.label==='split'){
            const who=id=>people.find(p=>p.profileId===id)?.handle;
            const entries=value.split?.entries.map(e=>'@'+who(e.memberId)+' '+(e.rest?'remainder':value.split.method==='percent'?e.basisPoints/100+'%':value.split.method==='shares'?e.weight+' shares':money(e.amount)));
            return entries?.join(', ')||(value.ratioWeights?.length?'ratio '+value.ratioWeights.join(':')+' · choose who shares it':'equal between '+value.participants.map(id=>'@'+who(id)).join(', '));
          }
          if(conflict.label==='payer')return people.find(p=>p.profileId===value.payer)?.handle||'choose payer';
          if(conflict.label==='amount')return '₹'+value.amountText;
          return value.date||value.description;
        };
        card.append(el('p','Which '+conflict.label+' should this expense use?'),
          button('Keep my edit · '+valueText(conflict.manual),()=>resolve(conflict.manual,true)),
          button('Use new words · '+valueText(conflict.heard),()=>resolve(conflict.heard,false)));
      }
      function changed(...fields){
        rememberEdit(row,...fields);fresh(m);refreshImpact();
      }
      renderInput(card,'Purpose',row.description,v=>{row.description=v;changed('description');});
      const amount=renderInput(card,'Amount (₹)',row.amountText,v=>{row.amountText=v;changed('amountText');});amount.inputMode='decimal';
      renderInput(card,'Date',row.date,v=>{row.date=v;changed('date');},'date');
      const payer=el('select'),placeholder=el('option','Choose payer');placeholder.value='';payer.append(placeholder);
      for(const p of people){const opt=el('option',label(p));opt.value=p.profileId;payer.append(opt);}
      payer.value=row.payer;payer.onchange=()=>{row.payer=payer.value;changed('payer');};field(card,'Paid by',payer);
      if(row.ratioWeights?.length)assignRatio(m,row,card,people,changed);
      else card.append(el('p',row.split?'Split by '+row.split.method:row.mustReview?'Choose who shared this expense':'Split equally between'));
      if(!row.ratioWeights?.length&&!row.split&&row.participants.length)card.append(button('Edit individual shares',()=>{
        try{
          const custom=splitEqual(parseMoney(row.amountText),row.participants,row.payer);
          row.split={method:'exact',entries:custom.map(s=>({memberId:s.memberId,amount:s.amount}))};row.mustReview=false;changed('split','participants','mustReview');edit(m);
        }catch(err){status.textContent=err.message;}
      }));
      for(const p of row.ratioWeights?.length?[]:people){
        const l=el('label'),check=el('input');check.type='checkbox';check.checked=row.participants.includes(p.profileId);check.disabled=Boolean(row.split);
        check.onchange=()=>{row.participants=check.checked?[...row.participants,p.profileId]:row.participants.filter(id=>id!==p.profileId);changed('participants');};
        l.append(check,doc.createTextNode(' '+label(p)));card.append(l);
      }
      if(row.split)for(const entry of row.split.entries){
        const key={exact:'amount',shares:'weight',percent:'basisPoints'}[row.split.method];
        const person=people.find(p=>p.profileId===entry.memberId);
        if(entry.rest){card.append(el('p',(person?label(person):'Member')+' · remainder'));continue;}
        const factor=key==='weight'?1:100;
        const input=renderInput(card,(person?label(person):'Member')+' '+({amount:'share (₹)',weight:'weight',basisPoints:'percent'}[key]),String(entry[key]/factor),v=>{
          try{entry[key]=key==='weight'?Number(v):parseMoney(v);}catch{entry[key]=0;}changed('split','participants');
        });input.inputMode='decimal';
      }
      if(row.split||row.mustReview||row.ratioWeights?.length)card.append(button('Change to equal split',()=>{
        row.split=null;row.ratioWeights=null;row.ratioAssignments=null;row.mustReview=false;row.issue='';
        changed('split','participants','ratioWeights','mustReview');edit(m);
      }));
      cards.push(()=>{
        try {itemFromRow(row,m.group);hint.textContent='';card.removeAttribute?.('aria-invalid');}
        catch(err){hint.textContent=row.needsClarification||(!row.ratioWeights?.length&&!row.split&&row.issue)||err.message;card.setAttribute('aria-invalid','true');}
      });
      if(review.rows.length>1)card.append(button('Remove this expense',()=>{review.rows.splice(index,1);fresh(m);edit(m);}));
    });
    if(review.rows.length<10)details.append(button('Add another expense',()=>{review.rows.push(blank());fresh(m);edit(m);}));
    body.append(details);
    if(!m.offerMic)showWords(m);
    if(!review.payload&&!m.offerMic)body.append(button('Discard this draft',()=>{
      if(!active(m)||m.saving||review!==m.review)return;
      clear(m);finishReview(m);void load(m);
    }));
    body.append(button('Keep draft on this device',()=>{if(!persist(m)){status.textContent='Draft storage is unavailable. Keep this review open.';return;}finishReview(m);void load(m).then(ok=>{if(ok&&active(m))status.textContent='Draft kept for this account in this tab.';});}));
    refreshImpact();
    if(review.payload){
      for(const control of body.querySelectorAll('button,input,select,textarea'))control.disabled=true;
      body.append(button('Retry this save',()=>confirm(m,review),true));
      status.textContent='The save result is unknown. Retry to check without duplicating expenses.';
    }
  }
  async function rebase(m){
    if(!active(m)||!m.review||m.saving||m.review.payload||m.checkingMembers)return;
    const review=m.review,request=review.requestId;
    cancelAI(m);m.checkingMembers=true;m.refreshImpact?.();
    try{
      if(!await load(m,false)||!active(m)||m.review!==review)return;
      if(review.requestId!==request){status.textContent='Your edits are kept. Refresh members again to review them against the latest balances.';return;}
      if(review.rows.some(row=>row.editId&&m.expenses.find(e=>e.id===row.editId)?.revision!==row.baseVersion)){status.textContent='This expense was corrected elsewhere. Reopen the saved expense to review the latest version.';return;}
      review.version=m.group.version;review.needsRefresh=false;fresh(m);edit(m);status.textContent='Latest members and balances loaded. Check the shares again.';
    }finally{m.checkingMembers=false;if(active(m)&&m.review===review)m.refreshImpact?.();}
  }
  async function confirm(m,expectedReview){
    if(!active(m)||m.saving||m.checkingMembers||m.review!==expectedReview)return;
    try{
      const r=m.review;
      if(!r)return;
      if(m.interpreting)throw Error('Understanding your words. You can continue with editable details instead.');
        if(m.wordChanges||m.choiceWords)throw Error('Update your words or cancel the correction before saving.');
      // A retry may arrive after its original write already advanced the group version.
      // Only new writes must match the last reviewed snapshot.
      const stale=!r.payload&&(r.needsRefresh||r.version!==m.group.version||m.hasHistory&&r.rows.some(row=>
        row.editId&&m.expenses.find(item=>item.id===row.editId)?.revision!==row.baseVersion));
      if(stale)throw Object.assign(Error('This group changed after the review. Refresh it and check the latest details.'),{status:409});
      const command=expenseSubmission(r,m.group);
      r.payload=command;persist(m);lock(m,true);status.textContent='Saving…';
      await client.call(command);if(!active(m))return;
      clear(m);finishReview(m);const loaded=await load(m);if(active(m)){status.textContent=loaded?'Expenses saved.':'Expenses saved. Latest balances are unavailable. Retry loading the ledger.';void onSaved();}
    }catch(err){if(active(m)){
      if(m.review&&err.status===409)m.review.needsRefresh=true;
      if(m.review?.payload){
        if(err.status&&err.status<500){m.review.payload=null;persist(m);}
        edit(m);
      }
      else if(m.review&&err.status===409){persist(m);edit(m);}
      status.textContent=err.message;
    }}
    finally{if(active(m))lock(m,false);}
  }
  function detail(m){
    body.replaceChildren();sectionTitle(m.group.name);status.textContent='';
    if(m.receipt){
      const receipt=m.receipt;m.receipt=null;
      sectionTitle('Review received payment · '+m.group.name);
      payments.reviewReceipt(m,receipt);return;
    }
    const saved=read(m);
    if(saved){
      body.append(button(saved.payload?'Check previous save':'Resume expense review',()=>start(m,null,saved),true));
      if(!saved.payload)body.append(button('Discard draft',()=>{clear(m);detail(m);}));
    }
    const protect=fn=>()=>{if(read(m)){status.textContent='Resume or discard the existing draft first.';return;}fn();};
    const speak=button('Speak an expense or payment',protect(()=>{close();startVoice(m.group.id,m.group.name);}),true);speak.className='button primary mic';
    body.append(speak,button('Enter expense',protect(()=>start(m,[blank()]))));
    if(onInvoice)body.append(button('Scan or read an invoice',protect(()=>{close();onInvoice(m.group);})));
    const state={groups:[m.group],expenses:[...m.expenses.map(e=>({...e,groupId:m.group.id})),...settlementMovements(m.settlements,m.group.id)]};
    body.append(el('h3','Balances'));
    for(const p of balances(state,m.group.id))body.append(positionRow(accountLabel(p),p.net>0?'is owed '+money(p.net):p.net<0?'owes '+money(-p.net):'settled up',p.net));
    const transfers=simplifyBalances(state,m.group.id);
    payments.render(m,transfers);
    if(m.settleWords){
      const words=m.settleWords;m.settleWords='';
      const me=m.group.members.find(p=>p.profileId===m.owner);
      const report=outgoingPayment(stripGroupIntro(words,m.group.name),m.group.members);
      const transfer=report&&transfers.find(t=>t.fromId===me.id&&t.toId===report.recipient.id);
      if(transfer){
        if(m.settlements.some(p=>p.status==='pending'&&p.fromId===me.id&&p.toId===transfer.toId)){
          status.textContent='A report to this member is already waiting for confirmation.';
        }else{
          if(payments.pay(m,transfer,report.amount)){
            if(report.amount===null)status.textContent='What amount did you pay? Enter it before reporting.';
            return;
          }
        }
      }else status.textContent='Choose the person and amount to settle below.';
    }
    body.append(el('h3','Expenses'));
    for(const entry of m.expenses){if(entry.receipt){const evidence=el('details');evidence.append(el('summary','Invoice · '+entry.receipt.items.length+' items'));if(entry.receipt.allocation)evidence.append(el('p','Whole bill allocation · '+entry.receipt.allocation.method));for(const line of [...entry.receipt.items,...entry.receipt.charges])evidence.append(el('p',line.name+' · '+money(line.amount)));body.append(evidence);}
      const profile=id=>m.group.members.find(p=>p.id===id)?.profileId;
      const line=button(entry.description+' · '+money(entry.amount)+' · Edit',protect(()=>start(m,[{description:entry.description,amountText:String(entry.amount/100),date:entry.date,
        payer:profile(entry.paidById),participants:entry.participants.map(profile),split:mapSplit(entry.split,profile),...(entry.receipt?{receipt:mapReceipt(entry.receipt,profile)}:{}),editId:entry.id,baseVersion:entry.revision}])));line.className='button ledger-expense';body.append(line);}
  }
  async function understand(m,words,provided=null){
    if(!active(m)||!m.review||m.review.payload||!words||(!interpret&&!provided))return;
    // Resolve missing payers and unnamed ratio parts explicitly in the review.
    if(!provided&&m.review.rows.every(row=>{
      if(row.ratioWeights?.length)return true;
      try{itemFromRow(row.payer?row:{...row,payer:m.owner},m.group);return true;}catch{return false;}
    }))return;
    const review=m.review,ticket=review.requestId,controller=new AbortController();cancelAI(m);m.aiController=controller;m.interpreting=true;
    const freshReply=()=>active(m)&&m.review===review&&review.requestId===ticket&&!controller.signal.aborted;
    body.replaceChildren(el('p','Preparing your expense review…'));
    status.textContent='Understanding your words… Nothing is saved.';
    const manual=button('Continue with editable details',()=>{if(!active(m))return;cancelAI(m);edit(m);status.textContent='Your details are kept. Complete the highlighted fields and review the split.';});body.append(manual);
    const timer=setTimeout(()=>controller.abort(),17000);
    trace('shared_interpretation_started',{groupId:m.group.id});
    try{
      const value=provided||(await abortable(()=>interpret(sharedAIContext(words,groups(),m.group,m.owner),controller.signal),controller.signal))?.result;
      if(!freshReply())return;
      const result=value&&sharedAIResult(value,words,m.group,m.owner,m.mappings);
      if(!result||result.kind!=='expense'||!result.rows.length)throw Error('Some details need your review.');
      const old=m.review.rows;result.rows=mergeSharedAIFields(old,result.rows);
      m.review.rows=mergeReviewedRows(old,result.rows,m.sourceRows);m.ai={text:words,value};
      cancelAI(m);persist(m);edit(m);status.textContent='Review the details and exact shares. Nothing is saved yet.';
      trace('shared_interpretation_complete',{groupId:m.group.id,rows:m.review.rows});
    }catch(error){if(active(m)&&m.review===review&&review.requestId===ticket&&m.aiController===controller){
      const timedOut=controller.signal.aborted,conflict=/^The (amount|payer|participant|share) interpretations differ/u.exec(error.message)?.[1];
      cancelAI(m);edit(m);status.textContent='Your details are kept. '+(conflict?'Check the '+conflict+' details; the interpretations differ. ':error.status===429?'Voice understanding is busy. ':timedOut?'Understanding took too long. ':'')+'Complete the highlighted fields, type a correction or speak again.';
      trace('shared_interpretation_failed',{groupId:m.group.id,message:error.status?String(error.status):'review_needed'});
    }}
    finally{clearTimeout(timer);if(m.aiController===controller){cancelAI(m);m.refreshImpact?.();}}
  }
  function waiting(words,onCancel){
    const m={owner:getProfile()?.id,group:{name:'Review your words'}};show(m);status.textContent='Understanding your words… Nothing is saved.';
    const text=el('textarea');text.value=words;text.maxLength=800;
    const manual=()=>{onCancel();return text.value;};
    let offered=false;
    function recovery(){
      if(!active(m)||offered)return;offered=true;
      status.textContent='Your words are kept. Choose a group below or create a new one; you can edit all the details.';
      continueButton.hidden=true;
      for(const g of groups())body.append(button('Add an expense in '+g.name,()=>open(g,manual(),'expense')));
      if(onCreate)body.append(button('Create a new group',()=>{const words=manual();close();onCreate(words);}));
    }
    text.oninput=()=>{onCancel();recovery();};field(body,'Your words',text);
    const continueButton=button('Continue with editable details',()=>{onCancel();recovery();});body.append(continueButton);
    return {current:()=>active(m)&&dialog.open,fail:recovery,close(){if(active(m))close();}};
  }
  function interpreted(words,value){
    const available=groups(),addressed=addressedGroups(words,available);
    const options=addressed.length===1?addressed:available;
    if(options.length===1){open(options[0],words,'expense','',value);return;}
    const m={owner:getProfile()?.id,group:{name:'Choose a shared group'}};show(m);status.textContent='Which group should use these words?';
    for(const g of options)body.append(button(g.name,()=>open(g,words,'expense','',value)));
    if(!options.length){status.textContent='Create a group first. Your words are kept.';if(onCreate)body.append(button('Create a new group',()=>onCreate(words)));}
  }
  function open(group,words='',intent='ledger',notice='',provided=null){
    group=expenseGroup(group);
    const m={owner:getProfile()?.id,group,expenses:[],settlements:[],review:null};show(m);
    if(intent==='ambiguous-payment'){
      sectionTitle('Review payment · '+group.name);status.textContent='Was this a shared expense or a repayment to a member?';
      body.append(button('Record an expense',()=>open(group,words,'expense-from-payment')),button('Report a repayment',()=>open(group,words,'settle')));
      return;
    }
    if(intent==='info'){
      status.textContent='For balances, ask “Who owes me?” To record an expense, say who paid, the amount and who shared it.';
      body.append(button('View balances',()=>open(group)));return;
    }
    if(intent==='expense'||intent==='receipt'){
      m.receipt=receivedPayment(stripGroupIntro(words,group.name));
      if(m.receipt){status.textContent='Checking reported payments…';void load(m);return;}
    }
    if(intent==='expense'||intent==='entry'||intent==='expense-from-payment'){
      const retained=read(m);
      if(retained){
        start(m,null,retained);status.textContent='Your previous draft is open. Finish or discard it before starting another.';
        void load(m,false).then(ok=>{if(ok&&active(m)&&m.review)m.refreshImpact();});return;
      }
      m.offerMic=intent==='entry';
      m.heard=words;m.originalWords=words;
      if(words&&notice){m.wordBuffer=words;m.wordChanges=true;m.editingWords=true;}
      let rows;
      if(m.offerMic)rows=[blank()];
      else if(intent==='expense-from-payment'){
        const amount=outgoingPayment(stripGroupIntro(words,m.group.name),group.members)?.amount;
        rows=[{...blank(),payer:m.owner,amountText:amount?String(amount/100):'',issue:'What was the expense for, and who shared it?'}];
      }else rows=sharedExpenseRows(words,group,m.owner);
      start(m,rows);status.textContent=notice;
      if(words&&!notice)void understand(m,words,provided);
      if(!m.offerMic)void load(m,false).then(ok=>{if(ok&&active(m)&&m.review)m.refreshImpact();});
      return;
    }
    if(intent==='settle')m.settleWords=words;
    status.textContent='Loading balances…';void load(m);
  }
  function route(words,selected=null,allowUnqualified=false,notice='',fallbackIntent=null){
    if(!getProfile()?.id||/\b(?:private|local|device) group\b|निजी ग्रुप/iu.test(words))return false;
    const available=groups();
    const selectedGroup=selected&&available.find(group=>group.id===selected);
    if(selected&&!selectedGroup)return false;
    const addressed=addressedGroups(words,available);
    const matched=selectedGroup?[selectedGroup]:addressed;
    const isReceipt=receivedPayment(words)||matched.some(group=>receivedPayment(stripGroupIntro(words,group.name)));
    const utterance=matched.length===1?stripGroupIntro(words,matched[0].name):words;
    const intent=sharedFinanceIntent(utterance);
    if(intent!=='info' && /\b(?:create|invite|accept|decline)\b|ग्रुप.*बनाओ|स्वीकार|निमंत्रण/iu.test(words))return false;
    const kind=isReceipt?'receipt':intent||fallbackIntent;
    trace('finance_intent',{kind:kind||'unknown',groupId:selected||'',transcript:words});
    if(!kind||(!matched.length&&!allowUnqualified))return false;
    if(!available.length){
      show({owner:getProfile().id,group:{name:isReceipt?'Review received payment':'Shared groups'}});
      status.textContent=isReceipt?'Open a joined shared group to check its reported payments.':'Create or join a shared group to record expenses on your account.';
      body.append(button('Back to groups',close));return true;
    }
    const unknownAddress=!addressed.length&&explicitGroupAddress(words);
    if(addressed.some(g=>selectedGroup&&g.id!==selectedGroup.id)||unknownAddress||addressed.length>1){
      show({owner:getProfile().id,group:{name:'Check the shared group'}});
      status.textContent='The spoken destination does not match one available group. Open the group you want and try again.';
      body.append(button('Back to groups',close));return true;
    }
    const options=matched.length?matched:available;
    if(options.length===1)open(options[0],words,kind,notice);
    else {const m={owner:getProfile().id,group:{name:'Choose a shared group'}};show(m);for(const g of options)body.append(button(g.name,()=>open(g,words,kind)));}
    return true;
  }
  function reviewInvoice(group,value){
    group=expenseGroup(group);
    const profile=id=>{const person=group.members.find(p=>p.id===id);if(!person)throw Error('An invoice member is no longer in this group.');return person.profileId;};
    const row={description:value.description,amountText:String(value.amount/100),date:value.date,payer:profile(value.paidById),participants:value.participants.map(profile),split:mapSplit(value.split,profile),receipt:mapReceipt(value.receipt,profile)};
    const m={owner:getProfile()?.id,group,expenses:[],settlements:[],review:null};show(m);start(m,[row]);void load(m,false).then(ok=>{if(ok&&active(m)&&m.review)m.refreshImpact();});
  }
  return {open,route,reviewInvoice,waiting,interpreted,cancelInterpretation(){cancelAI(model);model?.refreshImpact?.();},reset(){payments.hideQr();cancelAI(model);model=null;dialog.close();},refresh(){const m=model;if(!m||m.payment||m.saving||m.checkingMembers||m.review?.payload||!m.group.id||!dialog.open)return;void load(m,!m.review).then(ok=>{if(ok&&active(m)&&m.review)m.refreshImpact?.();});}};
}
