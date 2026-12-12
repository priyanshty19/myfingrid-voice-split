import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedLedger} from '../public/shared-ledger-ui.js';
import {createSharedVoiceDialog} from '../public/shared-voice-dialog.js';
import {expenseSubmission, itemFromRow, reviewCorrection, reviewImpact} from '../public/shared-expense-review.js';
import {sharedExpenseRows} from '../public/shared-expense-voice.js';
import {validateDraft, today} from '../public/domain.js';

const group={id:crypto.randomUUID(),name:'Weekend',version:1,invites:[],members:
  [['Priyansh','red_bicycle'],['Piyush','blue_train'],['Shivam','green_boat']].map(([displayName,handle])=>({
    id:crypto.randomUUID(),profileId:crypto.randomUUID(),displayName,handle}))};
const actor=group.members[0].profileId;
const spoken='Priyansh paid 900 for dinner, split it across all three of us. Piyush paid 500 for repairs, split that between Piyush and Shivam.';
const tick=()=>new Promise(resolve=>setImmediate(resolve));

class Node {
  constructor(tag='div',text=''){this.tagName=tag;this.children=[];this.textContent=text;this.value='';this.events={};this.open=false;}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;}
  focus(){}
  setAttribute(){}
  addEventListener(name,fn){this.events[name]=fn;}
  close(){this.open=false;this.events.close?.();}
  all(){return [this,...this.children.flatMap(child=>child.all())];}
  querySelectorAll(list){return this.all().filter(n=>list.split(',').includes(n.tagName));}
}
function fixture(g=group,storageMap=new Map(),others=[],history=[]){
  const nodes=new Map(),writes=[];
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
  const doc={getElementById:get,createElement:tag=>new Node(tag),createTextNode:s=>new Node('text',s),addEventListener(){}};
  let owner=actor,callbacks,failRead=false;
  const ledger=createSharedLedger({doc,client:{async call(command){
    if(command.action==='ledger'){
      if(failRead)throw Error('Connection lost');
      return {group:g,expenses:history,settlements:[]};
    }
    writes.push(structuredClone(command));
  }},getProfile:()=>owner&&({id:owner}),groups:()=>[g,...others],openDialog:d=>{d.open=true;},uuid:()=>crypto.randomUUID(),
    startVoice(id,name,c){assert.equal(id,g.id);assert.equal(name,g.name);callbacks=c;},onSaved(){},
    storage:{getItem:k=>storageMap.get(k),setItem:(k,v)=>storageMap.set(k,v),removeItem:k=>storageMap.delete(k)}});
  const find=(tag,text)=>get('sharedLedgerBody').all().find(n=>n.tagName===tag&&n.textContent===text);
  const button=text=>find('button',text);
  const input=(label,index=0)=>get('sharedLedgerBody').all().filter(n=>n.tagName==='label'&&n.textContent===label)[index]?.children[0];
  const words=text=>{button('Edit words').onclick();const field=input('Words or correction');field.value=text;field.oninput();button('Update review').onclick();};
  return {ledger,button,input,find,words,writes,storageMap, get,doc,switchOwner:id=>{owner=id;},failRead:()=>{failRead=true;},record:text=>{button('Speak again').onclick();callbacks.onReview({text});}};
}
test('two-expense review displays names, exact account handles, shares and signed net impact; only confirmation writes',async()=>{
  const f=fixture();f.ledger.route(spoken,group.id,true);await tick();
  assert.ok(f.find('h3','What I heard'));assert.ok(f.find('p',spoken));assert.ok(f.find('h3','2 expenses · ₹1,400'));
  for(const text of ['Priyansh · @red_bicycle · is owed ₹600','Piyush · @blue_train · owes ₹50','Shivam · @green_boat · owes ₹550'])assert.ok(f.find('p',text),text);
  assert.ok(f.find('p','Piyush · @blue_train ₹250 · Shivam · @green_boat ₹250'));
  assert.equal(f.button('Good to go').disabled,false);assert.equal(f.writes.length,0);await f.button('Good to go').onclick();
  assert.equal(f.writes.length,1);assert.equal(f.writes[0].items.length,2);
});
test('invalid percentages or rupee shares block the whole UI submit even when invoked directly; unrelated edits never clear it',async()=>{
  for(const allocation of ['Piyush pays 70% and Shivam pays 50%.','Piyush will pay 500 and Shivam will pay 700.']){
    const f=fixture();f.ledger.open(group,'I paid 900 for dinner, '+allocation,'expense');await tick();
    assert.equal(f.button('Good to go').disabled,true);
    const purpose=f.input('Purpose');purpose.value='team meal';purpose.oninput();
    assert.equal(f.button('Good to go').disabled,true);await f.button('Good to go').onclick();assert.equal(f.writes.length,0);
    if(allocation.includes('%')){
      const percentage=f.input('Shivam · @green_boat percent');percentage.value='30';percentage.oninput();
      assert.equal(f.button('Good to go').disabled,false);
      assert.ok(f.find('p','Piyush · @blue_train ₹630 · Shivam · @green_boat ₹270'));
    }else f.button('Change to equal split').onclick();
    await f.button('Good to go').onclick();assert.equal(f.writes.length,1);assert.equal(f.writes[0].items[0].description,'team meal');
  }
  const rows=sharedExpenseRows(spoken,group,actor);rows[1].needsClarification='Which amount did you mean?';
  assert.throws(()=>expenseSubmission({rows,version:1,requestId:crypto.randomUUID()},group),/Which amount/);
});
test('spoken corrections, purpose edits, explicit choices and re-dictation preserve the remaining batch',async()=>{
  const f=fixture();f.ledger.open(group,spoken,'expense');
  const first=f.input('Purpose');first.value='Birthday dinner';first.oninput();
  f.record('Change the second expense to 600.');assert.equal(f.input('Amount (₹)',1).value,'600');
  f.record('Actually Priyansh paid for the repairs.');assert.equal(f.input('Paid by',1).value,actor);
  f.record('Split the first one equally.');
  f.record('Add 100 rupees as tip to the first bill.');assert.equal(f.input('Amount (₹)').value,'1000');
  f.record('Remove Shivam from the Birthday dinner.');assert.ok(f.find('p','Priyansh · @red_bicycle ₹500 · Piyush · @blue_train ₹500'));
  f.record('Change the amount to 650.');assert.ok(f.find('p','Which expense do you want to change?'));
  await f.button('Good to go').onclick();assert.equal(f.writes.length,0);
  f.button('Expense 2 · repairs').onclick();assert.equal(f.input('Amount (₹)',1).value,'650');
  f.words(spoken.replace('900','950'));
  assert.equal(f.input('Purpose').value,'Birthday dinner');assert.equal(f.input('Amount (₹)').value,'1000');assert.equal(f.input('Amount (₹)',1).value,'650');
  assert.equal(f.input('Paid by',1).value,actor);assert.equal(f.writes.length,0);
  assert.equal(f.button('Good to go').disabled,true);await f.button('Good to go').onclick();assert.equal(f.writes.length,0);
  f.button('Keep my edit · ₹1000').onclick();assert.equal(f.button('Good to go').disabled,false);
});
test('a correction addressed to another group or another account cannot alter or submit this review',async()=>{
  const f=fixture(group,new Map(),[{...group,id:crypto.randomUUID(),name:'Other house'}]);f.ledger.open(group,spoken,'expense');
  f.record('In Other house, I paid 50 rupees for tea.');
  assert.match(f.get('sharedLedgerStatus').textContent,/belongs to Weekend/);
  await f.button('Good to go').onclick();assert.equal(f.writes.length,0);f.button('Cancel word changes').onclick();
  f.record('How much do I owe?');await f.button('Good to go').onclick();assert.equal(f.writes.length,0);f.button('Cancel word changes').onclick();
  f.button('Speak again').onclick();f.switchOwner('someone-else');
  f.record('Change the first expense to 50');assert.equal(f.input('Amount (₹)').value,'900');
  await f.button('Good to go').onclick();assert.equal(f.writes.length,0);
});
test('resolve a spoken name to a joined account explicitly while keeping other fields, or use its exact handle',async()=>{
  const collision={...group,members:[group.members[0],...group.members.slice(1).map(p=>({...p,displayName:'Aman'}))]};
  for(const who of ['Aman','Neel']){
    const f=fixture(collision);
    const text=who+' paid 100 rupees for tea split equally between everyone';
    f.ledger.open(collision,text,'expense');await tick();
    assert.equal(f.button('Good to go').disabled,true);
    const purpose=f.input('Purpose');purpose.value='Masala tea';purpose.oninput();
    const match=f.input('Who is “'+who+'” in Weekend?');assert.ok(match,who);
    match.value=collision.members[2].profileId;match.onchange();
    assert.equal(f.input('Purpose').value,'Masala tea');assert.equal(f.input('Paid by').value,collision.members[2].profileId);
    await f.button('Good to go').onclick();assert.equal(f.writes.length,1);assert.equal(f.writes[0].items[0].paidById,collision.members[2].id);
    assert.ok(!JSON.stringify(f.writes[0]).includes(who));
  }
  const row=sharedExpenseRows('@green_boat paid 100 rupees for tea split equally between everyone',collision,actor)[0];
  assert.equal(itemFromRow(row,collision).paidById,collision.members[2].id);
});
test('draft recovery stores structured rows only; stale payload or uncommitted transcript edits cannot write',async()=>{
  const f=fixture();f.ledger.open(group,spoken,'expense');
  const saved=[...f.storageMap.values()][0];assert.ok(saved);assert.equal(saved.includes(spoken),false);
  f.button('Edit words').onclick();const words=f.input('Words or correction');words.value='Change the second expense to 700';words.oninput();
  await f.button('Good to go').onclick();assert.equal(f.writes.length,0);
  f.button('Cancel word changes').onclick();
  const g=fixture(group,f.storageMap);g.ledger.open(group);await tick();g.button('Resume expense review').onclick();
  assert.equal(g.input('Amount (₹)',1).value,'500');assert.equal(g.find('p',spoken),undefined);
  const r=JSON.parse(saved);r.payload={...expenseSubmission(r,group),requestId:'different'};assert.throws(()=>expenseSubmission(r,group),/differs/);
});
test('projected correction replaces the previous entry, and a successful save survives a failed balance refresh',async()=>{
  const rows=sharedExpenseRows(spoken,group,actor);
  const original={...itemFromRow(rows[0],group),id:'prior',revision:1,groupId:group.id};
  original.shares=validateDraft(original,[group]);
  const review=[{...rows[0],amountText:'1200',editId:'prior',baseVersion:1}];
  const impact=reviewImpact(review,group,[original]);
  assert.deepEqual(impact.members.map(p=>p.before),[60000,-30000,-30000]);
  assert.deepEqual(impact.members.map(p=>p.impact),[20000,-10000,-10000]);
  assert.deepEqual(impact.members.map(p=>p.net),[80000,-40000,-40000]);
  assert.throws(()=>reviewImpact(review,group,[{...original,revision:2}]),/elsewhere/);
  const f=fixture();f.ledger.open(group,spoken,'expense');await tick();f.failRead();await f.button('Good to go').onclick();
  assert.match(f.get('sharedLedgerStatus').textContent,/Expenses saved.*balances are unavailable/i);
  assert.equal(f.writes.length,1);assert.equal(f.button('Good to go'),undefined);assert.equal(f.storageMap.size,0);
});
test('review correction dates and exact-split tips use existing date and share rules',()=>{
  const yesterday=today(new Date(Date.now()-86400000));
  const row={...sharedExpenseRows(spoken,group,actor)[0],date:yesterday};
  assert.equal(reviewCorrection('Change yesterday to today.',[row],group).patch.date,today());
  assert.throws(()=>reviewCorrection('Change yesterday to today.',[{...row,date:'2020-01-01'}],group),/dated/);
  const [a,b]=group.members;
  const exact={...row,participants:[a.profileId,b.profileId],split:{method:'exact',entries:[
    {memberId:a.profileId,amount:60000},{memberId:b.profileId,amount:30000}]}};
  const {patch}=reviewCorrection('Add 90 rupees as tip to the first bill',[exact],group);
  const changed={...itemFromRow({...exact,...patch},group),groupId:group.id};
  assert.deepEqual(validateDraft(changed,[group]).map(p=>p.amount),[66000,33000]);
});
test('a group correction microphone preserves the original review on cancellation and ignores late results',()=>{
  const f=fixture();let captured,delivered,back=0;
  const voice=createSharedVoiceDialog({doc:f.doc,openDialog:d=>{d.open=true;},getOwner:()=>actor,
    language:()=>'en',speech:{supported:true,start(_lang,ticket){captured=ticket;},stop(){}},
    review(){throw Error('Unexpected new expense route');},returnToGroup(){throw Error('Unexpected loss of review');}});
  const callbacks={onReview:result=>{delivered=result.text;},onCancel:()=>{back++;}};
  voice.open(group.id,group.name,callbacks);const stale=captured;f.get('closeGroupVoice').onclick();
  assert.equal(back,1);voice.open(group.id,group.name,callbacks);voice.receive(stale,'late words');assert.equal(delivered,undefined);
  voice.receive(captured,'Change the second expense to 600');assert.equal(delivered,'Change the second expense to 600');assert.equal(back,1);
});

test('repayment clarification preserves a partial amount below the debt, and missing amounts require an entry',async()=>{
  const [me,payee]=group.members;
  const history=[{id:crypto.randomUUID(),groupId:group.id,revision:1,description:'supplies',amount:90000,
    paidById:payee.id,participants:[me.id],shares:[{memberId:me.id,amount:90000}]}];
  for(const [words,amount] of [['I paid Piyush 500','500'],['I repaid 400 rupees to @blue_train','400'],['Settle with Piyush','']]){
    const f=fixture(group,new Map(),[],history);f.ledger.route(words,group.id,true);
    f.button('Report a repayment')?.onclick();await tick();
    assert.equal(f.writes.length,0);assert.equal(f.input('Amount (₹)').value,amount);
    await f.button('I’ve paid').onclick();
    if(amount)assert.equal(f.writes[0].amount,Number(amount)*100);
    else assert.deepEqual(f.writes,[]);
  }
  const f=fixture();f.ledger.route('I paid Piyush 500',group.id,true);f.button('Record an expense').onclick();
  assert.equal(f.input('Amount (₹)').value,'500');assert.equal(f.input('Paid by').value,actor);
  await f.button('Good to go').onclick();assert.deepEqual(f.writes,[]);
});
test('Home group selection requires an explicit destination; a purpose mentioning another group stays a purpose',async()=>{
  const other={...group,id:crypto.randomUUID(),name:'Road trip'};
  const f=fixture(group,new Map(),[other]);
  f.ledger.route('I paid 900 for road trip snacks split between everyone',null,true);
  assert.equal(f.get('sharedLedgerTitle').textContent,'Choose a shared group');
  f.button(group.name).onclick();assert.equal(f.input('Purpose').value,'road trip snacks');
  assert.equal(f.get('sharedLedgerTitle').textContent,'Review expenses · Weekend');assert.equal(f.writes.length,0);
  f.get('closeSharedLedger').onclick();
  f.ledger.route('I paid 100 for tea, split equally between everyone in group Road trip',null,true);
  assert.equal(f.get('sharedLedgerTitle').textContent,'Review expenses · Road trip');
  assert.equal(f.input('Purpose').value,'tea');
  assert.equal(f.button('Good to go').disabled,false);await f.button('Good to go').onclick();assert.equal(f.writes[0].groupId,other.id);
  for(const words of ['In group Weekend, I paid 50 rupees in group Road trip','In group Unavailable, I paid 50 rupees']){
    f.ledger.route(words,null,true);assert.equal(f.get('sharedLedgerTitle').textContent,'Check the shared group');assert.equal(f.writes.length,1);
  }
});
test('Hindi and Hinglish review words keep digits and verified @usernames across untouched and edited transcriptions',async()=>{
  for(const words of [
    'Maine dinner ke liye nau sau rupaye diye, sirf @blue_train aur @green_boat mein baanto.',
    'मैंने खाने के लिए नौ सौ रुपये दिए, सिर्फ @blue_train और @green_boat में बाँटो।'
  ]){
    const f=fixture();f.ledger.open(group,words,'expense');await tick();
    f.button('Edit words').onclick();
    const input=f.input('Words or correction');
    assert.match(input.value,/मैंने/u);assert.match(input.value,/900/u);
    assert.match(input.value,/@blue_train/u);assert.match(input.value,/@green_boat/u);
    assert.ok(f.find('p',input.value));
    f.button('Update review').onclick();assert.equal(f.input('Amount (₹)').value,'900');
    assert.equal(f.button('Good to go').disabled,false);
    f.button('Edit words').onclick();const editor=f.input('Words or correction');
    editor.value=editor.value.replace('900','950');editor.oninput();f.button('Update review').onclick();
    assert.equal(f.input('Amount (₹)').value,'950');await f.button('Good to go').onclick();
    assert.deepEqual(f.writes[0].items[0].participants,group.members.slice(1).map(p=>p.id));
  }
});
test('a short spoken clarification fills the missing total or identifies a member while keeping the rest of the bill',async()=>{
  const f=fixture();f.ledger.open(group,'Piyush paid for dinner, split equally between everyone','expense');
  assert.equal(f.button('Good to go').disabled,true);f.record('nine hundred rupees');
  assert.equal(f.input('Purpose').value,'dinner');assert.equal(f.input('Paid by').value,group.members[1].profileId);
  assert.equal(f.input('Amount (₹)').value,'900');
  f.record('Remove Shivam from lunch');assert.ok(f.find('p','Which expense do you want to change?'));
  await f.button('Good to go').onclick();assert.deepEqual(f.writes,[]);
  const g=fixture();g.ledger.open(group,'Neel paid 250 for tea, split equally between everyone','expense');
  assert.equal(g.button('Good to go').disabled,true);g.record('@blue_train');
  assert.equal(g.input('Purpose').value,'tea');assert.equal(g.input('Amount (₹)').value,'250');
  assert.equal(g.input('Paid by').value,group.members[1].profileId);assert.equal(g.button('Good to go').disabled,false);
});
test('a changed roster requires a refreshed review before a new save, including a direct button call',async()=>{
  const g=structuredClone(group),f=fixture(g);f.ledger.open(g,spoken,'expense');await tick();
  g.version++;
  await f.button('Good to go').onclick();assert.deepEqual(f.writes,[]);assert.match(f.get('sharedLedgerStatus').textContent,/group changed/);
  await f.button('Refresh review').onclick();await f.button('Good to go').onclick();
  assert.equal(f.writes.length,1);assert.equal(f.writes[0].version,g.version);
});
test('finishing a review clears its speech and corrections before opening another entry on the same ledger',async()=>{
  const f=fixture();f.ledger.open(group,spoken,'expense');f.record('Change the second expense to 600');
  await f.button('Good to go').onclick();f.button('Enter expense').onclick();
  assert.equal(f.find('h3','What I heard'),undefined);assert.equal(f.find('p',spoken),undefined);
  assert.equal(f.find('p','Latest correction · Change the second expense to 600'),undefined);
  assert.equal(f.input('Purpose').value,'');assert.equal(f.writes.length,1);
});
test('held reviews remain independent across two groups and two signed-in members on the same device',async()=>{
  const other={...group,id:crypto.randomUUID(),name:'Flat'};
  const store=new Map();
  const held=[
    [group,actor,'tea',100],
    [other,actor,'dinner',900],
    [group,group.members[1].profileId,'repairs',500]
  ];
  for(const [g,owner,purpose,value] of held){
    const f=fixture(g,store);
    f.switchOwner(owner);
    f.ledger.open(g,'I paid '+value+' for '+purpose+', split equally between everyone.','expense');
    await tick();assert.equal(f.writes.length,0);f.ledger.reset();
  }
  assert.equal(store.size,3);
  for(const [g,owner,purpose,value] of [...held].reverse()){
    const f=fixture(g,store);f.switchOwner(owner);
    f.ledger.open(g);await tick();f.button('Resume expense review').onclick();
    assert.equal(f.input('Purpose').value,purpose);
    assert.equal(f.input('Paid by').value,owner);
    assert.equal(f.input('Amount (₹)').value,String(value));
    await f.button('Good to go').onclick();
    assert.equal(f.writes.length,1);assert.equal(f.writes[0].groupId,g.id);
  }
  assert.equal(store.size,0);
});
