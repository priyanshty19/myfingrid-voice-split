import {parseMoney} from './numbers.js';
import {spokenHandles} from './shared-group-voice.js';
import {toDevanagari} from './hinglish.js';

// Only an incoming payment addressed to the speaker opens the receipt review.
export function receivedPayment(words) {
  const text=spokenHandles(words.trim()).replace(/[.!?।]+$/u,'').trim();
  const direct=text.match(/^(.+?)\s+(?:gave|paid|repaid|sent|transferred)\s+me(?:\s+back)?\s+(.+)$/iu);
  const from=text.match(/^(?:i\s+(?:received|got)|i['’]ve\s+received)\s+(.+?)\s+from\s+(.+)$/iu);
  const hindi=text.match(/^(.+?)\s+(?:ne|ने)\s+(?:mujhe|mujhko|मुझे|मुझको)\s+(.+?)\s+(?:diye|diya|diye hain|bheje|दिए|दिये|दिया|भेजे)(?:\s+हैं)?$/iu);
  if(!direct&&!from&&!hindi)return null;
  const payer=(from?from[2]:(direct||hindi)[1]).trim();
  const value=(from?from[1]:(direct||hindi)[2]).trim();
  // A sentence can mention receipt without asserting it. Never preselect a report for those words.
  if(/[?？]/u.test(words)||/\b(?:if|not|never|who|whether|did|didn't|didn’t|nahi|nahin|split|spent)\b|नहीं|अगर|क्या/iu.test(text)){
    return {payer:'',amount:null};
  }
  let amount=null;
  try { amount=parseMoney(value); } catch { /* The editable amount stays empty. */ }
  return {payer,amount};
}

export function receiptSender(name,members) {
  const fold=value=>String(value||'').normalize('NFKC').trim().toLowerCase();
  const exact=fold(name);
  if(!exact)return null;
  const matches=members.filter(p=>exact==='@'+fold(p.handle)||(!exact.startsWith('@')&&
    [p.handle,p.displayName,toDevanagari(p.displayName||p.handle)].filter(Boolean).some(alias=>fold(alias)===exact)));
  return matches.length===1?matches[0]:null;
}
