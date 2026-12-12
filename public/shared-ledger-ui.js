import {createSettlementControls,settlementMovements} from './shared-settlement-ui.js';
import {parseMoney} from './numbers.js';
import {balances,money,simplifyBalances,splitEqual,today} from './domain.js';
import {sharedFinanceIntent} from './shared-finance-intent.js';
import {outgoingPayment,receivedPayment,receiptSender} from './shared-receipt-voice.js';
import {addressedGroups,reviewPeople,sharedExpenseRows,stripGroupIntro} from './shared-expense-voice.js';

import {editedSharedWords, sharedWords, expenseSubmission, itemFromRow, mapSplit, mergeReviewedRows, personLabel as label, positionText, reviewCorrection, reviewImpact} from './shared-expense-review.js';
export {itemFromRow} from './shared-expense-review.js';

function rememberEdit(row,...fields){
  row.editedFields=[...new Set([...(row.editedFields||[]),...fields])];
}
const explicitGroupAddress=words=>/^(?:in|for)\s+(?:the\s+)?group\s+|\s+in\s+(?:the\s+)?group\s+.+$/iu.test(words);
const blank=()=>({description:'',amountText:'',payer:'',participants:[],split:null,date:today(),issue:''});

export function createSharedLedger({doc,client,getProfile,groups,openDialog,uuid,startVoice,onSaved,storage}){
  const $=id=>doc.getElementById(id), dialog=$('sharedLedgerDialog'), body=$('sharedLedgerBody'), status=$('sharedLedgerStatus');
  let model=null,loading=0;
  const el=(tag,text='')=>{const node=doc.createElement(tag);node.textContent=text;return node;};
  function button(text,action,primary=false){const b=el('button',text);b.type='button';b.className=primary?'button primary':'button';b.onclick=action;return b;}
  function field(parent,text,input){const l=el('label',text);l.className='ledger-field';l.append(input);parent.append(l);}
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
    m.offerMic=false;
    if(m.micButton)m.micButton.hidden=true;
    m.review.requestId=uuid();m.review.payload=null;persist(m);
  }
  function sectionTitle(text){$('sharedLedgerTitle').textContent=text;}
  const payments=createSettlementControls({doc,client,body,status,active,button,el,uuid,load,lock,onSaved});
  function close(){payments.hideQr();if(model?.saving)return;model=null;dialog.close();}
  $('closeSharedLedger').onclick=close;
  dialog.addEventListener('cancel',event=>{if(model?.saving)event.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open){payments.hideQr();model=null;body.replaceChildren();status.textContent='';}});
  function show(m){payments.hideQr();model=m;lock(m,false);if(!dialog.open)openDialog(dialog);body.replaceChildren();sectionTitle(m.group.name);status.textContent='';}
  async function load(m,paint=true){
    const turn=++loading;
    try{const result=await client.call({action:'ledger',groupId:m.group.id});
      if(!active(m)||turn!==loading)return false;
      m.group=result.group;m.hasHistory=true;m.expenses=result.expenses;m.settlements=result.settlements||[];m.shareQr=Boolean(result.shareQr);
      if(paint&&!m.review&&!m.payment)detail(m);
      return true;
    }catch(err){if(active(m)&&turn===loading){status.textContent=err.message;if(paint&&!m.review)body.replaceChildren(button('Retry',()=>load(m)));}return false;}
  }
  function start(m,rows,retained=null){
    m.review=retained||{requestId:uuid(),version:m.group.version,rows,payload:null};
    m.sourceRows=new WeakMap(m.review.rows.map(row=>[row,structuredClone(row)]));
    m.mappings=Object.create(null);
    if(!retained&&!m.offerMic)persist(m);
    edit(m);
  }
  function finishReview(m){
    m.review=null;m.heard='';m.originalWords='';m.wordBuffer='';m.choiceWords='';m.lastCorrection='';
    m.editingWords=false;m.wordChanges=false;m.detailsOpen=false;m.sourceRows=null;m.mappings=null;m.refreshImpact=null;
  }
  function renderInput(parent,title,value,change,type='text'){
    const input=el('input');input.type=type;input.value=value||'';input.oninput=()=>change(input.value);field(parent,title,input);return input;
  }
  function updateWords(m, words, choice, asTranscript=false){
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
        const intent=sharedFinanceIntent(stripGroupIntro(words,m.group.name));
        if(receivedPayment(words)||(intent&&intent!=='expense'))throw Error('This review edits expenses. To check balances or report a payment, finish or keep this draft and return to the group.');
        const parsed=sharedExpenseRows(words,m.group,m.owner,m.mappings);
        const merged=mergeReviewedRows(m.review.rows,parsed,m.sourceRows);
        if(merged.length>10)throw Error('Review up to ten expenses at a time.');
        m.review.rows=merged;m.heard=words;m.lastCorrection='';
        m.originalWords??=words;
      }
      m.editingWords=false;m.wordChanges=false;m.wordBuffer='';m.choiceWords='';fresh(m);edit(m);
    }catch(err){
      m.wordBuffer=words;m.wordChanges=true;m.editingWords=true;m.choiceWords='';edit(m);status.textContent=err.message;
    }
  }
  function showWords(m){
    if(m.heard){
      body.append(el('h3','What I heard'),el('p',sharedWords(m.heard).shown));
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
  function edit(m){
    body.replaceChildren();sectionTitle('Review expenses · '+m.group.name);status.textContent='';
    const people=reviewPeople(m.group),review=m.review;
    if(m.offerMic){
      sectionTitle('Add expense · '+m.group.name);
      m.micButton=button('Speak an expense',()=>{close();startVoice(m.group.id,m.group.name);},true);
      body.append(m.micButton);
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
        if(m.wordChanges||m.choiceWords)throw Error('Update your words or cancel the correction before saving.');
        const history=m.hasHistory?[...m.expenses.map(e=>({...e,groupId:m.group.id})),...settlementMovements(m.settlements,m.group.id)]:null;
        const impact=reviewImpact(review.rows,m.group,history);
        summary.append(el('h3',impact.items.length+' expense'+(impact.items.length===1?'':'s')+' · '+money(impact.total)));
        const who=id=>label(m.group.members.find(p=>p.id===id));
        for(const item of impact.items){
          summary.append(el('strong',item.description+' · '+money(item.amount)),
            el('p','Paid by '+who(item.paidById)+' · '+item.shares.length+' participant'+(item.shares.length===1?'':'s')),
            el('p',item.shares.map(s=>who(s.memberId)+' '+money(s.amount)).join(' · ')));
        }
        summary.append(el('strong','Impact of these expenses'));
        for(const p of impact.members)summary.append(el('p',label(p)+' · '+positionText(p.impact)));
        if(history){
          const projection=el('details');projection.append(el('summary','Current and projected balances'));
          for(const p of impact.members)projection.append(el('p',label(p)+' · Current: '+positionText(p.before)+' → Projected: '+positionText(p.net)));
          summary.append(projection);
        }
        submit.disabled=!!review.payload||m.saving;
      }catch(err){
        const first=review.rows.findIndex(row=>{try{itemFromRow(row,m.group);return false;}catch{return true;}});
        summary.append(el('strong',first>=0?'Check expense '+(first+1):'Review needed'),el('p',err.message));submit.disabled=true;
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
            return entries?.join(', ')||('equal between '+value.participants.map(id=>'@'+who(id)).join(', '));
          }
          if(conflict.label==='payer')return people.find(p=>p.profileId===value.payer)?.handle||'choose payer';
          if(conflict.label==='amount')return '₹'+value.amountText;
          return value.date||value.description;
        };
        card.append(el('p','Which '+conflict.label+' should this expense use?'),
          button('Keep my edit · '+valueText(conflict.manual),()=>resolve(conflict.manual,true)),
          button('Use new words · '+valueText(conflict.heard),()=>resolve(conflict.heard,false)));
      }
      for(const name of row.unresolvedNames||[]){
        if(!m.heard){card.append(el('p','Repeat or type the expense with the exact @username to finish matching “'+name+'”.'));continue;}
        const select=el('select'),placeholder=el('option','Choose a joined member');placeholder.value='';select.append(placeholder);
        for(const member of m.group.members){const option=el('option',label(member));option.value=member.profileId;select.append(option);}
        select.onchange=()=>{
          if(!m.group.members.some(member=>member.profileId===select.value))return;
          m.mappings[name]=select.value;updateWords(m,m.heard,undefined,true);
        };
        field(card,'Who is “'+name+'” in '+m.group.name+'?',select);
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
      card.append(el('p',row.split?'Split by '+row.split.method:'Split equally between'));
      if(!row.split&&row.participants.length)card.append(button('Edit individual shares',()=>{
        try{
          const custom=splitEqual(parseMoney(row.amountText),row.participants,row.payer);
          row.split={method:'exact',entries:custom.map(s=>({memberId:s.memberId,amount:s.amount}))};row.mustReview=false;changed('split','participants','mustReview');edit(m);
        }catch(err){status.textContent=err.message;}
      }));
      for(const p of people){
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
      if(row.split||row.mustReview)card.append(button('Change to equal split',()=>{row.split=null;row.mustReview=false;row.issue='';changed('split','participants','mustReview');edit(m);}));
      cards.push(()=>{
        try {itemFromRow(row,m.group);hint.textContent='';card.removeAttribute?.('aria-invalid');}
        catch(err){hint.textContent=row.needsClarification||(!row.split&&row.issue)||err.message;card.setAttribute('aria-invalid','true');}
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
    if(!await load(m,false)||!active(m))return;
    if(m.review.rows.some(row=>row.editId&&m.expenses.find(e=>e.id===row.editId)?.revision!==row.baseVersion)){status.textContent='This expense was corrected elsewhere. Reopen the saved expense to review the latest version.';return;}
    m.review.version=m.group.version;fresh(m);edit(m);status.textContent='Latest members and balances loaded. Check the shares again.';
  }
  async function confirm(m,expectedReview){
    if(!active(m)||m.saving||m.review!==expectedReview)return;
    try{
      const r=m.review;
      if(!r)return;
      if(m.wordChanges||m.choiceWords)throw Error('Update your words or cancel the correction before saving.');
      // A retry may arrive after its original write already advanced the group version.
      // Only new writes must match the last reviewed snapshot.
      const stale=!r.payload&&(r.version!==m.group.version||m.hasHistory&&r.rows.some(row=>
        row.editId&&m.expenses.find(item=>item.id===row.editId)?.revision!==row.baseVersion));
      if(stale)throw Object.assign(Error('This group changed after the review. Refresh it and check the latest details.'),{status:409});
      const command=expenseSubmission(r,m.group);
      r.payload=command;persist(m);lock(m,true);status.textContent='Saving…';
      await client.call(command);if(!active(m))return;
      clear(m);finishReview(m);const loaded=await load(m);if(active(m)){status.textContent=loaded?'Expenses saved.':'Expenses saved. Latest balances are unavailable. Retry loading the ledger.';void onSaved();}
    }catch(err){if(active(m)){
      if(m.review?.payload){
        if(err.status&&err.status<500){m.review.payload=null;persist(m);}
        edit(m);
      }
      status.textContent=err.message;if(err.status===409)body.append(button('Refresh review',()=>rebase(m)));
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
    body.append(button('Speak an expense or payment',protect(()=>{close();startVoice(m.group.id,m.group.name);}),true),button('Enter expense',protect(()=>start(m,[blank()]))));
    const state={groups:[m.group],expenses:[...m.expenses.map(e=>({...e,groupId:m.group.id})),...settlementMovements(m.settlements,m.group.id)]};
    body.append(el('h3','Balances'));
    for(const p of balances(state,m.group.id))body.append(el('p','@'+p.handle+' · '+(p.net>0?'is owed '+money(p.net):p.net<0?'owes '+money(-p.net):'settled up')));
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
          payments.pay(m,transfer,report.amount);
          if(report.amount===null)status.textContent='What amount did you pay? Enter it before reporting.';
          return;
        }
      }else status.textContent='Choose the person and amount to settle below.';
    }
    body.append(el('h3','Expenses'));
    for(const entry of m.expenses){const profile=id=>m.group.members.find(p=>p.id===id)?.profileId;
      body.append(button(entry.description+' · '+money(entry.amount)+' · Edit',protect(()=>start(m,[{description:entry.description,amountText:String(entry.amount/100),date:entry.date,
        payer:profile(entry.paidById),participants:entry.participants.map(profile),split:mapSplit(entry.split,profile),editId:entry.id,baseVersion:entry.revision}]))));}
  }
  function open(group,words='',intent='ledger',notice=''){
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
  return {open,route,reset(){payments.hideQr();model=null;dialog.close();},refresh(){if(model&&!model.review&&!model.payment&&!model.saving&&model.group.id&&dialog.open)void load(model);}};
}
