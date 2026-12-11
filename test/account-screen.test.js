import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { normalizeHandle, handleProblem, normalizeDisplayName, displayNameProblem } from '../public/profile-rules.js';
import { normalizeUpi, upiProblem } from '../public/upi-rules.js';

// Runs the real account UI handlers with a minimal DOM/account substitute; no email or database writes.
async function fixture({ signedIn = false, handle = null, enabled = true, site = null } = {}) {
  const nodes = new Map(), calls = [];
  const $ = id => { if (!nodes.has(id)) nodes.set(id, { id, value: '', hidden: false, textContent: '', dataset: {}, open: false, events: {},
    focus() {}, setAttribute() {}, querySelectorAll() { return []; }, addEventListener(name, f) { (this.events[name] ||= []).push(f); },
    close() { this.open = false; for (const f of this.events.close || []) f(); } }); return nodes.get(id); };
  let savedProfile = { id: 'p1', handle, displayName: null }, failUpi = false, failOut = false;
  const account = { signedIn, cancelCode() {}, async sendCode() { calls.push('sendCode'); return 'signUp'; }, async verifyCode() { calls.push('verifyCode'); account.signedIn = true; },
    async profile() { calls.push('profile'); return savedProfile; }, async saveProfile(fields) { calls.push('saveProfile'); savedProfile = { ...savedProfile, ...fields }; return savedProfile; },
    async saveUpi(id) { calls.push(['saveUpi', id]); if (failUpi) throw Error('offline'); return { masked: 'a***@ybl' }; }, async upi() { calls.push('upi'); return null; },
    async signOut() { if (failOut) throw Error('Sign out failed'); account.signedIn = false; },
  };
  const context = { $, account: null, profile: null, activeGroup: null, accountEnabled: enabled, signInSite: site, loadClerk: async () => ({ addListener() {} }), createAccount: () => account,
    document: { getElementById: $, addEventListener() {} }, createPaymentQr: () => ({ close() { calls.push('closeQr'); }, open() {} }),
    createAccessGate: () => ({sync(){}}), applyMode(){}, cloudEnabled:false,
    normalizeHandle, handleProblem, normalizeDisplayName, displayNameProblem, normalizeUpi, upiProblem,
    openDialog: node => { node.open = true; }, syncShop() {}, leaveShop: () => false, setInterval: () => 1, clearInterval() {}, setTimeout, clearTimeout,
  };
  vm.createContext(context);
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  vm.runInContext(source.slice(source.indexOf('// Optional sign-in (account.js,')), context);
  await context.startAccount();
  return { $, context, account, calls, failUpi() { failUpi = true; }, failOut() { failOut = true; }, submit: id => $(id).onsubmit({ preventDefault() {} }) };
}

test('a new email passes one code flow into onboarding; username is required and UPI is optional', async () => {
  const f = await fixture(); await f.$('accountButton').onclick({});
  assert.equal(f.$('signInDialog').open, true); f.$('signInEmail').value = 'asha@example.test';
  await f.submit('emailForm'); assert.equal(f.$('codeForm').hidden, false); assert.equal(f.$('resendCode').disabled, true);
  f.$('signInCode').value = '123456'; await f.submit('codeForm');
  assert.equal(f.$('profileDialog').open, true); assert.equal(f.$('onboardingUpiRow').hidden, false); assert.equal(f.$('profileHandle').required, true);
  assert.equal(f.$('profileNameRow').hidden, true);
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
