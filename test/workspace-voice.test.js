import {test} from 'node:test';
import assert from 'node:assert/strict';
import {WorkspaceFlow,workspaceIntent} from '../public/workspace-voice.js';
import {seedState,commitGroup,commitMembers,commitDraft,validateState,balances,canonicalJson} from '../public/domain.js';
import {load,persist} from '../public/storage.js';
import {prepareWords} from '../public/auto-language.js';
const fixture=(state=seedState(),extra={})=>new WorkspaceFlow({state,groups:state.groups,groupId:'flat',actors:new Map(),requestId:'voice-workspace',...extra});

test('English, Hindi and Hinglish group commands show names without writing',()=>{
  for(const phrase of ['Create a group called Goa trip with Priya, Rahul Sharma and Rahul Singh.','Goa trip naam ka group banao. Priya, Rahul Sharma aur Rahul Singh ko add karo.','गोवा यात्रा नाम का ग्रुप बनाओ। प्रिया, राहुल शर्मा और राहुल सिंह को जोड़ो।']){
    const f=fixture();f.submit(phrase);assert.equal(f.phase,'preview',f.detail);assert.equal(f.operation.memberNames.length,3);assert.equal(f.ledger.groups.length,3);assert.equal(f.submit('yes').saveWorkspace,undefined);
    const action=f.submit('confirm group');assert.equal(action.saveWorkspace,true);const state=commitGroup(f.ledger,action.operation);validateState(state);assert.equal(state.groups.length,4);
  }
});
test('spoken Hindi passes through Latin presentation into group and member routing',()=>{
  const f=fixture(),words=prepareWords('गोवा ट्रिप नाम का ग्रुप बनाओ। प्रिया और राहुल शर्मा को जोड़ो।',{spoken:true});
  assert.equal(words.language,'hinglish');f.submit(words.text);assert.equal(f.phase,'preview',f.detail);assert.deepEqual(f.operation.memberNames,['Priya','Rahul Sharma']);
  assert.equal(prepareWords('Goa trip naam ka group banao').language,'hinglish');
});
test('group clarification, editable names, cancellation and early confirmation are bounded',()=>{
  const f=fixture();assert.equal(f.submit('confirm group').saveWorkspace,undefined);f.submit('Create a group');assert.equal(f.actionField,'name');f.submit('Weekend');assert.equal(f.actionField,'members');f.submit('Priya and Rahul Sharma');assert.equal(f.phase,'preview');
  const old=f.ticket();f.updateAction('Weekend away',['Priya','Rahul Singh']);assert.equal(f.submit('confirm group',old).saveWorkspace,undefined);assert.equal(f.phase,'preview');
  const action=f.submit('confirm group');assert.equal(action.operation.name,'Weekend away');assert.deepEqual(action.operation.memberNames,['Priya','Rahul Singh']);
  const cancel=fixture();cancel.submit('Create a group called Picnic with Asha and Kabir');assert.equal(cancel.submit('cancel').cancel,true);assert.equal(cancel.submit('confirm group').saveWorkspace,undefined);
});
test('unknown confidence requires acceptance; embedded or early spoken confirmation never saves',()=>{
  const f=fixture(),ticket=f.ticket();f.receiveSpeech('Create a group called Trip with Asha and Kabir',null,ticket);assert.ok(f.pending);assert.equal(f.pending.previewed,true);assert.equal(f.ledger.groups.length,3);f.acceptTranscript();assert.equal(f.phase,'preview');
  const early={...ticket,generation:f.generation};assert.equal(f.receiveSpeech('confirm group',.99,early).saveWorkspace,undefined);
  const turn=f.ticket();f.receiveSpeech('confirm group',null,turn);assert.equal(f.phase,'preview');assert.ok(f.pending);assert.equal(f.acceptTranscript().saveWorkspace,true);
});
test('group routing, personal identity, payer separation and natural expenses use the shared parser',()=>{
  const f=fixture();f.submit('Rahul Sharma paid 900 rupees for dinner. Split equally between Rahul Sharma and me.');assert.equal(f.mode,'target');f.choose('flat');assert.equal(f.phase,'identity');f.submit('Priya');assert.equal(f.phase,'preview');assert.equal(f.draft.actorId,'priya');assert.equal(f.draft.paidById,'rahul-s');assert.deepEqual(f.draft.participants,['rahul-s','priya']);
  assert.equal(f.submit('confirm group').saveWorkspace,undefined);
});
test('read-only navigation and simplification never produce a save action',()=>{
  for(const [phrase,navigate] of [['show groups','groups'],['open activity','activity'],['privacy','about'],['open Goa weekend','open'],['Flatmates balances simplify karo','simplify']]){
    const f=fixture();const result=f.submit(phrase);assert.equal(result.navigate,navigate,phrase);assert.equal(result.saveWorkspace,undefined);assert.equal(result.save,undefined);
  }
  const f=fixture();f.submit('open Unknown trip');assert.equal(f.mode,'target');f.submit('Unknown trip');assert.equal(f.mode,'target');assert.equal(f.operation,null);
});
test('member commands resolve target groups, preview additions and demand action-specific confirmation',()=>{
  for(const phrase of ['Add Asha Rao and Kabir Sen to Flatmates','Flatmates mein Asha Rao aur Kabir Sen ko add karo','Flatmates में आशा राव और कबीर सेन को जोड़ो']){
    const f=fixture();f.submit(phrase);assert.equal(f.phase,'preview',f.detail);assert.equal(f.operation.kind,'members');assert.equal(f.submit('confirm group').saveWorkspace,undefined);assert.equal(f.submit('confirm members').saveWorkspace,true);
  }
  const f=fixture();f.submit('Add Asha Rao to Unknown group');assert.equal(f.mode,'target');f.choose('flat');assert.equal(f.phase,'preview');assert.deepEqual(f.operation.memberNames,['Asha Rao']);
});
test('member addition migrates legacy ledgers once while preserving every saved expense and ID',()=>{
  for(const id of ['flat','trip','studio','group-custom']){
    const initial=id==='group-custom'?commitGroup(seedState(),{requestId:'custom',name:'Custom',memberNames:['Asha','Kabir']}):seedState();
    const original=structuredClone(initial),old=initial.groups.find(g=>g.id===id),command={requestId:'add-member',groupId:id,baseVersion:1,memberNames:['New Person']};
    const next=commitMembers(initial,command);assert.equal(next.schema,2);assert.deepEqual(initial,original);assert.deepEqual(next.expenses,initial.expenses);assert.deepEqual(next.groups.find(g=>g.id===id).members.slice(0,-1),old.members);validateState(next);
    assert.equal(next.groups.find(g=>g.id===id).version,2);assert.strictEqual(commitMembers(next,command),next);
    const rows=balances(next,id);assert.equal(rows.at(-1).net,0);assert.deepEqual(rows.slice(0,-1),balances(initial,id));
    assert.throws(()=>commitMembers(next,{...command,requestId:'stale'}));
    const twice=commitMembers(next,{...command,requestId:'second',baseVersion:2,memberNames:['Another Person']});validateState(twice);assert.equal(twice.groups.find(g=>g.id===id).members.length,old.members.length+2);
    const created=commitGroup(twice,{requestId:'after-migration',name:'After migration',memberNames:['Asha','Kabir']});validateState(created);
    validateState(JSON.parse(canonicalJson(created)));
  }
});
test('membership limits, duplicate identities, tampering and storage failures do not rewrite history',()=>{
  const state=seedState(),command={requestId:'add',groupId:'flat',baseVersion:1,memberNames:['New Member']};
  for(const memberNames of [[],['Priya'],['Guest member'],['Me'],['Asha','asha'],Array.from({length:17},(_,i)=>'Person '+i)])assert.throws(()=>commitMembers(state,{...command,memberNames}));
  const next=commitMembers(state,command);
  for(const mutate of [s=>s.groups[0].members[0].name='Changed',s=>s.groups[0].members.at(-1).id='bad',s=>s.groups[0].version=0,s=>s.groups[0].members.push(s.groups[0].members.at(-1))]){const bad=structuredClone(next);mutate(bad);assert.throws(()=>validateState(bad));}
  const raw=JSON.stringify(state),storage={getItem:()=>raw,setItem(){throw Error('quota');}};assert.throws(()=>persist(storage,next,raw));assert.equal(load(storage).state.schema,1);
  const db={raw,getItem(){return this.raw;},setItem(_key,value){this.raw=value;}};persist(db,next,raw);assert.equal(load(db).state.schema,2);
});
test('corrections choose an exact saved expense and preserve original attribution',()=>{
  const state=seedState(),f=fixture(state,{contextGroup:true,actors:new Map([['flat','priya']])});
  f.submit('Change Dinner at home to 900 rupees');assert.equal(f.phase,'preview',f.detail);assert.equal(f.draft.editId,'sample-1');const action=f.submit('confirm expense');assert.equal(action.save,true);const next=commitDraft(state,action.draft);assert.equal(next.expenses.length,state.expenses.length);assert.equal(next.expenses[1].amount,90000);assert.equal(next.expenses[1].updatedById,'priya');
  const ambiguous=fixture();ambiguous.submit('correct expense');assert.equal(ambiguous.mode,'correction');assert.ok(ambiguous.choices.length>1);
});

test('new requests cannot replace an expense draft; read-only answers can route again',()=>{
  const f=fixture(seedState(),{contextGroup:true,actors:new Map([['flat','priya']])});f.submit('I paid 900 rupees for dinner. Split equally between Priya and Rahul Sharma.');const before=structuredClone(f.draft);
  f.submit('Create a group called Other with Asha and Kabir');assert.equal(f.mode,'expense');assert.deepEqual(f.draft,before);
  const g=fixture(seedState(),{contextGroup:true,actors:new Map([['flat','priya']])});assert.equal(g.submit('What do I owe?').balance,true);assert.equal(g.submit('open activity').navigate,'activity');
  const unknown=fixture();unknown.submit('tell me a joke');assert.equal(unknown.mode,'route');assert.equal(unknown.operation,null);
});

test('spoken preview edits refresh confirmation and never remove existing group members',()=>{
  const f=fixture();f.submit('Create a group called Trip with Priya and Rahul Sharma');const ticket=f.ticket();
  f.submit('rename group to Picnic');assert.equal(f.operation.name,'Picnic');f.submit('add Rahul Singh');assert.deepEqual(f.operation.memberNames,['Priya','Rahul Sharma','Rahul Singh']);
  f.submit('remove Rahul');assert.equal(f.operation.memberNames.length,3);f.submit('remove Rahul Singh');assert.equal(f.operation.memberNames.length,2);assert.equal(f.submit('confirm group',ticket).saveWorkspace,undefined);assert.equal(f.submit('confirm group').saveWorkspace,true);
  const g=fixture();g.submit('Add Asha Rao and Kabir Sen to Flatmates');g.submit('remove Priya');assert.equal(g.operation.memberNames.length,2);assert.deepEqual(g.ledger.groups[0].members,seedState().groups[0].members);
});

test('missing or duplicate group names preserve members and failed saves preserve the request',()=>{
  const f=fixture();f.submit('Create a group with Priya and Rahul Sharma');assert.equal(f.actionField,'name');assert.deepEqual(f.operation.memberNames,['Priya','Rahul Sharma']);
  f.submit('Flatmates');assert.equal(f.actionField,'name');f.submit('New picnic');assert.equal(f.phase,'preview');const first=f.submit('confirm group');f.failed('Storage is full');assert.equal(f.phase,'preview');const retry=f.submit('confirm group');assert.deepEqual(retry.operation,first.operation);
  const mixed=fixture();mixed.submit('Create a group called Trip with Priya and Rahul Sharma and confirm group');assert.notEqual(mixed.phase,'preview');assert.equal(mixed.ledger.groups.length,3);
});

test('Safari screenshot transcript accepts a missing creation verb and clarifies unseparated names',()=>{
  const f=fixture(),ticket=f.ticket();f.receiveSpeech('group paarti with priyaansh piyoosh shivam',null,ticket);
  assert.ok(f.pending);assert.equal(f.operation,null);assert.equal(f.submit('confirm group').saveWorkspace,undefined);
  f.acceptTranscript();assert.equal(f.mode,'group');assert.equal(f.operation.name,'paarti');assert.equal(f.phase,'clarification');assert.deepEqual(f.operation.memberNames,[]);
  assert.deepEqual(f.memberWords,['priyaansh','piyoosh','shivam']);assert.equal(f.submit('confirm group').saveWorkspace,undefined);
  f.updateAction('Party',[]);assert.deepEqual(f.memberWords,['priyaansh','piyoosh','shivam']);assert.equal(f.choices.length,2);
  f.choose('separate-member-words');assert.equal(f.phase,'preview');assert.deepEqual(f.operation.memberNames,['priyaansh','piyoosh','shivam']);
  f.updateAction('Party',['Priyansh','Piyush','Shivam']);const action=f.submit('confirm group');assert.equal(action.saveWorkspace,true);
  const next=commitGroup(f.ledger,action.operation);assert.deepEqual(next.groups.at(-1).members.map(m=>m.name),['Priyansh','Piyush','Shivam']);assert.equal(next.groups.at(-1).name,'Party');
});
test('unseparated full names are never silently split and explicit boundaries preserve full names',()=>{
  const f=fixture();f.submit('create a group party with Priyansh Piyush Shivam');assert.equal(f.phase,'clarification');f.choose('enter-full-names');assert.equal(f.phase,'clarification');assert.deepEqual(f.operation.memberNames,[]);
  f.submit('Priyansh and Piyush and Shivam');assert.equal(f.phase,'preview');assert.deepEqual(f.operation.memberNames,['Priyansh','Piyush','Shivam']);
  const full=fixture();full.submit('group Party with Rahul Sharma and Rahul Singh');assert.equal(full.phase,'preview');assert.deepEqual(full.operation.memberNames,['Rahul Sharma','Rahul Singh']);
  const cancel=fixture();cancel.submit('group Party with Priyansh Piyush Shivam');cancel.submit('cancel');cancel.choose('separate-member-words');assert.equal(cancel.phase,'cancelled');
});
test('name-boundary choice invalidates old confirmation and preserves unknown-confidence gating',()=>{
  const f=fixture();f.submit('group Party with Priyansh Piyush Shivam');const old=f.ticket();f.choose('separate-member-words');assert.equal(f.submit('confirm group',old).saveWorkspace,undefined);assert.equal(f.phase,'preview');
  const speech=fixture();speech.submit('group Party with Priyansh Piyush Shivam');speech.receiveSpeech('each word is a member',null,speech.ticket());assert.ok(speech.pending);speech.choose('separate-member-words');assert.equal(speech.phase,'preview');assert.ok(speech.pending);speech.acceptTranscript();assert.equal(speech.phase,'preview');
});
test('editing and resubmitting the complete transcript refreshes the same unsaved group request',()=>{
  const f=fixture();f.submit('group paarti with priyaansh piyoosh shivam');const old=f.ticket(),requestId=f.operation.requestId;
  f.submit('create a group Party with Priyansh and Piyush and Shivam');assert.equal(f.phase,'preview');assert.equal(f.operation.requestId,requestId);assert.equal(f.operation.name,'Party');assert.deepEqual(f.operation.memberNames,['Priyansh','Piyush','Shivam']);
  assert.equal(f.submit('confirm group',old).saveWorkspace,undefined);assert.equal(f.ledger.groups.length,3);
});

test('a missing comma before the last and asks about an unfamiliar full-name boundary',()=>{
  const f=fixture();f.submit('create a group party with priyansh piyush and shivam');assert.equal(f.phase,'clarification');assert.deepEqual(f.memberWords,['priyansh','piyush','shivam']);
  f.choose('separate-member-words');assert.deepEqual(f.operation.memberNames,['priyansh','piyush','shivam']);assert.equal(f.phase,'preview');
  const full=fixture();full.submit('create a group party with Alex Kim and Sam');assert.equal(full.phase,'clarification');full.choose('keep-member-names');assert.deepEqual(full.operation.memberNames,['Alex Kim','Sam']);assert.equal(full.phase,'preview');
  const explicit=fixture();explicit.submit('create a group party with Alex Kim, Sam');assert.equal(explicit.phase,'preview');assert.deepEqual(explicit.operation.memberNames,['Alex Kim','Sam']);
});

test('a recording inside a private group treats “in cash” as part of the expense',()=>{
  const f=fixture(seedState(),{contextGroup:true,actors:new Map([['flat','priya']])});
  f.submit('I paid 100 rupees for tea in cash');
  assert.equal(f.groupId,'flat');
  assert.notEqual(f.phase,'group');assert.notEqual(f.mode,'target');
  const g=fixture(seedState(),{contextGroup:true});
  g.submit('Add Neha to this group');
  assert.equal(g.operation?.groupId,'flat');
});
