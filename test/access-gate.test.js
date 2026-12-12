import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccessGate } from '../public/access-gate.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('workspace is hidden/inert in initial HTML and app saves remain blocked after sign-out',()=>{
  const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
  assert.match(html,/<div id="workspace"[^>]*\bhidden\b[^>]*\binert\b/);assert.match(html,/<div id="modeSwitch"[^>]*\bhidden\b/);
  assert.match(html,/<body[^>]*data-auth="checking"/);
  assert.match(html,/<main id="landing"[^>]*\bhidden\b/);
  assert.match(html,/<header id="appHeader"[^>]*\bhidden\b/);
  assert.match(html,/<main id="sessionStartup"[^>]*>/);
  const app=readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),context={account:null,writes:0,persistLedger(){context.writes++;},resetLedger(){context.writes++;}};
  vm.createContext(context);vm.runInContext(app.split('\n').filter(line=>/^function (?:persist|reset)\(/u.test(line)).join('\n'),context);
  assert.throws(()=>context.persist(),/Sign in/);assert.throws(()=>context.reset(),/Sign in/);assert.equal(context.writes,0);
  context.account={signedIn:true};context.persist();assert.equal(context.writes,1);context.account.signedIn=false;assert.throws(()=>context.persist(),/Sign in/);assert.equal(context.writes,1);
});

function fixture(state='signed-out') {
  const nodes = new Map(), handlers = {}, calls = [];
  const node = id => { if(!nodes.has(id))nodes.set(id,{});return nodes.get(id); };
  const doc={body:{dataset:{}},getElementById:node,addEventListener(type,fn,capture){assert.equal(capture,true);handlers[type]=fn;}};
  const gate=createAccessGate({doc,sessionState:()=>state,requestSignIn:()=>calls.push('signin'),onLock:()=>calls.push('lock')});
  function act(type,{auth=false,key='Enter',interactive=true,reload=false}={}){
    const event={type,key,prevented:false,stopped:false,target:{closest(selector){if(selector.includes('#reloadSession'))return reload?{}:null;if(selector.includes('#signInDialog'))return auth?{}:null;return interactive?{}:null;}},preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;}};
    handlers[type](event);return event;
  }
  return {doc,node,calls,act,signin(){state='signed-in';gate.sync();},signout(){state='signed-out';gate.sync();}};
}
test('a confirmed signed-out session shows the landing page, with no accessible workspace or mode controls',()=>{
  const f=fixture();assert.equal(f.doc.body.dataset.auth,'signed-out');assert.equal(f.node('workspace').hidden,true);assert.equal(f.node('workspace').inert,true);
  assert.equal(f.node('landing').hidden,false);assert.equal(f.node('modeSwitch').hidden,true);assert.equal(f.node('brandWordmark').hidden,false);assert.equal(f.node('skipLink').href,'#landing');
});
test('all signed-out interactive actions prompt sign-in before their target handlers run',()=>{
  const f=fixture();for(const type of ['click','submit','keydown']){const e=f.act(type);assert.equal(e.prevented,true);assert.equal(e.stopped,true);}
  assert.deepEqual(f.calls,['signin','signin','signin']);
  assert.equal(f.act('click',{auth:true}).prevented,false,'email/code forms and the live sign-in link work');
  assert.equal(f.act('keydown',{key:'Tab'}).prevented,false,'keyboard navigation is not hijacked');
  assert.equal(f.act('click',{interactive:false}).prevented,false,'reading and selecting noninteractive text is not an action');
});
test('sign-in reveals modes and a mark-only header; sign-out locks once and blocks further interactions',()=>{
  const f=fixture();f.signin();assert.equal(f.node('landing').hidden,true);assert.equal(f.node('workspace').hidden,false);assert.equal(f.node('workspace').inert,false);
  assert.equal(f.node('modeSwitch').hidden,false);assert.equal(f.node('brandWordmark').hidden,true);assert.equal(f.node('skipLink').href,'#main');assert.equal(f.act('click').prevented,false);
  f.signout();f.signout();assert.deepEqual(f.calls,['lock']);assert.equal(f.node('workspace').hidden,true);assert.equal(f.act('submit').prevented,true);
});

test('a pending or failed session offers no sign-in or workspace action',()=>{
  for(const state of ['checking','delayed','unavailable']){
    const f=fixture(state);
    assert.equal(f.node('appHeader').hidden,true);
    assert.equal(f.node('landing').hidden,true);assert.equal(f.node('workspace').inert,true);
    assert.equal(f.node('sessionStartup').hidden,false);
    assert.equal(f.node('skipLink').href,'#sessionStartup');
    assert.equal(f.node('reloadSession').hidden,state==='checking');
    assert.equal(f.act('click').stopped,true);assert.deepEqual(f.calls,[]);
    assert.equal(f.act('click',{reload:true}).stopped,false);
  }
});
