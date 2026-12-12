import { validateDraft } from './domain.js';
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu.test(value);
const positive = value => Number.isSafeInteger(value) && value > 0;
const allowed = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).every(key => keys.includes(key));
export function expenseCommand(body) {
  if (!uuid(body.groupId)) throw Error('Choose a shared group.');
  if (body.action === 'ledger' && allowed(body, ['action','groupId'])) return body;
  if (body.action !== 'saveExpenses' || !allowed(body,['action','groupId','version','requestId','items']) ||
      !positive(body.version) || !uuid(body.requestId) || !Array.isArray(body.items) || !body.items.length || body.items.length > 10)
    throw Error('Review one to ten expenses.');
  const edits = new Set();
  for (const item of body.items) {
    if (!allowed(item,['amount','description','date','participants','paidById','editId','baseVersion','split']) ||
        !uuid(item.paidById) || !Array.isArray(item.participants) || item.participants.length > 20 || !item.participants.every(uuid))
      throw Error('Review the payer and participants.');
    if ('editId' in item || 'baseVersion' in item) {
      if (!uuid(item.editId) || !positive(item.baseVersion) || edits.has(item.editId)) throw Error('Review the expense being corrected.');
      edits.add(item.editId);
    }
    expenseShares(item, body.groupId);
  }
  return body;
}
// Database membership is checked inside the locked write. Both interfaces use the same paise arithmetic.
export function expenseShares(item, groupId) {
  const members = [...new Set([item.paidById,...item.participants])].map(id => ({id}));
  return validateDraft({...item,groupId}, [{id:groupId,members}]);
}
