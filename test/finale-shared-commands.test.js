import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedExpenseRows} from '../public/shared-expense-voice.js';
import {expenseSubmission} from '../public/shared-expense-review.js';
import {sharedRequest} from '../public/shared-group-rules.js';
import {balances, today, validateDraft} from '../public/domain.js';

const group={id:crypto.randomUUID(),name:'Housemates',members:['Priyansh','Piyush','Shivam'].map((name,index)=>({
  id:crypto.randomUUID(),profileId:crypto.randomUUID(),displayName:name,handle:['north_21','west_35','east_42'][index]
})),invites:[]};
const [speaker,second,third]=group.members;
const rows=(words,roster=group,mapping={})=>sharedExpenseRows(words,roster,speaker.profileId,mapping);
function submit(review,roster=group){
  const request=expenseSubmission({rows:review,version:1,requestId:crypto.randomUUID()},roster);
  return sharedRequest(request).items;
}

for(const [phrase,amount,purpose] of [
  ['I paid 900 for dinner, split equally between everyone.',900,'dinner'],
  ['For dinner I paid 900, split equally between everyone.',900,'dinner'],
  ['For the ferry, I spent 850, split equally among everyone.',850,'ferry'],
  ['Yesterday I paid 900 for dinner, split equally between everyone.',900,'dinner'],
  ['I paid 900 for dinner. Actually 950. Split equally between everyone.',950,'dinner'],
  ['I paid 900 for dinner, sorry 950, split equally between everyone.',950,'dinner'],
  ['I paid ₹900 for chai plus 100 tip. Split equally between everyone.',1000,'chai'],
  ['I paid 900 for lunch with 10% tax. Split equally between everyone.',990,'lunch'],
  ['Maine dinner ke liye 900 diye, sab mein barabar baanto.',900,'dinner'],
  ['Maine dinner ke liye 900 rupaye diye, sab mein barabar baanto.',900,'dinner'],
  ['Maine khane pe 900 kharch kiye, sab mein baant do.',900,'khane'],
  ['Kal maine 1200 ka petrol bharwaya, sab mein baant do.',1200,'petrol'],
  ['मैंने खाने के लिए नौ सौ दिए, सब में बराबर बाँट दो।',900,'खाने'],
  ['मैंने चाय के लिए ७५ दिए, सब में बाँटो।',75,'चाय'],
  ['I paid 2,500 for train tickets split equally between everyone.',2500,'train tickets'],
  ['I paid ४५० for खाना split equally between everyone.',450,'खाना'],
  ...[['dedh hazaar',1500],['dhai hazaar',2500],['saadhe teen sau',350],['paanch sau',500],['ek hazaar do sau',1200],['twenty five hundred',2500],['one and a half thousand',1500]]
    .map(([spoken,value])=>['I paid '+spoken+' for groceries, split equally between everyone.',value,'groceries'])
]){
  test(phrase,()=>{
    const [bill]=submit(rows(phrase));
    assert.equal(bill.amount,amount*100);
    assert.equal(bill.paidById,speaker.id);
    assert.equal(bill.description,purpose);
    assert.deepEqual(bill.participants,group.members.map(p=>p.id));
    if(/^Yesterday|^Kal /.test(phrase))assert.equal(bill.date,today(new Date(Date.now()-86400000)));
  });
}

for(const [phrase,expected] of [
  ['I paid 900 for dinner, Piyush pays 70% and Shivam pays 30%.',[63000,27000]],
  ['Split 850 for Uber, I paid, Piyush owes 500 and Shivam owes the rest.',[50000,35000]],
  ['I paid 850 for Uber, Piyush owes 500 and Shivam owes the rest.',[50000,35000]],
  ['I paid 850 for rickshaw, Piyush pays 500 and Shivam pays 350.',[50000,35000]],
  ['I paid 900 for dinner, split in ratio 2:1 between Piyush and Shivam.',[60000,30000]],
  ['I paid 900 for dessert, Piyush takes 1 share and Shivam takes 2 shares.',[30000,60000]],
  ['I paid 900 for dinner, everyone except Shivam.',[45000,45000]],
  ['I paid 900 for dinner, split equally between everyone, but Shivam did not eat.',[45000,45000]],
  ['Maine dinner ke liye 900 diye. Shivam ko chhod ke sab mein equally split kar do.',[45000,45000]],
  ['I paid 850 for fuel. Split equally between @west_35 and @east_42.',[42500,42500]],
]){
  test(phrase,()=>{
    const [item]=submit(rows(phrase));
    assert.deepEqual(validateDraft({...item,groupId:group.id},[group]).map(s=>s.amount),expected);
    assert.equal(item.paidById,speaker.id);
  });
}

for(const phrase of [
  'I paid 900 for dinner and 500 for snacks, split equally between everyone.',
  'I spent nine hundred for dinner and five hundred for snacks, split equally among everyone.',
  'I paid ₹900 for dinner, ₹500 for snacks, split equally between everyone.',
  'I paid 900 for dinner 500 for snacks split equally between everyone.',
  'I paid 900 for dinner and I paid 500 for snacks, split equally between everyone.',
  'I spent 900 for dinner plus 500 for snacks, split equally between everyone.'
]){
  test(phrase,()=>{
    const items=submit(rows(phrase));
    assert.deepEqual(items.map(i=>i.description),['dinner','snacks']);
    assert.deepEqual(items.map(i=>i.amount),[90000,50000]);
    for(const item of items)assert.deepEqual(item.participants,group.members.map(p=>p.id));
  });
}

for(const [phrase,issue] of [
  ['I paid 900 for dinner, Piyush pays 70% and Shivam pays 50%.',/120%/],
  ['I paid 900 for dinner, Piyush will pay 500 and Shivam will pay 700.',/1,200/],
  ['I paid 900 for the cab, Piyush pays 60% and Shivam pays 30%.',/90%/],
  ['I paid 900 for lunch. Piyush pays 900 and Shivam owes the rest.',/rest/i],
  ['I paid 900 for lunch, split in ratio 2:1:3 between Piyush and Shivam.',/ratio/i],
  ['I paid 900 for lunch. Piyush pays 70%, Piyush pays 50% and Shivam pays 50%.',/competing/i],
  ['I paid 900 for dinner and 500, split equally between everyone.',/900, 500/],
  ['I paid 900 for dinner and five hundred, split equally between everyone.',/five hundred/],
  ['I paid 900 for dinner between everyone except Shivam and including Shivam.',/exclusion/i],
  ['Maine 1500 diye, usme se 500 sirf Piyush ke hain.',/1,000/],
  ['Piyush ne 500 diye aur maine 900 diye.',/contributions/],
  ['I paid 900 and Piyush paid 500 for the same bill, split equally between everyone.',/contributions/],
  ['I paid 2 people for tickets. Split equally between everyone.',/count or allocation/],
  ['I paid 70% for dinner split equally between everyone.',/count or allocation/],
  ['I paid 900 for dinner, split among all four of us.',/head count/],
  ['I paid 900 for tea. Actually 950. Actually 990. Split equally between everyone.',/950, 990/],
  ['Ravi paid 900 for tea split equally between everyone.',/Ravi/],
  ['I paid 900 for tea split equally between Piyush and Unknown.',/Unknown/],
]){
  test(phrase,()=>{
    const review=rows(phrase);assert.match(review[0].issue,issue);
    const batch=[...rows('I paid 40 for tea, split equally between everyone.'),...review];
    let writes=0;
    const save=()=>{submit(batch);writes++;};
    assert.throws(save);review[0].description='Revised purpose';assert.throws(save);assert.equal(writes,0);
  });
}

test('spoken names and exact handles identify the same three accounts with their own participant subsets',()=>{
  const text='Priyansh paid 900 for dinner, split it across all three of us. Piyush paid 500 for repairs, split that between Piyush and Shivam.';
  const items=submit(rows(text));
  assert.deepEqual(items.map(i=>i.paidById),[speaker.id,second.id]);
  assert.deepEqual(items.map(i=>i.participants),[group.members.map(m=>m.id),[second.id,third.id]]);
  const expenses=items.map(item=>({...item,groupId:group.id,shares:validateDraft({...item,groupId:group.id},[group])}));
  assert.deepEqual(expenses.map(e=>e.shares.map(s=>s.amount)),[[30000,30000,30000],[25000,25000]]);
  assert.deepEqual(balances({groups:[group],expenses},group.id).map(p=>p.net),[60000,-5000,-55000]);
  assert.deepEqual(submit(rows(text.replaceAll('Priyansh','@north_21').replaceAll('Piyush','@west_35').replaceAll('Shivam','@east_42'))),items);
});
test('partial Hindi expenses preserve all stated fields including unresolved spelling',()=>{
  const words='पियूष ने पाँच सौ रुपये दिए, सिर्फ पियूष और शिवम में बाँटो।';
  const [unmapped]=rows(words);
  assert.deepEqual(unmapped.unresolvedNames,['पियूष']);
  const [row]=rows(words,group,{'पियूष':second.profileId});assert.equal(row.payer,second.profileId);
  assert.equal(row.amountText,'500');assert.deepEqual(row.participants,[second.profileId,third.profileId]);
  assert.throws(()=>submit([row]));row.description='चाय';assert.equal(submit([row])[0].description,'चाय');
});
test('duplicate display names need an explicit joined-account choice and cannot override verified handles',()=>{
  const g={...group,members:[speaker,{...second,displayName:'Asha'},{...third,displayName:'Asha'}]};
  const command='Asha paid ₹750 for tickets split equally between everyone.';
  assert.throws(()=>submit(rows(command,g),g),/Asha/);
  assert.equal(submit(rows(command,g,{Asha:third.profileId}),g)[0].paidById,third.id);
  assert.equal(submit(rows(command.replace('Asha','@west_35'),g,{'@west_35':third.profileId}),g)[0].paidById,second.id);
});
test('a missing total does not erase stated individual shares when a user fills that field later',()=>{
  const [row]=rows('I paid for dinner. Piyush pays 70% and Shivam pays 50%.');
  assert.equal(row.split.method,'percent');
  assert.deepEqual(row.split.entries.map(e=>e.basisPoints),[7000,5000]);
  row.amountText='900';assert.throws(()=>submit([row]),/100%/);
  row.split.entries[1].basisPoints=3000;
  assert.equal(submit([row])[0].amount,90000);
});
test('alternative totals keep the known purpose and payer for correction',()=>{
  const [row]=rows('I paid 900 or 950 for tickets split equally between everyone.');
  assert.match(row.needsClarification,/900, 950/);assert.equal(row.payer,speaker.profileId);assert.equal(row.description,'tickets');
  assert.throws(()=>submit([row]));
});
test('quantities and headcounts next to the expense never become independent bills',()=>{
  const batch=submit(rows('I paid 900 for the group of 3 and 500 for tea split between everyone'));
  assert.deepEqual(batch.map(i=>i.amount),[90000,50000]);
  const [pizza]=submit(rows('I paid 250 for 2 pizzas yesterday. Split between Piyush and me.'));
  assert.equal(pizza.amount,25000);
  assert.equal(pizza.date,today(new Date(Date.now()-86400000)));
});
test('a conjunction ending a participant list is distinct from a new payer',()=>{
  const batch=submit(rows('Priyansh paid 900 for dinner split between Piyush and Priyansh and I paid 500 for Uber split between me and Shivam'));
  assert.deepEqual(batch.map(e=>e.participants),[[second.id,speaker.id],[speaker.id,third.id]]);
});
test('a later everyone scope cannot extend an earlier explicit exact split',()=>{
  const batch=submit(rows('I paid 900 for dinner, Piyush owes 450 and I owe the rest and 500 for snacks split equally between everyone'));
  assert.deepEqual(batch.map(e=>e.participants),[[second.id,speaker.id],group.members.map(m=>m.id)]);
});
test('expenses can put the amount after the purpose, and a companion alone is insufficient to allocate a bill',()=>{
  const draft=rows('Priyansh paid 900 rupees for tennis with Piyush. Piyush paid for tea worth 100, split equally between Shivam and me.');
  assert.deepEqual(draft.map(r=>r.amountText),['900','100']);
  assert.deepEqual(draft[0].participants,[]);
  assert.equal(draft[1].payer,second.profileId);
  assert.deepEqual(draft[1].participants,[third.profileId,speaker.profileId]);assert.throws(()=>submit(draft));
});
test('an unallocated spoken amount after plus is retained for clarification',()=>{
  const [draft]=rows('I paid 900 for tea plus five hundred snacks split equally between everyone');
  assert.match(draft.needsClarification,/900, five hundred/);assert.throws(()=>submit([draft]));
});
test('an excluded person with an explicit allocation cannot be reinserted as a participant',()=>{
  const review=rows('I paid 900 for dinner. Everyone except Shivam. Piyush owes 450 and Shivam owes the rest.');
  assert.match(review[0].needsClarification,/inclusion and an exclusion/);assert.throws(()=>submit(review));
});
test('contradictory equal and named percentage instructions require a decision',()=>{
  const review=rows('I paid 900 for dinner, split equally between everyone. Piyush pays 70% and Shivam pays 30%.');
  assert.match(review[0].needsClarification,/equal/);assert.throws(()=>submit(review));
});
test('extra bills without a repeated payer preserve both purposes when quantities are spelled',()=>{
  for(const ending of [
    'another 500 on snacks','another five hundred on snacks','an additional five hundred for snacks',
    'a further five hundred on snacks'
  ]){
    const bills=submit(rows('I spent 900 on dinner and '+ending+', split equally between everyone.'));
    assert.deepEqual(bills.map(b=>[b.amount,b.description]),[[90000,'dinner'],[50000,'snacks']]);
  }
  const unpunctuated=submit(rows('I spent 900 on dinner five hundred for snacks, split equally between everyone.'));
  assert.deepEqual(unpunctuated.map(b=>b.amount),[90000,50000]);
  const unclear=rows('I spent 900 on dinner five hundred snacks, split equally between everyone.');
  assert.match(unclear[0].needsClarification,/900, five hundred/);
  assert.throws(()=>submit(unclear));
});
test('word-number handles cannot consume a total, even after mapping that spoken name to the payer',()=>{
  const u={...group,members:[speaker,{...second,displayName:'Two',handle:'two'},third]};
  const words='Two paid two hundred for chai, split equally between Two and Shivam.';
  assert.throws(()=>submit(rows(words,u),u));
  const [item]=submit(rows(words,u,{Two:second.profileId}),u);
  assert.equal(item.amount,20000);assert.equal(item.paidById,second.id);assert.deepEqual(item.participants,[second.id,third.id]);
  const [exact]=submit(rows(words.replace('Two paid','@two paid').replace('between Two','between @two'),u),u);
  assert.deepEqual(exact,item);
});
test('an unrecognised handle with digits is a separate payer and can be mapped deliberately',()=>{
  const source='I paid 900 for dinner, split equally between everyone. @new_500 paid two hundred for snacks, split equally between everyone.';
  const review=rows(source);assert.equal(review.length,2);assert.deepEqual(review[1].unresolvedNames,['@new_500']);assert.throws(()=>submit(review));
  const items=submit(rows(source,group,{'@new_500':second.profileId}));assert.deepEqual(items.map(i=>i.amount),[90000,20000]);
  assert.deepEqual(items.map(i=>i.paidById),[speaker.id,second.id]);
});
test('date numbers, ratios and telephone numbers cannot become monetary totals or account matches',()=>{
  for(const candidate of ['2026-12-09','12/12/26','2:1','98765 01234']){
    const review=rows('I paid '+candidate+' for dinner, split equally between everyone.');
    assert.throws(()=>submit(review));
  }
  const day=rows('I paid 900 on December 2 for dinner split equally between everyone');
  assert.equal(day.length,1);assert.equal(day[0].amountText,'900');assert.equal(day[0].date,'');assert.throws(()=>submit(day));
  const contact=rows('I paid 900 to 98765 01234 for dinner split equally between everyone');
  assert.match(contact[0].needsClarification,/@username/);assert.throws(()=>submit(contact));
});
test('spoken Hindi and Hinglish money is shown as Western digits only in the financial phrase',async()=>{
  const {numericAmounts}=await import('../public/numbers.js');
  assert.equal(numericAmounts('Maine @nau_sau ko nau sau diye'),'Maine @nau_sau ko 900 diye');
  assert.equal(numericAmounts('मैंने खाने के लिए नौ सौ दिए'),'मैंने खाने के लिए 900 दिए');
  assert.equal(numericAmounts('Maine ek hazaar do sau kharch kiye'),'Maine 1200 kharch kiye');
});
