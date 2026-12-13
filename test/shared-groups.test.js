import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedRequest,sharedGroupName} from '../public/shared-group-rules.js';
import {sharedVoiceCommand,spokenHandles} from '../public/shared-group-voice.js';
import {createSharedGroupsClient} from '../public/shared-groups-client.js';
const A='11111111-1111-4111-8111-111111111111',B='22222222-2222-4222-8222-222222222222',R='33333333-3333-4333-8333-333333333333';
const groups=[{id:A,name:'Goa Trip',version:2}],invitations=[{id:B,groupName:'Goa Trip',version:1}];
test('shared requests require reviewed exact accounts, strict actor-free fields and valid versions',()=>{
  const request={action:'create',name:' Goa Trip ',invitees:[{id:B,handle:'@KABIR_07'}],requestId:R};
  assert.deepEqual(sharedRequest(request),{...request,name:'Goa Trip',invitees:[{id:B,handle:'kabir_07'}]});
  for(const bad of [{...request,actorId:A},{...request,invitees:[{handle:'kabir'}]},{...request,invitees:[{id:B,handle:'kabir'},{id:B,handle:'kabir'}]},{...request,requestId:'not-id'},{action:'invite',groupId:A,version:0,requestId:R,invitees:[]}])assert.throws(()=>sharedRequest(bad));
  assert.throws(()=>sharedGroupName('<group>'));
});
test('voice creates reviews for English, Hindi and Hinglish without modifying identity or saving',()=>{
  for(const [words,name] of [
    ['Create a group named Goa Trip and invite @piyush_07 and @shivam_11','Goa Trip'],
    ['Create a Goa Trip group and invite @piyush_07 and @shivam_11','Goa Trip'],
    ['गोवा नाम का ग्रुप बनाओ और @piyush_07 और @shivam_11 को जोड़ो','गोवा'],
    ['Naya group Goa Trip banao aur invite @piyush_07 and @shivam_11','Goa Trip'],
    ['नया ग्रुप गोवा बनाओ और @piyush_07 और @shivam_11 को जोड़ो','गोवा'],
  ]){
    const command=sharedVoiceCommand(words,{groups});assert.equal(command.kind,'create');assert.equal(command.name,name);assert.deepEqual(command.handles,['piyush_07','shivam_11']);assert.equal(command.blocked,false);
  }
  assert.match(spokenHandles('invite at piyush underscore zero seven'),/@piyush\s*_07/u);
  assert.deepEqual(sharedVoiceCommand('Create group Goa and invite at piyush underscore zero seven').handles,['piyush_07']);
});
test('voice invites, accepts and declines only the reviewed shared-group target',()=>{
  for(const words of ['Invite @piyush_07 to Goa Trip','Goa Trip group mein @piyush_07 ko add karo','Goa Trip में @piyush_07 को जोड़ो']){
    const command=sharedVoiceCommand(words,{groups});assert.equal(command.kind,'invite');assert.equal(command.groupId,A);assert.deepEqual(command.handles,['piyush_07']);assert.equal(command.blocked,false);
  }
  assert.equal(sharedVoiceCommand('Accept invitation for Goa Trip',{invitations}).decision,'accept');
  assert.equal(sharedVoiceCommand('Decline invitation for Goa Trip',{invitations}).decision,'decline');
  assert.equal(sharedVoiceCommand('Do not accept invitation for Goa Trip',{invitations}).blocked,true);
  assert.equal(sharedVoiceCommand('Accept invitation',{invitations}).inviteId,null);
});
test('unknown names, repeated handles and compound expense commands never disappear silently',()=>{
  assert.equal(sharedVoiceCommand('Create group Goa with Piyush and Shivam').needsPeople,true);
  assert.equal(sharedVoiceCommand('Create group Goa and invite @ab').blocked,true);
  for(const words of ['Create group Goa and invite @piyush and Rahul','Create group Goa and invite @piyush and @piyush','Create group Goa with @piyush and add expense 900'])assert.equal(sharedVoiceCommand(words).blocked,true,words);
  assert.equal(sharedVoiceCommand('Goa Trip group mein @piyush aur Rahul ko add karo',{groups}).blocked,true);
  assert.equal(sharedVoiceCommand('नया ग्रुप गोवा बनाओ और @piyush और राहुल को जोड़ो').blocked,true);
  assert.equal(sharedVoiceCommand('Piyush paid 900 for dinner'),null);
  assert.equal(sharedVoiceCommand('Add Rahul to Flatmates'),null,'private names do not become account invitations');
});
test('client uses Clerk authorization without guest storage and discards late responses after account changes',async()=>{
  let profile={id:A,handle:'asha'},finish;
  const account={signedIn:true,sessionToken:async()=> 'fictional-token'};
  const client=createSharedGroupsClient({getAccount:()=>account,getProfile:()=>profile,fetcher:async(url,options)=>{
    assert.equal(url,'/api/personal-groups');assert.equal(options.cache,'no-store');assert.equal(options.headers.Authorization,'Bearer fictional-token');assert.equal(options.body,undefined);
    return new Promise(resolve=>{finish=resolve;});
  }});
  const reading=client.call({action:'list'});await new Promise(resolve=>setImmediate(resolve));profile={id:B,handle:'kabir'};
  finish(Response.json({groups:[],invitations:[]}));await assert.rejects(reading,/account changed/);
});
test('client cancellation aborts in-flight requests and authentication is required before lookup',async()=>{
  let signedIn=true,signal;
  const account={get signedIn(){return signedIn;},sessionToken:async()=> 'fake'};
  const client=createSharedGroupsClient({getAccount:()=>account,getProfile:()=>({id:A,handle:'asha'}),fetcher:async(_,options)=>{signal=options.signal;return new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('aborted'))));}});
  const reading=client.call({action:'lookup',handle:'kabir'});await new Promise(resolve=>setImmediate(resolve));client.cancel();await assert.rejects(reading,/account changed/);assert.equal(signal.aborted,true);
  signedIn=false;await assert.rejects(client.call({action:'list'}),/Finish your account/);
});


test('financial commands naming a shared group cannot fall through into a same-named private ledger',()=>{
  assert.equal(sharedVoiceCommand('Kabir paid 900 for dinner in Goa Trip',{groups}).kind,'unsupported');
  assert.equal(sharedVoiceCommand('How much do I owe in Goa Trip',{groups}).kind,'unsupported');
  assert.equal(sharedVoiceCommand('Kabir paid 900 in private group Goa Trip',{groups}),null);
});

test('Hindi meal wording retains an unknown payer and unsupported or contradictory money stays blocked',()=>{
  const prefix='मुझे ग्रुप बनाना है आशा और कबीर ग्रुप का नाम रहेगा पुणे और ';
  for(const tail of ['आशा ने ५०० रुपए का खाना खाया है आशा और कबीर ने खाया है',
    'मैंने १०० रुपये खर्च किए हैं टैक्सी में जो हम तीनों में बँटेंगे']){
    const cmd=sharedVoiceCommand(prefix+tail);
    assert.equal(cmd.name,'पुणे');assert.equal(cmd.blocked,false);
    assert.deepEqual(cmd.spokenPeople,['आशा','कबीर']);
    assert.equal(cmd.expenseNotes.length,1);
  }
  for(const tail of ['मैंने 100 रुपये खर्च किए हैं टैक्सी में जो हम दोनों में बटेंगे',
    'आशा ने 500 रुपए का खाना 700 का खाया है आशा और कबीर ने खाया है','मैंने 100 रुपए नहीं दिए']){
    assert.equal(sharedVoiceCommand(prefix+tail).blocked,true);
  }
});

test('future group naming in mixed Hinglish routes to creation and retains cab ambiguities',()=>{
  const words='Mei ek bangalore trip pe ja rha hu group ka naam hoga scaler and मैं प्यूश, हेमंग ,शौर्य और प्रियांज, अम तीनों कैब करके हजार रुपे में आते हैं, हमारा स्प्लिट एक़ुअल है।';
  for(const phrase of [words,words.replace('group ka naam hoga','ग्रुप का नाम होगा'),words.replace('hoga','rahega')]){
    const parsed=sharedVoiceCommand(phrase,{groups:[{id:A,name:'scaler'}]});
    assert.equal(parsed.kind,'create');assert.equal(parsed.name,'scaler');
    assert.deepEqual(parsed.spokenPeople,['प्यूश','हेमंग','शौर्य','प्रियांज']);
    assert.equal(parsed.expenseNotes[0].amountText,'1000');
    assert.equal(parsed.expenseNotes[0].payer,null);
    assert.deepEqual(parsed.expenseNotes[0].participants,[]);
    assert.match(parsed.expenseNotes[0].issue,/4 friends.*3 people/);
  }
  const fewer=words.replace('हेमंग ,शौर्य और प्रियांज','शौर्य');
  assert.deepEqual(sharedVoiceCommand(fewer).expenseNotes[0].participants,['@me','प्यूश','शौर्य']);
  assert.equal(sharedVoiceCommand(words.replace('हजार','कितने')).blocked,true);
});


test('cancelling a lookup bounds a stalled sign-in token without sending a request',async()=>{
 let resolveToken,requests=0;const account={signedIn:true,sessionToken:()=>new Promise(resolve=>{resolveToken=resolve;})};
 const client=createSharedGroupsClient({getAccount:()=>account,getProfile:()=>({id:'a',handle:'asha'}),fetcher:async()=>{requests++;return Response.json({person:null});}});
 const waiting=client.call({action:'lookup',handle:'kabir'});await new Promise(resolve=>setImmediate(resolve));client.cancel();await assert.rejects(waiting,/account changed/);resolveToken('fictional');await new Promise(resolve=>setImmediate(resolve));assert.equal(requests,0);
});

const ratioStories=[
 ['Create group name Ratio picnic. Add Kabir and we paid 100 rupees for cab, split in ratio 70 to 30 between me and Kabir.','Ratio picnic','Kabir'],
 ['Naya group ka naam Ratio picnic usmen Kabir add hoga and humne 100 rupaye pay kare hain cab ke liye aur woh unequally split hoga 70 to 30 ratio mein mere 70 Kabir ke 30','Ratio picnic','Kabir'],
 ['नया ग्रुप का नाम अनुपात यात्रा उसमें कबीर ऐड होगा और हमने १०० रुपए खर्च किए कैब के लिए और वो असमान बंटेगा ७०:३० अनुपात में मेरे ७० कबीर के ३०','अनुपात यात्रा','कबीर'],
 ['creator group name Ratio picnic usmen Kabir add hoga and humne 100 rupaye pay kare hain ferry ke liye aur woh unequally split hoga 70 to 30 ratio mein mere 70 Kabir ke 30','Ratio picnic','Kabir']
];
for(const [text,name,person] of ratioStories)test('group recovery retains total, literal names and ratio with an unknown collective payer · '+person+' · '+text.slice(0,20),()=>{
 const proposal=sharedVoiceCommand(text);assert.equal(proposal?.kind,'create');assert.equal(proposal.name,name);assert.deepEqual(proposal.spokenPeople,[person]);
 const note=proposal.expenseNotes[0];assert.equal(note.amountText,'100');assert.equal(note.payer,'');assert.ok(note.description);
 assert.deepEqual(note.split,{method:'shares',entries:[{memberId:'@me',weight:70},{memberId:person,weight:30}]});
 assert.deepEqual(note.participants,['@me',person]);assert.match(note.issue,/Who paid/);
 if(text.startsWith('creator'))assert.equal(proposal.needsIntent,true);
});
test('recovery rejects contradictory ratios, unknown allocations and repeated people without discarding the total',()=>{
 const base='Naya group ka naam Coast usmen Kabir add hoga and humne 321 rupaye pay kare hain ferry ke liye aur woh unequally split hoga 80 to 20 ratio mein mere 80 Kabir ke 20';
 for(const text of [base.replace('Kabir ke 20','Kabir ke 30'),base.replace('Kabir ke 20','Neha ke 20'),base.replace('mere 80 Kabir ke 20','mere 20 Kabir ke 80'),base.replace('mere 80 Kabir ke 20','mere 80 mere 20'),base.replace('unequally','equally')]){
  const note=sharedVoiceCommand(text).expenseNotes[0];assert.equal(note.amountText,'321');assert.equal(note.mustReview,true);assert.equal(note.split,undefined);assert.ok(note.issue);
 }
 for(const text of ['Do not create group name Coast. Add Kabir and I paid 100 for cab.','अगर नया ग्रुप का नाम यात्रा उसमें कबीर ऐड होगा और मैंने 100 खर्च किए हों।']){
   const proposal=sharedVoiceCommand(text);assert.equal(proposal.blocked,true);assert.equal(proposal.expenseNotes,undefined);
 }
});
test('general named ratios retain different totals, purposes and weights without financial calculation by the model',async()=>{
 const {computeSplit}=await import('../public/split-engine.js');
 for(const [total,a,b,purpose,name] of [['137.59',3,2,'boat','Neha'],['999.01',9,7,'museum','Arjun'],['85.45',1,4,'parking','Kiran']]){
  const text='Create group name Weekend. Add '+name+' and we paid '+total+' rupees for '+purpose+', split '+a+' to '+b+' ratio mein mere '+a+' '+name+' ke '+b;
  const p=sharedVoiceCommand(text),note=p.expenseNotes[0];assert.equal(note.amountText,total);assert.equal(note.description,purpose);assert.equal(note.payer,'');
  const parts=computeSplit(Math.round(Number(total)*100),note.split,'@me');assert.equal(parts.reduce((s,p)=>s+p.amount,0),Math.round(Number(total)*100));assert.deepEqual(note.split.entries.map(p=>p.weight),[a,b]);
 }
});

const relativeRatioStories=[
 ['Make a group named Harbour where me and Kabir split 240 rupees in a 60-40 ratio, for which I made the full payment of 240 for ferry.','Harbour','Kabir'],
 ['Make a group named Harbour jisamen maine aur Kabir ne 60-40 ke ratio mein 240 rupaye kare hain jiska main payment maine kiya tha 240 for ferry','Harbour','Kabir'],
 ['नया ग्रुप का नाम सफर है जिसमें मैं और कबीर ने ६०-४० के अनुपात में २४० रुपये खर्च किए हैं जिसका पूरा भुगतान मैंने किया था २४० फेरी के लिए।','सफर','कबीर']
];
for(const [words,name,person] of relativeRatioStories)test('relative group story keeps repeated total and preceding ratio · '+words.slice(0,30),()=>{
 const cmd=sharedVoiceCommand(words);assert.equal(cmd?.kind,'create');assert.equal(cmd.name,name);assert.deepEqual(cmd.spokenPeople,[person]);
 const [row]=cmd.expenseNotes;assert.equal(cmd.expenseNotes.length,1);assert.equal(row.amountText,'240');assert.equal(row.payer,'@me');assert.equal(row.description,person==='कबीर'?'फेरी':'ferry');
 assert.deepEqual(row.participants,['@me',person]);assert.deepEqual(row.split,{method:'shares',entries:[{memberId:'@me',weight:60},{memberId:person,weight:40}]});assert.equal(row.mustReview,false);
});
test('damaged creation retains literal facts behind intent confirmation; ratio edits are not fixed to old weights',()=>{
 const text=relativeRatioStories[1][0].replace('Make a group','Meke a group');
 const cmd=sharedVoiceCommand(text);assert.equal(cmd.name,'Harbour');assert.equal(cmd.needsIntent,true);assert.equal(cmd.expenseNotes[0].amountText,'240');
 assert.equal(sharedVoiceCommand(text.replace('60-40','55-45')).expenseNotes[0].split.entries[0].weight,55);
 for(const prefix of ['Do not ','Maybe ','If '])assert.equal(sharedVoiceCommand(prefix+text).blocked,true);
});

test('relative payment restatements never swallow conflicting totals, another bill, exclusions or ratio ambiguity',()=>{
 const original=relativeRatioStories[1][0];
 for(const changed of [original.replace('tha 240','tha 250'),original.replace('240 for ferry','240 for ferry and 80 for lunch'),original.replace('60-40','60-40-10'),original.replace('ratio mein','ratio mein equally'),original.replace('ratio mein','ratio mein excluding Kabir')]){
  const command=sharedVoiceCommand(changed);const row=command.expenseNotes[0];assert.ok(command.blocked||row.mustReview,changed);
 }
});

test('a following expense does not inherit the relative bill’s participants or ratio',()=>{
 const result=sharedVoiceCommand(relativeRatioStories[1][0]+'. Kabir paid 80 for snacks.');
 assert.equal(result.expenseNotes.length,2);assert.equal(result.expenseNotes[1].amountText,'80');assert.deepEqual(result.expenseNotes[1].participants,[]);assert.equal(result.expenseNotes[1].split,undefined);
});
test('unclear allocation keeps known membership, payer and purpose, but contradictory totals stay unset',()=>{
 const bad=sharedVoiceCommand(relativeRatioStories[1][0].replace('tha 240','tha 250')).expenseNotes[0];
 assert.equal(bad.amountText,'');assert.equal(bad.payer,'@me');assert.equal(bad.description,'ferry');assert.deepEqual(bad.participants,['@me','Kabir']);assert.equal(bad.mustReview,true);
 const count=sharedVoiceCommand(relativeRatioStories[1][0].replace('60-40','60-40-10')).expenseNotes[0];assert.equal(count.amountText,'240');assert.deepEqual(count.participants,['@me','Kabir']);assert.equal(count.mustReview,true);
});

test('a relative payment explanation cannot overwrite an earlier purpose or explicit payer',()=>{
 for(const text of [
  'Make a group named Harbour where me and Kabir split 240 rupees for taxi in a 60-40 ratio, for which I made the full payment of 240 for ferry.',
  'Make a group named Harbour where me and Kabir split 240 rupees in a 60-40 ratio and I paid 240, for which Kabir made the full payment of 240 for ferry.'
 ]){const c=sharedVoiceCommand(text);assert.ok(c.blocked||c.expenseNotes.some(r=>r.mustReview||r.issue));}
});

const requestedSplitStories=[
 ['Create a group named Outing with kabir and me and I want to make a split of 240 for ferry done by me split is to be done into ratio of 60 to 40 60 me 40 kabir','Outing','kabir','ferry'],
 ['Create a group named Outing with kabir and me and main 240 ka split ferry ke liye karna chahta hoon payment maine kiya hai split 60 to 40 ratio mein 60 mera 40 kabir','Outing','kabir','ferry'],
 ['नया ग्रुप का नाम सफर होगा. उस ग्रुप में लोग होंगे कबीर और मैं और मैं २४० का स्प्लिट फेरी के लिए करना चाहता हूँ भुगतान मैंने किया है अनुपात ६०:४० ६० मेरे ४० कबीर','सफर','कबीर','फेरी']
];
for(const [words,name,person,purpose] of requestedSplitStories)test('expense instructions are not member names · '+words.slice(0,36),()=>{
 const c=sharedVoiceCommand(words);assert.equal(c.name,name);assert.deepEqual(c.spokenPeople,[person]);assert.equal(c.blocked,false);assert.equal(c.expenseNotes.length,1);
 const row=c.expenseNotes[0];assert.equal(row.amountText,'240');assert.equal(row.payer,'@me');assert.equal(row.description,purpose);assert.equal(row.mustReview,false);
 assert.deepEqual(row.split,{method:'shares',entries:[{memberId:'@me',weight:60},{memberId:person,weight:40}]});
});

test('requesting a split does not establish a payer without an affirmative payment claim',()=>{
 for(const claim of ['not done by me','not paid by me','done by me']){
  const c=sharedVoiceCommand('Create a group named Outing with kabir and me and I want to make a split of 240 for ferry '+claim+' split is to be done into ratio of 60 to 40 60 me 40 kabir');
  if(claim==='done by me')assert.equal(c.expenseNotes[0].payer,'@me');else assert.ok(c.blocked||c.expenseNotes[0].mustReview);
 }
 const noPayer=sharedVoiceCommand('Create a group named Outing with kabir and me and I want to make a split of 240 for ferry split in ratio of 60 to 40 60 me 40 kabir');assert.equal(noPayer.expenseNotes[0].payer,'');
});

for(const words of ['Create a new group called Harbour add kabir and me on it','Create a new group called Harbour and add kabir and me to it','Make a group called Harbour, add kabir and myself to the group.'])test('named group add-members wording keeps the literal label and people · '+words,()=>{
 const c=sharedVoiceCommand(words);assert.equal(c.name,'Harbour');assert.deepEqual(c.spokenPeople,['kabir']);assert.equal(c.blocked,false);assert.equal(c.expenseNotes?.length||0,0);
});
test('new is a creation adjective, not the default name when a label is absent',()=>{
 assert.equal(sharedVoiceCommand('Create a new group called Harbour').name,'Harbour');
 for(const words of ['Create a new group','Create a new group and invite @kabir','Create group with @kabir'])assert.equal(sharedVoiceCommand(words).name,'');
});
