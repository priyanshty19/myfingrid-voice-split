import { money } from '../domain.js';
import { openAmounts, outstanding, AFA_FREE_MAX } from './khata-domain.js';
import { amountWords, ENTRY_LABELS, shortDate } from './khata-words.js';
import { createPaymentRequest, requestStatus, reminder, receiveWebhook, acceptEvent, ignoreEvent, inbox } from './reconcile.js';
import { createPaymentLink, simulateEvent, signEvent, OFFLINE_DEMO_SECRET } from './mock-rail.js';
import { parseMoney } from '../numbers.js';
import { createMandate, authorizeMandate, pauseMandate, resumeMandate, revokeMandate, noticeDebit, debitResult, runProblem, openNotice, mandateLine } from './mandates.js';

// Collect screen (plan sections 6.3 and 7.1): a pay link and QR for a customer's udhaar, reminder links the merchant
// sends, and the demo console that sends simulated, signed UPI events through reconciliation. Works offline.
const STATUS = {
  open: due => `Waiting for payment · ${money(due)} due`,
  partially_paid: (due, paid) => `Part paid: ${money(paid)} received, ${money(due)} still due`,
  paid: () => 'The requested amount was paid in full.',
  cleared: () => 'Settled another way, so nothing is due on this link.',
  expired: () => 'This link expired. Create a new one.',
};
const LIVE = ['open', 'partially_paid'];

export function createCollectScreen({ doc, getStore, openDialog, today, now = () => new Date(), origin, commit, onChange, toast }) {
  const $ = id => doc.getElementById(id);
  let partyId = null, requested = null, createError = '', link = null, lastEvent = null, busy = false, seen = new Map();
  const flashing = new Set();
  const indiaDay = instant => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(instant));
  const state = () => getStore().state;

  function activeLink(s) {
    const amount = requested ?? outstanding(s, partyId, 'receivable');
    return [...s.paymentRequests].reverse().find(r => {
      if (r.partyId !== partyId) return false;
      const { due, status } = requestStatus(s, r, today());
      return LIVE.includes(status) && due === amount;
    }) ?? null;
  }
  function open(id, amount = null) {
    partyId = id; requested = amount; createError = ''; lastEvent = null; seen = new Map();
    const s = state(), party = s.parties.find(p => p.id === id);
    if (!party) return false;
    link = activeLink(s);
    render();
    if (!$('khataCollectDialog').open) openDialog($('khataCollectDialog'));
    return true;
  }

  // Draws the QR from the library's module grid as one SVG path, without injecting markup.
  async function drawQr(text) {
    const svg = $('collectQr');
    try {
      const { default: qrcode } = await import('../vendor/qrcode.js');
      const qr = qrcode(0, 'M');
      qr.addData(text); qr.make();
      const size = qr.getModuleCount(), quiet = 2;
      let d = '';
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) d += `M${x + quiet},${y + quiet}h1v1h-1z`;
      const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      svg.setAttribute('viewBox', `0 0 ${size + quiet * 2} ${size + quiet * 2}`);
      svg.replaceChildren(path);
      svg.setAttribute('aria-label', 'QR code for the simulated pay link');
    } catch { svg.replaceChildren(); svg.setAttribute('aria-label', 'QR code unavailable. Use the link below.'); }
  }

  function render() {
    if (!partyId) return;
    const s = state(), party = s.parties.find(p => p.id === partyId), open = openAmounts(s), day = today();
    const status = link ? requestStatus(s, link, day) : null;
    const outstandingAmount = outstanding(s, partyId, 'receivable');
    const due = status?.due ?? requested ?? outstandingAmount;
    $('collectHeading').textContent = party.displayName;
    $('collectAmount').textContent = money(due);
    $('collectWords').textContent = due ? `· ${amountWords(due)}` : '';
    $('collectStatus').textContent = createError || (status ? STATUS[status.status](status.due, status.paid)
      : due > outstandingAmount ? `The balance is now ${money(outstandingAmount)}. Start a new request for that amount or less.`
      : due ? `Create a simulated pay link for ${money(due)}. Customer balance: ${money(outstandingAmount)}.` : `Nothing is due from ${party.displayName}.`);
    const ids = link ? link.entryIds : s.entries.filter(e => e.partyId === partyId && e.type === 'credit_sale' && (open.get(e.id) ?? 0) > 0).map(e => e.id);
    $('collectEntries').replaceChildren(...ids.map(id => s.entries.find(e => e.id === id)).filter(Boolean).map(entry => {
      const left = open.get(entry.id) ?? 0, label = left === 0 ? 'Settled' : left < entry.amount ? `Part paid · ${money(left)} open` : 'Unpaid';
      const row = doc.createElement('li'), info = doc.createElement('div'), amount = doc.createElement('div');
      row.className = 'khata-ledger-row';
      // A row that just turned Settled flashes once: the stage moment of a live settlement.
      if (seen.has(entry.id) && seen.get(entry.id) !== label && label === 'Settled') { flashing.add(entry.id); setTimeout(() => flashing.delete(entry.id), 1600); }
      if (flashing.has(entry.id)) row.classList.add('settle-flash');
      seen.set(entry.id, label);
      const strong = doc.createElement('strong'), small = doc.createElement('small');
      strong.textContent = [ENTRY_LABELS[entry.type], entry.item].filter(Boolean).join(' · ');
      small.textContent = `${shortDate(entry.occurredOn)}${entry.dueOn ? ` · due ${shortDate(entry.dueOn)}` : ''} · ${label}`;
      info.append(strong, small);
      amount.className = 'khata-ledger-amount';
      const value = doc.createElement('strong'); value.textContent = money(entry.amount);
      amount.append(value);
      row.append(info, amount);
      return row;
    }));
    const live = Boolean(status && LIVE.includes(status.status));
    $('createLink').hidden = live || due === 0;
    $('createLink').disabled = busy || due > outstandingAmount;
    $('collectLink').hidden = !live;
    if (live) {
      const { shortUrl, qrPayload } = createPaymentLink({ request: link, origin });
      const message = reminder({ merchant: s.merchant, party, due: status.due, link: shortUrl, partial: status.due < outstandingAmount });
      $('collectRef').textContent = link.referenceId;
      $('collectExpiry').textContent = shortDate(link.expiresOn);
      $('collectUrl').href = shortUrl;
      $('remindWhatsapp').href = message.whatsapp;
      $('remindSms').href = message.sms;
      if ($('collectQr').dataset.payload !== qrPayload) { $('collectQr').dataset.payload = qrPayload; void drawQr(qrPayload); }
    }
    for (const button of $('khataCollectDialog').querySelectorAll('[data-sim]')) button.disabled = busy || (button.dataset.sim === 'duplicate' ? !lastEvent : button.dataset.sim !== 'unknown' && !live);
    renderAutopay(s, party);
  }

  // AutoPay (Phase 11 stretch, simulated): set up, the customer's one-time approval, the pre-debit notice, the bank's answer.
  const mandateFor = s => [...(s.mandates ?? [])].reverse().find(m => m.partyId === partyId) ?? null;
  function renderAutopay(s, party) {
    const m = mandateFor(s), live = Boolean(m && ['created', 'authorized', 'paused'].includes(m.status)), notice = m && openNotice(m);
    $('autopay').hidden = !['customer', 'both'].includes(party.kind);
    $('autopayStatus').textContent = m ? mandateLine(m, now()) : 'No AutoPay for this customer.';
    $('autopayForm').hidden = live;
    const ready = Boolean(notice) && !runProblem(m, notice, now());
    const show = { approve: m?.status === 'created', notice: m?.status === 'authorized' && !notice, success: ready, failed: ready, pause: m?.status === 'authorized', resume: m?.status === 'paused', cancel: live };
    for (const button of $('autopayActions').querySelectorAll('[data-autopay]')) { button.hidden = !show[button.dataset.autopay]; button.disabled = busy; }
  }
  async function autopay(action) {
    if (busy || !partyId) return;
    busy = true; render();
    try {
      const s = state(), m = mandateFor(s), at = now(), newId = () => crypto.randomUUID();
      let save, message, result = null;
      if (action === 'create') {
        ({ save } = createMandate(s, partyId, { amount: parseMoney($('autopayAmount').value), dayOfMonth: Number($('autopayDay').value), now: at, newId }));
        message = 'AutoPay set up. The customer approves it once in their UPI app (simulated).';
      } else if (action === 'notice') {
        result = noticeDebit(s, m, { now: at, newId });
        save = result.save;
        message = result.ended ? 'This AutoPay has ended.' : result.debit.status === 'link' ? `Above ${money(AFA_FREE_MAX)} a debit needs the customer’s UPI PIN, so a pay link for what they owe went out instead.` : `Pre-debit notice sent: ${money(result.debit.amount)} on ${shortDate(result.debit.dueOn)}.`;
      } else if (action === 'success' || action === 'failed') {
        save = debitResult(s, m, { outcome: action, now: at });
        message = action === 'success' ? `${money(m.amount)} debited (simulated) and settled.` : 'The bank declined the debit (simulated). Balance unchanged.';
      } else {
        save = { approve: authorizeMandate, pause: pauseMandate, resume: resumeMandate, cancel: revokeMandate }[action](m, at);
        message = { approve: 'The customer approved AutoPay with their UPI PIN (simulated).', pause: 'AutoPay paused.', resume: 'AutoPay resumed.', cancel: 'AutoPay cancelled.' }[action];
      }
      await commit(save);
      if (result?.paymentRequest) link = result.paymentRequest;
      toast(message); onChange();
    } catch (error) { toast(error.message); }
    finally { busy = false; render(); }
  }

  async function createLink() {
    if (busy || !partyId) return;
    const id = partyId, store = getStore();
    busy = true; createError = ''; render();
    try {
      const { paymentRequest, save } = createPaymentRequest(store.state, id, { now: now(), newId: () => crypto.randomUUID(), amount: requested });
      if (save) await commit(save);
      if (partyId === id && getStore() === store) link = paymentRequest;
      onChange();
    } catch (error) { if (partyId === id) createError = error.message; }
    finally { busy = false; render(); }
  }

  // Simulated money: build the provider event, sign it, then verify, match and save exactly as a webhook would.
  async function simulate(preset) {
    if (busy || !partyId) return;
    busy = true; render();
    try {
      const at = now();
      const event = preset === 'duplicate' ? lastEvent : simulateEvent({ preset, referenceId: link?.referenceId ?? null, due: link ? requestStatus(state(), link, today()).due : 0, amount: 77700, now: at });
      const signed = await signEvent(event, OFFLINE_DEMO_SECRET, Math.floor(at.getTime() / 1000));
      let result;
      for (let attempt = 0; attempt < 2; attempt++) {
        result = await receiveWebhook(state(), signed.rawBody, signed.headers, { secret: OFFLINE_DEMO_SECRET, now: at });
        try { if (result.save) await commit(result.save); break; }
        catch (error) { if (error.code !== 'conflict' || attempt) throw error; }
      }
      lastEvent = event;
      const utr = event.utr ? `${event.utr.slice(0, 7)}…` : 'none';
      const s = state(), named = id => s.parties.find(p => p.id === id)?.displayName;
      toast({
        applied: `${money(event.amountPaise)} received · UTR ${utr} (simulated)`,
        attached: `Matched to the payment you already recorded. UTR ${utr} added; no second entry.`,
        duplicate: `Same UTR already recorded. Nothing changed.`,
        repeat: 'Duplicate webhook ignored. Nothing changed.',
        suggested: `${money(event.amountPaise)} from an unknown payer looks like ${named(result.record?.partyId)}. Check Unidentified receipts.`,
        unmatched: `${money(event.amountPaise)} from an unknown payer is waiting in Unidentified receipts.`,
        ignored: 'Event noted. Nothing changed.',
      }[result.status]);
      onChange();
    } catch (error) { $('collectStatus').textContent = error.message; }
    finally { busy = false; render(); }
  }

  // Unidentified receipts on the Khata home.
  function renderInbox() {
    const s = state(), items = inbox(s), customers = s.parties.filter(p => ['customer', 'both'].includes(p.kind));
    $('khataInbox').hidden = !items.length;
    $('khataInboxCount').textContent = items.length ? `${items.length} waiting` : '';
    $('khataInboxList').replaceChildren(...items.map(event => {
      const row = doc.createElement('li'), info = doc.createElement('div'), strong = doc.createElement('strong'), small = doc.createElement('small'), actions = doc.createElement('div');
      row.className = 'khata-ledger-row';
      strong.textContent = `${money(event.amount)} · ${event.utr?.startsWith('SIM') ? 'simulated UPI' : 'UPI'}`;
      small.textContent = `${shortDate(indiaDay(event.occurredAt))} · UTR ${event.utr ? `${event.utr.slice(0, 7)}…` : 'none'}${event.status === 'suggested' ? ` · exact balance of ${s.parties.find(p => p.id === event.partyId)?.displayName}` : ''}`;
      info.append(strong, small);
      actions.className = 'choices';
      const button = (label, data) => { const b = doc.createElement('button'); b.type = 'button'; b.className = 'button'; b.textContent = label; Object.assign(b.dataset, data); return b; };
      if (event.status === 'suggested') actions.append(button(`Accept for ${s.parties.find(p => p.id === event.partyId)?.displayName}`, { accept: event.eventId, party: event.partyId }));
      else {
        const select = doc.createElement('select');
        select.setAttribute('aria-label', 'Customer who paid');
        select.append(...customers.map(p => { const o = doc.createElement('option'); o.value = p.id; o.textContent = p.displayName; return o; }));
        actions.append(select, button('Assign', { assign: event.eventId }));
      }
      actions.append(button('Ignore', { ignore: event.eventId }));
      info.append(actions);
      row.append(info);
      return row;
    }));
  }
  async function resolve(save) {
    try { await commit(save); onChange(); }
    catch (error) { toast(error.message); }
  }
  $('khataInboxList').addEventListener('click', event => {
    const target = event.target.closest('button');
    if (!target) return;
    if (target.dataset.accept) void resolve(acceptEvent(state(), target.dataset.accept, target.dataset.party, { now: now() }));
    else if (target.dataset.assign) void resolve(acceptEvent(state(), target.dataset.assign, target.previousElementSibling.value, { now: now() }));
    else if (target.dataset.ignore) void resolve(ignoreEvent(target.dataset.ignore));
  });
  $('createLink').addEventListener('click', () => void createLink());
  $('autopayForm').addEventListener('submit', event => { event.preventDefault(); void autopay('create'); });
  for (const button of $('autopayActions').querySelectorAll('[data-autopay]')) button.addEventListener('click', () => void autopay(button.dataset.autopay));
  for (const button of $('khataCollectDialog').querySelectorAll('[data-sim]')) button.addEventListener('click', () => void simulate(button.dataset.sim));
  $('closeCollect').addEventListener('click', () => $('khataCollectDialog').close());
  $('khataCollectDialog').addEventListener('close', () => { partyId = null; requested = null; createError = ''; link = null; lastEvent = null; });

  return { open, render, renderInbox, get partyId() { return partyId; } };
}
