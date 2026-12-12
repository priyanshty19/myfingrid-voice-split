// Server-only database calls for the webhook, demo and profile handlers (plan decision 7). The service-role key comes from the
// server environment and is never imported by public/ files, written to the build or logged.
const PROJECT = 'https://jedpanaruusromvzvuzv.supabase.co';

// Null when the server khata is not configured (local and Docker runs keep the browser-only khata).
export function serviceDatabase(env = process.env, fetcher = fetch) {
  const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (url !== PROJECT) throw Object.assign(new Error('Server khata is not configured.'), { status: 503 });
  // Legacy service-role JWTs also go in Authorization; newer secret keys travel only as the apikey header.
  const headers = { apikey: key, 'Content-Type': 'application/json', ...(key.split('.').length === 3 ? { Authorization: `Bearer ${key}` } : {}) };
  async function rpc(name, args) {
    const response = await fetcher(`${url}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args), signal: AbortSignal.timeout(5000) });
    // A function returning void answers with no body (204).
    if (response.ok) { const text = await response.text(); return text ? JSON.parse(text) : null; }
    let code = null;
    try { code = (await response.json())?.code ?? null; } catch { /* The status is enough. */ }
    throw Object.assign(new Error('The khata database did not answer.'), { code, status: 502 });
  }
  return {
    personalGroups: (clerkUserId, action) => action.action==='list'
      ? rpc('personal_account_overview',{clerk_user:clerkUserId}).catch(error=>{
        // A staggered rollout still has a working directory before the read-only RPC is installed.
        if(error.code==='PGRST202')return rpc('personal_groups_request',{clerk_user:clerkUserId,command:action});
        throw error;
      })
      : rpc(action.action==='saveExpenses' ? 'personal_ledger_request' : ['ledger','shareQr','recipientQr','reportPayment','answerPayment'].includes(action.action) ? 'personal_settlement_request' : 'personal_groups_request', { clerk_user: clerkUserId, command: action }),
    // The one khata holding this pay link. Two khatas holding it (a link disputed before the link-claims migration) is
    // refused rather than guessed, with 409 so a provider retries once the owner settles which khata it belongs to.
    async find({ reference = null, token = null }) {
      const rows = await rpc('khata_service_find', { reference, link_token: token });
      if (Array.isArray(rows) && rows.length > 1) throw Object.assign(new Error('This pay link is held by two khatas, so nothing was applied. It waits until the owner settles which one it belongs to.'), { code: 'ambiguous', status: 409 });
      return Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
    },
    // Voice Split profiles (lib/profile-endpoint.js): found or created by the verified Clerk user id only.
    async profileFor(clerkUserId) {
      const rows = await rpc('profile_for_clerk', { clerk_user: clerkUserId });
      if (!Array.isArray(rows) || rows.length !== 1) throw Object.assign(new Error('The profile database did not answer.'), { code: null, status: 502 });
      return rows[0];
    },
    // Sets the fields given (creating the profile if needed); a taken username fails with code 23505.
    async updateProfile(clerkUserId, { displayName = null, handle = null }) {
      const rows = await rpc('profile_update', { clerk_user: clerkUserId, new_display_name: displayName, new_handle: handle });
      if (!Array.isArray(rows) || rows.length !== 1) throw Object.assign(new Error('The profile database did not answer.'), { code: null, status: 502 });
      return rows[0];
    },
    // The encrypted UPI ID of the profile for this verified Clerk user (lib/upi-endpoint.js); creates the profile if needed.
    async upiFor(clerkUserId) {
      const rows = await rpc('profile_upi_get', { clerk_user: clerkUserId });
      if (!Array.isArray(rows) || rows.length !== 1) throw Object.assign(new Error('The profile database did not answer.'), { code: null, status: 502 });
      return rows[0];
    },
    async setUpi(clerkUserId, profileId, { ciphertext, iv, keyVersion }) {
      const rows = await rpc('profile_upi_set', { clerk_user: clerkUserId, expected_profile: profileId, ciphertext, iv, key_version: keyVersion });
      if (!Array.isArray(rows) || rows.length !== 1) throw Object.assign(new Error('The profile database did not answer.'), { code: null, status: 502 });
    },
    async clearUpi(clerkUserId) { await rpc('profile_upi_clear', { clerk_user: clerkUserId }); },
    // Shops on a Voice Split account (lib/khata-endpoint.js), always found by the verified Clerk user id.
    async merchantFor(clerkUserId, withKhata = true) {
      const rows = await rpc('merchant_khata_get', { clerk_user: clerkUserId, with_khata: withKhata });
      return Array.isArray(rows) && rows.length === 1 ? rows[0] : null;
    },
    // 23505 when the account already has a shop, or the khata holds another khata's pay link.
    async createMerchant(clerkUserId, khata) { return (await rpc('merchant_khata_create', { clerk_user: clerkUserId, new_khata: khata }))[0]; },
    // P0002 when the guest has no khata; 42501 when the id is not an anonymous guest.
    async adoptGuestKhata(clerkUserId, guestId) { return (await rpc('merchant_khata_adopt', { clerk_user: clerkUserId, guest: guestId }))[0]; },
    // Compare-and-swap; 40001 when it changed, 42501 when the account has no shop.
    async saveMerchant(clerkUserId, version, khata) { return (await rpc('merchant_khata_save', { clerk_user: clerkUserId, expected_version: version, new_khata: khata }))[0]; },
    // Staff (plan B3). Owner actions fail with 42501 for anyone else; 54000 at 10 open invitations.
    async teamFor(clerkUserId) { const rows = await rpc('merchant_team', { clerk_user: clerkUserId }); return Array.isArray(rows) ? rows : []; },
    async invite(clerkUserId, email) { await rpc('merchant_invite', { clerk_user: clerkUserId, invitee: email }); },
    async revokeInvite(clerkUserId, email) { await rpc('merchant_invite_revoke', { clerk_user: clerkUserId, invitee: email }); },
    // P0002 when that person is not staff in the caller's shop.
    async removeMember(clerkUserId, memberId) { await rpc('merchant_member_remove', { clerk_user: clerkUserId, member: memberId }); },
    // Invitations for addresses the server read from Clerk as verified, never ones the browser sent.
    async invitesFor(clerkUserId, emails) { const rows = await rpc('merchant_invites_for', { clerk_user: clerkUserId, emails }); return Array.isArray(rows) ? rows : []; },
    // 23505 when the person already has a shop; P0002 when there is no invitation for those addresses.
    async joinMerchant(clerkUserId, merchantId, emails) { return (await rpc('merchant_join', { clerk_user: clerkUserId, target: merchantId, emails }))[0]; },
    // 42501 for an owner.
    async leaveMerchant(clerkUserId) { await rpc('merchant_leave', { clerk_user: clerkUserId }); },
    // Compare-and-swap save; a changed khata fails with code 40001.
    async save(merchantId, version, khata) {
      const rows = await rpc('khata_service_save', { target_merchant: merchantId, expected_version: version, new_khata: khata });
      return rows[0].version;
    },
  };
}
