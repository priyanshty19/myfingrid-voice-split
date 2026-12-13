import test from 'node:test';import assert from 'node:assert/strict';
import {sharedAIContext,sharedAIResult,mergeSharedAIFields} from '../public/shared-ai-fields.js';import {interpretWithGroq,PERSONAL_MODEL} from '../lib/groq.js';
import {isNewSharedFinancialCommand} from '../public/shared-ai-validation.js';
const group={id:'g',name:'Trip',members:[{id:'a',profileId:'a',handle:'asha',displayName:'Asha'},{id:'k',profileId:'k',handle:'kabir',displayName:'Kabir'},{id:'m',profileId:'m',handle:'meera',displayName:'Meera'}],invites:[]};
const text='I paid 700 rupees for dinner, split equally between Asha and Kabir.';
const one={kind:'expense',groupName:null,memberNames:[],speakerText:null,expenses:[{sourceText:text,amountText:'700',description:'dinner',payerText:'me',participantTexts:['Asha','Kabir'],splitMethod:'equal',shares:null,dateText:null}]};
const response=value=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}]});
const context=sharedAIContext(text,[group],group,'m');
test('shared interpretation keeps the signed-in speaker distinct from item consumers',()=>{const r=sharedAIResult(one,text,group,'m');assert.equal(r.rows[0].payer,'m');assert.deepEqual(r.rows[0].participants,['a','k']);assert.equal(context.contextGroup.speaker,'Meera');assert.equal(r.rows[0].amountText,'700');});
test('shared proposals cannot invent an amount, remove source evidence or link an unknown name',()=>{assert.throws(()=>sharedAIResult({...one,expenses:[{...one.expenses[0],amountText:'800'}]},text,group,'m'));const words=text.replace('Kabir','Arun'),v=structuredClone(one);v.expenses[0].sourceText=words;v.expenses[0].participantTexts=['Asha','Arun'];const row=sharedAIResult(v,words,group,'m').rows[0];assert.deepEqual(row.unresolvedNames,['Arun']);assert.deepEqual(row.participants,['a']);});
test('a provider outage uses at most one alternate model while retaining the same schema and words',async()=>{const calls=[];const result=await interpretWithGroq(context,{apiKey:'fictional',fetcher:async(url,options)=>{calls.push(JSON.parse(options.body));return calls.length===1?Response.json({},{status:503}):response(one);}});assert.equal(result.expense.amountText,'700');assert.equal(calls.length,2);assert.equal(calls[0].model,PERSONAL_MODEL);assert.notEqual(calls[0].model,calls[1].model);assert.deepEqual(calls[0].messages,calls[1].messages);assert.deepEqual(calls[0].response_format,calls[1].response_format);});
for(const status of [429,400])test('quota or request rejection does not create a model retry storm · '+status,async()=>{let count=0;await assert.rejects(interpretWithGroq(context,{apiKey:'fictional',fetcher:async()=>{count++;return Response.json({},{status});}}));assert.equal(count,1);});
test('a semantically invalid answer does not get retried until one model happens to accept it',async()=>{let n=0;const bad=structuredClone(one);bad.expenses[0].amountText='999';await assert.rejects(interpretWithGroq(context,{apiKey:'fictional',fetcher:async()=>{n++;return response(bad);}}),/verified/);assert.equal(n,1);});
test('a failed network followed by provider outage is bounded to two requests',async()=>{let n=0;await assert.rejects(interpretWithGroq(context,{apiKey:'fictional',fetcher:async()=>{if(++n===1)throw new TypeError('offline');return Response.json({},{status:503});}}));assert.equal(n,2);});

test('explicit everyone can use exactly the context members without bypassing source or subset checks',async()=>{
 const words='I paid 480 for breakfast split equally between everyone.',v=structuredClone(one);v.expenses[0]={...v.expenses[0],sourceText:words,amountText:'480',description:'breakfast',participantTexts:['Asha','Kabir','Meera']};
 const c=sharedAIContext(words,[group],group,'m');const result=await interpretWithGroq(c,{apiKey:'fictional',fetcher:async()=>response(v)});assert.deepEqual(result.expense.participantTexts,['everyone']);
 v.expenses[0].participantTexts=['Asha','Kabir'];await assert.rejects(interpretWithGroq(c,{apiKey:'fictional',fetcher:async()=>response(v)}),/verified/);
 v.expenses[0].participantTexts=['Asha','Kabir','Unknown'];await assert.rejects(interpretWithGroq(c,{apiKey:'fictional',fetcher:async()=>response(v)}),/verified/);
});

for(const words of ['Do not add a 500 cab bill','500 ka cab kharcha mat jodo','500 का कैब खर्च मत जोड़ो','मैंने कबीर को 200 वापस दिए','Kabir gave me 200 rupees','Dusra expense 600 kar do','दूसरा खर्च 600 कर दो'])test('shared AI cannot prepare a new expense for a negative, payment or correction · '+words,async()=>{let calls=0;const result=await interpretWithGroq(sharedAIContext(words,[group],group,'m'),{apiKey:'fictional',fetcher:async()=>{calls++;return response(one);}});assert.equal(result.kind,'unknown');assert.equal(calls,0);});

test('shared creation cannot inherit the legacy silent everyone/equal defaults',async()=>{
 const words='Create group Hills with Asha and Kabir. I paid 700 for hotel.';
 const v={...one,kind:'create_group',groupName:'Hills',memberNames:['Asha','Kabir'],expenses:[{...one.expenses[0],sourceText:words,description:'hotel',participantTexts:['everyone']}]};
 await assert.rejects(interpretWithGroq(sharedAIContext(words,[],null,'m'),{apiKey:'fictional',fetcher:async()=>response(v)}),/verified/);
});

for(const [language,words,description,people] of [
 ['English','I paid 480 for coffee; Asha owes 120 and Kabir owes 360.','coffee',['Asha','Kabir']],
 ['Hindi','मैंने कॉफ़ी के लिए 480 रुपये दिए; आशा का हिस्सा 120 और कबीर का 360 है।','कॉफ़ी',['आशा','कबीर']],
 ['Hinglish','Maine coffee ke 480 diye; Asha ka 120 aur Kabir ka 360 hoga.','coffee',['Asha','Kabir']]
])test('validated shared unequal proposal preserves literal fields and exact money · '+language,()=>{
 const v={kind:'expense',groupName:null,memberNames:[],speakerText:null,expenses:[{sourceText:words,amountText:'480',description,payerText:'me',participantTexts:people,splitMethod:'exact',shares:people.map((name,i)=>({nameText:name,kind:'amount',valueText:i?'360':'120'})),dateText:null}]};
 const row=sharedAIResult(v,words,group,'m').rows[0];assert.equal(row.payer,'m');assert.deepEqual(row.participants,['a','k']);assert.equal(row.description,description);assert.deepEqual(row.split.entries.map(e=>e.amount),[12000,36000]);assert.deepEqual(row.unresolvedNames,[]);
});


test('model augmentation preserves existing amounts, people and allocations without mutating the rule rows',()=>{
 const row={description:'coffee',amountText:'480.00',payer:'m',participants:['a','k'],split:{method:'exact',entries:[{memberId:'a',amount:12000},{memberId:'k',amount:36000}]},date:'2026-12-13',unresolvedNames:[]};
 const snapshot=structuredClone(row),missing={description:'',amountText:'480',payer:'',participants:[],split:null,date:'',unresolvedNames:[]};
 const [merged]=mergeSharedAIFields([row],[missing]);assert.equal(merged.amountText,'480');assert.equal(merged.description,'coffee');assert.equal(merged.payer,'m');assert.deepEqual(merged.participants,['a','k']);assert.deepEqual(merged.split,row.split);assert.deepEqual(row,snapshot);
 assert.equal(mergeSharedAIFields([row],[{...missing,dateNeedsReview:true}])[0].date,'');
 for(const patch of [{amountText:'481'},{payer:'k'},{participants:['a','m']},{split:{method:'exact',entries:[{memberId:'a',amount:13000},{memberId:'k',amount:35000}]}}])assert.throws(()=>mergeSharedAIFields([row],[{...missing,...patch}]),/interpretations differ/);
 assert.throws(()=>mergeSharedAIFields([row,row],[missing]),/expense could not be verified/);
 const reordered=structuredClone(row);reordered.split.entries.reverse();assert.doesNotThrow(()=>mergeSharedAIFields([row],[reordered]));
});

test('a new group retains unequal allocations as literal people until explicit account resolution',()=>{
 const words='Create group Hills with Asha and Kabir. I paid 480 for coffee; Asha owes 120 and Kabir owes 360.';
 const value={kind:'create_group',groupName:'Hills',memberNames:['Asha','Kabir'],speakerText:null,expenses:[{sourceText:words,amountText:'480',description:'coffee',payerText:'me',participantTexts:['Asha','Kabir'],splitMethod:'exact',shares:[{nameText:'Asha',kind:'amount',valueText:'120'},{nameText:'Kabir',kind:'amount',valueText:'360'}],dateText:null}]};
 const proposal=sharedAIResult(value,words,null,'m');assert.equal(proposal.kind,'create');assert.deepEqual(proposal.spokenPeople,['Asha','Kabir']);assert.deepEqual(proposal.expenseNotes[0].split.entries,[{memberId:'Asha',amount:12000},{memberId:'Kabir',amount:36000}]);assert.equal(proposal.expenseNotes[0].payer,'@me');assert.equal(proposal.expenseNotes[0].issue,'');
});


for(const phrase of ['sab mein equally split karo','सब में बराबर बाँटो'])test('literal collective wording validates without inventing named consumers · '+phrase,async()=>{
 const words='I paid 480 for breakfast; '+phrase,v=structuredClone(one);v.expenses[0]={...v.expenses[0],sourceText:words,amountText:'480',description:'breakfast',participantTexts:['everyone']};
 const result=await interpretWithGroq(sharedAIContext(words,[group],group,'m'),{apiKey:'fictional',fetcher:async()=>response(v)});assert.deepEqual(result.expense.participantTexts,['everyone']);
 for(const marker of ['@sab','@everyone','Sabrina','सब्जी']){const badWords='I paid 480 for breakfast, split equally between '+marker;v.expenses[0].sourceText=badWords;await assert.rejects(interpretWithGroq(sharedAIContext(badWords,[group],group,'m'),{apiKey:'fictional',fetcher:async()=>response(v)}),/verified/);}
});


test('a missing new-group payer does not impose an unrelated split reset after manual repair',()=>{
 const words='Create group Hills with Asha and Kabir. The 480 coffee bill is split equally between Asha and Kabir.';
 const v={kind:'create_group',groupName:'Hills',memberNames:['Asha','Kabir'],speakerText:null,expenses:[{sourceText:words,amountText:'480',description:'coffee',payerText:null,participantTexts:['Asha','Kabir'],splitMethod:'equal',shares:null,dateText:null}]};
 const note=sharedAIResult(v,words,null,'m').expenseNotes[0];assert.equal(note.payer,'');assert.equal(note.issue,'Who paid this expense?');assert.equal(note.mustReview,false);assert.deepEqual(note.participants,['Asha','Kabir']);
 v.expenses[0].splitMethod=null;const unclear=sharedAIResult(v,words,null,'m').expenseNotes[0];assert.equal(unclear.mustReview,true);
});


test('Hindi negative tokens never match letters inside a purpose or person name',()=>{
 for(const words of ['हिम्मत ने चाय के 350 रुपये दिए, सब में बराबर बाँटो।','किरण ने मरम्मत के लिए 700 रुपये दिए, सब में बराबर बाँटो।'])assert.equal(isNewSharedFinancialCommand(words),true);
 for(const words of ['मरम्मत का 700 रुपये खर्च मत जोड़ो।','अगर मरम्मत में 700 खर्च हों तो?'])assert.equal(isNewSharedFinancialCommand(words),false);
});

test('an unnamed ratio requires explicit assignment even when an interpretation supplies a split',()=>{
 const before={description:'parking',amountText:'127',participants:[],ratioWeights:[70,30],mustReview:true};
 for(const result of [
  {...before,participants:['a','b'],ratioWeights:undefined,mustReview:false},
  {...before,participants:['a','b'],ratioWeights:undefined,split:{method:'shares',entries:[{memberId:'a',weight:70},{memberId:'b',weight:30}]}}
 ])assert.throws(()=>mergeSharedAIFields([before],[result]),/ratio part/);
});
