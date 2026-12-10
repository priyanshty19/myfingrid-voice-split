// UI boundary only: server endpoints retain their own token/ownership checks.
export function createAccessGate({ doc, signedIn, requestSignIn, onLock = () => {} }) {
  const $ = id => doc.getElementById(id);
  let wasSignedIn = false;
  function sync() {
    const ready = Boolean(signedIn());
    doc.body.dataset.auth = ready ? 'signed-in' : 'signed-out';
    $('landing').hidden = ready;
    $('workspace').hidden = !ready; $('workspace').inert = !ready;
    $('modeSwitch').hidden = !ready; $('brandWordmark').hidden = ready;
    $('skipLink').href = ready ? '#main' : '#landing';
    if (wasSignedIn && !ready) onLock();
    wasSignedIn = ready;
  }
  function intercept(event) {
    if (signedIn()) return;
    const target = event.target;
    if (target.closest?.('#signInDialog, #skipLink')) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    if (!target.closest?.('button, a, input, select, textarea, summary, form')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    requestSignIn(event);
  }
  for (const type of ['click', 'submit', 'keydown']) doc.addEventListener(type, intercept, true);
  sync();
  return { sync };
}
