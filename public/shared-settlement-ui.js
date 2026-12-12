import {money} from './domain.js';
import {parseMoney} from './numbers.js';
import {drawPaymentQr,paymentIntent} from './payment-qr.js';

// Confirmed transfers act like a payer contribution and a recipient share for net balance arithmetic.
export function settlementMovements(records,groupId){
  return records.filter(r=>r.status==='confirmed').map(r=>({groupId,paidById:r.fromId,amount:r.amount,shares:[{memberId:r.toId,amount:r.amount}]}));
}

export function createSettlementControls({doc,client,body,status,active,button,el,uuid,load,lock}){
  let qrTurn=0,qrBox=null;
  function hideQr(){qrTurn++;qrBox?.replaceChildren();qrBox=null;}
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden)hideQr();});
  function pay(m,transfer,initialAmount){
    hideQr();m.payment=true;body.replaceChildren();status.textContent='';
    const payee=m.group.members.find(p=>p.id===transfer.toId);
    body.append(el('h3','Settle with @'+payee.handle));
    const l=el('label','Amount (₹)'),input=el('input');input.inputMode='decimal';input.value=String((initialAmount??transfer.amount)/100);l.append(input);body.append(l);
    const panel=el('div');const req=()=>({groupId:m.group.id,version:m.group.version,toId:payee.id,amount:parseMoney(input.value)});
    const valid=()=>{const r=req();if(r.amount<=0||r.amount>transfer.amount)throw Error('Enter an amount within the outstanding balance.');return r;};
    let requestId=uuid(),submitted=null;
    input.oninput=()=>{hideQr();requestId=uuid();status.textContent='';};
    body.append(button('Show payment QR',async()=>{
      try{hideQr();const turn=qrTurn;const r=valid();status.textContent='Checking payment details…';
        const {recipient}=await client.call({action:'recipientQr',...r});
        if(turn!==qrTurn||!active(m)||doc.hidden||!m.payment)return;
        if(!recipient){status.textContent='Payment QR unavailable. You can still report a payment.';return;}
        const intent=paymentIntent(recipient.upiId,recipient.handle,(r.amount/100).toFixed(2));const {default:qrcode}=await import('./vendor/qrcode.js');
        if(turn!==qrTurn||!active(m)||doc.hidden||!m.payment)return;
        qrBox=panel;const svg=doc.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width','180');svg.setAttribute('height','180');svg.setAttribute('aria-label','Payment QR');
        drawPaymentQr(doc,svg,intent.upi,qrcode);const link=el('a','Open UPI app');link.href=intent.upi;link.className='button';
        panel.replaceChildren(svg,el('p','@'+recipient.handle+' · '+recipient.upiId+' · '+money(r.amount)),link);status.textContent='Verify the recipient in your payment app.';
      }catch(err){if(active(m)&&m.payment)status.textContent=err.message;}
    }),panel,button('I’ve paid',async()=>{
      if(m.saving)return;
      try{submitted||={action:'reportPayment',...valid(),requestId};input.disabled=true;await write(m,submitted);}
      catch(err){if(!active(m))return;status.textContent=err.message;if(err.status&&err.status<500){submitted=null;input.disabled=false;requestId=uuid();}}
    },true),button('Back to balances',()=>{hideQr();m.payment=false;void load(m);}));
    body.append(el('p','Your balance updates when the recipient confirms receipt.'));
  }
  async function write(m,cmd){
    if(!active(m)||m.saving)return;
    lock(m,true);
    try{await client.call(cmd);if(!active(m))return;hideQr();m.payment=false;
      await load(m);if(active(m))status.textContent=cmd.action==='reportPayment'?'Reported. Waiting for the recipient.':cmd.action==='shareQr'?'QR preference saved.':'Payment status saved.';
    }finally{if(active(m))lock(m,false);}
  }
  function render(m,transfers){
    m.payment=false;hideQr();const me=m.group.members.find(p=>p.profileId===m.owner)?.id;
    const handle=id=>'@'+m.group.members.find(p=>p.id===id).handle;
    for(const t of transfers){body.append(el('p',handle(t.fromId)+' owes '+handle(t.toId)+' '+money(t.amount)));
      if(t.fromId===me&&!m.settlements.some(p=>p.status==='pending'&&p.fromId===me&&p.toId===t.toId))body.append(button('Settle '+money(t.amount),()=>pay(m,t),true));}
    for(const r of m.settlements){
      body.append(el('p',handle(r.fromId)+' → '+handle(r.toId)+' · '+money(r.amount)+' · '+r.status));
      if(r.status!=='pending')continue;
      for(const [decision,title] of (r.toId===me?[['confirm','Confirm received'],['decline','Not received']]:r.fromId===me?[['cancel','Cancel report']]:[])){
        const cmd={action:'answerPayment',groupId:m.group.id,version:m.group.version,paymentId:r.id,decision,requestId:uuid()};
        body.append(button(title,()=>write(m,cmd).catch(err=>{if(active(m))status.textContent=err.message;})));
      }
    }
    const cmd={action:'shareQr',groupId:m.group.id,version:m.group.version,enabled:!m.shareQr,requestId:uuid()};
    body.append(button(m.shareQr?'Stop sharing my payment QR':'Allow people who owe me to see my UPI ID and QR',()=>write(m,cmd).catch(err=>{if(active(m))status.textContent=err.message;})));
  }
  return {render,pay,hideQr};
}
