import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedGroups} from '../public/shared-groups.js';
import {createSharedVoiceDialog} from '../public/shared-voice-dialog.js';
import {createSharedLedger} from '../public/shared-ledger-ui.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',G='33333333-3333-4333-8333-333333333333',I='44444444-4444-4444-8444-444444444444';
const event={preventDefault(){}};const tick=()=>new Promise(resolve=>setImmediate(resolve));
class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.open=false;this.events={};}
  append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}focus(){this.focused=true;}setAttribute(){}
  addEventListener(name,fn){(this.events[name]??=[]).push(fn);}close(){this.open=false;for(const fn of this.events.close??[])fn();}querySelectorAll(){return [];}
}
function descendants(node){return [node,...node.children.flatMap(descendants)];}
async function fixture(startVoice,storage,interpret){
  const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  let profile={id:A,handle:'asha'},signedIn=true,failSave=false,read={groups:[],invitations:[]},gate=null,readGate=null,uuid=0;
  const calls=[],writes=[],doc={getElementById:$,createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element(),{textContent:text}),hidden:false,addEventListener(){}};
  const screen=createSharedGroups({doc,getAccount:()=>({signedIn,sessionToken:async()=> 'fictional'}),getProfile:()=>profile,openDialog:el=>{el.open=true;},startVoice,storage,interpret,every:()=>1,stopEvery(){},uuid:()=>`00000000-0000-4000-8000-${String(++uuid).padStart(12,'0')}`,
    allowUnqualified:()=>true, fetcher:async(url,options)=>{
      const body=options.body?JSON.parse(options.body):{action:'list'};calls.push(body);
      if(body.action==='list'){if(readGate)await readGate();return Response.json(read);}
      if(body.action==='ledger')return Response.json({group:read.groups.find(g=>g.id===body.groupId),expenses:[],settlements:[]});
      if(body.action==='lookup'){if(gate)return gate();return Response.json({person:body.handle==='kabir'?{id:B,handle:'kabir',displayName:'Kabir Das'}:null});}
      writes.push(body);if(failSave)return Response.json({error:'offline'},{status:502});return Response.json({groupId:G});
    }});
  screen.sync();await tick();
  return {$,screen,calls,writes,setRead(value){read=value;},setProfile(value){profile=value;screen.sync();},signOut(){signedIn=false;profile=null;screen.sync();},failSave(value){failSave=value;},lookupGate(fn){gate=fn;},readGate(fn){readGate=fn;},submit:()=>screen&&$('sharedGroupForm').onsubmit(event)};
}
test('manual account lookup requires selection and final review; failed writes reuse the original request',async()=>{
  const f=await fixture();f.screen.openCreate();f.$('sharedGroupName').value='Goa';f.$('sharedGroupName').oninput();
  f.$('sharedUsername').value='@kabir';f.$('lookupSharedUsername').onclick();await tick();
  assert.equal(f.writes.length,0);
  const add=descendants(f.$('sharedLookupResult')).find(el=>el.textContent==='Add to review');assert.ok(add);add.onclick();
  assert.equal(f.$('sharedSelectedPeople').children.length,1);
  f.failSave(true);await f.submit();assert.equal(f.$('sharedGroupDialog').open,true);assert.match(f.$('sharedGroupError').textContent,/offline/);
  f.failSave(false);await f.submit();assert.deepEqual(f.writes[1],f.writes[0]);assert.equal(f.$('sharedGroupDialog').open,false);
  f.screen.dispose();
});
test('voice exact handles prepare one editable account review; no microphone result sends invitations',async()=>{
  const f=await fixture();assert.equal(f.screen.offerVoice('Create group Goa and invite @kabir'),true);await tick();
  assert.equal(f.$('sharedGroupName').value,'Goa');assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.equal(f.writes.length,0);
  f.$('sharedGroupName').value='Goa Trip';f.$('sharedGroupName').oninput();await f.submit();
  assert.equal(f.writes[0].name,'Goa Trip');assert.equal(f.writes[0].invitees[0].id,B);f.screen.dispose();
});
test('unknown spoken handles and mixed expense commands cannot save a partial group',async()=>{
  const f=await fixture();f.screen.offerVoice('Create group Goa and invite @nobody');await tick();await f.submit();
  assert.equal(f.writes.length,0);assert.equal(f.$('sharedGroupDialog').open,true);
  f.$('sharedGroupDialog').close();f.screen.offerVoice('Create group Goa with @kabir and add expense 900');await tick();await f.submit();assert.equal(f.writes.length,0);f.screen.dispose();
});
test('closing or changing account discards late username matches and clears shared data',async()=>{
  const f=await fixture();let finish;f.lookupGate(()=>new Promise(resolve=>{finish=resolve;}));
  f.screen.offerVoice('Create group Goa and invite @kabir');await tick();f.$('sharedGroupDialog').close();
  finish(Response.json({person:{id:B,handle:'kabir',displayName:'Kabir'}}));await tick();assert.equal(f.writes.length,0);assert.equal(f.$('sharedLookupResult').children.length,0);
  f.signOut();assert.equal(f.$('sharedGroupCards').children.length,0);assert.equal(f.$('sharedInvitations').children.length,0);f.screen.dispose();
});
test('only an explicit invitation review confirmation accepts; declined and accepted requests keep the target',async()=>{
  const f=await fixture();f.setRead({groups:[],invitations:[{id:I,groupId:G,groupName:'Goa',version:1,inviterHandle:'kabir',members:[{handle:'kabir',displayName:'Kabir'}]}]});await f.screen.refresh();
  f.screen.offerVoice('Accept invitation for Goa');await tick();assert.equal(f.writes.length,0);await f.submit();
  assert.equal(f.writes[0].action,'respond');assert.equal(f.writes[0].decision,'accept');assert.equal(f.writes[0].inviteId,I);f.screen.dispose();
});
test('editing captured words invalidates the prepared review until Update review',async()=>{
  const f=await fixture();f.screen.offerVoice('Create group Goa and invite @kabir');await tick();
  f.$('sharedVoiceWords').value='Create group Dinner and invite @kabir';f.$('sharedVoiceWords').oninput();await f.submit();assert.equal(f.writes.length,0);
  f.$('sharedVoiceForm').onsubmit(event);await tick();await f.submit();assert.equal(f.writes[0].name,'Dinner');f.screen.dispose();
});

test('shared speech vocabulary keeps per-person alternative arrays for best-of-three hearing',async()=>{
  const f=await fixture();f.setRead({groups:[{id:G,name:'Goa',members:[{profileId:A,handle:'asha',displayName:'Asha Iyer'}],invites:[]}],invitations:[]});await f.screen.refresh();
  assert.deepEqual(f.screen.hearingNames(),[['Asha Iyer','asha']]);f.screen.dispose();
});
test('Good to go cannot race ahead of an unfinished voice username lookup',async()=>{
  const f=await fixture();let finish;f.lookupGate(()=>new Promise(resolve=>{finish=resolve;}));
  f.screen.offerVoice('Create group Goa and invite @kabir');await tick();await f.submit();assert.equal(f.writes.length,0);assert.match(f.$('sharedGroupError').textContent,/lookup to finish/);
  finish(Response.json({person:{id:B,handle:'kabir',displayName:'Kabir'}}));await tick();await f.submit();assert.equal(f.writes[0].invitees.length,1);f.screen.dispose();
});

test('a new manual review cancels an older voice command waiting for the group refresh',async()=>{
  const f=await fixture();
  // A pending visible-page refresh is shared by the voice invitation route.
  f.screen.offerVoice('Invite @kabir');f.screen.openCreate();f.$('sharedGroupName').value='New manual group';
  await tick();assert.equal(f.$('sharedGroupName').value,'New manual group');assert.equal(f.writes.length,0);f.screen.dispose();
});


test('one failed voice lookup preserves every requested username and never saves a partial invitation list',async()=>{
  const f=await fixture();f.screen.offerVoice('Create group Goa and invite @nobody and @kabir');await tick();
  assert.equal(f.$('sharedSelectedPeople').children.length,2,'known and unresolved accounts remain visible');
  f.$('sharedUsername').value='';await f.submit();assert.equal(f.writes.length,0);assert.match(f.$('sharedGroupError').textContent,/every pending username/);
  const remove=descendants(f.$('sharedSelectedPeople')).find(el=>el.textContent==='Remove unresolved @nobody');assert.ok(remove);remove.onclick();
  await f.submit();assert.equal(f.writes[0].invitees.length,1);assert.equal(f.writes[0].invitees[0].handle,'kabir');f.screen.dispose();
});


test('a pending voice username removed by the user is not restored by a late lookup',async()=>{
  const f=await fixture();let finish;f.lookupGate(()=>new Promise(resolve=>{finish=resolve;}));
  f.screen.offerVoice('Create group Goa and invite @kabir');await tick();
  descendants(f.$('sharedSelectedPeople')).find(el=>el.textContent==='Remove unresolved @kabir').onclick();
  finish(Response.json({person:{id:B,handle:'kabir',displayName:'Kabir'}}));await tick();
  assert.equal(f.$('sharedSelectedPeople').children.length,0);await f.submit();assert.deepEqual(f.writes[0].invitees,[]);f.screen.dispose();
});

test('a lost expense acknowledgement survives reopening the ledger and retries the same reviewed batch',async()=>{
  const member=(id,handle)=>({id,profileId:id,handle,displayName:handle});
  const group={id:G,name:'Fixture trip',version:1,members:[member(A,'Asha'),member(B,'Kabir')],invites:[]};
  const writes=[],cache=new Map(),nodes=new Map();
  function byId(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);}
  const doc={getElementById:byId,createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element(),{textContent:text}),addEventListener(){}};
  const storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
  const client={async call(command){
    if(command.action==='ledger')return {group,expenses:[],settlements:[]};
    writes.push(structuredClone(command));
    await tick();
    if(writes.length===1)throw Error('Connection lost after sending.');
    return {groupId:G};
  }};
  const screen=createSharedLedger({doc,getProfile:()=>({id:A}),client,groups:()=>[group],storage,
    openDialog:d=>{d.open=true;},uuid:()=>crypto.randomUUID(),startVoice(){},onSaved(){}});
  const findButton=text=>descendants(byId('sharedLedgerBody')).find(el=>el.tagName==='BUTTON'&&el.textContent===text);
  screen.open(group,'I paid 100 rupees for tea split equally between everyone','expense');
  const confirm=findButton('Good to go');
  await Promise.all([confirm.onclick(),confirm.onclick()]);
  assert.equal(writes.length,1);
  assert.ok(findButton('Retry this save'));
  byId('closeSharedLedger').onclick();
  screen.open(group);await tick();
  assert.equal(findButton('Discard draft'),undefined);
  findButton('Check previous save').onclick();
  await findButton('Retry this save').onclick();
  assert.equal(writes.length,2);
  assert.deepEqual(writes[0],writes[1]);
  assert.equal(cache.size,0);
  assert.equal(byId('sharedLedgerStatus').textContent,'Expenses saved.');
});

test('Add expense on a joined group opens editing immediately and keeps spoken entry in that group',async()=>{
  let captureGroup;
  const f=await fixture(id=>{captureGroup=id;});
  f.setRead({groups:[{id:G,name:'Trip',version:1,members:[{id:A,profileId:A,handle:'asha',displayName:'Asha'}],invites:[]}],invitations:[]});
  await f.screen.refresh();
  const add=descendants(f.$('sharedGroupCards')).find(el=>el.textContent==='Add expense');
  add.onclick();
  assert.equal(f.$('sharedLedgerTitle').textContent,'Add expense · Trip');
  assert.ok(descendants(f.$('sharedLedgerBody')).some(el=>el.tagName==='INPUT'));
  descendants(f.$('sharedLedgerBody')).find(el=>el.textContent==='Speak an expense').onclick();
  assert.equal(captureGroup,G);
  f.screen.reviewRecording(captureGroup,{text:'I paid 100 rupees for tea split equally between everyone'});
  assert.equal(f.$('sharedLedgerTitle').textContent,'Review expenses · Trip');
  assert.equal(f.writes.length,0);
  f.screen.dispose();
});


test('unclear audio and microphone errors reopen the selected shared expense without a write',async()=>{
  const f=await fixture(()=>{});
  f.setRead({groups:[{id:G,name:'Practice',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]}],invitations:[]});
  await f.screen.refresh();
  f.screen.reviewRecording(G,{text:'चाय के लिए सो रुपे'});
  assert.equal(f.$('sharedLedgerTitle').textContent,'Review expenses · Practice');
  assert.ok(descendants(f.$('sharedLedgerBody')).some(el=>el.textContent==='Please provide an amount.'));
  f.screen.reviewRecording(G,{error:'Microphone permission was denied.'});
  assert.equal(f.$('sharedLedgerTitle').textContent,'Add expense · Practice');
  assert.match(f.$('sharedLedgerStatus').textContent,/permission was denied/);
  assert.ok(descendants(f.$('sharedLedgerBody')).some(el=>el.textContent==='Speak an expense'));
  assert.equal(f.writes.length,0);
  f.screen.dispose();
});

test('a spoken receipt checks the current recipient, exact payer and pending amount before confirmation',async()=>{
  const group={id:G,name:'Weekend',version:3,members:[
    {id:A,profileId:G,handle:'asha'}, {id:B,profileId:I,handle:'kabir'}
  ],invites:[]};
  const nodes=new Map(),writes=[];
  function byId(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);}
  const doc={getElementById:byId,createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element(),{textContent:text}),addEventListener(){}};
  const incoming={id:I,fromId:B,toId:A,amount:5000,status:'pending'};
  let reports=[incoming,{id:G,fromId:A,toId:B,amount:100000,status:'pending'}];
  const ledger=createSharedLedger({doc,groups:()=>[group],getProfile:()=>({id:G}),openDialog:d=>{d.open=true;},
    uuid:()=>crypto.randomUUID(),onSaved(){},client:{async call(cmd){
      if(cmd.action==='ledger')return {group,expenses:[],settlements:reports};
      writes.push(cmd);reports=reports.filter(r=>r.id!==cmd.paymentId);return {};
    }}});
  const elements=()=>descendants(byId('sharedLedgerBody'));
  const confirm=()=>elements().find(e=>e.textContent==='Confirm received');
  assert.equal(ledger.route('Asha gave me 1000 rupees.',null,true),true);
  await tick();
  assert.equal(byId('sharedLedgerTitle').textContent,'Review received payment · Weekend');
  assert.ok(elements().some(e=>e.textContent==='Pending from @kabir · ₹50'));
  const payer=elements().find(e=>e.tagName==='SELECT'),amount=elements().find(e=>e.tagName==='INPUT');
  assert.equal(payer.value,'');assert.equal(amount.value,'1000');assert.equal(confirm().hidden,true);
  assert.ok(elements().some(e=>e.textContent.includes('signed in as @asha')));
  payer.value=B;payer.onchange();assert.equal(confirm().hidden,true);
  await confirm().onclick();assert.deepEqual(writes,[]);
  amount.value='50';amount.oninput();assert.equal(confirm().hidden,false);assert.deepEqual(writes,[]);
  const action=confirm();await Promise.all([action.onclick(),action.onclick()]);
  assert.equal(writes.length,1);assert.equal(writes[0].action,'answerPayment');assert.equal(writes[0].paymentId,I);assert.equal(writes[0].decision,'confirm');
  // The group microphone also receives a receipt. A missing incoming report can't become an expense.
  ledger.open(group,'Kabir gave me 50 rupees','expense');await tick();
  assert.equal(byId('sharedLedgerTitle').textContent,'Review received payment · Weekend');
  assert.equal(confirm().hidden,true);
  assert.ok(elements().some(e=>e.textContent.includes('No payments are awaiting')));
});

test('group detail, microphone, typing, expense review and invitations retain the originating group',async()=>{
  let voice,ticket;
  const f=await fixture((id,name)=>voice.open(id,name));
  const group={id:G,name:'Practice',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]};
  const other={...group,id:I,name:'Tennis'};
  f.setRead({groups:[other,group],invitations:[]});await f.screen.refresh();
  const speak=()=>f.$('speakSharedDetail').onclick();
  const type=text=>{f.$('groupVoiceCommand').value=text;f.$('groupVoiceForm').onsubmit(event);};
  voice=createSharedVoiceDialog({doc:{getElementById:f.$},openDialog:d=>{d.open=true;},language:()=>'en',getOwner:()=>A,
    speech:{supported:true,start(lang,t){ticket=t;},finish(){voice.receive(ticket,'I paid 100 rupees for Tennis',null);},stop(){}},
    review:f.screen.reviewRecording,returnToGroup:f.screen.openDetail});
  f.screen.openDetail(G);speak();
  assert.equal(f.$('groupVoiceTitle').textContent,'Practice');
  assert.equal(f.$('sharedDetailDialog').open,true);
  voice.state('listening','Speak now');f.$('stopGroupVoice').onclick();
  assert.equal(f.$('sharedLedgerTitle').textContent,'Review expenses · Practice');
  assert.equal(f.$('sharedVoiceDialog').open,false);
  f.$('closeSharedLedger').onclick();
  f.$('openSharedLedger').onclick();await tick();
  const balanceMic=descendants(f.$('sharedLedgerBody')).find(el=>el.textContent==='Speak an expense or payment');
  balanceMic.onclick();assert.equal(f.$('groupVoiceTitle').textContent,'Practice');
  voice.error('Microphone permission denied');type('Show balances');await tick();
  assert.equal(f.$('sharedLedgerTitle').textContent,'Practice');
  assert.equal(f.calls.filter(c=>c.action==='ledger').at(-1).groupId,G);
  f.$('closeSharedLedger').onclick();speak();
  f.$('typeGroupVoice').onclick();type('Invite @kabir');await tick();
  assert.equal(f.$('sharedGroupTitle').textContent,'Invite people · Practice');
  assert.equal(f.$('sharedTargetRow').hidden,true);
  assert.equal(f.$('sharedTarget').value,G);
  f.$('sharedVoiceWords').value='Invite @kabir to this group';f.$('sharedVoiceForm').onsubmit(event);await tick();
  assert.equal(f.$('sharedTarget').value,G);
  assert.equal(f.$('sharedTargetRow').hidden,true);
  f.$('closeSharedGroup').onclick();
  speak();const stale=ticket;f.$('closeGroupVoice').onclick();
  f.$('closeSharedDetail').onclick();f.screen.openDetail(I);speak();
  assert.equal(voice.receive(stale,'I paid 100',null),true);
  assert.equal(f.$('groupVoiceTitle').textContent,'Tennis');
  assert.equal(f.$('sharedVoiceDialog').open,true);
  voice.receive(ticket,'Asha gave me 1000 rupees.',null);await tick();
  assert.equal(f.$('sharedLedgerTitle').textContent,'Review received payment · Tennis');
  f.$('closeSharedLedger').onclick();f.$('closeSharedDetail').onclick();
  f.screen.offerVoice('I paid 100 rupees for tea');
  assert.equal(f.$('sharedLedgerTitle').textContent,'Choose a shared group');
  assert.equal(f.writes.length,0);
  f.screen.dispose();
});

test('a removed group or an explicit conflicting destination never redirects a scoped recording',async()=>{
  const f=await fixture(()=>{});
  const group={id:G,name:'Trip',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]};
  f.setRead({groups:[group,{...group,id:I,name:'Trip North'}],invitations:[]});await f.screen.refresh();
  f.screen.reviewRecording(G,{text:'In Trip North, I paid 100 for tea'});
  assert.equal(f.$('sharedLedgerTitle').textContent,'Add expense · Trip');
  assert.match(f.$('sharedLedgerStatus').textContent,/open that group/);
  f.$('closeSharedLedger').onclick();
  f.setRead({groups:[{...group,id:I}],invitations:[]});await f.screen.refresh();
  f.screen.reviewRecording(G,{text:'I paid 100 for tea'});
  assert.equal(f.$('sharedLedgerDialog').open,false);
  assert.match(f.$('sharedGroupsStatus').textContent,/check access/);
  assert.equal(f.writes.length,0);f.screen.dispose();
});

test('shared directory and activity use the same joined groups, account balances and confirmation counts',async()=>{
  const f=await fixture(()=>{});
  assert.equal(f.screen.listed,true);
  const group={id:G,name:'Trip',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]};
  f.setRead({groups:[group],invitations:[],positions:{[G]:{net:60000,pending:1}},activity:[{groupId:G,title:'Dinner',amount:90000,kind:'Expense added'}]});
  await f.screen.refresh();
  assert.deepEqual(f.$('groups').children.map(el=>el.textContent),['Trip']);
  assert.deepEqual(descendants(f.$('sharedOverview')).filter(el=>el.tagName==='DD').map(el=>el.textContent),['₹600','₹0','1']);
  assert.match(f.$('sharedActivity').children[0].textContent,/Dinner · ₹900 · Trip/);
  f.$('sharedActivity').children[0].onclick();await tick();
  assert.equal(f.calls.at(-1).groupId,G);assert.equal(f.writes.length,0);
  f.signOut();assert.equal(f.screen.listed,false);assert.equal(f.$('sharedOverview').hidden,true);assert.equal(f.$('groups').children.length,0);
  assert.doesNotMatch(f.$('sharedActivity').children[0].textContent,/Dinner/);
  f.screen.dispose();
});

test('Hindi group with two named friends retains both bills and needs two exact accounts before creation',async()=>{
  const cache=new Map();
  const f=await fixture(()=>{}, {getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)});
  const words='मुझे अपने दो दोस्तों इस ग्रुप बनाना है शौरया और पियूश ग्रुप का नाम रहेगा गोआ और उसमें अभी के लिए शौरया ने 500 रुपए का खाना खाया है दिन में शौरया और पियूश ने खाया है और मैंने सिर्फ 100 रुपए खड़चे है टैक्सी में जो हम तीनों में बटेंगे';
  assert.equal(f.screen.offerVoice(words),true);await tick();
  assert.equal(f.$('sharedGroupName').value,'गोआ');
  assert.match(f.$('sharedExpenseNotes').children[0].textContent,/₹500.*Choose who paid/u);
  assert.match(f.$('sharedExpenseNotes').children[1].textContent,/₹100.*Paid by you/u);
  for(const [name,id,handle] of [['शौरया',B,'first_test'],['पियूश',I,'second_test']]){
    await f.submit();assert.equal(f.writes.length,0);
    f.lookupGate(()=>Response.json({person:{id,handle}}));
    f.$('sharedUsername').value=handle;f.$('lookupSharedUsername').onclick();await tick();
    descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @'+handle+' to '+name).onclick();
  }
  await f.submit();
  assert.deepEqual(f.writes.map(w=>w.action),['create']);
  assert.equal(f.writes[0].invitees.length,2);
  const rows=JSON.parse(cache.get('voicesplit:shared-review:'+A+':'+G)).rows;
  assert.deepEqual(rows.map(r=>[r.amountText,r.description,r.payer,r.participants]),[
    ['500','खाना','',[B,I]],['100','टैक्सी',A,[A,B,I]]
  ]);
  f.screen.dispose();
});

test('mixed trip narration opens a new group instead of an existing group chooser, with zero writes',async()=>{
  const f=await fixture(()=>{});
  f.setRead({groups:[{id:G,name:'scaler',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]}],invitations:[]});
  await f.screen.refresh();
  const text='Mei ek bangalore trip pe ja rha hu group ka naam hoga scaler and मैं प्यूश, हेमंग ,शौर्य और प्रियांज, अम तीनों कैब करके हजार रुपे में आते हैं, हमारा स्प्लिट एक़ुअल है।';
  f.screen.offerVoice(text);await tick();
  assert.equal(f.$('sharedGroupDialog').open,true);
  assert.equal(f.$('sharedGroupName').value,'scaler');
  assert.equal(f.$('sharedLedgerDialog').open,false);
  assert.match(f.$('confirmSharedGroup').textContent,/Choose account for/);
  assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/4 friends.*3 people.*₹1000/);
  await f.submit();assert.equal(f.writes.length,0);
  f.screen.dispose();
});

test('adding a new spoken person retains the expense and opens a scoped invitation without writes',async()=>{
  const cache=new Map();
  const f=await fixture(()=>{}, {getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)});
  const group={id:G,name:'Practice',version:1,members:[{id:A,profileId:A,handle:'asha',displayName:'Asha'},{id:B,profileId:B,handle:'kabir',displayName:'Kabir'}],invites:[]};
  f.setRead({groups:[group],invitations:[]});await f.screen.refresh();
  f.screen.offerVoice('Shaurya paid 100 rupees for cab split equally between everyone',G);await tick();
  const invite=descendants(f.$('sharedLedgerBody')).find(n=>n.textContent==='Invite Shaurya to this group');
  assert.ok(invite);invite.onclick();
  assert.equal(f.$('sharedGroupDialog').open,true);
  assert.equal(f.$('sharedTarget').value,G);
  assert.match(f.$('sharedReviewStatus').textContent,/Shaurya/);
  assert.match(f.$('confirmSharedGroup').textContent,/Choose account for/);
  assert.ok(cache.get('voicesplit:shared-review:'+A+':'+G));
  await f.submit();assert.deepEqual(f.writes,[]);
  f.screen.dispose();
});

test('the Pondicherry narration opens creation and retains the expense while asking about name boundaries',async()=>{
 const f=await fixture(()=>{});
 f.setRead({groups:[{id:G,name:'Existing trip',version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]}],invitations:[]});
 await f.screen.refresh();
 f.screen.offerVoice('ek group pondicherry naam ka jisme meine 1000 rupay khrcha kia and ye hemang priyansh shivam and piyush m divide hoga equally');
 await tick();
 assert.equal(f.$('sharedGroupDialog').open,true);
 assert.equal(f.$('sharedGroupName').value,'pondicherry');
 assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/₹1000/);
 assert.match(f.$('sharedGroupError').textContent,/Separate each/);
 assert.equal(f.$('sharedLedgerDialog').open,false);
 await f.submit();assert.deepEqual(f.writes,[]);
 f.screen.dispose();
});

test('unclear group narration asks about new-group intent before any invitation or financial write',async()=>{
 const f=await fixture(()=>{});f.setRead({groups:[{id:G,name:'Existing trip',version:1,members:[{id:I,profileId:A,handle:'asha'}],invites:[]}],invitations:[]});await f.screen.refresh();
 const words='मैं एक ड्रिप पर जा रहा हूँ जो क्रुप को नाम होगा केरल उस क्रुप में लोग होंगे कबीर और मैं और मैंने हजारों पर खर्चे हैं कैब राइड के लिए जो समय स्प्लिट होगा';
 assert.equal(f.screen.offerVoice(words),true);await tick();await tick();assert.equal(f.$('sharedGroupDialog').open,true);assert.equal(f.$('sharedLedgerDialog').open,false);assert.equal(f.$('confirmSharedIntent').hidden,false);assert.match(f.$('sharedGroupError').textContent,/new group/);
 await f.submit();assert.equal(f.writes.length,0);assert.match(f.$('sharedGroupError').textContent,/Confirm whether/);
 f.$('confirmSharedIntent').onclick();assert.equal(f.$('confirmSharedIntent').hidden,true);assert.equal(f.writes.length,0);f.screen.dispose();
});

test('English group-plus-expense edits replace the group review and preserve its unsaved bill',async()=>{
 const cache=new Map(),f=await fixture(()=>{}, {getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)});
 f.screen.offerVoice('Create a group named Ooty and create a shared expense between Asha, Kabir. Asha has made an expense of 1200 rupees on train tickets.');await tick();
 assert.equal(f.$('sharedGroupName').value,'Ooty');assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/train tickets.*₹1200.*Paid by Asha/);assert.equal(f.writes.length,0);
 f.$('sharedVoiceWords').value='Create a group named Mysore and create a shared expense between me, Kabir. I have made an expense of 1400 rupees on hotel.';f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();
 assert.equal(f.$('sharedGroupName').value,'Mysore');assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/hotel.*₹1400.*Paid by you/);assert.doesNotMatch(f.$('sharedReviewStatus').textContent,/Asha/);
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @kabir to Kabir').onclick();await f.submit();
 assert.equal(f.writes[0].name,'Mysore');assert.equal(f.writes[0].invitees.length,1);const row=JSON.parse(cache.get('voicesplit:shared-review:'+A+':'+G)).rows[0];assert.equal(row.amountText,'1400');assert.equal(row.payer,A);assert.equal(row.mustReview,true);f.screen.dispose();
});
test('explicitly linking a spoken name to the creator records self without inviting them',async()=>{
 const cache=new Map(),f=await fixture(()=>{}, {getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)});
 f.screen.offerVoice('Create a group named Ooty and create a shared expense between Asha, Kabir. Asha has made an expense of 1200 rupees on train tickets.');await tick();
 for(const [name,id,handle] of [['Asha',A,'asha'],['Kabir',B,'kabir']]){f.lookupGate(()=>Response.json({person:{id,handle}}));f.$('sharedUsername').value=handle;f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @'+handle+' to '+name).onclick();}
 await f.submit();assert.deepEqual(f.writes[0].invitees.map(p=>p.id),[B]);const row=JSON.parse(cache.get('voicesplit:shared-review:'+A+':'+G)).rows[0];assert.equal(row.payer,A);assert.deepEqual(row.participants,[A,B]);f.screen.dispose();
});

test('a complex Home group story reaches interpretation before choosing an existing group and never writes automatically',async()=>{
 const text='We are visiting Munnar with Kabir. The trip group will be Hills. I paid 700 for hotel, split equally between me and Kabir.';
 const value={kind:'create_group',groupName:'Hills',memberNames:['Kabir'],speakerText:null,expenses:[{sourceText:text,amountText:'700',description:'hotel',payerText:'me',participantTexts:['me','Kabir'],splitMethod:'equal',shares:null,dateText:null}]};
 let seen;const f=await fixture(()=>{},undefined,async context=>{seen=context;return {result:value};});f.screen.offerVoice(text);await tick();await tick();
 assert.equal(seen.mode,'shared_personal');assert.equal(f.$('sharedGroupDialog').open,true);assert.equal(f.$('sharedGroupName').value,'Hills');assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/₹700.*Paid by you/);assert.equal(f.writes.length,0);f.screen.dispose();
});
test('a late shared interpretation cannot overwrite a manual group name or restore a closed review',async()=>{
 let done;const f=await fixture(()=>{},undefined,()=>new Promise(resolve=>{done=resolve;}));
 f.screen.offerVoice('Create group Hills with Kabir and add a hotel expense 700');await tick();
 f.$('sharedGroupName').value='My edited group';f.$('sharedGroupName').oninput();f.$('sharedGroupDialog').close();done({result:{kind:'unknown',groupName:null,memberNames:[],speakerText:null,expenses:[]}});await tick();assert.equal(f.$('sharedGroupDialog').open,false);assert.equal(f.writes.length,0);f.screen.dispose();
});


test('named group between people keeps both transaction clauses and asks about an unstated purpose',async()=>{
 const first='Create a new group called Konkan between me, Nisha and Arjun. And I have done a transaction of 1000 rupees for the cab to be split between me and Nisha.',second='Rest Nisha has done a transaction of 500, split between Nisha and Arjun.',text=first+' '+second;
 const value={kind:'create_group',groupName:'Konkan',memberNames:['me','Nisha','Arjun'],speakerText:null,expenses:[{sourceText:first,amountText:'1000',description:'cab',payerText:'me',participantTexts:['me','Nisha'],splitMethod:'equal',shares:null,dateText:null},{sourceText:second,amountText:'500',description:null,payerText:'Nisha',participantTexts:['Nisha','Arjun'],splitMethod:'equal',shares:null,dateText:null}]};
 const f=await fixture(()=>{},undefined,async()=>({result:value}));f.screen.offerVoice(text);await tick();await tick();assert.equal(f.$('sharedGroupName').value,'Konkan');const notes=f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' ');assert.match(notes,/₹1000.*Paid by you.*₹500.*Paid by Nisha/);assert.equal(f.writes.length,0);f.screen.dispose();
});


for(const action of ['confirm','signOut','dispose'])test('pending group understanding is cancelled on '+action,async()=>{
 let signal,reply;const f=await fixture(()=>{},undefined,(_,provided)=>{signal=provided;return new Promise(resolve=>{reply=resolve;});});f.screen.offerVoice('Create a group called Solo');await tick();assert.ok(signal);
 if(action==='confirm')await f.submit();else if(action==='signOut')f.signOut();else f.screen.dispose();assert.equal(signal.aborted,true);
 reply({result:{kind:'unknown',groupName:null,memberNames:[],speakerText:null,expenses:[]}});await tick();assert.equal(f.$('sharedGroupDialog').open,false);assert.equal(f.writes.length,action==='confirm'?1:0);if(action!=='dispose')f.screen.dispose();
});


test('known spoken handle is checked and prefilled after AI rejection, then an unfamiliar exact account only needs confirmation',async()=>{
 const f=await fixture(()=>{},undefined,async()=>{throw Object.assign(Error('Unverified financial fields'),{status:422});});f.setRead({groups:[{id:G,name:'Earlier trip',version:1,members:[{id:I,profileId:B,handle:'kabir',displayName:'Kabir Das'}],invites:[]}],invitations:[]});await f.screen.refresh();
 f.lookupGate(()=>Response.json({person:f.calls.at(-1).handle==='kabir'?{id:B,handle:'kabir',displayName:'Kabir Das'}:{id:I,handle:'nisha',displayName:'Nisha'}}));
 f.screen.offerVoice("Create a group named Bay between me, kabir and Nisha and I've added an expense named cab for 1000s");await tick();await tick();
 assert.deepEqual(f.calls.filter(c=>c.action==='lookup').map(c=>c.handle),['kabir','nisha']);assert.match(f.$('sharedSelectedPeople').children.map(n=>n.children.map(c=>c.textContent).join(' ')).join(' '),/kabir.*@kabir/);
 assert.match(f.$('sharedLookupStatus').textContent,/Is @nisha the right account for Nisha/);assert.equal(f.$('sharedUsername').value,'@nisha');assert.equal(f.writes.length,0);
 descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @nisha to Nisha').onclick();assert.equal(f.$('sharedSelectedPeople').children.length,2);assert.equal(f.writes.length,0);assert.equal(f.$('sharedUsername').value,'');f.screen.dispose();
});

test('automatic spoken lookup failures, changed words and closed dialogs never link a stale account',async()=>{
 const f=await fixture(()=>{});let reply;f.lookupGate(()=>new Promise(resolve=>{reply=resolve;}));f.screen.offerVoice('Create a group named Bay with Nisha');await tick();assert.equal(f.calls.filter(c=>c.action==='lookup').length,1);
 f.$('sharedVoiceWords').value='Create a group named Bay with Farah';f.$('sharedVoiceWords').oninput();reply(Response.json({person:{id:B,handle:'nisha'}}));await tick();assert.equal(f.$('sharedSelectedPeople').children.length,0);assert.equal(f.writes.length,0);
 f.$('sharedGroupDialog').close();f.screen.dispose();
 const g=await fixture(()=>{});g.screen.offerVoice('Create a group named Bay with Nisha');await tick();assert.match(g.$('sharedLookupStatus').textContent,/Could not verify @nisha/);assert.equal(g.$('sharedUsername').value,'@nisha');assert.equal(g.writes.length,0);g.screen.dispose();
});

test('an explicit handle later in the member list never gets assigned to the earlier spoken name',async()=>{
 const f=await fixture(()=>{});f.screen.offerVoice('Create a group named Bay with Nisha and @kabir');await tick();await tick();const labels=f.$('sharedSelectedPeople').children.flatMap(n=>n.children.map(c=>c.textContent)).join(' ');assert.match(labels,/@kabir.*@kabir/);assert.doesNotMatch(labels,/Nisha.*@kabir/);assert.match(f.$('sharedLookupStatus').textContent,/Nisha|nisha/);assert.equal(f.writes.length,0);f.screen.dispose();
});


test('duplicate spoken labels and ambiguous known names never silently choose one account',async()=>{
 let models=0;const f=await fixture(()=>{},undefined,async()=>{models++;return {result:{kind:'unknown'}};});f.screen.offerVoice('Create a group named Bay with kabir and kabir');await tick();assert.match(f.$('sharedGroupError').textContent,/name was repeated/);assert.equal(models,0);assert.equal(f.calls.filter(c=>c.action==='lookup').length,0);await f.submit();assert.equal(f.writes.length,0);f.screen.dispose();
 const g=await fixture(()=>{});g.setRead({groups:[{id:G,name:'Earlier',members:[{profileId:B,handle:'kabir',displayName:'Kabir Das'},{profileId:I,handle:'other_kabir',displayName:'Kabir Das'}],invites:[]}],invitations:[]});await g.screen.refresh();g.screen.offerVoice('Create a group named Bay with Kabir Das');await tick();assert.match(g.$('sharedLookupStatus').textContent,/Which account/);assert.equal(g.calls.filter(c=>c.action==='lookup').length,0);
 descendants(g.$('sharedLookupResult')).find(n=>n.textContent==='Use @kabir for Kabir Das').onclick();await tick();assert.equal(g.$('sharedSelectedPeople').children.length,1);assert.equal(g.writes.length,0);g.screen.dispose();
});

test('known handle revalidation refuses a different profile and unfamiliar suggestions remain rejectable',async()=>{
 const f=await fixture(()=>{});f.setRead({groups:[{id:G,name:'Earlier',members:[{profileId:B,handle:'kabir'}],invites:[]}],invitations:[]});await f.screen.refresh();f.lookupGate(()=>Response.json({person:{id:I,handle:'kabir'}}));f.screen.offerVoice('Create a group named Bay with kabir');await tick();assert.equal(f.$('sharedSelectedPeople').children.length,0);assert.match(f.$('sharedLookupStatus').textContent,/Could not verify/);f.screen.dispose();
 const g=await fixture(()=>{});g.lookupGate(()=>Response.json({person:{id:I,handle:'nisha'}}));g.screen.offerVoice('Create a group named Bay with Nisha');await tick();descendants(g.$('sharedLookupResult')).find(n=>n.textContent==='Use a different username').onclick();assert.equal(g.$('sharedUsername').value,'');assert.equal(g.$('sharedLookupResult').children.length,0);assert.match(g.$('sharedLookupStatus').textContent,/exact @username for Nisha/);assert.equal(g.writes.length,0);g.screen.dispose();
});

test('model augmentation reuses a verified explicit lookup without another directory request',async()=>{
 const text='Create a group named Bay with me and @kabir. I paid 300 for tea split equally between me and @kabir.';
 const value={kind:'create_group',groupName:'Bay',memberNames:['me','@kabir'],speakerText:null,expenses:[{sourceText:text,amountText:'300',description:'tea',payerText:'me',participantTexts:['me','@kabir'],splitMethod:'equal',shares:null,dateText:null}]};
 const f=await fixture(()=>{},undefined,async()=>({result:value}));f.screen.offerVoice(text);await tick();await tick();await tick();assert.equal(f.calls.filter(c=>c.action==='lookup').length,1);assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.equal(f.writes.length,0);f.screen.dispose();
});


test('a model cannot add a purpose word as an extra member to an explicitly parsed group',async()=>{
 const text='Create a group named Bay with me and kabir. I paid 300 for cab split equally between me and kabir.';
 const value={kind:'create_group',groupName:'Bay',memberNames:['me','kabir','cab'],speakerText:null,expenses:[{sourceText:text,amountText:'300',description:'cab',payerText:'me',participantTexts:['me','kabir'],splitMethod:'equal',shares:null,dateText:null}]};
 const f=await fixture(()=>{},undefined,async()=>({result:value}));f.screen.offerVoice(text);await tick();await tick();assert.deepEqual(f.calls.filter(c=>c.action==='lookup').map(c=>c.handle),['kabir']);assert.doesNotMatch(f.$('sharedReviewStatus').textContent,/cab/);assert.equal(f.writes.length,0);f.screen.dispose();
});


test('an unresolved spoken account has an actionable next step, then approval enables one group save with retry',async()=>{
 const f=await fixture();f.screen.offerVoice('Create a group named Hills with Kabir');await tick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Choose account for Kabir');
 assert.equal(f.$('confirmSharedGroup').disabled,false);
 assert.match(f.$('sharedConfirmHint').textContent,/exact.*username.*Kabir/i);
 await f.submit();assert.equal(f.writes.length,0);assert.match(f.$('sharedGroupError').textContent,/exact.*username.*Kabir/i);assert.equal(f.$('sharedUsername').focused,true);
 descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @kabir to Kabir').onclick();await tick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');assert.equal(f.$('confirmSharedGroup').disabled,false);
 assert.equal(f.$('sharedConfirmHint').textContent,'');
 f.failSave(true);await f.submit();assert.equal(f.writes.length,1);assert.match(f.$('sharedGroupError').textContent,/offline/);
 assert.equal(f.$('confirmSharedGroup').disabled,false);
 f.failSave(false);await Promise.all([f.submit(),f.submit()]);assert.equal(f.writes.length,2);assert.deepEqual(f.writes[0],f.writes[1]);assert.equal(f.$('sharedGroupDialog').open,false);f.screen.dispose();
});


test('changed words lead to Update review and never keep an obsolete approval ready',async()=>{
 const f=await fixture();f.screen.offerVoice('Create a group named Hills with Kabir');await tick();
 descendants(f.$('sharedLookupResult')).find(e=>e.textContent==='Link @kabir to Kabir').onclick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');
 f.$('sharedVoiceWords').value='Create a group named Hills with Nisha';f.$('sharedVoiceWords').oninput();
 assert.equal(f.$('confirmSharedGroup').textContent,'Update review');await f.submit();
 assert.equal(f.writes.length,0);assert.equal(f.$('sharedVoiceDetails').open,true);assert.equal(f.$('sharedVoiceWords').focused,true);f.screen.dispose();
});


test('a parsed group name refreshes readiness after the initially empty form is filled',async()=>{
 const f=await fixture();f.screen.offerVoice('Create group Hills');await tick();
 assert.equal(f.$('sharedGroupName').value,'Hills');assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');
 assert.equal(f.writes.length,0);await f.submit();assert.equal(f.writes[0].name,'Hills');f.screen.dispose();
});


test('group understanding hides the fallback form and explicit manual continuation freezes its retained fields',async()=>{
 let reply;const f=await fixture(()=>{},undefined,()=>new Promise(resolve=>{reply=resolve;}));
 f.screen.offerVoice('Create a group named Bay with Nisha');await tick();
 assert.equal(f.$('sharedGroupPending').hidden,false);assert.equal(f.$('sharedGroupForm').hidden,true);assert.equal(f.$('sharedVoiceDetails').hidden,true);
 f.$('continueSharedGroup').onclick();assert.equal(f.$('sharedGroupPending').hidden,true);assert.equal(f.$('sharedGroupForm').hidden,false);assert.equal(f.$('sharedGroupName').value,'Bay');
 f.$('sharedGroupName').value='Manual Bay';f.$('sharedGroupName').oninput();reply({result:{kind:'unknown'}});await tick();
 assert.equal(f.$('sharedGroupName').value,'Manual Bay');assert.equal(f.writes.length,0);f.screen.dispose();
});


test('hide and restore are explicit actor-scoped reviews; owner deletion needs the typed group name',async()=>{
 const f=await fixture();const group={id:G,name:'Quiet trip',ownerId:A,version:2,members:[{id:A,profileId:A,handle:'asha'}],invites:[]};
 f.setRead({groupManagement:true,groups:[group],hiddenGroups:[],invitations:[]});await f.screen.refresh();f.screen.openDetail(G);
 assert.equal(f.$('sharedManageActions').hidden,false);assert.equal(f.$('deleteSharedGroup').hidden,false);
 f.$('hideSharedGroup').onclick();assert.equal(f.writes.length,0);await f.submit();
 assert.equal(f.writes[0].action,'hideGroup');assert.equal(f.writes[0].hidden,true);
 f.setRead({groupManagement:true,groups:[],hiddenGroups:[group],invitations:[]});await f.screen.refresh();assert.equal(f.$('hiddenSharedGroups').hidden,false);
 descendants(f.$('hiddenSharedGroupCards')).find(e=>e.textContent==='Restore Quiet trip').onclick();await f.submit();assert.equal(f.writes[1].hidden,false);
 f.setRead({groupManagement:true,groups:[group],invitations:[]});await f.screen.refresh();f.screen.openDetail(G);f.$('deleteSharedGroup').onclick();
 await f.submit();assert.equal(f.writes.length,2);assert.match(f.$('sharedConfirmHint').textContent,/exact group name/);
 f.$('sharedDeleteName').value='Quiet trip';f.$('sharedDeleteName').oninput();assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');
 await f.submit();assert.equal(f.writes[2].action,'deleteGroup');f.screen.dispose();
});


test('nonowners can hide but cannot open deletion, and group controls wait for server capability',async()=>{
 const f=await fixture();const group={id:G,name:'Joined trip',ownerId:B,version:1,members:[{id:A,profileId:A,handle:'asha'}],invites:[]};
 f.setRead({groups:[group],invitations:[]});await f.screen.refresh();f.screen.openDetail(G);assert.equal(f.$('sharedManageActions').hidden,true);
 f.setRead({groupManagement:true,groups:[group],invitations:[]});await f.screen.refresh();assert.equal(f.$('sharedManageActions').hidden,false);assert.equal(f.$('deleteSharedGroup').hidden,true);
 f.$('deleteSharedGroup').onclick();assert.equal(f.$('sharedGroupDialog').open,false);assert.equal(f.writes.length,0);f.screen.dispose();
});

test('rejected interpretation keeps a damaged new-group story populated and only asks for unresolved facts',async()=>{
 const f=await fixture(()=>{},undefined,async()=>{throw Object.assign(Error('AI fields could not be verified (V8).'),{status:422});});
 const text='creator group name Ratio picnic usmen Kabir add hoga and humne 100 rupaye pay kare hain cab ke liye aur woh unequally split hoga 70 to 30 ratio mein mere 70 Kabir ke 30';
 f.screen.offerVoice(text);await tick();await tick();
 assert.equal(f.$('sharedGroupDialog').open,true);assert.equal(f.$('sharedGroupName').value,'Ratio picnic');
 const notes=f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' ');assert.match(notes,/₹100/);assert.match(notes,/70.*30/);assert.match(notes,/Choose who paid/);
 assert.equal(f.$('confirmSharedIntent').hidden,false);assert.equal(f.writes.length,0);f.screen.dispose();
});
test('manual creation after Home interpretation failure retains the bill even without a spoken group name',async()=>{
 const f=await fixture(()=>{},undefined,async()=>{throw Object.assign(Error('Unavailable'),{status:503});});
 f.screen.offerVoice('I paid 237 for parking');await tick();await tick();
 descendants(f.$('sharedLedgerBody')).find(n=>n.textContent==='Create a new group').onclick();await tick();
 assert.equal(f.$('sharedGroupDialog').open,true);assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/parking.*₹237.*Paid by you/);
 f.$('sharedGroupName').value='Manual outing';f.$('sharedGroupName').oninput();
 f.$('sharedVoiceWords').value='I paid 239 for parking';f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();
 assert.equal(f.$('sharedGroupName').value,'Manual outing');assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/₹239/);assert.equal(f.writes.length,0);f.screen.dispose();
});
test('updating an unrelated expense detail keeps the edited group name and already linked account',async()=>{
 const f=await fixture(()=>{});
 const words='Create group name Ratio picnic. Add Kabir and we paid 100 rupees for cab, split in ratio 70 to 30 between me and Kabir.';
 f.screen.offerVoice(words);await tick();
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.textContent==='Link @kabir to Kabir').onclick();
 f.$('sharedGroupName').value='Our outing';f.$('sharedGroupName').oninput();
 f.$('sharedVoiceWords').value=words.replace('100','150');f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();
 assert.equal(f.$('sharedGroupName').value,'Our outing');assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/₹150/);assert.equal(f.writes.length,0);f.screen.dispose();
});
for(const words of [
 'Create group name Ratio picnic. Add Kabir and we paid 100 rupees for cab, split in ratio 70 to 30 between me and Kabir.',
 'Naya group ka naam Ratio picnic usmen Kabir add hoga and humne 100 rupaye pay kare hain cab ke liye aur woh unequally split hoga 70 to 30 ratio mein mere 70 Kabir ke 30',
 'नया ग्रुप का नाम अनुपात यात्रा उसमें कबीर ऐड होगा और हमने १०० रुपए खर्च किए कैब के लिए और वो असमान बंटेगा ७०:३० अनुपात में मेरे ७० कबीर के ३०'
])test('a rejected model leaves a ratio bill needing only a payer after explicit account/group confirmation · '+words.slice(0,20),async()=>{
 const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 const f=await fixture(()=>{},storage,async()=>{throw Object.assign(Error('Unverified evidence (V8)'),{status:422});});
 f.screen.offerVoice(words);await tick();await tick();
 if(!f.$('confirmSharedIntent').hidden)f.$('confirmSharedIntent').onclick();
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();
 descendants(f.$('sharedLookupResult')).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('Link @kabir to ')).onclick();
 await f.submit();assert.deepEqual(f.writes.map(w=>w.action),['create']);
 const row=JSON.parse(cache.get('voicesplit:shared-review:'+A+':'+G)).rows[0];
 assert.equal(row.amountText,'100');assert.equal(row.payer,'');assert.equal(row.mustReview,false);
 assert.deepEqual(row.participants,[A,B]);assert.deepEqual(row.split,{method:'shares',entries:[{memberId:A,weight:70},{memberId:B,weight:30}]});
 f.screen.dispose();
});
test('group creation opens the retained expense even when the native close event has not fired yet',async()=>{
 const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 const f=await fixture(()=>{},storage);f.screen.offerVoice('Create group name Outing. Add Kabir and we paid 100 for cab split in ratio 70 to 30 between me and Kabir.');await tick();
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.textContent==='Link @kabir to Kabir').onclick();
 const group={id:G,name:'Outing',version:2,members:[{id:A,profileId:A,handle:'asha'}],guests:[{id:I,profileId:B,handle:'kabir',pending:true}],invites:[{profileId:B,handle:'kabir'}]};f.setRead({groups:[group],invitations:[]});
 // HTMLDialogElement.close queues its close event; the next read may finish first.
 f.$('sharedGroupDialog').close=()=>{f.$('sharedGroupDialog').open=false;};
 await f.submit();assert.equal(f.$('sharedLedgerDialog').open,true);assert.deepEqual(f.writes.map(w=>w.action),['create']);f.screen.dispose();
});
test('an obsolete close event cannot clear a newly opened group review',async()=>{
 const f=await fixture();f.screen.openCreate();f.$('sharedGroupName').value='Fresh manual group';
 for(const fn of f.$('sharedGroupDialog').events.close||[])fn();
 await f.submit();assert.equal(f.writes[0].name,'Fresh manual group');f.screen.dispose();
});
test('model augmentation cannot turn collective payment wording into the signed-in payer',async()=>{
 const text='Create group name Outing. Add Kabir and we paid 100 rupees for cab, split in ratio 70 to 30 between me and Kabir.';
 const result={kind:'create_group',groupName:'Outing',memberNames:['Kabir'],speakerText:null,expenses:[{sourceText:text,amountText:'100',description:'cab',payerText:'me',participantTexts:['me','Kabir'],splitMethod:'shares',shares:[{nameText:'me',kind:'shares',valueText:'70'},{nameText:'Kabir',kind:'shares',valueText:'30'}],dateText:null}]};
 const f=await fixture(()=>{},undefined,async()=>({result}));f.screen.offerVoice(text);await tick();await tick();
 const notes=f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' ');assert.match(notes,/Choose who paid/);assert.doesNotMatch(notes,/Paid by you/);assert.equal(f.writes.length,0);f.screen.dispose();
});
test('a delayed word update cannot overwrite newer edits while refreshing the directory',async()=>{
 const f=await fixture(()=>{}),text='नया ग्रुप का नाम यात्रा उसमें कबीर ऐड होगा और हमने 100 रुपए खर्च किए कैब के लिए';
 f.screen.offerVoice(text);await tick();
 let release;f.readGate(()=>new Promise(resolve=>{release=resolve;}));
 f.$('sharedVoiceWords').value=text.replace('100','150');f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();assert.ok(release);
 f.$('sharedVoiceWords').value=text.replace('100','175');f.$('sharedVoiceWords').oninput();release();await tick();await tick();
 assert.match(f.$('sharedVoiceWords').value,/175/);assert.equal(f.writes.length,0);f.screen.dispose();
});

for(const words of [
 'Make a group named Harbour where me and Kabir split 240 rupees in a 60-40 ratio, for which I made the full payment of 240 for ferry.',
 'Meke a group named Harbour jisamen maine aur Kabir ne 60-40 ke ratio mein 240 rupaye kare hain jiska main payment maine kiya tha 240 for ferry',
 'नया ग्रुप का नाम सफर है जिसमें मैं और कबीर ने ६०-४० के अनुपात में २४० रुपये खर्च किए हैं जिसका पूरा भुगतान मैंने किया था २४० फेरी के लिए।'
])test('editing after manual recovery rebuilds relative group facts and keeps linked people · '+words.slice(0,24),async()=>{
 const cache=new Map(),storage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 const f=await fixture(()=>{},storage,async()=>{throw Object.assign(Error('Unverified fields'),{status:422});});
 f.screen.offerVoice('I paid 240 for ferry');await tick();await tick();
 descendants(f.$('sharedLedgerBody')).find(n=>n.textContent==='Create a new group').onclick();await tick();
 f.$('sharedVoiceWords').value=words;f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();await tick();
 assert.equal(f.$('sharedGroupName').value,words.startsWith('नया')?'सफर':'Harbour');
 const note=()=>f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' ');
 assert.match(note(),/₹240.*Paid by you/);assert.match(note(),/60 parts.*40 parts/);assert.equal(f.writes.length,0);
 if(!f.$('confirmSharedIntent').hidden)f.$('confirmSharedIntent').onclick();
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('Link @kabir to ')).onclick();
 f.$('sharedGroupName').value='Our edited outing';f.$('sharedGroupName').oninput();
 f.$('sharedVoiceWords').value=words.replace('60-40','55-45').replace('६०-४०','५५-४५');f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();await tick();
 assert.equal(f.$('sharedGroupName').value,'Our edited outing');assert.match(note(),/55 parts.*45 parts/);assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.equal(f.writes.length,0);
 if(!f.$('confirmSharedIntent').hidden)f.$('confirmSharedIntent').onclick();
 await f.submit();assert.deepEqual(f.writes.map(w=>w.action),['create']);
 const row=JSON.parse(cache.get('voicesplit:shared-review:'+A+':'+G)).rows[0];assert.equal(row.amountText,'240');assert.equal(row.payer,A);assert.equal(row.mustReview,undefined);assert.deepEqual(row.participants,[A,B]);assert.deepEqual(row.split,{method:'shares',entries:[{memberId:A,weight:55},{memberId:B,weight:45}]});f.screen.dispose();
});

test('successful interpretation after a word update preserves the already edited group name and linked account',async()=>{
 const words='Create a group named Harbour with Kabir';let calls=0;
 const f=await fixture(()=>{},undefined,async()=>{if(++calls===1)throw Object.assign(Error('Unverified'),{status:422});return {result:{kind:'create_group',groupName:'Harbour',memberNames:['Kabir'],speakerText:null,expenses:[]}};});
 f.screen.offerVoice(words);await tick();await tick();
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.textContent==='Link @kabir to Kabir').onclick();
 f.$('sharedGroupName').value='Our chosen name';f.$('sharedGroupName').oninput();
 f.$('sharedVoiceWords').value=words;f.$('sharedVoiceForm').onsubmit(event);await tick();await tick();await tick();
 assert.equal(calls,2);assert.equal(f.$('sharedGroupName').value,'Our chosen name');assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.equal(f.writes.length,0);f.screen.dispose();
});

test('the split instruction never becomes an invitation target and known account links survive updating it',async()=>{
 const f=await fixture(()=>{},undefined,async()=>{throw Object.assign(Error('Unverified fields'),{status:422});});
 const words='Create a group named Harbour with kabir and me and I want to make a split of 240 for ferry done by me split is to be done into ratio of 60 to 40 60 me 40 kabir';
 f.screen.offerVoice(words);await tick();await tick();assert.equal(f.$('sharedGroupName').value,'Harbour');
 assert.doesNotMatch(f.$('confirmSharedGroup').textContent,/I want/);assert.doesNotMatch(f.$('sharedLookupStatus').textContent,/I want/);
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('Link @kabir to ')).onclick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');
 f.$('sharedVoiceWords').value=words.replace('240','300');f.$('sharedVoiceWords').oninput();f.$('sharedVoiceForm').onsubmit(event);await tick();await tick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');assert.equal(f.$('sharedSelectedPeople').children.length,1);assert.match(f.$('sharedExpenseNotes').children.map(n=>n.textContent).join(' '),/₹300.*Paid by you/);assert.equal(f.writes.length,0);f.screen.dispose();
});

test('create a new named group then add people keeps the name, resolves the account and creates no expense',async()=>{
 const f=await fixture(()=>{},undefined,async()=>{throw Object.assign(Error('Unverified fields'),{status:422});});
 f.screen.offerVoice('Create a new group called Harbour add kabir and me on it');await tick();await tick();
 assert.equal(f.$('sharedGroupName').value,'Harbour');assert.equal(f.$('sharedExpenseNotes').children.length,0);
 f.$('sharedUsername').value='kabir';f.$('lookupSharedUsername').onclick();await tick();descendants(f.$('sharedLookupResult')).find(n=>n.tagName==='BUTTON'&&n.textContent.startsWith('Link @kabir to ')).onclick();
 assert.equal(f.$('confirmSharedGroup').textContent,'Good to go');assert.equal(f.writes.length,0);await f.submit();assert.equal(f.writes.length,1);assert.equal(f.writes[0].name,'Harbour');assert.deepEqual(f.writes[0].invitees,[{id:B,handle:'kabir'}]);f.screen.dispose();
});
