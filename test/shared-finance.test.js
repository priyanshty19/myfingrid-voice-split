import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedExpenseRows} from '../public/shared-expense-voice.js';
import {itemFromRow} from '../public/shared-ledger-ui.js';
import {sharedRequest} from '../public/shared-group-rules.js';
import {balances, validateDraft} from '../public/domain.js';

const group={id:crypto.randomUUID(),name:'Weekend',members:['Priyansh','Piyush','Shivam'].map(name=>({
  id:crypto.randomUUID(),profileId:crypto.randomUUID(),displayName:name,handle:name.toLowerCase()
})),invites:[]};
const actor=group.members[0].profileId;
const story='Priyansh paid ₹900 for dinner, split it across all three of us. Piyush paid ₹500 for repairs, split that between Piyush and Shivam.';
test('spoken dinner and repair produce separate editable shares with exact two-account perspectives',()=>{
  const rows=sharedExpenseRows(story,group,actor);
  assert.deepEqual(rows.map(r=>r.issue),['','']);
  const items=rows.map(row=>itemFromRow(row,group));
  const cmd={action:'saveExpenses',groupId:group.id,version:4,requestId:crypto.randomUUID(),items};
  assert.deepEqual(sharedRequest(cmd),cmd);
  const expenses=items.map(i=>({...i,groupId:group.id,shares:validateDraft({...i,groupId:group.id},[group])}));
  assert.deepEqual(balances({groups:[group],expenses},group.id).map(p=>p.net),[60000,-5000,-55000]);
  rows[1].participants=[actor,group.members[1].profileId];assert.notDeepEqual(itemFromRow(rows[1],group).participants,items[1].participants);
  assert.throws(()=>sharedRequest({...cmd,items:[{...items[0],shares:[]}]}));
});
test('Hindi and Hinglish use the signed-in speaker and preserve the purpose',()=>{
  for(const [words,purpose] of [['मैंने खाने के लिए ९०० रुपये दिए। सब में बराबर बाँटो।','खाने'],['Maine dinner ke liye 900 rupaye diye. Sab mein barabar baanto.','dinner']]){
    const [r]=sharedExpenseRows(words,group,actor);assert.equal(r.description,purpose);assert.equal(r.payer,actor);assert.equal(itemFromRow(r,group).amount,90000);
  }
});
test('a pending invite stays a draft and remaps after acceptance; ambiguous or wrong headcounts get clarification',()=>{
  const [a,b,c]=group.members,g={...group,members:[a,b],invites:[{...c,id:crypto.randomUUID()}]};
  const [r]=sharedExpenseRows(story,g,actor);assert.throws(()=>itemFromRow(r,g),/acceptance/);
  assert.equal(itemFromRow(r,group).participants[2],c.id);
  assert.deepEqual(sharedExpenseRows(story.replace('three','four'),group,actor)[0].participants,[]);
  const same={...group,members:[a,{...b,displayName:'Rahul'},{...c,displayName:'Rahul'}]};
  assert.equal(sharedExpenseRows('Rahul paid ₹10 for tea split equally between everyone',same,actor)[0].payer,'');
});

test('dictation without a full stop still retains the second payer and participant subset',()=>{
  const rows=sharedExpenseRows(story.replace('us. Piyush','us Piyush'),group,actor);
  assert.deepEqual(rows.map(row=>itemFromRow(row,group).amount),[90000,50000]);
  assert.deepEqual(rows[1].participants,group.members.slice(1).map(p=>p.profileId));
});

test('two transcribed Hindi and Hinglish bills keep their own payers and participants',()=>{
  for(const words of [
    'मैंने खाने के लिए ९०० रुपये दिए। सब में बराबर बाँटो। पीयूष ने मरम्मत के लिए ५०० रुपये दिए। पीयूष और शिवम के बीच बराबर बाँटो।',
    'Maine dinner ke liye 900 rupaye diye. Sab mein barabar baanto. Piyush ne repair ke liye 500 rupaye diye. Piyush aur Shivam ke beech barabar baanto.'
  ]){
    const rows=sharedExpenseRows(words,group,actor);
    const items=rows.map(row=>itemFromRow(row,group));
    assert.deepEqual(items.map(i=>i.amount),[90000,50000]);
    assert.deepEqual(items.map(i=>i.paidById),group.members.slice(0,2).map(m=>m.id));
    assert.deepEqual(items.map(i=>i.participants),[group.members.map(m=>m.id),group.members.slice(1).map(m=>m.id)]);
  }
});

test('naming the selected group before a bill never creates an empty expense', () => {
  const named = {...group, name: 'Trip (2)'};
  const bill = 'I paid 100 rupees for tea, split equally between @priyansh and @piyush.';
  for (const intro of ['In Trip (2), ', 'For the group Trip (2): ', 'Trip (2) group mein, ', 'Trip (2) ग्रुप में, ']) {
    assert.deepEqual(sharedExpenseRows(intro + bill, named, actor), sharedExpenseRows(bill, named, actor));
  }
  assert.deepEqual(sharedExpenseRows('In Trip (2), ' + story, named, actor), sharedExpenseRows(story, named, actor));
  const [row] = sharedExpenseRows('I paid 100 rupees for Trip (2) tickets, split equally between everyone', named, actor);
  assert.match(row.description, /Trip \(2\) tickets/i);
});
