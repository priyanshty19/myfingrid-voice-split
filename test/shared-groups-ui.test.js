import test from 'node:test';
import assert from 'node:assert/strict';
import {createSharedGroups} from '../public/shared-groups.js';
import {createSharedVoiceDialog} from '../public/shared-voice-dialog.js';
import {createSharedLedger} from '../public/shared-ledger-ui.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',G='33333333-3333-4333-8333-333333333333',I='44444444-4444-4444-8444-444444444444';
const event={preventDefault(){}};const tick=()=>new Promise(resolve=>setImmediate(resolve));
class Element{
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.open=false;this.events={};}
  append(...children){this.children.push(...children);}replaceChildren(...children){this.children=children;}focus(){}setAttribute(){}
  addEventListener(name,fn){(this.events[name]??=[]).push(fn);}close(){this.open=false;for(const fn of this.events.close??[])fn();}querySelectorAll(){return [];}
}
function descendants(node){return [node,...node.children.flatMap(descendants)];}
async function fixture(startVoice){
  const nodes=new Map(),$=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);};
  let profile={id:A,handle:'asha'},signedIn=true,failSave=false,read={groups:[],invitations:[]},gate=null,uuid=0;
  const calls=[],writes=[],doc={getElementById:$,createElement:tag=>new Element(tag),createTextNode:text=>Object.assign(new Element(),{textContent:text}),hidden:false,addEventListener(){}};
  const screen=createSharedGroups({doc,getAccount:()=>({signedIn,sessionToken:async()=> 'fictional'}),getProfile:()=>profile,openDialog:el=>{el.open=true;},startVoice,every:()=>1,stopEvery(){},uuid:()=>`00000000-0000-4000-8000-${String(++uuid).padStart(12,'0')}`,
    allowUnqualified:()=>true, fetcher:async(url,options)=>{
      const body=options.body?JSON.parse(options.body):{action:'list'};calls.push(body);
      if(body.action==='list')return Response.json(read);
      if(body.action==='ledger')return Response.json({group:read.groups.find(g=>g.id===body.groupId),expenses:[],settlements:[]});
      if(body.action==='lookup'){if(gate)return gate();return Response.json({person:body.handle==='kabir'?{id:B,handle:'kabir',displayName:'Kabir Das'}:null});}
      writes.push(body);if(failSave)return Response.json({error:'offline'},{status:502});return Response.json({groupId:G});
    }});
  screen.sync();await tick();
  return {$,screen,calls,writes,setRead(value){read=value;},setProfile(value){profile=value;screen.sync();},signOut(){signedIn=false;profile=null;screen.sync();},failSave(value){failSave=value;},lookupGate(fn){gate=fn;},submit:()=>screen&&$('sharedGroupForm').onsubmit(event)};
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
