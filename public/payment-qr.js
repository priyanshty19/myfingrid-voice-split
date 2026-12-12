import { normalizeUpi, upiProblem } from './upi-rules.js';
import { parseMoney } from './numbers.js';
import { MAX_AMOUNT, money } from './domain.js';

export function paymentIntent(upiId, name, amountText = '') {
  const id = normalizeUpi(upiId), problem = upiProblem(id);
  if (problem) throw Error(problem);
  const amount = amountText.trim() ? parseMoney(amountText) : null;
  if (amount !== null && (!Number.isSafeInteger(amount) || amount <= 0 || amount > MAX_AMOUNT)) throw Error('Enter a positive amount up to ₹1 crore.');
  const params = new URLSearchParams({ pa: id, pn: String(name || 'Voice Split').slice(0, 60), cu: 'INR' });
  if (amount !== null) params.set('am', (amount / 100).toFixed(2));
  return { upi: `upi://pay?${params}`, google: `gpay://upi/pay?${params}`, id, amount };
}

export function drawPaymentQr(doc,svg,uri,qrcode){
  const qr = qrcode(0, 'M'); qr.addData(uri); qr.make();
  const size = qr.getModuleCount(), quiet = 4;
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (qr.isDark(y, x)) d += `M${x + quiet},${y + quiet}h1v1h-1z`;
  const path = doc.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
  svg.setAttribute('viewBox', `0 0 ${size + quiet * 2} ${size + quiet * 2}`); svg.replaceChildren(path);
}

// Owner-only QR: reveal on an explicit tap; keep the ID in memory and erase it on close/sign-out/hiding.
export function createPaymentQr({ doc, getAccount, getProfile, openDialog, loadQr = () => import('./vendor/qrcode.js'), isIOS = /iPad|iPhone|iPod/u.test(globalThis.navigator?.userAgent || '') }) {
  const $ = id => doc.getElementById(id);
  let generation = 0, recipient = null;
  function clearResult() {
    $('paymentQrResult').hidden = true; $('paymentQrSvg').replaceChildren();
    $('paymentQrAny').removeAttribute('href'); $('paymentQrGoogle').removeAttribute('href');
    $('paymentQrPayee').textContent = ''; $('paymentQrTotal').textContent = '';
  }
  function clear() { generation++; recipient = null; clearResult(); $('paymentQrAmount').value = ''; $('paymentQrError').textContent = ''; }
  async function render() {
    const ticket = ++generation, owner = recipient;
    clearResult(); $('paymentQrError').textContent = '';
    if (!owner || !getAccount()?.signedIn || getProfile()?.id !== owner.profileId) return;
    try {
      const payment = paymentIntent(owner.id, owner.name, $('paymentQrAmount').value);
      const { default: qrcode } = await loadQr();
      if (ticket !== generation || !getAccount()?.signedIn || getProfile()?.id !== owner.profileId || !$('paymentQrDialog').open) return;
      drawPaymentQr(doc,$('paymentQrSvg'),payment.upi,qrcode);
      $('paymentQrPayee').textContent = payment.id;
      $('paymentQrTotal').textContent = payment.amount === null ? 'Payer enters the amount' : money(payment.amount);
      $('paymentQrAny').href = payment.upi; $('paymentQrGoogle').href = payment.google; $('paymentQrGoogle').hidden = !isIOS;
      $('paymentQrResult').hidden = false;
    } catch (error) { if (ticket === generation) $('paymentQrError').textContent = error.message || 'Could not create the QR. Please try again.'; }
  }
  async function open(event) {
    clear(); const ticket = generation, account = getAccount(), profile = getProfile();
    if (!account?.signedIn || !profile) return;
    openDialog($('paymentQrDialog'), event); $('paymentQrError').textContent = 'Loading your payment QR…';
    try {
      const upi = await account.revealUpi();
      if (ticket !== generation || !account.signedIn || getProfile()?.id !== profile.id || !$('paymentQrDialog').open) return;
      if (!upi?.upiId) throw Error('Add your UPI ID in your profile first.');
      recipient = { id: upi.upiId, name: profile.displayName || profile.handle, profileId: profile.id };
      await render();
    } catch (error) { if (ticket === generation) $('paymentQrError').textContent = error.message; }
  }
  $('paymentQrForm').onsubmit = event => { event.preventDefault(); void render(); };
  $('paymentQrAmount').oninput = () => { generation++; clearResult(); $('paymentQrError').textContent = 'Choose Update QR to use this amount.'; };
  $('closePaymentQr').onclick = () => $('paymentQrDialog').close();
  $('paymentQrDialog').addEventListener('close', clear);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden && $('paymentQrDialog').open) $('paymentQrDialog').close(); });
  return { open, close() { clear(); if ($('paymentQrDialog').open) $('paymentQrDialog').close(); } };
}
