import { money } from '../domain.js';
import { createAIRunner } from '../ai-runner.js';
import { KhataFlow } from './khata-flow.js';
import { renderKhataHome, renderPartyLedger } from './khata-ui.js';
import { KHATA_KEY } from './khata-store.js';
import { outstanding } from './khata-domain.js';
import { createCollectScreen } from './collect-ui.js';
import { createPayoutsScreen } from './payouts-ui.js';
import { PinStore } from './pin.js';
import { createGstScreen } from './gst-ui.js';
import { sourceWords } from '../hinglish.js';

// The Business entry dialog: words in, one question at a time, a preview card, then Good to go.
// app.js owns the microphone and routes Business speech here; this module owns the flow, the AI call and saving.
export function createKhataScreen({ doc, getStore, client, openDialog, today, onMode, stopSpeech, locks = globalThis.navigator?.locks, origin = globalThis.location?.origin ?? '', storage = globalThis.localStorage }) {
  const $ = id => doc.getElementById(id);
  let flow = null, saving = false, ledgerParty = null;
  // Tabs share one khata; Web Locks keep two saves from interleaving where the browser supports them.
  const commit = request => locks ? locks.request(KHATA_KEY, () => getStore().commit(request)) : Promise.resolve().then(() => getStore().commit(request));
  let toastTimer = null;
  // A manual popover sits in the top layer, so the message also shows above an open Collect or Payouts dialog.
  function toast(message) {
    const node = $('khataToast'), popover = typeof node.showPopover === 'function';
    node.textContent = message; node.hidden = false;
    if (popover) { if (node.matches(':popover-open')) node.hidePopover(); node.showPopover(); }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (popover && node.matches(':popover-open')) node.hidePopover(); node.hidden = true; }, 6000);
  }
  const collect = createCollectScreen({ doc, getStore, openDialog, today, origin, commit, onChange: refresh, toast });
  const payouts = createPayoutsScreen({ doc, getStore, openDialog, pins: new PinStore(storage), commit, onChange: refresh, toast });
  const gst = createGstScreen({ doc, getStore, openDialog, today, commit, onChange: refresh });
  const runner = createAIRunner({
    client, currentFlow: () => flow, onAction: handle,
    onNotice: message => { $('khataAiStatus').textContent = message; },
    onBusy(active) { if (!flow) return; if (active) $('khataMessage').textContent = 'Understanding your words…'; render(); },
  });
  const isOpen = () => $('khataDialog').open;
  const busy = () => saving || runner.busy;
  const unclear = confidence => confidence === null || !Number.isFinite(confidence) || confidence < 0.65;
  // Heard Hindi shows in Devanagari; the flow reads the Latin words it was shown for unless the box is edited.
  let box = { source: '', shown: '' };
  const showBox = (source, shown = source) => { box = { source, shown }; $('khataWords').value = shown; };
  const boxText = () => { const value = $('khataWords').value; return value === box.shown ? box.source : sourceWords(value, box.source, box.shown); };

  function renderHome() { renderKhataHome(doc, getStore(), today()); collect.renderInbox(); payouts.render(); gst.render(); }
  // After any save: the home, an open ledger and an open collect screen all show the new balances.
  function refresh() { renderHome(); if (ledgerParty && $('khataLedgerDialog').open) showLedger(ledgerParty); collect.render(); }
  // A fresh flow, before the dialog opens (the page button captures first, then opens the dialog).
  function prepare() {
    runner.cancel(); flow?.close();
    flow = new KhataFlow({ store: getStore() });
    showBox(''); $('khataAiStatus').textContent = ''; $('khataVoiceStatus').textContent = '';
    return flow;
  }
  function open(event) {
    if (!flow || ['saved', 'cancelled'].includes(flow.phase)) prepare();
    if (!isOpen()) openDialog($('khataDialog'), event);
    render();
  }

  function render() {
    if (!flow) return;
    const f = flow, working = busy(), p = f.preview, showing = Boolean(p) && ['preview', 'saving'].includes(f.phase);
    if (!runner.busy) $('khataMessage').textContent = saving ? 'Saving…' : f.message;
    $('khataDetail').textContent = [f.detail, f.note].filter(Boolean).join(' ');
    $('khataCaptureNotice').textContent = f.captureNotice || ''; $('khataCaptureNotice').hidden = !f.captureNotice;
    $('khataChoices').replaceChildren(...f.choices.map(choice => {
      const button = doc.createElement('button');
      button.type = 'button'; button.className = 'button'; button.textContent = choice.label; button.disabled = working;
      button.onclick = () => { if (!busy() && flow === f) { stopSpeech(); handle(f.choose(choice.value)); } };
      return button;
    }));
    $('khataPreview').hidden = !showing;
    if (showing) {
      $('khataPreviewLabel').textContent = p.label.toUpperCase();
      $('khataPreviewAmount').textContent = p.amountText;
      $('khataPreviewWords').textContent = `· ${p.amountWords}`;
      const facts = [['Party', p.party], ['Pay to', p.payee], ['Item', p.item], ['GST', p.gst], ['Place of supply', p.placeOfSupply], ['Method', p.method], ['Date', p.date], ['Due', p.due], ['Discount', p.discount], ['Settles', p.settled], ['Advance', p.advance],
        ['Balance', p.balance && `${side(p.balance.before)} → ${side(p.balance.after)}`]].filter(([, value]) => value);
      $('khataPreviewFacts').replaceChildren(...facts.flatMap(([label, value]) => {
        const dt = doc.createElement('dt'), dd = doc.createElement('dd');
        dt.textContent = label; dd.textContent = value;
        return [dt, dd];
      }));
      $('khataPayoutNote').hidden = !p.payout;
      $('khataLargeRow').hidden = !f.large;
      $('khataLargeOk').checked = f.largeOk; $('khataLargeOk').disabled = working;
      $('khataLargeText').textContent = `Large amount. I checked it: ${p.amountText} (${p.amountWords}).`;
      $('khataConfirm').textContent = f.unverified ? 'Words are correct · Good to go' : 'Good to go';
      $('khataConfirm').disabled = working || !f.canConfirm;
    }
    $('khataContinue').textContent = f.pending ? 'Continue with these words' : 'Continue';
    $('khataContinue').disabled = working;
    $('khataVoice').disabled = working;
  }
  const side = balance => balance > 0 ? `लेना है ${money(balance)}` : balance < 0 ? `देना है ${money(-balance)}` : 'Clear';

  function handle(action = {}) {
    if (!flow) return;
    if (action.navigate === 'mode') { close(); onMode(action.mode); return; }
    if (action.save) { void save(action.request); return; }
    if (action.partyBalance && !action.quiet) showLedger(action.partyBalance);
    if (action.collect) { close(); collect.open(action.collect, action.amount); return; }
    if (action.payouts) { close(); payouts.open({ batch: action.payouts }); return; }
    if (action.preview) $('khataConfirm').focus({ preventScroll: true });
    render();
  }
  // Words from the microphone (page button or the dialog's own button), with the listening ticket.
  function hear(text, confidence, ticket, notice = '', shown = text) {
    if (!flow || ticket?.generation !== flow.generation) return;
    if (!isOpen()) open();
    const f = flow;
    f.captureNotice = notice; f.wordsChanged = false; showBox(text, shown);
    void runner.run(f, text, ticket, { uncertain: unclear(confidence), fallback: () => handle(f.receiveSpeech(text, confidence, ticket)) });
  }
  function submitWords() {
    if (!flow || busy()) return;
    stopSpeech(); flow.invalidate();
    const text = boxText().trim();
    if (!text) { flow.message = 'Say or type an entry first.'; render(); return; }
    const f = flow, ticket = { generation: f.generation, phase: f.phase, revision: f.revision };
    f.wordsChanged = false;
    void runner.run(f, text, ticket, { fallback: () => handle(f.submit(text, ticket)) });
  }
  async function save(request) {
    if (saving || !flow || flow.phase !== 'saving') return;
    const f = flow;
    saving = true; stopSpeech(); f.invalidate(); render();
    try {
      // Tabs share one khata; Web Locks keep two saves from interleaving where the browser supports them.
      await commit(request);
      f.saved(); showBox(''); refresh();
    } catch (error) { f.failed(error); }
    finally { saving = false; if (flow === f) render(); }
  }
  function close() { if (isOpen() && !saving) $('khataDialog').close(); }
  function showLedger(partyId) {
    const state = getStore().state, party = state.parties.find(p => p.id === partyId);
    if (!renderPartyLedger(doc, state, partyId)) return;
    ledgerParty = partyId;
    const due = ['customer', 'both'].includes(party.kind) ? outstanding(state, partyId, 'receivable') : 0;
    $('ledgerCollect').hidden = !due;
    $('ledgerCollect').textContent = `Collect ${money(due)}`;
    if (!$('khataLedgerDialog').open) openDialog($('khataLedgerDialog'));
  }
  function speakSummary() {
    // Opt-in read-aloud: only this button, only on tap, never automatically.
    const synth = globalThis.speechSynthesis, text = $('khataTodaySentence').textContent;
    if (!synth || typeof globalThis.SpeechSynthesisUtterance !== 'function') { $('khataStatus').hidden = false; $('khataStatus').textContent = 'Read-aloud is not available in this browser.'; return; }
    synth.cancel();
    const utterance = new globalThis.SpeechSynthesisUtterance(text);
    utterance.lang = /[ऀ-ॿ]/u.test(text) ? 'hi-IN' : 'en-IN';
    synth.speak(utterance);
  }

  $('khataForm').addEventListener('submit', event => { event.preventDefault(); submitWords(); });
  $('khataWords').addEventListener('input', () => {
    if (!flow || saving) return;
    runner.cancel(); stopSpeech(); flow.invalidate(); flow.wordsChanged = true;
    if (flow.phase === 'preview') flow.message = 'Words changed. Tap Continue to update the preview before saving.';
    render();
  });
  $('khataConfirm').addEventListener('click', () => { if (flow && !busy()) { stopSpeech(); handle(flow.confirm(true)); } });
  $('khataLargeOk').addEventListener('change', event => { if (flow && !busy()) { flow.largeOk = event.target.checked; render(); } });
  $('khataCancel').addEventListener('click', () => { if (!saving) { flow?.submit('cancel'); close(); } });
  $('closeKhataButton').addEventListener('click', close);
  $('khataDialog').addEventListener('cancel', event => { if (saving) event.preventDefault(); });
  $('khataDialog').addEventListener('close', () => { runner.cancel(); stopSpeech(); flow?.close(); flow = null; });
  $('khataParties').addEventListener('click', event => { const row = event.target.closest('[data-party]'); if (row) showLedger(row.dataset.party); });
  $('closeKhataLedger').addEventListener('click', () => $('khataLedgerDialog').close());
  $('ledgerCollect').addEventListener('click', () => { const id = ledgerParty; $('khataLedgerDialog').close(); collect.open(id); });
  $('speakSummary').addEventListener('click', speakSummary);
  $('openPayouts').addEventListener('click', () => payouts.open());
  $('khataRemindersList').addEventListener('click', event => { const row = event.target.closest('[data-remind]'); if (row) collect.open(row.dataset.remind); });

  return {
    get flow() { return flow; }, get busy() { return busy(); }, get isOpen() { return isOpen(); },
    prepare, open, hear, render, renderHome, refresh, cancelAI: () => runner.cancel(),
    interim(text, ticket) { if (flow && ticket?.generation === flow.generation) showBox(text); },
    status(message) { $('khataVoiceStatus').textContent = message; },
    error(message) { if (!flow) return; flow.message = message; if (!isOpen()) open(); render(); },
    discard() { runner.cancel(); if (!isOpen()) { flow?.close(); flow = null; } },
    invalidate() { runner.cancel(); flow?.invalidate(); },
  };
}
