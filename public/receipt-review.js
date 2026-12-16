import {commandTextIssue} from './command-text.js';
// The itemized bill review (receipt-split.js does the maths). People pick who was at the meal, who drinks and who is
// veg, add or correct lines, and see each person's total and whether it matches the printed bill. Nothing is saved
// here: "Check the split" hands an ordinary exact-split draft, with its item summary, to the usual preview, where
// Good to go saves it. Built with DOM nodes only, so names and item text never become markup.
import { planReceipt, toPaise, guessTag, chargeScope, CHARGE_TAG, MAX_ITEMS, ReceiptError,invoiceChargeAmount } from './receipt-split.js';
import {invoiceTurn} from './invoice-conversation.js';
import { DEFAULT_PREFERENCE } from './meal-preferences.js';
import { isPdf } from './receipt-pdf.js';

const TAG_LABELS = { ALCOHOL: '🍷 Drink (alcohol)', NON_VEG: '🍗 Non-veg', VEG: '🥗 Veg or shared', [CHARGE_TAG]: '🧾 Tax or charge' };
const SCOPE_LABELS = { ALCOHOL: 'On drinks', FOOD: 'On food', ALL: 'On everything' };

export function createReceiptReview({ doc = document, money, today, memberName = member => member.name, onReview, scanner = null, shrinkImage = null, readPdf = null, saved = () => ({}), actorFor = () => null, onCommand,storage=null,getOwner=()=>null }) {
  const $ = id => doc.getElementById(id);
  const node = (tag, text = '', className = '') => { const el = doc.createElement(tag); if (text) el.textContent = text; if (className) el.className = className; return el; };
  let model = null, lineCount = 0;
  const recoveryKey=group=>'voicesplit:invoice-editor:'+getOwner()+':'+group.id;
  function keepDraft(){
    if(!model?.recoveryOwner||getOwner()!==model.recoveryOwner||!storage)return;
    try{storage.setItem(recoveryKey(model.group),JSON.stringify({model:{...model,open:[...model.open]},name:$('receiptName').value,date:$('receiptDate').value,total:$('receiptTotal').value,itemEdit:{name:$('receiptItemName').value,amount:$('receiptItemAmount').value,tag:$('receiptItemTag').value}}));}
    catch{$('receiptScanStatus').textContent='Draft recovery is unavailable. Keep this tab open until you finish the review.';}
  }

  function fresh(group) {
    return {
      groupId: group.id, group, lines: [], acceptedGap: null, open: new Set(),
      people: group.members.map(member => member.id),
      // The group's remembered drinks and veg settings, or the defaults (nobody drinks, everyone eats non-veg).
      preferences: Object.fromEntries(group.members.map(member => [member.id, { ...(saved(group)?.[member.id] ?? DEFAULT_PREFERENCE) }])),
    };
  }
  const nameOf = id => memberName(model.group.members.find(member => member.id === id) ?? { name: id });
  function plan() {
    const ids=new Set(model.group.members.map(m=>m.id));
    const unknown=model.lines.find(l=>l.people?.some(id=>!ids.has(id)));
    if(unknown)throw new ReceiptError('people','Group members changed. Choose who shares '+unknown.name+' again.');
    const food=model.lines.filter(line=>line.tag!==CHARGE_TAG);
    for(const line of model.lines)if(line.tag===CHARGE_TAG&&line.basisPoints!==undefined)line.amount=invoiceChargeAmount(food,line);
    const items = model.lines.filter(line => line.tag !== CHARGE_TAG).map(({ id, name, amount, tag, people,split,check }) => ({ id, name, amount, tag,...(check?{check}:{}), ...(people ? { people } : {}),...(split?{split}:{}) }));
    const charges = model.lines.filter(line => line.tag === CHARGE_TAG).map(({ id, name, amount, scope,basisPoints,check }) => ({ id, name, amount, scope,...(check?{check}:{}),...(basisPoints===undefined?{}:{basisPoints}) }));
    const printedText=$('receiptTotal').value.trim(),printed=printedText?toPaise(printedText):null;
    if(printedText&&printed===null)throw new ReceiptError('total','Enter a valid bill total, for example 1702.50.');
    // An accepted difference holds only for the exact amount that was accepted: any later change re-opens it.
    const input = { items, charges, people: model.group.members.map(m => m.id).filter(id => model.people.includes(id)), preferences: model.preferences, printedTotal: printed, payerId: $('receiptPayer').value || null,allocation:model.allocation };
    const result = planReceipt(input);
    return result.gap && result.gap === model.acceptedGap ? planReceipt({ ...input, acceptGap: true }) : result;
  }

  function toggle(label, pressed, onClick, title) {
    const button = node('button', label, 'chip');
    button.type = 'button'; button.setAttribute('aria-pressed', String(pressed)); if (title) button.setAttribute('aria-label', title);
    button.onclick = onClick; return button;
  }
  function renderPeople() {
    $('receiptPeople').replaceChildren(node('legend', 'At this meal'), ...model.group.members.map(member => {
      const row = node('div', '', 'receipt-person'), here = model.people.includes(member.id), pref = model.preferences[member.id];
      const label = node('label', '', 'receipt-here'), box = node('input');
      box.type = 'checkbox'; box.checked = here;
      box.onchange = () => { model.people = box.checked ? [...model.people, member.id] : model.people.filter(id => id !== member.id); update(); };
      label.append(box, node('span', memberName(member)));
      row.append(label,
        toggle(pref.alcohol ? '🍷 Drinks' : '🍷 No drinks', pref.alcohol, () => { pref.alcohol = !pref.alcohol; update(); }, `${memberName(member)} ${pref.alcohol ? 'drinks' : 'doesn’t drink'}. Tap to change.`),
        toggle(pref.diet === 'veg' ? '🥗 Veg' : '🍗 Non-veg', pref.diet === 'veg', () => { pref.diet = pref.diet === 'veg' ? 'nonveg' : 'veg'; update(); }, `${memberName(member)} eats ${pref.diet === 'veg' ? 'veg only' : 'non-veg'}. Tap to change.`));
      for (const button of row.querySelectorAll('button')) button.disabled = !here;
      return row;
    }));
  }
  function select(options, value, label, onChange) {
    const el = node('select'); el.setAttribute('aria-label', label);
    for (const [key, text] of Object.entries(options)) { const option = node('option', text); option.value = key; el.append(option); }
    el.value = value; el.onchange = () => onChange(el.value); return el;
  }
  function renderLines(result) {
    const decided = new Map(result.items.map(item => [item.id, item])), asking = new Set(result.questions.filter(q=>q.code!=='amount').map(q => q.id));
    $('receiptItems').replaceChildren(...model.lines.map(line => {
      const li = node('li', '', 'receipt-line' + (asking.has(line.id) ? ' asking' : '')), head = node('div', '', 'receipt-line-head');
      const remove = node('button', '×', 'icon-button small'); remove.type = 'button'; remove.setAttribute('aria-label', `Remove ${line.name}`);
      remove.onclick = () => { model.lines = model.lines.filter(other => other !== line); model.open.delete(line.id); update(); };
      // Edit moves the line back into the add form, so a misread name or amount is fixed the same way it is typed.
      const edit = node('button', 'Edit', 'text-button'); edit.type = 'button'; edit.setAttribute('aria-label', `Edit ${line.name}`);
      edit.onclick = () => {
        if(model.pendingLine){$('receiptError').textContent='Finish or cancel the current line edit first.';return;}
        model.pendingLine={line:structuredClone(line),index:model.lines.indexOf(line)};$('cancelReceiptLineEdit').hidden=false;
        $('receiptItemName').value = line.name; $('receiptItemAmount').value = (line.amount / 100).toFixed(2); $('receiptItemTag').value = line.tag;
        model.lines = model.lines.filter(other => other !== line); model.open.delete(line.id); update(); $('receiptItemAmount').focus();
      };
      head.append(node('strong', line.name));
      if (line.check) head.append(node('span', 'Check amount', 'recurring-badge review'));
      head.append(node('span', money(line.amount), 'receipt-amount'), edit, remove);
      const controls = node('div', '', 'receipt-line-controls');
      controls.append(select(TAG_LABELS, line.tag, `Type of ${line.name}`, tag => { line.tag = tag; if (tag === CHARGE_TAG) { line.scope = chargeScope(line.name); delete line.people; } update(); }));
      if (line.tag === CHARGE_TAG) {
        controls.append(select(SCOPE_LABELS, line.scope, `What ${line.name} applies to`, scope => { line.scope = scope; update(); }));
        li.append(head, controls, node('small', 'Shared by what each person had in this part of the bill.', 'field-hint'));
        return li;
      }
      const item = decided.get(line.id), who = item?.people ?? [];
      if(line.split)li.append(node('small','Unequal item split · '+line.split.method,'field-hint'));
      const pick = node('button', asking.has(line.id) ? 'Who had this?' : `For ${who.map(nameOf).join(', ')}${item?.auto ? ' · auto' : ''}`, 'text-button');
      pick.type = 'button'; pick.setAttribute('aria-expanded', String(model.open.has(line.id) || asking.has(line.id)));
      pick.onclick = () => { model.open.has(line.id) ? model.open.delete(line.id) : model.open.add(line.id); update(); };
      controls.append(pick); li.append(head, controls);
      if (model.open.has(line.id) || asking.has(line.id)) {
        const box = node('fieldset', '', 'receipt-who'); box.append(node('legend', `Who had ${line.name}?`));
        for (const id of model.people) {
          const label = node('label'), check = node('input'); check.type = 'checkbox'; check.checked = who.includes(id);
          check.onchange = () => { const now = new Set(line.people ?? who); check.checked ? now.add(id) : now.delete(id); line.people = model.people.filter(other => now.has(other)); delete line.split;update(); };
          label.append(check, node('span', nameOf(id))); box.append(label);
        }
        if (line.people) { const reset = node('button', 'Use the drinks and veg settings', 'text-button'); reset.type = 'button'; reset.onclick = () => { delete line.people;delete line.split;update(); }; box.append(reset); }
        li.append(box);
      }
      return li;
    }));
    $('receiptEmpty').hidden = model.lines.length > 0;
  }
  function renderSummary(result) {
    const lines = [];
    if(model.allocation){const note=node('p','Whole bill allocation · '+model.allocation.method+'. Item consumers are retained; this rule determines the final shares.','field-hint');const reset=node('button','Use item allocations','text-button');reset.type='button';reset.onclick=()=>{delete model.allocation;update();};lines.push(note,reset);}
    if (result.shares) {
      const list = node('div', '', 'receipt-totals');
      for (const share of result.shares) if (share.amount) { const row = node('div', '', 'share-row'); row.append(node('span', nameOf(share.memberId)), node('strong', money(share.amount))); list.append(row); }
      lines.push(list);
    }
    const parts = `Items ${money(result.itemsTotal)} + taxes and charges ${money(result.chargesTotal)} = ${money(result.computed)}`;
    lines.push(node('p', parts, 'field-hint'));
    const printed = $('receiptTotal').value.trim();
    $('receiptGap').hidden = true;
    if (printed && toPaise(printed) === null) lines.push(node('p', 'Enter the bill total like 1,702 or 1702.50.', 'receipt-off'));
    else if (printed && !result.gap) lines.push(node('p', `${money(result.computed)} = bill ${money(result.total)} ✓`, 'receipt-match'));
    else if (printed) {
      // A gap the bill itself prints as round-off is called that; any other shortfall reads as a discount.
      const kind = result.gap > 0 || result.gap === model.roundOff ? 'round-off' : 'discount';
      const accepted = result.gap === model.acceptedGap;
      lines.push(accepted
        ? node('p', `${money(result.computed)} ${result.gap > 0 ? '+' : '−'} ${money(Math.abs(result.gap))} ${kind} = bill ${money(result.total)} ✓`, 'receipt-match')
        : node('p', `The lines add up to ${money(result.computed)}, but the bill says ${money(result.total)} (${result.gap > 0 ? 'short by' : 'over by'} ${money(Math.abs(result.gap))}). Fix a line, or accept the difference.`, 'receipt-off'));
      $('receiptGap').hidden = false; $('receiptAcceptGap').checked = accepted;
      $('receiptGapLabel').textContent = `Spread ${money(Math.abs(result.gap))} as ${kind === 'round-off' ? 'a round-off' : 'a discount'}, by what each person had`;
    }
    if (result.questions.length) lines.push(node('p', result.questions.map(q=>q.code==='amount'?'Check the amount for '+q.name:'Choose who had '+q.name).join('. '), 'receipt-off'));
    $('receiptSummary').replaceChildren(...lines);
  }
  function update() {
    keepDraft();
    $('receiptError').textContent = '';
    renderPeople();
    let result;
    try { result = plan(); } catch (error) {
      if (!(error instanceof ReceiptError)) throw error;
      $('receiptError').textContent = error.message; renderLines({ items: [], questions: [] }); $('receiptReview').disabled = true; return null;
    }
    renderLines(result); renderSummary(result);
    $('receiptReview').disabled = !result.draft || !$('receiptPayer').value || Boolean(model.pendingLine);
    $('receiptReviewHint').textContent = model.pendingLine?'Finish or cancel the line edit before reviewing.':!model.lines.length ? 'Add the bill’s lines to see each person’s share.' : !$('receiptPayer').value ? 'Choose who paid the bill.' : result.questions.length ? 'Answer “Who had this?” first.' : result.gap && result.gap !== model.acceptedGap ? 'The lines must match the bill total.' : '';
    return result;
  }

  function addLine(name, amount, tag) {
    if (model.lines.length >= MAX_ITEMS + 20) throw new ReceiptError('too-many', 'This bill has too many lines.');
    const line = { id: `line-${++lineCount}`, name, amount, tag };
    if (tag === CHARGE_TAG) line.scope = chargeScope(name);
    model.lines.push(line);
  }
  $('receiptAddForm').onsubmit = event => {
    event.preventDefault();
    const name = $('receiptItemName').value.trim().replace(/\s+/g, ' '), amount = toPaise($('receiptItemAmount').value);
    if (!name || name.length > 60) { $('receiptError').textContent = 'Name the line in 1–60 characters.'; $('receiptItemName').focus(); return; }
    if (!amount || amount <= 0) { $('receiptError').textContent = 'Enter the line’s amount, like 450 or 99.50.'; $('receiptItemAmount').focus(); return; }
    try {
      const tag=$('receiptItemTag').value||guessTag(name);
      if(model.pendingLine){const {line,index}=model.pendingLine,fixed={...line,name,amount,tag,check:false};delete fixed.basisPoints;if(tag===CHARGE_TAG){fixed.scope=chargeScope(name);delete fixed.people;delete fixed.split;}else delete fixed.scope;model.lines.splice(index,0,fixed);delete model.pendingLine;$('cancelReceiptLineEdit').hidden=true;}
      else addLine(name,amount,tag);
    } catch (error) { $('receiptError').textContent = error.message; return; }
    $('receiptItemName').value = ''; $('receiptItemAmount').value = ''; $('receiptItemTag').value = '';
    update(); $('receiptItemName').focus();
  };
  $('cancelReceiptLineEdit').onclick=()=>{if(!model?.pendingLine)return;const {line,index}=model.pendingLine;model.lines.splice(index,0,line);delete model.pendingLine;$('cancelReceiptLineEdit').hidden=true;$('receiptItemName').value='';$('receiptItemAmount').value='';$('receiptItemTag').value='';update();};
  $('receiptName').oninput=keepDraft;$('receiptDate').oninput=keepDraft;
  for(const id of ['receiptItemName','receiptItemAmount','receiptItemTag'])$(id).oninput=keepDraft;
  $('receiptTotal').oninput = () => { model.acceptedGap = null; update(); };
  $('receiptPayer').onchange = () => { model.payerId = $('receiptPayer').value || null; update(); };
  $('receiptAcceptGap').onchange = () => { model.acceptedGap = $('receiptAcceptGap').checked ? plan().gap : null; update(); };
  $('receiptForm').onsubmit = event => {
    event.preventDefault();
    const result = update(), description = $('receiptName').value.trim() || 'Bill', date = $('receiptDate').value || today();
    if (!result?.draft || !$('receiptPayer').value || model.pendingLine) return;
    $('receiptDialog').close();
    if(model.recoveryOwner&&getOwner()!==model.recoveryOwner)return;
    onReview({ groupId: model.groupId, description, date, paidById: $('receiptPayer').value, method: 'exact', ...result.draft, ...($('receiptRemember').checked ? { preferences: structuredClone(model.preferences) } : {}) }, event);
    if(model.recoveryOwner)try{storage?.removeItem(recoveryKey(model.group));}catch{}
  };
  $('closeReceipt').onclick = () => $('receiptDialog').close();

  // Typed or dictated words change only this review. A question changes nothing.
  function useWords(text) {
    if(model.recoveryOwner&&model.recoveryOwner!==getOwner())return false;
    if(model.pendingLine){$('receiptWordsStatus').textContent='Finish or cancel the line edit before applying a voice correction.';return false;}
    if($('receiptTotal').value.trim()&&toPaise($('receiptTotal').value)===null){$('receiptWordsStatus').textContent='Correct the invalid bill total first.';return false;}
    const current={...model,printedTotal:$('receiptTotal').value.trim()?toPaise($('receiptTotal').value):null,payerId:$('receiptPayer').value||null};
    const read=invoiceTurn(text,current,{actorId:actorFor(model.group)});
    if(read.question){$('receiptWordsStatus').textContent=read.question;return false;}
    model=read.model;$('receiptTotal').value=model.printedTotal==null?'':(model.printedTotal/100).toFixed(2);$('receiptPayer').value=model.payerId||'';
    $('receiptWordsStatus').textContent=read.message;update();return true;
  }
  $('receiptWordsForm').onsubmit = event => { event.preventDefault(); const text=$('receiptWords').value.trim();
    if (!model || !text || (model.recoveryOwner && model.recoveryOwner!==getOwner())) return;
    const issue=commandTextIssue(text);
    if(issue){$('receiptWordsStatus').textContent=issue;$('receiptWords').focus();return;}
    const changed=useWords(text);
    onCommand?.(text,changed,model.lines);
    if(changed)$('receiptWords').value='';
   };

  // A photo replaces the lines with what the reader copied; the person still checks every line, the people and the
  // total. A printed round-off that explains the whole gap is pre-accepted, visibly, and can be unticked.
  function useReading(reading, page = null) {
    model.lines = reading.lines.map(line => ({ id: `line-${++lineCount}`, name: line.name, amount: line.amount, tag: line.tag, ...(line.tag === CHARGE_TAG ? { scope: chargeScope(line.name) } : {}), ...(line.check ? { check: true } : {}) }));
    model.open.clear();
    if (reading.merchant) $('receiptName').value = reading.merchant;
    if (reading.date) $('receiptDate').value = reading.date;
    $('receiptTotal').value = reading.printedTotal ? (reading.printedTotal / 100).toFixed(2) : '';
    model.acceptedGap = null; model.roundOff = reading.roundOff;
    const result = update();
    if (reading.roundOff && result?.gap === reading.roundOff) { model.acceptedGap = reading.roundOff; update(); }
    const checks = model.lines.filter(line => line.check).length, s = n => n === 1 ? '' : 's';
    return `Read ${model.lines.length} line${s(model.lines.length)} from ${page ? (page.pages > 1 ? `page 1 of your ${page.pages}-page PDF` : 'your PDF') : 'your photo'}. ${page?.pages > 1 ? 'Add lines from the other pages yourself. ' : ''}Check each one against the bill${checks ? `; ${checks} marked “Check amount” ${checks === 1 ? 'doesn’t' : 'don’t'} match quantity × price` : ''}${reading.skipped ? `; ${reading.skipped} discount or zero line${s(reading.skipped)} left out, so accept the difference below if the total is right` : ''}.`;
  }
  let scanning = null;
  if (scanner && shrinkImage) {
    void scanner.enabled().then(on => { $('receiptScanRow').hidden = !on; for (const el of doc.querySelectorAll('[data-receipt-scan]')) el.hidden = !on; });
    $('receiptScan').onclick = () => $('receiptPhoto').click();
    $('receiptPhoto').onchange = async () => {
      const file = $('receiptPhoto').files?.[0]; $('receiptPhoto').value = '';
      if (!file || !model || scanning) return;
      if(model.pendingLine){$('receiptScanStatus').textContent='Finish or cancel the line edit before scanning another invoice.';return;}
      const controller = new AbortController(); scanning = controller;
      const pdf = isPdf(file);
      $('receiptScanStatus').textContent = pdf ? 'Opening your PDF…' : 'Reading your bill…'; $('receiptScan').disabled = true; $('receiptReview').disabled = true;
      try {
        // A PDF: page 1 is drawn here and only that image is sent; the PDF itself stays on this device.
        if (pdf && !readPdf) throw new Error('PDF bills can’t be read here. Take a photo or screenshot of the bill instead.');
        const page = pdf ? await readPdf(file, { signal: controller.signal }) : null;
        if (page && scanning === controller) $('receiptScanStatus').textContent = 'Reading your bill…';
        const reading = await scanner.read(page ? page.image : await shrinkImage(file), today(), controller.signal);
        if (scanning === controller && $('receiptDialog').open) $('receiptScanStatus').textContent = useReading(reading, page);
      } catch (error) {
        if (scanning === controller) $('receiptScanStatus').textContent = controller.signal.aborted ? '' : error.message;
      } finally {
        if (scanning === controller) { scanning = null; $('receiptScan').disabled = false; if (model) update(); }
      }
    };
    $('receiptDialog').addEventListener('close', () => { scanning?.abort(); scanning = null; $('receiptScan').disabled = false; });
  }

  return {
    // The bill stays in memory while this page is open, so closing the preview and coming back keeps it.
    open(group, event, show, { scan = false,initial=null,strictParticipants=false } = {}) {
      if(model?.recoveryOwner&&model.recoveryOwner!==getOwner())model=null;
      if (!model || model.groupId !== group.id) { model = fresh(group);for(const id of ['receiptItemName','receiptItemAmount','receiptItemTag','receiptWords'])$(id).value=''; $('receiptName').value = ''; $('receiptTotal').value = ''; $('receiptDate').value = today(); $('receiptScanStatus').textContent = ''; }
      else model.group = group;
      if(strictParticipants&&!model.lines.length){
        model.people=[];model.recoveryOwner=getOwner();
        if(storage&&getOwner())try{
          const kept=JSON.parse(storage.getItem(recoveryKey(group))||'null');
          if(kept?.model?.groupId===group.id&&kept.model.recoveryOwner===getOwner()&&Array.isArray(kept.model.lines)&&kept.model.lines.length<=100){model={...kept.model,group,open:new Set(kept.model.open||[])};lineCount=Math.max(lineCount,...[...model.lines,model.pendingLine?.line].filter(Boolean).map(l=>Number(l.id?.match(/^line-(\d+)$/u)?.[1]||0)));$('receiptName').value=kept.name||'';$('receiptDate').value=kept.date||today();$('receiptTotal').value=kept.total||'';for(const [field,key] of [['receiptItemName','name'],['receiptItemAmount','amount'],['receiptItemTag','tag']])$(field).value=kept.itemEdit?.[key]||'';$('receiptScanStatus').textContent='Your unsaved invoice draft was restored for this account in this tab.';}
        }catch{$('receiptScanStatus').textContent='The saved invoice draft could not be restored. Enter the lines below.';}
      }
      if(initial){model=fresh(group);model.lines=[...initial.receipt.items.map(item=>({...structuredClone(item),id:'line-'+ ++lineCount})),...initial.receipt.charges.map(item=>({...structuredClone(item),id:'line-'+ ++lineCount,tag:CHARGE_TAG}))];model.people=group.members.map(m=>m.id).filter(id=>initial.receipt.items.some(item=>item.people.includes(id)));model.allocation=structuredClone(initial.receipt.allocation);model.payerId=initial.paidById;model.acceptedGap=initial.receipt.adjustment??null;$('receiptName').value=initial.description;$('receiptDate').value=initial.date;$('receiptTotal').value=(initial.amount/100).toFixed(2);}
      if(strictParticipants)model.recoveryOwner=getOwner();
      // A newly accepted member needs controls, but is never added to the retained bill's consumers.
      const currentPreferences=fresh(group).preferences;
      model.preferences=Object.fromEntries(group.members.map(member=>[member.id,{...currentPreferences[member.id],...model.preferences?.[member.id]}]));
      $('cancelReceiptLineEdit').hidden=!model.pendingLine;
      $('receiptPayer').replaceChildren(Object.assign(node('option', 'Choose who paid'), { value: '' }), ...group.members.map(member => Object.assign(node('option', memberName(member)), { value: member.id })));
      $('receiptPayer').value = model.payerId ?? '';
      $('receiptGroup').textContent = group.name;
      $('receiptRemember').disabled=strictParticipants;$('receiptRemember').checked=!strictParticipants;
      $('receiptRememberLabel').textContent = strictParticipants?'Drinks and diet settings apply to this invoice only':`Remember drinks and veg settings for ${group.name}`;
      update(); show($('receiptDialog'), event); $(model.lines.length ? 'receiptReview' : 'receiptItemName').focus();
      // Opened from Scan a bill: the file picker needs the same tap, so it opens straight away.
      if (scan && scanner) $('receiptPhoto').click();
    },
    clear() { model = null;for(const id of ['receiptName','receiptTotal','receiptDate','receiptItemName','receiptItemAmount','receiptItemTag','receiptWords','receiptPayer'])$(id).value='';for(const id of ['receiptItems','receiptPeople','receiptSummary'])$(id).replaceChildren();for(const id of ['receiptWordsStatus','receiptError','receiptScanStatus'])$(id).textContent=''; },
    // Words heard by 🎤: shown in the field as heard, then read like typed words.
    hear(text) { if (!model || model.recoveryOwner&&model.recoveryOwner!==getOwner() || !$('receiptDialog').open) return false; $('receiptWords').value = text;const changed=useWords(text);if(changed)$('receiptWords').value='';return changed; },
    say(message) { $('receiptWordsStatus').textContent = message; },
    get model() { return model; },
  };
}
