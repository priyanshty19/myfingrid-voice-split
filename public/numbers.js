import { MAX_AMOUNT } from './domain.js';
import { digits } from './language.js';
const small = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const tens = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const scale = { thousand: 1000, lakh: 100000, lakhs: 100000, crore: 10000000, crores: 10000000, million: 1000000 };
const hindi = 'शून्य एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे'.split(' ');
const roman = 'shunya ek do teen chaar paanch chhah saat aath nau das gyarah barah terah chaudah pandrah solah satrah atharah unnis bees ikkees baees teis chaubees pachchees chhabbees sattais atthais untees tees iktees battees taintees chauntees paintees chhattees Saintees adtees untalees chalees iktalees bayalees taintalees chawalees paintalees chhiyalees saintalees adtalees unchaas pachaas ikyavan bavan tirpan chauvan pachpan chhappan sattavan atthavan unsath saath iksath basath tirsath chaunsath painsath chhiyasath sadsath adsath unhattar sattar ikhattar bahattar tihattar chauhattar pachhattar chhihattar satahattar athahattar unasi assi ikyasi bayasi tirasi chaurasi pachasi chhiyasi sattasi atthasi navasi nabbe ikyanave banave tiranave chauranave pachanave chhiyanave sattanave atthanave ninyanave'.toLowerCase().split(' ');
export const hindiNumberRoman = Object.fromEntries(hindi.map((word,index)=>[word,roman[index]]));
const numberAliases=Object.fromEntries([...hindi.map((w,i)=>[w,String(i)]),...roman.map((w,i)=>[w,String(i)]),...Object.entries({चार:'4',पाँच:'5',छः:'6',छे:'6',पन्द्रह:'15',अठ्ठाईस:'28',इक्यानवे:'91',ninety:'ninety',char:'4',panch:'5',che:'6',chhe:'6',sau:'hundred',सौ:'hundred',hazar:'thousand',hazaar:'thousand',hajar:'thousand',hajaar:'thousand',k:'thousand',lac:'lakh',lacs:'lakh',cr:'crore',peti:'lakh',पेटी:'lakh',khokha:'crore',khoka:'crore',खोखा:'crore',pachees:'25',pachis:'25',हजार:'thousand',हज़ार:'thousand',लाख:'lakh',करोड़:'crore',करोड:'crore',डेढ़:'dedh',देढ़:'dedh',ढाई:'dhai',सवा:'sawa',साढ़े:'saadhe',साढे:'saadhe',पौने:'paune',sadhe:'saadhe',saade:'saadhe',sade:'saadhe',paunay:'paune',और:'and',दशमलव:'point',dashamlav:'point'})]);
const numberWords=['one and a half',...Object.keys(small),...Object.keys(tens),'hundred',...Object.keys(scale),'point','and','dedh','dhai','sawa','saadhe','paune',...Object.keys(numberAliases)];
// Number words must end at a word boundary, so “₹500 dosa” is not read as 500 + “do” (2). Digits may carry “k” (“15k”).
export const numberToken='(?:[0-9०-९][0-9०-९,]*(?:\\.[0-9०-९]+)?(?:k(?![\\p{L}\\p{N}]))?|(?:'+numberWords.sort((a,b)=>b.length-a.length).join('|')+')(?![\\p{L}\\p{M}\\p{N}]))';
const numberName=new RegExp('^'+numberToken+'$','iu');
export function isSpokenNumberName(name){
  if(numberName.test(name.trim()))return true;
  try{parseMoney(name);return true;}catch{return false;}
}
const amountRun=`${numberToken}(?:[ -]+${numberToken})*`;
// “15,000/-” and “2k bucks” mark money the same way “rupees” does.
const currencyPattern=`(?<![\\p{L}\\p{N}])(?:(?:₹\\s*|\\brs\\.?\\s*|\\binr\\s*|\\b(?:rupees?|rupaye)\\s+|रुपये\\s+)(${amountRun})|(${amountRun})(?:\\s+(?:rupees?\\b|rupaye\\b|rupaya\\b|rupay\\b|rupe\\b|rupaiye\\b|bucks\\b|रुपये|रुपए|रुपया)|\\s*\\/-))`;
export const withoutCurrencyAmounts=text=>text.replace(new RegExp(currencyPattern,'giu'),' ').replace(/\s+/gu,' ').trim();
const normalizeAmount = text => digits(text).normalize('NFC').toLowerCase().split(/\s+/).map(w=>numberAliases[w] ?? w).join(' ');

function underHundred(words) {
  if (words.length === 1 && small[words[0]] !== undefined) return small[words[0]];
  if (words.length === 1 && tens[words[0]]) return tens[words[0]];
  if (words.length === 2 && tens[words[0]] && small[words[1]] > 0 && small[words[1]] < 10) return tens[words[0]] + small[words[1]];
  if (words.length === 1 && /^\d+$/.test(words[0])) return Number(words[0]);
  throw new Error('Please say the amount again, or type it as digits.');
}
function chunk(words) {
  const i = words.indexOf('hundred');
  if (i < 0) return underHundred(words);
  if (i > 2 || words.lastIndexOf('hundred') !== i) throw new Error('Please type the amount as digits.');
  const head = i===0?1:underHundred(words.slice(0, i));
  if (head <= 0 || head > 99) throw new Error('Please type the amount as digits.');
  return head * 100 + (words.length > i + 1 ? underHundred(words.slice(i + 1)) : 0);
}
export function integerWords(text) {
  const words = text.toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(w => w && w !== 'and');
  if(words.length===1 && scale[words[0]])return scale[words[0]];
  if (!words.length) throw new Error('Please provide an amount.');
  let sum = 0, pending = [], lastScale = Infinity;
  for (const w of words) {
    if (scale[w]) {
      if (scale[w] >= lastScale || !pending.length) throw new Error('Please type the amount as digits.');
      sum += chunk(pending) * scale[w]; pending = []; lastScale = scale[w];
    } else pending.push(w);
  }
  return sum + (pending.length ? chunk(pending) : 0);
}
export function parseMoney(raw) {
  if (typeof raw !== 'string' || /^\s*-/.test(raw)) throw new Error('Enter a positive rupee amount.');
  const text = normalizeAmount(raw.replace(/\bone and a half\b/giu, 'dedh').replace(/₹|\/-|\brs\.?\s*|\binr\s*|\brupees?\b|\bbucks\b|\b(?:rupaye|rupaya|rupay|rupe|rupaiye)\b|रुपये|रुपए|रुपया/gi, '').trim());
  if (text.startsWith('-')) throw new Error('Enter a positive rupee amount.');
  let paise;
  const quarter=text.match(/^(dedh|dhai|sawa|saadhe|paune)(?: (\d+))?(?: (hundred|thousand|lakh|crore))?$/);
  if (quarter) {
    const [,kind,base,unit]=quarter;
    if(!base && !unit && !['dedh','dhai'].includes(kind))throw new Error('Please clarify the amount.');
    if ((kind==='dedh'||kind==='dhai') && base) throw new Error('Please clarify the amount.');
    const quarters=kind==='dedh'?6:kind==='dhai'?10:Number(base || 1)*4+({sawa:1,saadhe:2,paune:-1}[kind]);
    paise=quarters*({hundred:100,thousand:1000,lakh:100000,crore:10000000}[unit] || 1)*25;
  } else if (/^(?:\d+(?:\.\d+)?|\d{1,3}(?:,\d{3})+)\s*(?:k|thousand|lakh|crore)$/.test(text)) {
    // “4.5k”, “1.5 lakh”, “2 cr”: exact integer maths; a scaled value must still land on whole paise.
    const [,number,unit]=text.match(/^([\d,.]+)\s*([a-z]+)$/),[whole,fraction='']=number.replaceAll(',','').split('.');
    paise=Number(whole+fraction)*{k:1000,thousand:1000,lakh:100000,crore:10000000}[unit]*100/10**fraction.length;
    if(!Number.isInteger(paise))throw new Error('Use a valid rupee amount with at most two decimal places.');
  } else if (/^[\d,.]+$/.test(text)) {
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d{1,2})?$/.test(text)) throw new Error('Use a valid rupee amount with at most two decimal places.');
    const [whole, fraction = ''] = text.replaceAll(',', '').split('.');
    paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  } else {
    const parts = text.split(/\s+point\s+/);
    if (parts.length > 2) throw new Error('Please type the amount as digits.');
    let fraction = 0;
    if (parts[1]) {
      const digits = parts[1].trim().split(/\s+/).map(w => /^\d$/.test(w) ? Number(w) : small[w]);
      if (digits.length > 2 || digits.some(n => n === undefined || n > 9)) throw new Error('Say at most two digits after point.');
      fraction = Number(digits.join('').padEnd(2, '0'));
    }
    paise = integerWords(parts[0]) * 100 + fraction;
  }
  if (!Number.isSafeInteger(paise) || paise <= 0 || paise > MAX_AMOUNT) throw new Error('Use an amount from ₹0.01 to ₹1,00,00,000.');
  return paise;
}
const contextPattern=`(?:\\b(?:paid|spent|covered|costs?|worth|bill(?: was| is)?|total(?: is| of)?|amount(?: to| is)?|it was|transaction(?: done by [\\p{L} ]+)? was|split(?: it| the amount)?|to)\\s+|राशि\\s+)(${amountRun})(?![\\p{L}\\p{N}])`;
// “3000 ka kharcha hua”, “500 ka bill”: a number before “ka kharcha/bill” is money even without “rupaye”.
const kharchaPattern=`(?<![\\p{L}\\p{N}])(${amountRun})\\s+(?:ka|ki|ke|का|की|के)\\s+(?:kharcha|kharchaa|kharch|kharche|bill|expense|खर्चा|खर्च|खर्चे|बिल)(?![\\p{L}\\p{M}])`;
const negativeAmount=/(?:minus|negative|माइनस|ऋणात्मक|[-−]\s*\d)|paise|पैसे/iu;
// “Peti” (₹1 lakh) and “khokha” (₹1 crore) are money only in a money phrase: “2 peti ka maal” is money, “2 peti aam” is two crates.
const slangAmount=/(?:^|\s)(?:peti|पेटी|khokha|khoka|खोखा)$/iu;
const moneyFollower=/^(?:ka|ki|ke|ko|se|mein|me|ne|diya|diye|di|de|do|dena|deni|liya|liye|li|le|lo|lena|leni|udhaar|udhar|jama|wapas|baaki|bheje?|bheja|paid|for|to|from|in|on|as|and|aur|hai|hain|tha|the|cash|upi|nakad|nagad)$/iu;
function moneyMatches(text){
  // shortcut: bounded amount phrases, not general multilingual conversation.
  text=digits(text).normalize('NFC').replace(/\b20\d\d-\d\d-\d\d\b/g,' ');
  if(/(?:^|[\s,])(?:or|ya|या)(?=$|[\s,])/iu.test(text))throw new Error('Please enter one unambiguous total.');
  const currency=[...text.matchAll(new RegExp(currencyPattern,'giu'))].map(match=>({index:match.index,end:match.index+match[0].length,raw:match[1]||match[2],cue:'currency',suffix:Boolean(match[2])}));
  const contextual=[...text.matchAll(new RegExp(contextPattern,'giu'))].map(match=>({index:match.index,end:match.index+match[0].length,raw:match[1],cue:match[0].slice(0,-match[1].length).trim().toLowerCase(),suffix:false}))
    .filter(match=>!currency.some(other=>match.index<other.end && other.index<match.end));
  const kharcha=[...text.matchAll(new RegExp(kharchaPattern,'giu'))].map(match=>({index:match.index,end:match.index+match[1].length,raw:match[1],cue:'kharcha',suffix:true}))
    .filter(match=>![...currency,...contextual].some(other=>match.index<other.end && other.index<match.end));
  const matches=[...currency,...contextual,...kharcha].filter(match=>{
    if(match.suffix||!slangAmount.test(match.raw))return true;
    const next=text.slice(match.end).match(/^\s+([\p{L}\p{M}]+)/u)?.[1];
    return !next||moneyFollower.test(next);
  });
  return {text,matches:matches.sort((a,b)=>a.index-b.index)};
}
// Every explicit rupee amount in spoken order, with the cue that marked it as money ('currency', or a word such as 'paid').
// Roles (total, a person's share, an extra) are assigned from these cues by the split grammar (Phase 2) and Khata parser (Phase 4).
export function amountsIn(text){
  const {text:value,matches}=moneyMatches(text);
  if(matches.length&&negativeAmount.test(value))throw new Error('Please enter a positive total in rupees, with at most two decimal places.');
  return matches.map(({raw,index,cue})=>({paise:parseMoney(raw.replace(/,+$/u,'')),raw,index,cue}));
}
export function amountIn(text) {
  const {text:value,matches}=moneyMatches(text);
  if(matches.length>1)throw new Error('I heard more than one amount. Please enter just the total.');
  if(!matches.length)return null;
  if(negativeAmount.test(value))throw new Error('Please enter a positive total in rupees, with at most two decimal places.');
  return parseMoney(matches[0].raw.replace(/,+$/u,''));
}

export function numericAmounts(text) {
  text=digits(text).normalize('NFC');
  const run=`${numberToken}(?:[ -]+${numberToken})*`;
  const asDigits=value=>{try{const paise=parseMoney(value);return String(Math.floor(paise/100))+(paise%100?'.'+String(paise%100).padStart(2,'0'):'');}catch{return value;}};
  if(new RegExp(`^${run}$`,'iu').test(text.trim()))return asDigits(text.trim());
  text=text.replace(new RegExp(`(^|[^\\p{L}\\p{N}])(${run})(\\s+(?:rupees?\\b|rupaye\\b|rupaya\\b|rupay\\b|rupe\\b|rupaiye\\b|रुपये|रुपए|रुपया))`,'giu'),(_match,before,amount,currency)=>before+asDigits(amount)+currency);
  const hindiPayment=new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_@])((?!and\b)${run})(?=\s+(?:diye\b|diya\b|दिए|दिये|दिया|(?:kharch|खर्च)\s+(?:kiye|kiya|किए|किया)))`,'giu');
  text=text.replace(hindiPayment,(_match,amount)=>asDigits(amount));
  return text.replace(new RegExp(`(₹\\s*|\\b(?:rs\\.?|inr|rupees?|rupaye|paid|spent|amount to|amount is|amount)\\s+|(?:राशि|रुपये)\\s+)(${run})`,'giu'),(_match,prefix,amount)=>prefix+asDigits(amount));
}

// After split values, tips and ratios are removed, a second amount cannot become part of the purpose.
export function sharedTotal(text) {
  const alternatives=/(?:^|[\s,])(?:or|ya|या)(?=$|[\s,])/iu.test(text);
  const source=alternatives?text.replace(/(?:^|[\s,])(?:or|ya|या)(?=$|[\s,])/giu,' ; '):text;
  // Telephone numbers never identify a member or a financial amount, including a spaced Indian mobile number.
  const contact=/(?<![@\p{L}\p{N}_])(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![\p{L}\p{N}_])/u;
  if(contact.test(source))return {amount:null,issue:'Use a joined member’s name or @username and state the expense amount separately.'};
  const dateWords=/\b(?:on|dated)\s+(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?\b(?:,?\s+20\d{2})?/giu;
  const identified=/\b(?:room|table|seat|flight|train|order)\s+(?:number\s+|no\.?\s*)?\d+\b/giu;
  const {text:value,matches}=moneyMatches(source.replace(dateWords,' ').replace(identified,' '));
  const nonMoney = /^\s*(?:%|:|(?:people|persons?|members?|participants?|of us|tickets?|items?|days?|percent(?:age)?|shares?|parts?|units?)\b)/iu;
  if(matches.some(match=>match.cue!=='currency'&&nonMoney.test(value.slice(match.end)))){
    return {amount:null,issue:'What was the expense total in rupees? I heard a count or allocation.'};
  }
  let rest=value;
  for(const match of [...matches].reverse())rest=rest.slice(0,match.index)+' ; '+rest.slice(match.end);
  // Counts attached to an item or roster describe the bill, not another charge.
  const quantity=new RegExp(String.raw`\bfor\s+(?:the\s+)?${amountRun}\s+(?!rupees?\b|bucks\b|shares?\b|parts?\b|percent\b)[a-z]+s\b`,'giu');
  rest=rest.replace(quantity,' ').replace(/\b(?:group|party|team) of \d+\b/giu,' ');
  rest=rest.replace(/\ball\s+(?:\d+|two|three|four|five)\s+of\s+us\b|\b\d+\s+(?:people|persons?|members?|tickets?|items?|nights?|days?|units?|km)\b/giu,' ');
  // Imperative “do” and the postposition “saath” are also Hindi numerals in other contexts.
  // Scan every remaining number phrase, including a second word-number without currency or punctuation.
  rest=rest.replace(/(?:kar|baant|bant|de|likh)\s+do\b|(?:ke|mere|uske|inke)\s+saath\b|कर\s+दो|बाँट\s+दो|बांट\s+दो|के\s+साथ/giu,' ')
    .replace(/@[\p{L}\p{M}\p{N}_]+/gu,' ');
  const literal=new RegExp(String.raw`(?<![\p{L}\p{M}\p{N}_@])((?!and\b|और(?=\s))${amountRun})(?![\p{L}\p{M}\p{N}_])`,'giu');
  const remaining=[];
  for(const m of rest.matchAll(literal)){
    const raw=m[1].replace(/(?:[ ,]+|\s+and|\s+और)+$/giu,'');
    if(!raw)continue;
    try{parseMoney(raw);remaining.push(raw);}catch{if(/[\d०-९]/u.test(raw))remaining.push(raw);}
  }
  const values=matches.map(m=>m.raw.replace(/,+$/u,''));
  if(values.length>1||remaining.length&&values.length){
    return {amount:null,issue:'How should these amounts be recorded? '+[...values,...remaining].join(', ')+'. Specify a purpose for each expense or who owes each share.'};
  }
  if(alternatives)return {amount:null,issue:'Which alternative did you mean? Edit the words to keep one total and one allocation.'};
  if(matches.length&&negativeAmount.test(value))throw Error('Please enter a positive total in rupees, with at most two decimal places.');
  return {amount:values.length?parseMoney(values[0]):null,issue:''};
}
