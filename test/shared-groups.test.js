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
