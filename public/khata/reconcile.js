import { money } from '../domain.js';
import { KhataError, openAmounts, outstanding } from './khata-domain.js';
import { addDays } from './due-dates.js';
import { newReference, newToken, randomBytes, isSimulated, verifyWebhook, parseEvent } from './mock-rail.js';

// Collections and automatic reconciliation (plan sections 6.3 and 6.6). Pure functions: each returns the khata save
// request to commit, so the browser demo and (from Phase 9) the server webhook use the same matching and allocation.
const indiaDay = instant => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));
const TWIN_MS = 48 * 60 * 60 * 1000;
const LINK_DAYS = 7;
const versionOf = (state, partyId) => ({ [partyId]: state.parties.find(p => p.id === partyId).version });
const safeId = (prefix, id) => `${prefix}-${id}`.slice(0, 80);

// What a link has collected: money tagged with its reference, plus spoken payments matched to its events.
export function requestStatus(state, request, day) {
  const open = openAmounts(state);
  const tagged = state.entries.filter(e => e.type === 'payment_received' && e.status !== 'void' && e.reference === request.referenceId).reduce((sum, e) => sum + e.amount, 0);
  const attached = state.paymentEvents.filter(e => e.status === 'attached' && e.referenceId === request.referenceId).reduce((sum, e) => sum + e.amount, 0);
  const paid = tagged + attached;
  const stillOpen = request.entryIds.reduce((sum, id) => sum + (open.get(id) ?? 0), 0);
  const due = Math.max(0, Math.min(request.amount - paid, stillOpen));
  const status = paid >= request.amount ? 'paid' : due === 0 ? 'cleared' : day > request.expiresOn ? 'expired' : paid > 0 ? 'partially_paid' : 'open';
  return { status, paid, due };
}

// A link for a customer's open udhaar, oldest due first (at most 20 entries). An unexpired link for the same udhaar
// is reused rather than creating a second reference for the same money.
export function createPaymentRequest(state, partyId, { now, newId, bytes = randomBytes, source = 'manual', amount = null }) {
  const party = state.parties.find(p => p.id === partyId);
  if (!party || !['customer', 'both'].includes(party.kind)) throw new KhataError('party', 'Payment links are for customers.');
  const open = openAmounts(state), day = indiaDay(now);
  const debts = state.entries.filter(e => e.partyId === partyId && e.type === 'credit_sale' && (open.get(e.id) ?? 0) > 0)
    .sort((a, b) => (a.dueOn ?? a.occurredOn).localeCompare(b.dueOn ?? b.occurredOn) || a.occurredOn.localeCompare(b.occurredOn)).slice(0, 20);
  if (!debts.length) throw new KhataError('nothing-due', `Nothing is due from ${party.displayName}.`);
  const available = debts.reduce((sum, d) => sum + open.get(d.id), 0);
  const requested = amount ?? available;
  if (!Number.isSafeInteger(requested) || requested <= 0 || requested > available) {
    throw new KhataError('amount', `Choose an amount from ₹0.01 to ${money(available)} for these entries.`);
  }
  const ids = debts.map(d => d.id).sort().join(' ');
  const current = state.paymentRequests.find(r => {
    if (r.partyId !== partyId || [...r.entryIds].sort().join(' ') !== ids) return false;
    const { status, due } = requestStatus(state, r, day);
    return ['open', 'partially_paid'].includes(status) && due === requested;
  });
  if (current) return { paymentRequest: current, save: null };
  const paymentRequest = {
    id: safeId('pr', newId()), partyId, amount: requested, referenceId: newReference(bytes),
    entryIds: debts.map(d => d.id), token: newToken(bytes), createdAt: now.toISOString(), expiresOn: addDays(day, LINK_DAYS), source,
  };
  return { paymentRequest, save: { requestId: safeId('link', newId()), paymentRequests: [paymentRequest] } };
}

// The reminder the merchant sends from their own WhatsApp or SMS. The app never sends messages itself.
export function reminder({ merchant, party, due, link, partial = false }) {
  const request = partial ? `${merchant.name} ke baaki balance mein se ${money(due)} ka payment request hai` : `${merchant.name} ka ${money(due)} baaki hai`;
  const text = `Namaste ${party.displayName} ji, ${request}. Aap yahan pay kar sakte hain: ${link}${merchant.isDemo ? ' (demo, simulated payment)' : ''}`;
  return { text, whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`, sms: `sms:?&body=${encodeURIComponent(text)}` };
}

// One provider event → what to do (section 6.6). Returns {status, tier, record, save}; save is null when nothing changes.
// T1 a known reference applies the money to that link's udhaar; T2 a known UTR is a duplicate; T3 a spoken payment of the
// same amount for that customer within 48 hours gets the UTR instead of a second entry; T4 one customer whose exact
// balance equals the amount is suggested (the merchant taps); T5 anything else waits in Unidentified receipts.
export function matchEvent(state, event, { now }) {
  if (state.paymentEvents.some(e => e.eventId === event.eventId)) return { status: 'repeat', tier: null, record: null, save: null };
  const receivedAt = now.toISOString(), source = isSimulated(event.utr) ? 'simulation' : 'webhook';
  const record = (status, tier, extra = {}) => ({ ...event, receivedAt, status, tier, entryId: null, partyId: null, ...extra });
  const finish = (status, tier, extra = {}, entries = [], partyId = null) => {
    const rec = record(status, tier, extra);
    return { status, tier, record: rec, save: { requestId: safeId('evt', event.eventId), entries, events: [rec], ...(partyId && entries.length ? { expectedVersions: versionOf(state, partyId) } : {}) } };
  };
  const live = e => e.status !== 'void';
  // A failed or refunded payment that was applied is reversed; status never goes backwards silently.
  if (event.type === 'payment.failed' || event.type === 'refund.processed') {
    const original = event.utr && state.entries.find(e => e.type === 'payment_received' && live(e) && e.utr === event.utr);
    if (!original) return finish('ignored', null);
    // Only a full failure or refund of that same payment reverses it; a partial refund or another link's reference
    // changes nothing by itself. shortcut: partial refunds are not recorded; add them with a real rail.
    if (event.amount !== original.amount || (event.referenceId && original.reference && event.referenceId !== original.reference)) return finish('ignored', null);
    const reversal = { id: safeId('rev', event.eventId), type: 'reversal', reversesId: original.id, partyId: original.partyId, amount: original.amount, occurredOn: indiaDay(event.occurredAt), createdAt: receivedAt, source, description: event.type === 'refund.processed' ? 'Refunded' : 'Payment failed' };
    return finish('applied', 'T1', { entryId: reversal.id, partyId: original.partyId }, [reversal], original.partyId);
  }
  if (event.utr && (state.entries.some(e => live(e) && e.utr === event.utr) || state.paymentEvents.some(e => e.utr === event.utr && e.status !== 'ignored' && e.status !== 'duplicate'))) return finish('duplicate', 'T2');
  const link = event.referenceId && state.paymentRequests.find(r => r.referenceId === event.referenceId);
  if (link) {
    const partyId = link.partyId, at = Date.parse(event.occurredAt);
    const twin = state.entries.find(e => e.partyId === partyId && e.type === 'payment_received' && live(e) && !e.utr && e.amount === event.amount && ['voice', 'manual'].includes(e.source)
      && (!e.method || e.method === 'upi') && Math.abs(Date.parse(e.createdAt) - at) <= TWIN_MS && !state.paymentEvents.some(x => x.status === 'attached' && x.entryId === e.id));
    if (twin) return finish('attached', 'T3', { entryId: twin.id, partyId });
    // Only an open link settles by itself, and only up to what it still has due. A payment on a link that is paid,
    // cleared or expired, or more than is left on it (another link already took that udhaar), waits in Unidentified
    // receipts for the merchant, so a second tap, a replayed checkout or an old QR never settles the same udhaar twice.
    const { status, due } = requestStatus(state, link, indiaDay(event.occurredAt));
    if (!['open', 'partially_paid'].includes(status) || event.amount > due) return finish('unmatched', 'T5');
    const open = openAmounts(state), targets = link.entryIds.filter(id => (open.get(id) ?? 0) > 0);
    const entry = { id: safeId('pay', event.eventId), type: 'payment_received', partyId, amount: event.amount, occurredOn: indiaDay(event.occurredAt), createdAt: receivedAt, source, method: 'upi', utr: event.utr ?? undefined, reference: link.referenceId, ...(targets.length ? { targets } : {}) };
    if (!entry.utr) delete entry.utr;
    return finish('applied', 'T1', { entryId: entry.id, partyId }, [entry], partyId);
  }
  const exact = state.parties.filter(p => ['customer', 'both'].includes(p.kind) && outstanding(state, p.id, 'receivable') === event.amount);
  if (exact.length === 1) return finish('suggested', 'T4', { partyId: exact[0].id });
  return finish('unmatched', 'T5');
}

// Verifies a signed webhook body, then matches it. Unsigned, stale or altered bodies are refused before anything else.
export async function receiveWebhook(state, rawBody, headers, { secret, now }) {
  if (!await verifyWebhook(rawBody, headers, secret, Math.floor(now.getTime() / 1000))) throw new KhataError('signature', 'Payment event signature is not valid.');
  const event = parseEvent(rawBody);
  return { event, ...matchEvent(state, event, { now }) };
}

// The merchant assigns a suggested or unmatched payment to a customer, or ignores it.
export function acceptEvent(state, eventId, partyId, { now }) {
  const event = state.paymentEvents.find(e => e.eventId === eventId);
  if (!event || !['suggested', 'unmatched'].includes(event.status)) throw new KhataError('invalid', 'This payment was already handled.');
  const entry = { id: safeId('pay', eventId), type: 'payment_received', partyId, amount: event.amount, occurredOn: indiaDay(event.occurredAt), createdAt: now.toISOString(), source: isSimulated(event.utr) ? 'simulation' : 'webhook', method: 'upi', ...(event.utr ? { utr: event.utr } : {}), ...(event.referenceId ? { reference: event.referenceId } : {}) };
  return { requestId: safeId('accept', eventId), entries: [entry], eventUpdates: [{ eventId, status: 'applied', entryId: entry.id }], expectedVersions: versionOf(state, partyId) };
}
export const ignoreEvent = eventId => ({ requestId: safeId('ignore', eventId), eventUpdates: [{ eventId, status: 'ignored' }] });
export const inbox = state => state.paymentEvents.filter(e => e.status === 'suggested' || e.status === 'unmatched').slice().reverse();
