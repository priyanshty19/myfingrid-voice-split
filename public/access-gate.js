// UI boundary only: server endpoints retain their own token/ownership checks.
export function createAccessGate({ doc, sessionState, requestSignIn, onLock = () => {} }) {
  const $ = id => doc.getElementById(id);
  let wasSignedIn = false;
  function sync() {
    const state = sessionState();
    const ready = state === 'signed-in', signedOut = state === 'signed-out';
    const checking = !ready && !signedOut;
    doc.body.dataset.auth = state;
    $('sessionStartup').hidden = !checking;
    $('sessionStatus').textContent = state === 'unavailable' ? 'Couldn’t check your sign-in. Check your connection and reload.' :
      state === 'delayed' ? 'Still checking your sign-in…' : 'Checking your sign-in…';
    $('reloadSession').hidden = state !== 'unavailable' && state !== 'delayed';
    $('appHeader').hidden = checking;
    $('landing').hidden = !signedOut;
    $('workspace').hidden = !ready; $('workspace').inert = !ready;
    $('modeSwitch').hidden = !ready; $('brandWordmark').hidden = ready;
    $('skipLink').href = checking ? '#sessionStartup' : ready ? '#main' : '#landing';
    if (wasSignedIn && !ready) onLock();
    wasSignedIn = ready;
  }
  function intercept(event) {
    const state = sessionState();
    if (state === 'signed-in') return;
    const target = event.target;
    if (target.closest?.('#skipLink, #reloadSession')) return;
    if (state === 'signed-out' && target.closest?.('#signInDialog')) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key)) return;
    if (!target.closest?.('button, a, input, select, textarea, summary, form')) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (state === 'signed-out') requestSignIn(event);
  }
  for (const type of ['click', 'submit', 'keydown']) doc.addEventListener(type, intercept, true);
  sync();
  return { sync };
}
