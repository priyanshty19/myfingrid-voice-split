import config from './auth-config.js';

// Optional sign-in (owner request, 9 December 2026). Clerk is the only sign-up, sign-in and session provider; this
// file holds only the publishable key. Voice Split draws its own email-code forms on Clerk's headless browser script,
// so no Clerk styles or widgets are injected. People who don't sign in keep using the app on this device as before.
// The signed-in person's Voice Split profile (stable id, display name, @username) comes from /api/profile, which
// checks the Clerk session token on the server.
export function frontendApi(publishableKey) {
  const match = /^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/.exec(publishableKey || '');
  if (!match) return null;
  let decoded;
  try { decoded = atob(match[1].replaceAll('-', '+').replaceAll('_', '/')); } catch { return null; }
  if (!decoded.endsWith('$')) return null;
  const host = decoded.slice(0, -1);
  return /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host) ? host : null;
}
// A production Clerk instance only accepts its own site family. Never redirect a device-local ledger automatically.
export function productionSignInUrl(publishableKey, hostname) {
  const host = frontendApi(publishableKey);
  if (!publishableKey?.startsWith('pk_live_') || !host?.startsWith('clerk.') || !hostname) return null;
  const site = host.slice('clerk.'.length);
  return hostname === site || hostname.endsWith('.' + site) ? null : `https://${site}/`;
}
export const signInSite = productionSignInUrl(config.publishableKey, globalThis.location?.hostname);
export const accountEnabled = Boolean(frontendApi(config.publishableKey));
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/u;

// Loads Clerk's headless browser script from the instance's own Frontend API (allowed by the CSP), once.
export async function loadClerk({ publishableKey = config.publishableKey, doc = document, win = window } = {}) {
  const host = frontendApi(publishableKey);
  if (!host) throw Error('Sign-in is not configured.');
  const site = productionSignInUrl(publishableKey, win.location?.hostname);
  if (site) throw Error(`Sign in on ${new URL(site).hostname}. This address cannot use the production sign-in service.`);
  if (!win.Clerk) await new Promise((resolve, reject) => {
    const script = doc.createElement('script');
    Object.assign(script, { src: `https://${host}/npm/@clerk/clerk-js@6/dist/clerk.browser.js`, async: true, crossOrigin: 'anonymous' });
    script.dataset.clerkPublishableKey = publishableKey;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(Error('Sign-in could not load. Check your connection, then tap Sign in to try again.')); };
    doc.head.append(script);
  });
  await win.Clerk.load();
  return win.Clerk;
}
// Clerk errors carry a list of {code, longMessage}; show its words, never a raw object.
const clerkCode = (error, code) => error?.errors?.some?.(item => item?.code === code);
const readable = (error, fallback) => Error(error?.name === 'SyntaxError' ? 'The sign-in service returned an unexpected response. Reload and try again on voicesplit.myfingrid.com.' : error?.errors?.[0]?.longMessage || error?.errors?.[0]?.message || fallback);

export function createAccount({ clerk, fetcher = fetch }) {
  let pending = null, generation = 0;
  async function api(method, body, path = '/api/profile') {
    const session=clerk.session,userId=clerk.user?.id,token=await session?.getToken();
    if (!token) throw Error('Sign in again to see your profile.');
    if(clerk.session!==session||clerk.user?.id!==userId)throw Error('Your account changed. Please try again.');
    const response = await fetcher(path, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    let value = {};
    try { value = await response.json(); } catch { /* The status says enough. */ }
    if(clerk.session!==session||clerk.user?.id!==userId)throw Error('Your account changed. Please try again.');
    if (!response.ok) throw Object.assign(Error(value.error || 'Your profile could not be loaded. Try again.'), { status: response.status, field: value.field ?? null });
    return path === '/api/profile' ? value.profile : value.upi;
  }
  return {
    get identity() { return clerk.user?.id || null; },
    get signedIn() { return Boolean(clerk.user && clerk.session); },
    get waitingForCode() { return Boolean(pending); },
    // An existing account gets a sign-in code; a new email gets a sign-up code. Either way the person types the code.
    async sendCode(email) {
      const address = String(email ?? '').trim();
      if (!EMAIL.test(address)) throw Error('Enter a valid email address.');
      pending = null; const ticket = ++generation;
      try {
        const signIn = await clerk.client.signIn.create({ identifier: address });
        if(ticket!==generation)throw Error('Sign-in cancelled.');
        const factor = signIn.supportedFirstFactors?.find(item => item.strategy === 'email_code');
        if (!factor) throw Error('Email codes are not turned on for this account.');
        await signIn.prepareFirstFactor({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
        if(ticket!==generation)throw Error('Sign-in cancelled.');
        pending = { kind: 'signIn', resource: signIn };
        return 'signIn';
      } catch (error) {
        if (!clerkCode(error, 'form_identifier_not_found')) throw error instanceof Error && !error.errors && error.name !== 'SyntaxError' ? error : readable(error, 'The code could not be sent. Try again.');
      }
      if(ticket!==generation)throw Error('Sign-in cancelled.');
      try {
        const signUp = await clerk.client.signUp.create({ emailAddress: address });
        if(ticket!==generation)throw Error('Sign-in cancelled.');
        await signUp.prepareEmailAddressVerification({ strategy: 'email_code' });
        if(ticket!==generation)throw Error('Sign-in cancelled.');
        pending = { kind: 'signUp', resource: signUp };
        return 'signUp';
      } catch (error) { throw readable(error, 'The code could not be sent. Try again.'); }
    },
    async verifyCode(code) {
      if (!pending) throw Error('Ask for a new code first.');
      const ticket = generation, attempt = pending;
      // Repeated submits share a turn; a verified OTP must never be submitted again after activation fails.
      if (attempt.verifying) return attempt.verifying;
      const current = () => {
        if (ticket !== generation || pending !== attempt) throw Error('Sign-in cancelled.');
      };
      const run = async () => {
        let result = attempt.result || attempt.resource;
        const emailVerified = () => attempt.kind === 'signUp' && result?.verifications?.emailAddress?.status === 'verified';
        if (result?.status !== 'complete' && !emailVerified()) {
          const value = String(code ?? '').replace(/\s+/gu, '');
          if (!/^\d{6}$/u.test(value)) throw Error('Enter the 6-digit code from the email.');
          try {
            result = attempt.kind === 'signIn'
              ? await attempt.resource.attemptFirstFactor({ strategy: 'email_code', code: value })
              : await attempt.resource.attemptEmailAddressVerification({ code: value });
          } catch (error) { throw readable(error, 'That code didn’t work. Check it or ask for a new one.'); }
          current();
          attempt.result = result;
        }
        if (result?.status === 'missing_requirements' && emailVerified()) {
          // Re-evaluate a verified signup after the instance's required fields have been corrected.
          const resource = typeof result.update === 'function' ? result : attempt.resource;
          if (typeof resource.update === 'function') {
            try { result = await resource.update({}); }
            catch (error) { throw readable(error, 'Your email is verified. Account setup could not finish. Tap Continue to retry.'); }
            current();
            attempt.result = result;
          }
        }
        current();
        if (result?.status !== 'complete' || !result.createdSessionId) {
          if (emailVerified()) throw Error('Your email is verified, but account setup is incomplete. Tap Continue to retry; if this persists, contact support.');
          throw Error('This account needs another sign-in step that Voice Split doesn’t support yet.');
        }
        try { await clerk.setActive({ session: result.createdSessionId }); }
        catch { throw Error('Your code was accepted, but sign-in could not finish. Tap Continue to retry.'); }
        current();
        pending = null;
      };
      attempt.verifying = run();
      try { return await attempt.verifying; }
      finally { attempt.verifying = null; }
    },
    cancelCode() { generation++; pending = null; },
    // The Clerk session token for this app's own endpoints (/api/khata); null when signed out.
    sessionToken: async () => (await clerk.session?.getToken()) || null,
    // Payout approval for a shop needs an email code from the last 5 minutes (plan B2′): Clerk re-checks the signed-in
    // person with a fresh code, and the next session token carries the new verification age (fva). Clerk versions
    // without re-verification get the sign-in-again route instead.
    async startReverify() {
      const session = clerk.session;
      if (!session) throw Object.assign(Error('Sign in again to approve.'), { code: 'signin' });
      if (typeof session.startVerification !== 'function') throw Object.assign(Error('Sign out and sign in again with an email code, then approve within 5 minutes.'), { code: 'signin' });
      try {
        const verification = await session.startVerification({ level: 'first_factor' });
        const factor = verification?.supportedFirstFactors?.find(item => item.strategy === 'email_code');
        if (!factor) throw Error('Email codes are not turned on for this account.');
        await session.prepareFirstFactorVerification({ strategy: 'email_code', emailAddressId: factor.emailAddressId });
      } catch (error) { throw error instanceof Error && !error.errors && error.name !== 'SyntaxError' ? error : readable(error, 'The code could not be sent. Try again.'); }
    },
    async confirmReverify(code) {
      const value = String(code ?? '').replace(/\s+/gu, '');
      if (!/^\d{6}$/u.test(value)) throw Object.assign(Error('Enter the 6-digit code from the email.'), { code: 'code' });
      let result;
      try { result = await clerk.session.attemptFirstFactorVerification({ strategy: 'email_code', code: value }); }
      catch (error) { throw Object.assign(readable(error, 'That code didn’t work. Check it or ask for a new one.'), { code: 'code' }); }
      if (result?.status !== 'complete') throw Object.assign(Error('That code didn’t work. Check it or ask for a new one.'), { code: 'code' });
      await clerk.session.getToken({ skipCache: true });
    },
    async signOut() { generation++; pending = null; await clerk.signOut(); },
    profile: () => api('GET'),
    saveProfile: fields => api('POST', fields),
    // The optional UPI ID: masked by default; the plaintext only on an explicit Show. It never leaves the server otherwise.
    upi: () => api('GET', null, '/api/upi'),
    saveUpi: upiId => api('POST', { upiId }, '/api/upi'),
    revealUpi: () => api('POST', { action: 'reveal' }, '/api/upi'),
    removeUpi: () => api('DELETE', null, '/api/upi'),
  };
}
