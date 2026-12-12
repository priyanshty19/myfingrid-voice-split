import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {createAccessGate} from '../public/access-gate.js';
import { readFileSync } from 'node:fs';
import { normalizeHandle, handleProblem, normalizeDisplayName, displayNameProblem } from '../public/profile-rules.js';
import { normalizeUpi, upiProblem } from '../public/upi-rules.js';

// Runs the real account UI handlers with a minimal DOM/account substitute; no email or database writes.
async function fixture({ signedIn = false, handle = null, enabled = true, site = null, profileFails = false, clerkWait, profileWait, waitForStartup = true } = {}) {
  const nodes = new Map(), calls = [];
  const $ = id => { if (!nodes.has(id)) nodes.set(id, { id, value: '', hidden: false, textContent: '', dataset: {}, open: false, events: {},
    focus() {}, setAttribute() {}, querySelectorAll() { return []; }, addEventListener(name, f) { (this.events[name] ||= []).push(f); },
    close() { this.open = false; for (const f of this.events.close || []) f(); } }); return nodes.get(id); };
  let sessionListener;
  let savedProfile = { id: 'p1', handle, displayName: null }, failUpi = false, failOut = false;
  const account = { signedIn, identity:'user_FictionalA', cancelCode() {}, async sendCode() { calls.push('sendCode'); return 'signUp'; }, async verifyCode() { calls.push('verifyCode'); account.signedIn = true; },
    async profile() { calls.push('profile'); if(profileWait)await profileWait; if(profileFails)throw Error('Profiles are unavailable right now. Try again.'); return savedProfile; }, async saveProfile(fields) { calls.push('saveProfile'); savedProfile = { ...savedProfile, ...fields }; return savedProfile; },
    async saveUpi(id) { calls.push(['saveUpi', id]); if (failUpi) throw Error('offline'); return { masked: 'a***@ybl' }; }, async upi() { calls.push('upi'); return null; },
    async signOut() { if (failOut) throw Error('Sign out failed'); account.signedIn = false; },
  };
  const context = { $, account: null, profile: null, activeGroup: null, accountEnabled: enabled, signInSite: site, loadClerk: async () => {if(clerkWait)await clerkWait;return {addListener(listener){sessionListener=listener;}};}, createAccount: () => account,
    document: { body:{dataset:{}},getElementById: $, addEventListener() {} }, createPaymentQr: () => ({ close() { calls.push('closeQr'); }, open() {} }),
    startPersonalCapture(){}, createSharedGroups: () => ({sync(){},openCreate(){}}), createAccessGate, applyMode(){}, cloudEnabled:false,
    normalizeHandle, handleProblem, normalizeDisplayName, displayNameProblem, normalizeUpi, upiProblem,
    openDialog: node => { node.open = true; }, syncShop() {}, leaveShop: () => false, setInterval: () => 1, clearInterval() {}, setTimeout, clearTimeout,
  };
  vm.createContext(context);
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  vm.runInContext(source.slice(source.indexOf('// Optional sign-in (account.js,')), context);
  const started=context.startAccount();
  if(waitForStartup)await started;
  return { $, started, context, account, calls, recoverProfile() { profileFails=false; }, sessionChanged() { sessionListener?.(); }, failUpi() { failUpi = true; }, failOut() { failOut = true; }, submit: id => $(id).onsubmit({ preventDefault() {} }) };
}

test('a new email passes one code flow into onboarding; username is required and UPI is optional', async () => {
  const f = await fixture(); await f.$('accountButton').onclick({});
  assert.equal(f.$('signInDialog').open, true); f.$('signInEmail').value = 'asha@example.test';
  await f.submit('emailForm'); assert.equal(f.$('codeForm').hidden, false); assert.equal(f.$('resendCode').disabled, true);
  f.$('signInCode').value = '123456'; await f.submit('codeForm');
  assert.equal(f.$('profileDialog').open, true); assert.equal(f.$('onboardingUpiRow').hidden, false); assert.equal(f.$('profileHandle').required, true);
  assert.equal(f.$('profileNameRow').hidden, false);
  await f.submit('profileForm'); assert.match(f.$('profileError').textContent, /Choose a username/); assert.ok(!f.calls.includes('saveProfile'));
  f.$('profileHandle').value = 'ASHA_I'; await f.submit('profileForm'); assert.equal(f.$('profileDialog').open, false);
  assert.equal(f.context.profile.handle, 'asha_i'); assert.ok(!f.calls.some(c => Array.isArray(c) && c[0] === 'saveUpi'));
});
test('account changes preserve the current groups screen instead of unexpectedly opening a group', async () => {
  const f = await fixture({ signedIn: true, handle: 'asha_i' }); let renders=0;
  f.context.activeGroup={id:'g1'};f.context.state={groups:[{id:'g1'}]};f.context.document.body={dataset:{groupOpen:'false'}};f.context.render=()=>{renders++;};
  f.context.accountChanged();assert.equal(renders,0);
  f.context.document.body.dataset.groupOpen='true';f.context.accountChanged();assert.equal(renders,1);
});
test('returning users resume without onboarding or another optional-UPI prompt; unfinished profiles resume setup on reload', async () => {
  const returning = await fixture({ signedIn: true, handle: 'asha_i' });
  assert.equal(returning.$('profileDialog').open, false); assert.equal(returning.$('upiDialog').open, false); assert.ok(!returning.calls.includes('upi'));
  assert.equal(returning.$('accountButton').textContent, '@asha_i');
  const unfinished = await fixture({ signedIn: true }); assert.equal(unfinished.$('profileDialog').open, true); assert.equal(unfinished.$('profileSave').textContent, 'Start using Voice Split');
});
test('onboarding checks UPI before saving and preserves input through partial failure so it can be retried or skipped', async () => {
  const f = await fixture({ signedIn: true }); f.$('profileHandle').value = 'asha_i'; f.$('onboardingUpiInput').value = 'bad address';
  await f.submit('profileForm'); assert.ok(!f.calls.includes('saveProfile')); assert.match(f.$('profileError').textContent, /UPI ID/);
  f.$('onboardingUpiInput').value = 'Asha@YBL'; f.failUpi(); await f.submit('profileForm');
  assert.equal(f.context.profile.handle, 'asha_i'); assert.equal(f.$('profileDialog').open, true); assert.equal(f.$('onboardingUpiInput').value, 'Asha@YBL');
  assert.match(f.$('profileError').textContent, /Username saved/); assert.deepEqual(f.calls.find(Array.isArray), ['saveUpi', 'asha@ybl']);
  f.$('onboardingUpiInput').value = ''; await f.submit('profileForm'); assert.equal(f.$('profileDialog').open, false);
});
test('Sign in stays visible without local keys and failed sign-out keeps the current account', async () => {
  const f = await fixture({ enabled: false }); f.context.showAccount(); assert.equal(f.$('accountButton').hidden, false);
  await f.$('accountButton').onclick({}); assert.equal(f.$('signInUnavailable').hidden, false); assert.equal(f.$('emailForm').hidden, true);
  const g = await fixture({ signedIn: true, handle: 'asha_i' }); g.context.openProfile(false); g.failOut(); await g.$('signOut').onclick();
  assert.equal(g.account.signedIn, true); assert.equal(g.context.profile.handle, 'asha_i'); assert.equal(g.$('profileDialog').open, true); assert.match(g.$('profileError').textContent, /Sign out failed/);
});


test('a production alias offers the main site without attempting auth or moving the current ledger',async()=>{
  const f=await fixture({site:'https://voicesplit.myfingrid.com/'});await f.$('accountButton').onclick({});
  assert.equal(f.$('emailForm').hidden,true);assert.equal(f.$('signInDomainNotice').hidden,false);assert.equal(f.$('signInSiteLink').href,'https://voicesplit.myfingrid.com/');
  assert.equal(f.context.account,null);assert.equal(f.calls.length,0);
});


test('profile failure opens a visible retry state; recovery resumes username and optional UPI onboarding', async()=>{
  const f=await fixture({signedIn:true,profileFails:true});
  assert.equal(f.$('profileDialog').open,true);
  assert.equal(f.$('profileForm').hidden,true);
  assert.equal(f.$('profileLoadState').hidden,false);
  assert.match(f.$('profileLoadMessage').textContent,/do not need to sign in again/);
  assert.equal(f.$('retryProfile').hidden,false);
  await f.$('accountButton').onclick({});
  assert.equal(f.$('signInDialog').open,false);
  f.recoverProfile();await f.$('retryProfile').onclick({});
  assert.equal(f.$('profileForm').hidden,false);
  assert.equal(f.$('profileLoadState').hidden,true);
  assert.equal(f.$('profileHandle').required,true);
  assert.equal(f.$('onboardingUpiRow').hidden,false);
  assert.ok(!f.calls.includes('sendCode'));
});

test('a signed-in user cannot reopen or submit the email sign-in form',async()=>{
  const f=await fixture({signedIn:true,handle:'asha_i'});
  f.context.openSignIn({});
  assert.equal(f.$('signInDialog').open,false);
  assert.equal(f.$('profileDialog').open,true);
  f.$('signInDialog').open=true;await f.submit('emailForm');
  assert.equal(f.$('signInDialog').open,false);
  assert.ok(!f.calls.includes('sendCode'));
});

test('profile retries share an in-flight load, and signing out discards the late result',async()=>{
  const f=await fixture({signedIn:true,handle:'asha_i'});let finish,loads=0;
  f.context.profile=null;
  f.account.profile=()=>{loads++;return new Promise(resolve=>{finish=resolve;});};
  const first=f.$('accountButton').onclick({});
  const second=f.$('accountButton').onclick({});
  assert.equal(loads,1);
  assert.equal(f.$('retryProfile').hidden,true);
  f.account.signedIn=false;
  finish({id:'old',handle:null});await Promise.all([first,second]);
  assert.equal(f.context.profile,null);
});


test('a Clerk signed-in notification closes stale sign-in UI and starts onboarding once',async()=>{
  const f=await fixture();f.$('signInDialog').open=true;
  f.account.signedIn=true;f.sessionChanged();f.sessionChanged();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.$('signInDialog').open,false);
  assert.equal(f.$('profileDialog').open,true);
  assert.equal(f.$('profileHandle').required,true);
  assert.equal(f.calls.filter(call=>call==='profile').length,1);
});


test('switching signed-in accounts clears old shared identity and ignores the previous profile response',async()=>{
  const f=await fixture({signedIn:true,handle:'asha_i'});let finish,calls=0;
  f.context.profile=null;
  f.account.profile=()=>++calls===1?new Promise(resolve=>{finish=resolve;}):Promise.resolve({id:'new-profile',handle:'kabir'});
  let cancelled=0;f.context.closeAccountWorkspace=()=>{cancelled++;};
  const old=f.context.loadProfile();f.account.identity='user_FictionalB';f.sessionChanged();
  assert.equal(cancelled,1);
  await new Promise(resolve=>setImmediate(resolve));finish({id:'old-profile',handle:'asha_i'});await old;
  assert.equal(f.context.profile.id,'new-profile');assert.equal(f.$('accountButton').textContent,'@kabir');
});

test('a returning user reaches the workspace as soon as Clerk resolves, even with a slow profile',async()=>{
  const clerk=Promise.withResolvers(),profile=Promise.withResolvers();
  const f=await fixture({signedIn:true,handle:'asha_i',clerkWait:clerk.promise,profileWait:profile.promise,waitForStartup:false});
  assert.equal(f.context.document.body.dataset.auth,'checking');
  assert.equal(f.$('landing').hidden,true);assert.equal(f.$('workspace').inert,true);
  clerk.resolve();await new Promise(resolve=>setImmediate(resolve));
  assert.equal(f.context.document.body.dataset.auth,'signed-in');
  assert.equal(f.$('workspace').hidden,false);assert.equal(f.$('landing').hidden,true);
  assert.equal(f.context.profile,null);assert.equal(f.$('signInDialog').open,false);
  profile.resolve();await f.started;assert.equal(f.$('accountButton').textContent,'@asha_i');
});

test('a signed-out result shows the landing page, while a failed check offers reload',async()=>{
  const guest=await fixture();
  assert.equal(guest.$('landing').hidden,false);assert.equal(guest.$('workspace').inert,true);
  const clerk=Promise.withResolvers();
  const f=await fixture({clerkWait:clerk.promise,waitForStartup:false});
  clerk.reject(Error('Offline'));await f.started;
  assert.equal(f.context.document.body.dataset.auth,'unavailable');
  assert.equal(f.$('reloadSession').hidden,false);assert.equal(f.$('landing').hidden,true);
});
