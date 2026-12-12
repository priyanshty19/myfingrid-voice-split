import {createSettlementControls,settlementMovements} from './shared-settlement-ui.js';
import {amountsIn,parseMoney} from './numbers.js';
import {balances,money,simplifyBalances,splitEqual,today,validateDraft} from './domain.js';
import {receivedPayment} from './shared-receipt-voice.js';
import {addressedGroups,reviewPeople,sharedExpenseRows,stripGroupIntro} from './shared-expense-voice.js';

const label=p=>(p.displayName?p.displayName+' · ':'')+'@'+p.handle+(p.pending?' (invited)':'');
const blank=()=>({description:'',amountText:'',payer:'',participants:[],split:null,date:today(),issue:''});
const mapSplit=(split,convert)=>split?{...split,entries:split.entries.map(entry=>({...entry,memberId:convert(entry.memberId)}))}:null;

export function itemFromRow(row,group) {
  const member=profile=>{
    const p=group.members.find(person=>person.profileId===profile);
    if(!p)throw Error(group.invites.some(person=>person.profileId===profile)?'Waiting for invitation acceptance. Keep this draft and review it after they join.':'Choose a joined member for the payer and every share.');
    return p.id;
  };
  const split=mapSplit(row.split,member);
  const item={description:row.description.trim(),amount:parseMoney(row.amountText),paidById:member(row.payer),
    participants:row.participants.map(member),date:row.date,...(split?{split}:{}),...(row.editId?{editId:row.editId,baseVersion:row.baseVersion}:{})};
  validateDraft({...item,groupId:group.id},[group]);
  return item;
}

export function createSharedLedger({doc,client,getProfile,groups,openDialog,uuid,startVoice,onSaved,storage}){
  const $=id=>doc.getElementById(id), dialog=$('sharedLedgerDialog'), body=$('sharedLedgerBody'), status=$('sharedLedgerStatus');
  let model=null,loading=0;
  const el=(tag,text='')=>{const node=doc.createElement(tag);node.textContent=text;return node;};
  function button(text,action,primary=false){const b=el('button',text);b.type='button';b.className=primary?'button primary':'button';b.onclick=action;return b;}
  function field(parent,text,input){const l=el('label',text);l.className='ledger-field';l.append(input);parent.append(l);}
  const active=m=>model===m&&m.owner===getProfile()?.id;
  const key=m=>'voicesplit:shared-review:'+m.owner+':'+m.group.id;
  function read(m){try{return JSON.parse(storage?.getItem(key(m))||'null');}catch{return null;}}
  function persist(m){try{storage?.setItem(key(m),JSON.stringify(m.review));return Boolean(storage);}catch{return false;}}
  function clear(m){try{storage?.removeItem(key(m));}catch{}}
  function lock(m,state){m.saving=state;body.inert=state;$('closeSharedLedger').disabled=state;}
  function fresh(m){
    m.offerMic=false;
    if(m.micButton)m.micButton.hidden=true;
    m.review.requestId=uuid();m.review.payload=null;persist(m);
  }
  function sectionTitle(text){$('sharedLedgerTitle').textContent=text;}
  const payments=createSettlementControls({doc,client,body,status,active,button,el,uuid,load,lock});
  function close(){payments.hideQr();if(model?.saving)return;model=null;dialog.close();}
  $('closeSharedLedger').onclick=close;
  dialog.addEventListener('cancel',event=>{if(model?.saving)event.preventDefault();});
  dialog.addEventListener('close',()=>{if(!dialog.open){payments.hideQr();model=null;body.replaceChildren();status.textContent='';}});
  function show(m){payments.hideQr();model=m;lock(m,false);if(!dialog.open)openDialog(dialog);body.replaceChildren();sectionTitle(m.group.name);status.textContent='';}
  async function load(m,paint=true){
    const turn=++loading;
    try{const result=await client.call({action:'ledger',groupId:m.group.id});
      if(!active(m)||turn!==loading)return false;
      m.group=result.group;m.expenses=result.expenses;m.settlements=result.settlements||[];m.shareQr=Boolean(result.shareQr);
      if(paint&&!m.review&&!m.payment)detail(m);
      return true;
    }catch(err){if(active(m)&&turn===loading){status.textContent=err.message;if(paint&&!m.review)body.replaceChildren(button('Retry',()=>load(m)));}return false;}
  }
  function start(m,rows,retained=null){
    m.review=retained||{requestId:uuid(),version:m.group.version,rows,payload:null};edit(m);
  }
  function renderInput(parent,title,value,change,type='text'){
    const input=el('input');input.type=type;input.value=value||'';input.oninput=()=>change(input.value);field(parent,title,input);return input;
  }
  function edit(m){
    body.replaceChildren();sectionTitle('Review expenses · '+m.group.name);status.textContent='';
    const people=reviewPeople(m.group),review=m.review;
    if(m.offerMic){
      sectionTitle('Add expense · '+m.group.name);
      m.micButton=button('Speak an expense',()=>{close();startVoice(m.group.id,m.group.name);},true);
      body.append(m.micButton);
    }
    review.rows.forEach((row,index)=>{
      const card=el('fieldset'),legend=el('legend','Expense '+(index+1));card.append(legend);body.append(card);
      const hint=el('p',row.issue||'');hint.className='field-hint';card.append(hint);
      const preview=el('p');preview.className='field-hint';
      if(row.mustReview)card.append(button('Use the displayed split',()=>{row.mustReview=false;row.issue='';fresh(m);edit(m);}));
      const shares=()=>{
        try{const item=itemFromRow(row,m.group);preview.textContent=validateDraft({...item,groupId:m.group.id},[m.group]).map(s=>'@'+m.group.members.find(p=>p.id===s.memberId).handle+' '+money(s.amount)).join(' · ');}
        catch(err){preview.textContent=err.message;}
      };
      function changed(){row.issue='';hint.textContent='';fresh(m);shares();}
      renderInput(card,'Purpose',row.description,v=>{row.description=v;changed();});
      const amount=renderInput(card,'Amount (₹)',row.amountText,v=>{row.amountText=v;changed();});amount.inputMode='decimal';
      renderInput(card,'Date',row.date,v=>{row.date=v;changed();},'date');
      const payer=el('select'),placeholder=el('option','Choose payer');placeholder.value='';payer.append(placeholder);
      for(const p of people){const opt=el('option',label(p));opt.value=p.profileId;payer.append(opt);}
      payer.value=row.payer;payer.onchange=()=>{row.payer=payer.value;changed();};field(card,'Paid by',payer);
      card.append(el('p',row.split?'Split by '+row.split.method:'Split equally between'));
      if(!row.split&&row.participants.length)card.append(button('Edit individual shares',()=>{
        try{const total=parseMoney(row.amountText),custom=splitEqual(total,row.participants,row.payer);
          row.split={method:'exact',entries:custom.map(s=>({memberId:s.memberId,amount:s.amount}))};changed();edit(m);
        }catch(err){status.textContent=err.message;}
      }));
      for(const p of people){
        const l=el('label'),check=el('input');check.type='checkbox';check.checked=row.participants.includes(p.profileId);check.disabled=Boolean(row.split);
        check.onchange=()=>{row.participants=check.checked?[...row.participants,p.profileId]:row.participants.filter(id=>id!==p.profileId);changed();};l.append(check,doc.createTextNode(' '+label(p)));card.append(l);
      }
      if(row.split)for(const entry of row.split.entries){
        const key={exact:'amount',shares:'weight',percent:'basisPoints'}[row.split.method];
        if(entry.rest)continue;
        const factor=key==='weight'?1:100;
        const input=renderInput(card,'@'+(people.find(p=>p.profileId===entry.memberId)?.handle||'member')+' '+({amount:'share (₹)',weight:'weight',basisPoints:'percent'}[key]),String(entry[key]/factor),v=>{
          try{entry[key]=key==='weight'?Number(v):parseMoney(v);}catch{entry[key]=0;}changed();
        });input.inputMode='decimal';
      }
      if(row.split)card.append(button('Change to equal split',()=>{row.split=null;fresh(m);edit(m);}));
      card.append(preview);shares();
      if(review.rows.length>1)card.append(button('Remove this expense',()=>{review.rows.splice(index,1);fresh(m);edit(m);}));
    });
    if(review.rows.length<10)body.append(button('Add another expense',()=>{review.rows.push(blank());fresh(m);edit(m);}));
    body.append(button('Good to go',()=>confirm(m),true),button('Keep draft on this device',()=>{if(!persist(m)){status.textContent='Draft storage is unavailable. Keep this review open.';return;}m.review=null;void load(m).then(ok=>{if(ok&&active(m))status.textContent='Draft kept for this account in this tab.';});}));
    if(review.payload){
      for(const control of body.querySelectorAll('button,input,select,textarea'))control.disabled=true;
      body.append(button('Retry this save',()=>confirm(m),true));
      status.textContent='The save result is unknown. Retry to check without duplicating expenses.';
    }
  }
  async function rebase(m){
    if(!await load(m,false)||!active(m))return;
    if(m.review.rows.some(row=>row.editId&&m.expenses.find(e=>e.id===row.editId)?.revision!==row.baseVersion)){status.textContent='This expense was corrected elsewhere. Reopen the saved expense to review the latest version.';return;}
    m.review.version=m.group.version;fresh(m);edit(m);status.textContent='Latest members and balances loaded. Check the shares again.';
  }
  async function confirm(m){
    if(!active(m)||m.saving)return;
    try{
      const r=m.review;
      if(r.rows.some(row=>row.mustReview)){throw Error('Choose the split details flagged in the review.');}
      const command=r.payload||{action:'saveExpenses',requestId:r.requestId,groupId:m.group.id,version:r.version,items:r.rows.map(row=>itemFromRow(row,m.group))};
      r.payload=command;persist(m);lock(m,true);status.textContent='Saving…';
      await client.call(command);if(!active(m))return;
      clear(m);m.review=null;await load(m);if(active(m)){status.textContent='Expenses saved.';void onSaved();}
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
      const outgoing=transfers.filter(t=>t.fromId===me.id);
      const names=m.group.members.filter(p=>[p.handle,p.displayName].filter(Boolean).some(name=>words.toLowerCase().split(/[^\p{L}\p{M}\p{N}_]+/u).includes(name.toLowerCase())));
      const exact=outgoing.filter(t=>names.some(p=>p.id===t.toId));
      if(exact.length===1&&names.filter(p=>p.id!==me.id).length===1){
        try{const amounts=amountsIn(words);
          if(amounts.length>1)throw Error('Choose one payment to review.');
          payments.pay(m,exact[0],amounts[0]?.paise);return;
        }catch(err){status.textContent=err.message;}
      }else status.textContent='Choose the person and amount to settle below.';
    }
    body.append(el('h3','Expenses'));
    for(const entry of m.expenses){const profile=id=>m.group.members.find(p=>p.id===id)?.profileId;
      body.append(button(entry.description+' · '+money(entry.amount)+' · Edit',protect(()=>start(m,[{description:entry.description,amountText:String(entry.amount/100),date:entry.date,
        payer:profile(entry.paidById),participants:entry.participants.map(profile),split:mapSplit(entry.split,profile),editId:entry.id,baseVersion:entry.revision}]))));}
  }
  function open(group,words='',intent='ledger',notice=''){
    const m={owner:getProfile()?.id,group,expenses:[],settlements:[],review:null};show(m);
    if(intent==='expense'||intent==='receipt'){
      m.receipt=receivedPayment(stripGroupIntro(words,group.name));
      if(m.receipt){status.textContent='Checking reported payments…';void load(m);return;}
    }
    if(intent==='expense'||intent==='entry'){
      if(read(m)){start(m,null,read(m));status.textContent='Your previous draft is open. Finish or discard it before starting another.';return;}
      m.offerMic=intent==='entry';
      start(m,m.offerMic?[blank()]:sharedExpenseRows(words,group,m.owner));status.textContent=notice;return;
    }
    if(intent==='settle')m.settleWords=words;
    status.textContent='Loading balances…';void load(m);
  }
  function route(words,selected=null,allowUnqualified=false,notice=''){
    if(!getProfile()?.id||/\b(?:private|local|device) group\b|निजी ग्रुप/iu.test(words))return false;
    const finance=/₹|\b(?:paid|spent|expenses?|split|balances?|owe|owes|rupaye|kharcha|diye|settle|repay|reimburse)\b|रुपये|खर्च|बकाया|हिसाब|दिए|बाँटो/iu.test(words);
    const available=groups();
    const selectedGroup=selected&&available.find(group=>group.id===selected);
    if(selected&&!selectedGroup)return false;
    const addressed=selectedGroup?[selectedGroup]:addressedGroups(words,available);
    const matched=addressed.length?addressed:available.filter(g=>words.toLowerCase().includes(g.name.toLowerCase()));
    const isReceipt=receivedPayment(words)||matched.some(group=>receivedPayment(stripGroupIntro(words,group.name)));
    if(!(finance||isReceipt)||/\b(?:create|invite)\b|ग्रुप.*बनाओ/iu.test(words))return false;
    if(isReceipt&&allowUnqualified&&!available.length){
      show({owner:getProfile().id,group:{name:'Review received payment'}});
      status.textContent='Open a joined shared group to check its reported payments.';
      body.append(button('Back to groups',close));return true;
    }
    if(!matched.length&&!allowUnqualified||!available.length)return false;
    const options=matched.length?matched:available;
    const kind=isReceipt?'receipt':/\b(?:settle|repay|reimburse)\b|चुकाना|निपटाना/iu.test(words)?'settle':/\b(?:balances?|owe|owes)\b|बकाया|हिसाब/iu.test(words)?'ledger':'expense';
    if(options.length===1)open(options[0],words,kind,notice);
    else {const m={owner:getProfile().id,group:{name:'Choose a shared group'}};show(m);for(const g of options)body.append(button(g.name,()=>open(g,words,kind)));}
    return true;
  }
  return {open,route,reset(){payments.hideQr();model=null;dialog.close();},refresh(){if(model&&!model.review&&!model.payment&&!model.saving&&model.group.id&&dialog.open)void load(model);}};
}
