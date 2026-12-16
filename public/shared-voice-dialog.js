import {commandTextIssue} from './command-text.js';
import {isCancel} from './language.js';

// The command belongs to the selected group and account until submission or dismissal.
export function createSharedVoiceDialog({doc, openDialog, getOwner, onCommand, review, returnToGroup}) {
  const byId = id => doc.getElementById(id);
  const dialog = byId('sharedVoiceDialog');
  const words = byId('groupVoiceCommand');
  const status = byId('groupVoiceStatus');
  const hint = status.textContent;
  let session = null;

  function close() {
    const previous = session;
    session = null;
    if (dialog.open) dialog.close();
    words.value = '';
    return previous;
  }
  function back() {
    const previous = close();
    if (!previous || previous.owner !== getOwner()) return;
    if (previous.callbacks?.onCancel) previous.callbacks.onCancel();
    else returnToGroup(previous.groupId);
  }

  byId('closeGroupVoice').onclick = back;
  dialog.addEventListener('cancel', event => { event.preventDefault(); back(); });
  byId('groupVoiceForm').onsubmit = event => {
    event.preventDefault();
    const text = words.value.trim();
    if (!text || !session || !dialog.open || session.owner !== getOwner()) return;
    const issue = commandTextIssue(text);
    if (issue) { status.textContent = issue; words.focus(); return; }
    if (isCancel(text)) { back(); return; }
    const previous = close();
    onCommand?.(text);
    if (previous.callbacks?.onReview) previous.callbacks.onReview({text});
    else review(previous.groupId, {text});
  };

  return {
    open(groupId, name, callbacks) {
      close();
      const owner = getOwner();
      if (!owner) return;
      session = {groupId, owner, callbacks};
      status.textContent = hint;
      byId('groupVoiceTitle').textContent = name;
      openDialog(dialog);
      if (dialog.open) words.focus();
    },
    close
  };
}
