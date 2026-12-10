import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paymentIntent, createPaymentQr } from '../public/payment-qr.js';

test('UPI QR intents use the saved recipient, safely encode the name and optional exact amount', () => {
  const payment = paymentIntent(' Asha.Iyer@OKAXIS ', 'Asha & Iyer?pa=other', '500.01');
  const url = new URL(payment.upi);
  assert.equal(url.protocol, 'upi:'); assert.equal(url.hostname, 'pay');
  assert.equal(url.searchParams.get('pa'), 'asha.iyer@okaxis'); assert.equal(url.searchParams.get('pn'), 'Asha & Iyer?pa=other');
  assert.equal(url.searchParams.get('am'), '500.01'); assert.equal(url.searchParams.get('cu'), 'INR');
  assert.equal(url.searchParams.getAll('pa').length, 1); assert.equal(payment.amount, 50001);
  assert.equal(new URL(payment.google).protocol, 'gpay:');
  assert.equal(new URL(paymentIntent('asha@ybl', 'Asha').upi).searchParams.has('am'), false);
  for (const amount of ['0', '-1', '500.001', '10000001', 'hello']) assert.throws(() => paymentIntent('asha@ybl', 'Asha', amount));
  for (const id of ['asha', 'asha@@ybl', 'asha@ybl?am=1', 'javascript:alert(1)', 'asha @ybl']) assert.throws(() => paymentIntent(id, 'Asha'));
});

function fixture({ reveal, loadQr } = {}) {
  const nodes = new Map();
  const node = id => { if (!nodes.has(id)) nodes.set(id, { value: '', textContent: '', hidden: false, open: false, children: [], events: {}, attrs: {},
    replaceChildren(...children) { this.children = children; }, setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this[k]; delete this.attrs[k]; },
    addEventListener(k, f) { this.events[k] = f; }, close() { this.open = false; this.events.close?.(); } }); return nodes.get(id); };
  const doc = { hidden: false, getElementById: node, events: {}, addEventListener(k, f) { this.events[k] = f; }, createElementNS() { return { setAttribute() {} }; } };
  const reads = [], encoded = []; let profile = { id: 'p1', displayName: 'Asha' };
  const account = { signedIn: true, async revealUpi() { reads.push('reveal'); return reveal ? reveal() : { upiId: 'asha@ybl' }; } };
  const qr = () => ({ addData(text) { encoded.push(text); }, make() {}, getModuleCount: () => 1, isDark: () => true });
  const ui = createPaymentQr({ doc, getAccount: () => account, getProfile: () => profile, openDialog: el => { el.open = true; }, loadQr: loadQr || (async () => ({ default: qr })), isIOS: true });
  return { ui, node, reads, encoded, account, doc, changeProfile() { profile = { id: 'p2' }; } };
}
test('QR appears only after owner request; edits invalidate it and closing clears recipient text and links', async () => {
  const f = fixture(); assert.deepEqual(f.reads, []);
  await f.ui.open(); assert.deepEqual(f.reads, ['reveal']); assert.equal(f.node('paymentQrResult').hidden, false);
  assert.equal(new URL(f.encoded[0]).searchParams.get('pa'), 'asha@ybl'); assert.equal(f.node('paymentQrGoogle').hidden, false);
  f.node('paymentQrAmount').value = '250'; f.node('paymentQrAmount').oninput();
  assert.equal(f.node('paymentQrResult').hidden, true); assert.equal(f.node('paymentQrAny').href, undefined);
  await f.node('paymentQrForm').onsubmit({ preventDefault() {} });
  await new Promise(resolve => setImmediate(resolve)); assert.equal(new URL(f.encoded.at(-1)).searchParams.get('am'), '250.00');
  f.ui.close(); assert.equal(f.node('paymentQrPayee').textContent, ''); assert.equal(f.node('paymentQrAny').href, undefined); assert.deepEqual(f.node('paymentQrSvg').children, []);
});
test('late reveal/library results cannot repopulate a closed QR or another account', async () => {
  let finish; const f = fixture({ reveal: () => new Promise(resolve => { finish = resolve; }) });
  const pending = f.ui.open(); f.ui.close(); finish({ upiId: 'asha@ybl' }); await pending;
  assert.equal(f.encoded.length, 0); assert.equal(f.node('paymentQrResult').hidden, true);
  let library; const g = fixture({ loadQr: () => new Promise(resolve => { library = resolve; }) });
  const loading = g.ui.open(); await new Promise(resolve => setImmediate(resolve)); g.changeProfile(); library({ default() { throw Error('must not render'); } }); await loading;
  assert.equal(g.node('paymentQrResult').hidden, true);
  const h = fixture(); await h.ui.open(); h.doc.hidden = true; h.doc.events.visibilitychange(); assert.equal(h.node('paymentQrDialog').open, false); assert.equal(h.node('paymentQrPayee').textContent, '');
});
