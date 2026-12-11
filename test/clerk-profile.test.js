import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { verifySession, frontendApi, keyStore } from '../lib/clerk-auth.js';
import { handleProfile } from '../lib/profile-endpoint.js';
import { routeFor } from '../lib/router.js';
import { contentSecurityPolicy } from '../lib/csp.js';
import { createAccount, loadClerk, productionSignInUrl, frontendApi as browserFrontendApi, accountEnabled } from '../public/account.js';
import { normalizeHandle, handleProblem } from '../public/profile-rules.js';

// Fictional Clerk development instance and keys, made for this test only.
const HOST = 'fictional-otter-12.clerk.accounts.dev';
const PUBLISHABLE = `pk_test_${Buffer.from(`${HOST}$`).toString('base64')}`;
const ENV = { CLERK_PUBLISHABLE_KEY: PUBLISHABLE, CLERK_SECRET_KEY: 'sk_test_fictionalfictionalfictional' };
const ORIGIN = 'http://localhost:8080', NOW = Date.UTC(2026, 11, 10, 6);
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'ins_key1', alg: 'RS256', use: 'sig' };
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function token(claims = {}, { kid = 'ins_key1', key = privateKey } = {}) {
  const head = b64({ alg: 'RS256', kid, typ: 'JWT' });
  const body = b64({ iss: `https://${HOST}`, sub: 'user_Fictional123', sid: 'sess_Fictional', azp: ORIGIN, iat: NOW / 1000 - 10, nbf: NOW / 1000 - 10, exp: NOW / 1000 + 50, ...claims });
  return `${head}.${body}.${sign('RSA-SHA256', Buffer.from(`${head}.${body}`), key).toString('base64url')}`;
}
function jwksFetcher(calls = []) {
  return async (url, options) => {
    calls.push({ url, auth: options?.headers?.Authorization });
    return Response.json({ keys: [jwk] });
  };
}
const request = (bearer, { method = 'GET', origin = ORIGIN, body, type = 'application/json' } = {}) => new Request(`${ORIGIN}/api/profile`, {
  method, headers: { ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}), ...(origin ? { Origin: origin } : {}), ...(body !== undefined ? { 'Content-Type': type } : {}) },
  ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
});

test('a publishable key names its Frontend API host, in the server and the browser alike', () => {
  assert.equal(frontendApi(PUBLISHABLE), HOST);
  assert.equal(browserFrontendApi(PUBLISHABLE), HOST);
  for (const bad of ['', 'sk_test_abc', `pk_test_${Buffer.from(HOST).toString('base64')}`, `pk_live_${Buffer.from('evil.com/x$').toString('base64')}`]) {
    assert.equal(frontendApi(bad), null, bad);
    assert.equal(browserFrontendApi(bad), null, bad);
  }
  assert.equal(accountEnabled, false, 'an unconfigured checkout has no sign-in');
});

test('Clerk session tokens: signature, issuer, expiry and authorized party are all checked', async () => {
  const calls = [], keys = keyStore(), options = { env: ENV, fetcher: jwksFetcher(calls), now: NOW, keys };
  const ok = await verifySession(request(token()), options);
  assert.deepEqual(ok, { userId: 'user_Fictional123', sessionId: 'sess_Fictional', factorAge: null });
  assert.deepEqual(calls, [{ url: 'https://api.clerk.com/v1/jwks', auth: `Bearer ${ENV.CLERK_SECRET_KEY}` }]);
  await verifySession(request(token({ fva: [3, -1] })), options);
  assert.equal(calls.length, 1, 'keys are cached');
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  for (const [label, bearer] of [
    ['expired', token({ exp: NOW / 1000 - 60 })], ['not yet valid', token({ nbf: NOW / 1000 + 60 })], ['another issuer', token({ iss: 'https://evil.clerk.accounts.dev' })],
    ['another site', token({ azp: 'https://evil.example' })], ['forged', token({}, { key: other })], ['not a user', token({ sub: 'org_123' })],
    ['unknown key', token({}, { kid: 'ins_other' })], ['garbage', 'a.b.c']]) {
    await assert.rejects(verifySession(request(bearer), options), error => error.status === 401, label);
  }
  await assert.rejects(verifySession(request(null), options), error => error.status === 401 && /Sign in first/.test(error.message));
  await assert.rejects(verifySession(request(token()), { ...options, env: { CLERK_PUBLISHABLE_KEY: PUBLISHABLE } }), error => error.status === 503);
  assert.equal(calls.length, 1, 'an unknown key does not refetch within a minute');
  await verifySession(request(token({ exp: (NOW + 120_000) / 1000 })), { ...options, now: NOW + 61_000 });
});

const keysFor = () => keyStore();
function fakeDatabase() {
  const rows = new Map(), handles = new Map(), calls = [];
  const row = id => { if (!rows.has(id)) rows.set(id, { id: `00000000-0000-4000-8000-00000000000${rows.size + 1}`, handle: null, display_name: null, clerk_user_id: id }); return rows.get(id); };
  return {
    calls,
    async profileFor(id) { calls.push('find'); return row(id); },
    async updateProfile(id, { displayName = null, handle = null }) {
      calls.push('update');
      const current = row(id);
      if (handle && handles.has(handle) && handles.get(handle) !== id) throw Object.assign(new Error('The profile database did not answer.'), { code: '23505', status: 502 });
      if (handle) { handles.delete(current.handle); handles.set(handle, id); current.handle = handle; }
      if (displayName) current.display_name = displayName;
      return current;
    },
  };
}
async function call(req, database, logs = []) {
  const response = await handleProfile(req, { env: ENV, fetcher: jwksFetcher(), now: NOW, keys: keysFor(), database, logger: record => logs.push(record) });
  return { status: response.status, body: response.status === 405 ? null : await response.json() };
}

test('profile: found or created by the verified Clerk id; the reply has only id, handle and name', async () => {
  const database = fakeDatabase(), logs = [];
  const first = await call(request(token()), database, logs);
  assert.deepEqual(first, { status: 200, body: { profile: { id: '00000000-0000-4000-8000-000000000001', handle: null, displayName: null } } });
  const again = await call(request(token()), database, logs);
  assert.equal(again.body.profile.id, first.body.profile.id, 'the same person gets the same stable id');
  const saved = await call(request(token(), { method: 'POST', body: { displayName: '  Asha   Iyer ', handle: '@Asha_I' } }), database, logs);
  assert.deepEqual(saved.body.profile, { id: first.body.profile.id, handle: 'asha_i', displayName: 'Asha Iyer' });
  const taken = await call(request(token({ sub: 'user_Fictional456' }), { method: 'POST', body: { handle: 'ASHA_I' } }), database, logs);
  assert.deepEqual(taken, { status: 409, body: { error: 'That username is taken. Try another.', field: 'handle' } });
  const own = await call(request(token(), { method: 'POST', body: { handle: 'asha_i' } }), database, logs);
  assert.equal(own.status, 200, 'keeping your own handle is fine');
  for (const record of logs) assert.deepEqual(Object.keys(record).sort(), ['elapsedMs', 'event', 'requestId', 'stage', 'status']);
  assert.ok(!JSON.stringify(logs).match(/asha|user_|sess_|Bearer/i), 'logs carry no handle, id or token');
});

test('profile: handles and names are checked on the server', async () => {
  const database = fakeDatabase();
  const post = body => call(request(token(), { method: 'POST', body }), database);
  for (const [body, message] of [
    [{ handle: 'ab' }, /3 to 20/], [{ handle: 'has space' }, /lowercase letters/], [{ handle: '9876543210' }, /phone number/], [{ handle: 'admin' }, /reserved/],
    [{ handle: 5 }, /Choose a username/], [{ displayName: '' }, /Enter your name/], [{ displayName: 'x'.repeat(61) }, /60/], [{ upi: 'a@b' }, /display name, a username/], [{}, /display name, a username/]]) {
    const result = await post(body);
    assert.equal(result.status, 400, JSON.stringify(body));
    assert.match(result.body.error, message);
  }
  assert.equal((await call(request(token(), { method: 'POST', body: 'nope' }), database)).status, 400);
  assert.equal((await call(request(token(), { method: 'POST', body: { handle: 'asha' }, type: 'text/plain' }), database)).status, 415);
  assert.deepEqual(database.calls, [], 'nothing reached the database');
  assert.equal(normalizeHandle('  @Kabir_D '), 'kabir_d');
  assert.equal(handleProblem('kabir_d'), null);
});

test('profile: refuses other sites, other methods, no sign-in, and unconfigured servers', async () => {
  assert.equal((await call(request(token(), { origin: 'https://evil.example' }), fakeDatabase())).status, 403);
  assert.equal((await call(request(token(), { method: 'PUT', body: {} }), fakeDatabase())).status, 405);
  assert.equal((await call(request(null), fakeDatabase())).status, 401);
  assert.deepEqual(await call(request(token()), null), { status: 503, body: { error: 'Profiles are not configured.' } });
  const failing = { profileFor: async () => { throw Object.assign(new Error('The profile database did not answer.'), { code: null, status: 502 }); } };
  assert.deepEqual(await call(request(token()), failing), { status: 502, body: { error: 'Profiles are unavailable right now. Try again.' } });
  const response = await handleProfile(request(token()), { env: {}, fetcher: jwksFetcher(), logger: () => {} });
  assert.equal(response.status, 503);
  assert.equal(routeFor('/api/profile'), handleProfile);
});

// A stand-in for Clerk's headless browser object with the classic email-code methods.
function fakeClerk({ known = true, code = '123456', status = 'complete' } = {}) {
  const log = [];
  const clerk = {
    user: null, session: null, log,
    client: {
      signIn: { async create({ identifier }) {
        log.push(['signIn.create', identifier]);
        if (!known) throw Object.assign(new Error('not found'), { errors: [{ code: 'form_identifier_not_found', longMessage: 'Not found' }] });
        return { supportedFirstFactors: [{ strategy: 'email_code', emailAddressId: 'idn_1' }],
          async prepareFirstFactor(args) { log.push(['prepareFirstFactor', args]); },
          async attemptFirstFactor(args) { log.push(['attemptFirstFactor', args.code]); if (args.code !== code) throw Object.assign(new Error('bad'), { errors: [{ code: 'form_code_incorrect', longMessage: 'Incorrect code' }] }); return { status, createdSessionId: 'sess_1' }; } };
      } },
      signUp: { async create({ emailAddress }) {
        log.push(['signUp.create', emailAddress]);
        return { async prepareEmailAddressVerification(args) { log.push(['prepareEmailAddressVerification', args]); },
          async attemptEmailAddressVerification(args) { log.push(['attemptEmailAddressVerification', args.code]); return { status, createdSessionId: 'sess_2' }; } };
      } },
    },
    async setActive({ session }) { log.push(['setActive', session]); clerk.user = { id: 'user_1' }; clerk.session = { getToken: async () => 'tok' }; },
    async signOut() { log.push(['signOut']); clerk.user = null; clerk.session = null; },
  };
  return clerk;
}

test('sign-in: an existing email gets a sign-in code; a new one gets a sign-up code; both end in a session', async () => {
  const existing = fakeClerk(), account = createAccount({ clerk: existing });
  await assert.rejects(account.sendCode('not-an-email'), /valid email/);
  assert.equal(await account.sendCode(' asha@example.test '), 'signIn');
  await assert.rejects(account.verifyCode('12345'), /6-digit/);
  await assert.rejects(account.verifyCode('654321'), /Incorrect code/);
  await account.verifyCode('123 456');
  assert.equal(account.signedIn, true);
  assert.deepEqual(existing.log.map(entry => entry[0]), ['signIn.create', 'prepareFirstFactor', 'attemptFirstFactor', 'attemptFirstFactor', 'setActive']);
  const fresh = fakeClerk({ known: false }), newcomer = createAccount({ clerk: fresh });
  assert.equal(await newcomer.sendCode('kabir@example.test'), 'signUp');
  await newcomer.verifyCode('111111');
  assert.deepEqual(fresh.log.at(-1), ['setActive', 'sess_2']);
  await newcomer.signOut();
  assert.equal(newcomer.signedIn, false);
  const stuck = createAccount({ clerk: fakeClerk({ status: 'needs_second_factor' }) });
  await stuck.sendCode('asha@example.test');
  await assert.rejects(stuck.verifyCode('123456'), /another sign-in step/);
  await assert.rejects(createAccount({ clerk: fakeClerk() }).verifyCode('123456'), /new code first/);
});

// Model Clerk's mutable signup resource, including a verified email with a missing password.
function verifiedSignupClerk({ completeOnUpdate = true } = {}) {
  const clerk = fakeClerk({ known: false });
  const resource = {
    status: 'missing_requirements', missingFields: ['password'],
    verifications: { emailAddress: { status: 'unverified' } },
    async prepareEmailAddressVerification() {},
    async attemptEmailAddressVerification() {
      clerk.log.push(['verify']);
      if (this.verifications.emailAddress.status === 'verified') throw Error('This verification has already been verified.');
      this.verifications.emailAddress.status = 'verified';
      return this;
    },
    async update(fields) {
      assert.deepEqual(fields, {}, 'never invent required account fields');
      clerk.log.push(['update']);
      if (completeOnUpdate) { this.status = 'complete'; this.createdSessionId = 'sess_verified'; this.missingFields = []; }
      return this;
    },
  };
  clerk.client.signUp.create = async () => resource;
  return { clerk, resource };
}

test('verified signup completes remaining setup without sending its OTP twice', async () => {
  const { clerk } = verifiedSignupClerk(), account = createAccount({ clerk });
  await account.sendCode('asha@example.test');
  await account.verifyCode('123456');
  assert.deepEqual(clerk.log.filter(([name]) => name !== 'signIn.create'), [['verify'], ['update'], ['setActive', 'sess_verified']]);
  assert.equal(account.signedIn, true);
});

test('a still-required field blocks activation, and Continue resumes the verified signup', async () => {
  const { clerk, resource } = verifiedSignupClerk({ completeOnUpdate: false }), account = createAccount({ clerk });
  await account.sendCode('asha@example.test');
  await assert.rejects(account.verifyCode('123456'), /email is verified.*setup is incomplete/);
  assert.equal(account.signedIn, false);
  resource.update = async () => ({ status: 'complete', createdSessionId: 'sess_resumed' });
  await account.verifyCode('123456');
  assert.equal(clerk.log.filter(([name]) => name === 'verify').length, 1);
  assert.deepEqual(clerk.log.at(-1), ['setActive', 'sess_resumed']);
});

test('an already-verified resource skips OTP verification entirely', async () => {
  const { clerk, resource } = verifiedSignupClerk(), account = createAccount({ clerk });
  await account.sendCode('asha@example.test');
  resource.verifications.emailAddress.status = 'verified';
  await account.verifyCode('');
  assert.equal(clerk.log.some(([name]) => name === 'verify'), false);
  assert.equal(account.signedIn, true);
});

test('failed session activation retries the accepted session, without another code attempt', async () => {
  for (const known of [true, false]) {
    const clerk = fakeClerk({ known }), account = createAccount({ clerk });
    const activate = clerk.setActive; let calls = 0;
    clerk.setActive = async args => { if (++calls === 1) throw Error('Network interrupted'); return activate(args); };
    await account.sendCode('asha@example.test');
    await assert.rejects(account.verifyCode('123456'), /code was accepted/);
    await account.verifyCode('');
    assert.equal(clerk.log.filter(([name]) => name.startsWith('attempt')).length, 1);
    assert.equal(account.signedIn, true);
  }
});

test('an interrupted verified signup update resumes without repeating email verification', async () => {
  const { clerk, resource } = verifiedSignupClerk(), account = createAccount({ clerk });
  const update = resource.update; let calls = 0;
  resource.update = async fields => { if (++calls === 1) throw Error('Network interrupted'); return update.call(resource, fields); };
  await account.sendCode('asha@example.test');
  await assert.rejects(account.verifyCode('123456'), /email is verified/);
  await account.verifyCode('');
  assert.equal(clerk.log.filter(([name]) => name === 'verify').length, 1);
  assert.equal(account.signedIn, true);
});

test('an already-verified error alone never proves email verification or grants a session', async () => {
  const { clerk, resource } = verifiedSignupClerk(), account = createAccount({ clerk });
  resource.attemptEmailAddressVerification = async () => { throw Object.assign(Error('verified'), { errors: [{ longMessage: 'This verification has already been verified.' }] }); };
  await account.sendCode('asha@example.test');
  await assert.rejects(account.verifyCode('123456'), /already been verified/);
  assert.equal(clerk.log.some(([name]) => name === 'update' || name === 'setActive'), false);
  assert.equal(account.signedIn, false);
});

test('duplicate submits share verification and activation', async () => {
  const clerk = fakeClerk(), account = createAccount({ clerk });
  const create = clerk.client.signIn.create; let finish;
  clerk.client.signIn.create = async args => {
    const resource = await create(args);
    resource.attemptFirstFactor = () => { clerk.log.push(['verify']); return new Promise(resolve => { finish = resolve; }); };
    return resource;
  };
  await account.sendCode('asha@example.test');
  const first = account.verifyCode('123456'), second = account.verifyCode('123456');
  finish({ status: 'complete', createdSessionId: 'sess_once' });
  await Promise.all([first, second]);
  assert.equal(clerk.log.filter(([name]) => name === 'verify').length, 1);
  assert.equal(clerk.log.filter(([name]) => name === 'setActive').length, 1);
});

test('closing during verified signup completion cannot activate or replace a newer attempt', async () => {
  const { clerk, resource } = verifiedSignupClerk(), account = createAccount({ clerk }); let finish;
  resource.update = () => new Promise(resolve => { finish = resolve; });
  await account.sendCode('asha@example.test');
  const old = account.verifyCode('123456');
  await new Promise(resolve => setImmediate(resolve));
  account.cancelCode();
  await account.sendCode('kabir@example.test');
  finish({ status: 'complete', createdSessionId: 'sess_old' });
  await assert.rejects(old, /cancelled/);
  assert.equal(account.waitingForCode, true);
  assert.equal(account.signedIn, false);
});

test('sign-in: the profile is fetched with the Clerk session token, and errors keep their field', async () => {
  const clerk = fakeClerk(), account = createAccount({ clerk, fetcher: async (url, options) => {
    assert.equal(url, '/api/profile');
    assert.equal(options.headers.Authorization, 'Bearer tok');
    if (options.method === 'GET') return Response.json({ profile: { id: 'p1', handle: null, displayName: null } });
    return Response.json({ error: 'That username is taken. Try another.', field: 'handle' }, { status: 409 });
  } });
  await assert.rejects(account.profile(), /Sign in again/);
  await account.sendCode('asha@example.test');await account.verifyCode('123456');
  assert.deepEqual(await account.profile(), { id: 'p1', handle: null, displayName: null });
  await assert.rejects(account.saveProfile({ handle: 'asha' }), error => error.status === 409 && error.field === 'handle');
});

test('the CSP allows Clerk and Turnstile, no inline code, and vercel.json matches the local server', () => {
  const policy = contentSecurityPolicy(), vercel = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
  assert.equal(vercel.headers[0].headers.find(h => h.key === 'Content-Security-Policy').value, policy);
  assert.match(policy, /script-src 'self' https:\/\/\*\.clerk\.accounts\.dev https:\/\/clerk\.voicesplit\.myfingrid\.com https:\/\/challenges\.cloudflare\.com https:\/\/\*\.protect\.clerk\.com;/);
  assert.match(policy, /frame-src https:\/\/challenges\.cloudflare\.com https:\/\/\*\.protect\.clerk\.com;/);
  assert.match(policy, /connect-src [^;]* https:\/\/\*\.protect\.clerk\.com:\*;/, 'Device Intelligence requires non-default HTTPS ports too');
  assert.doesNotMatch(policy, /unsafe-inline|unsafe-eval/);
  assert.match(contentSecurityPolicy('clerk.example.in'), /connect-src [^;]* https:\/\/clerk\.example\.in(?: |;)/);
  assert.ok(vercel.functions['api/profile.js']);
});

test('closing sign-in cancels late code preparation and verification without activating a session', async () => {
  const clerk = fakeClerk(); let finish;
  const create = clerk.client.signIn.create;
  clerk.client.signIn.create = async args => { const resource = await create(args); resource.prepareFirstFactor = () => new Promise(resolve => { finish = resolve; }); return resource; };
  const account = createAccount({ clerk }), pending = account.sendCode('asha@example.test');
  await new Promise(resolve => setImmediate(resolve)); account.cancelCode(); finish(); await assert.rejects(pending, /cancelled/);
  assert.equal(account.waitingForCode, false);
  const other = fakeClerk(), createOther = other.client.signIn.create;
  other.client.signIn.create = async args => { const resource = await createOther(args); resource.attemptFirstFactor = () => new Promise(resolve => { finish = resolve; }); return resource; };
  const next = createAccount({ clerk: other }); await next.sendCode('asha@example.test'); const verifying = next.verifyCode('123456'); next.cancelCode(); finish({ status: 'complete', createdSessionId: 'sess_1' });
  await assert.rejects(verifying, /cancelled/); assert.equal(next.signedIn, false);
});

test('a token arriving after an account switch cannot send profile or UPI input as the new person', async () => {
  let finish,calls=0;
  const clerk={user:{id:'user_A'},session:{getToken:()=>new Promise(resolve=>{finish=resolve;})}};
  const account=createAccount({clerk,fetcher:async()=>{calls++;return Response.json({});}});
  const saving=account.saveUpi('asha@ybl');clerk.user={id:'user_B'};clerk.session={getToken:async()=> 'other'};finish('old');
  await assert.rejects(saving,/account changed/);assert.equal(calls,0);
});


test('production Clerk keys keep sign-in on their configured domain, without navigating saved ledgers', async () => {
  const key = 'pk_live_' + Buffer.from('clerk.voicesplit.myfingrid.com$').toString('base64');
  for (const host of ['myfingrid-voice-split.vercel.app', 'localhost', 'voicesplit.myfingrid.com.evil.example']) assert.equal(productionSignInUrl(key, host), 'https://voicesplit.myfingrid.com/');
  for (const host of ['voicesplit.myfingrid.com', 'sub.voicesplit.myfingrid.com']) assert.equal(productionSignInUrl(key, host), null);
  assert.equal(productionSignInUrl(PUBLISHABLE, 'preview.vercel.app'), null);
  let touched = false;
  await assert.rejects(loadClerk({publishableKey:key,win:{location:{hostname:'myfingrid-voice-split.vercel.app'}},doc:{createElement(){touched=true;}}}), /voicesplit.myfingrid.com/);
  assert.equal(touched,false, 'no provider script or request on the unsupported host');
});
test('non-JSON sign-in failures show readable recovery guidance and do not fall through to sign-up', async () => {
  const clerk=fakeClerk();clerk.client.signIn.create=async()=>{throw new SyntaxError('Unexpected token T, The page could not be found');};
  const account=createAccount({clerk});
  await assert.rejects(account.sendCode('asha@example.test'),error=>/sign-in service/i.test(error.message)&&!/Unexpected token/.test(error.message));
  assert.equal(account.waitingForCode,false);assert.equal(clerk.log.length,0);
});


test('a profile response arriving after an account switch is discarded',async()=>{
  const clerk=fakeClerk(),account=createAccount({clerk,fetcher:()=>new Promise(resolve=>{finish=resolve;})});let finish;
  await account.sendCode('asha@example.test');await account.verifyCode('123456');
  const loading=account.profile();await new Promise(resolve=>setImmediate(resolve));
  clerk.user={id:'user_other'};clerk.session={getToken:async()=> 'other'};
  finish(Response.json({profile:{id:'old',handle:'asha_i'}}));
  await assert.rejects(loading,/account changed/);
});
