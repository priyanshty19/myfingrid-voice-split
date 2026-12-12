import { createSharedVoiceDialog } from './shared-voice-dialog.js';
import { createSharedGroups } from './shared-groups.js';
import { balances, simplifyBalances, money, today, validateDraft, commitDraft, commitGroup, commitMembers, seedState } from './domain.js';
import { sealChain, restartChain, verifyChain, deviceSigner } from './ledger-chain.js';
import { dueOccurrences, nextDueDate, commitRecurring, updateRecurring, skipOccurrence, setPaused } from './recurring.js';
import { accountEnabled, signInSite, loadClerk, createAccount } from './account.js';
import { normalizeHandle, handleProblem, normalizeDisplayName, displayNameProblem } from './profile-rules.js';
import { normalizeUpi, upiProblem } from './upi-rules.js';
import { createPaymentQr } from './payment-qr.js';
import { createAccessGate } from './access-gate.js';
import { createReceiptReview } from './receipt-review.js';
import { createReceiptScanner, shrinkImage } from './receipt-scan.js';
import { preferencesFor, rememberPreferences } from './meal-preferences.js';
import { pdfPageImage } from './receipt-pdf.js';
// Signed-in account and Voice Split profile (see the sign-in section at the end of this file).
let account=null,profile=null;
const ownHandle=(groupId,memberId)=>profile?.handle&&memberId&&actors.get(groupId)===memberId?`@${profile.handle}`:'';
import { balanceText } from './conversation.js';
import { balanceView, paymentView } from './balance-view.js';
import {commitExpenseBatch,validateBatchDraft} from './expense-batch.js';
import { WorkspaceFlow, workspaceIntent, commitWorkspaceExpense } from './workspace-voice.js';
import { memberName, prompt, previewText, splitLabel, inHindi } from './language.js';
import { createVoiceSpeech } from './voice-speech.js';
import { bestHearing, nameVariants } from './best-hearing.js';
import { bindTapToSpeak } from './tap-to-speak.js';
import { createCaptureReview } from './capture-review.js';
import {createInterpreter} from './ai-client.js';
import {createAIRunner} from './ai-runner.js';
import { prepareWords } from './auto-language.js';
import { toDevanagari, shownWords, sourceWords } from './hinglish.js';
import { connectCloud, connectKhataCloud, cloudEnabled } from './cloud.js';
import { parseMoney } from './numbers.js';
import { mountSplitEditor, editorState } from './split-editor.js';
import { wordRoles, WORD_ROLES } from './word-roles.js';
import { addMemberNames } from './member-entry.js';
import { load, persist as persistLedger, reset as resetLedger, STORAGE_KEY } from './storage.js';
import { MODES, loadMode, saveMode, modeCommand } from './mode.js';
import { LocalKhataStore, CloudKhataStore, KHATA_KEY, KHATA_CLOUD_KEY } from './khata/khata-store.js';
import { createShopClient } from './khata/shop-client.js';
import { createKhataScreen } from './khata/khata-screen.js';
import { startCoachTour } from './coach-marks.js';

const $ = id => document.getElementById(id);
const storage = { removeItem: key => window.localStorage.removeItem(key), getItem: key => window.localStorage.getItem(key), setItem: (key, value) => window.localStorage.setItem(key, value) };
let appMode = loadMode(storage);
let snapshot = load(storage);
let state = snapshot.state;
// This browser's history-signing key, warmed up at start so sealing inside a save lock is quick.
const signerReady = deviceSigner();
let activeGroup = state.groups[0];
const actors = new Map();
let flow=null, language='en', micConsent=false, manualDirty=false, cloud=null, cloudConnecting=false, cloudReady=null, cloudRestoreRaw, groupRequest=null, groupRaw;
let draft = null, entryRaw, selectedExpense = null, saving = false, resetRaw, ledgerChanged = false, editingPreview=false, manualEditor=null, batchEditors=[];
function element(tag, text, className) {
  const node = document.createElement(tag); node.textContent = text;
  if (className) node.className = className;
  return node;
}
function openDialog(dialog, event) {
  if(!account?.signedIn&&dialog.id!=='signInDialog'){void openAccount(event);return;}
  dialog.showModal();
  if (event?.detail && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) dialog.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'cubic-bezier(.22,1,.36,1)'});
}
function persist(...args){if(!account?.signedIn)throw Error('Sign in before saving.');return persistLedger(...args);}
function reset(...args){if(!account?.signedIn)throw Error('Sign in before resetting.');return resetLedger(...args);}
// A non-equal split notes what each person was given (“said ₹500”, “60%”, “2 shares”, “the rest”); assumed parts
// are flagged. “said” only when the values came from the user's words.
function sharesIn(container, shares, group, split = null, assumed = [], spoken = false) {
  container.replaceChildren(...shares.map(share => {
    const row = element('div', '', 'share-row'), who = element('span', memberName(group.members.find(m=>m.id===share.memberId)));
    const entry = split?.entries.find(e => e.memberId === share.memberId);
    const said = !entry ? '' : entry.rest ? 'the rest' : entry.amount ? (spoken ? `said ${money(entry.amount)}` : '') : entry.basisPoints ? `${entry.basisPoints / 100}%` : entry.weight ? `${entry.weight} share${entry.weight === 1 ? '' : 's'}` : '';
    if (said) who.append(element('small', said, 'share-note'));
    if (assumed?.includes(share.memberId)) who.append(element('small', 'Assumed', 'share-badge'));
    row.append(who, element('strong', money(share.amount)));
    return row;
  }));
}
function showExpense(expense, group, event) {
  selectedExpense = expense;
  $('detailHeading').textContent = expense.description;
  $('detailMeta').textContent = `${memberName(group.members.find(m=>m.id===expense.paidById))} paid · ${splitLabel(expense.split?.method || 'equal')} · ${expense.date} · ${group.name} · ${attribution(expense,group)}`;
  $('detailAmount').textContent = money(expense.amount);
  sharesIn($('detailShares'),expense.shares,group,expense.split);
  $('detailSplitHeading').textContent=expense.receipt?'Split by items':splitLabel(expense.split?.method||'equal');
  showReceiptLines(expense,group);
  openDialog($('detailDialog'),event);
}
function render(group) {
  document.body.dataset.groupOpen = 'true';
  activeGroup = group;
  $('groupHeading').textContent = group.name;
  if(document.body.dataset.view==='groups')$('pageTitle').textContent='Group expenses';
  $('groupInitial').textContent = group.name[0];
  $('groupMeta').textContent = `${group.members.length} members · ${group.id.startsWith('group-')?'Private group':'Fictional group'}`;
  $('groupType').textContent = group.type === 'business' ? 'Business' : 'Personal';
  $('simplifyDetails').hidden=Boolean(snapshot.error || ledgerChanged);
  $('simplifyGroup').textContent=`Suggested payments · ${group.name}`;
  const payments=simplifyBalances(state,group.id),me=actors.get(group.id);
  $('simplifiedPayments').replaceChildren(...payments.map(payment=>{
    const view=paymentView(payment,me),row=element('div','',`payment-row ${view.tone}`);
    const from=payment.fromId===me?'You':memberName(group.members.find(m=>m.id===payment.fromId));
    const to=payment.toId===me?'you':memberName(group.members.find(m=>m.id===payment.toId));
    const amount=element('span','','payment-amount');amount.append(element('strong',view.amount));
    if(view.label)amount.append(element('small',view.label));
    row.append(element('span',`${from} → ${to}`),amount);
    return row;
  }));
  if(!payments.length)$('simplifiedPayments').append(element('p','All settled. No payments needed.','field-hint'));
  const nets = balances(state, group.id);
  const actor=actors.get(group.id), mine=nets.find(member=>member.id===actor)?.net;
  $('actorLabel').textContent=actor?`Adding as: ${memberName(group.members.find(m=>m.id===actor))}`:'Who’s adding this expense?';
  $('switchIdentity').textContent=actor?'Switch':'Choose member';
  const mineView=mine===undefined?null:balanceView(mine);
  $('balanceLabel').textContent = mineView?.label ?? 'Group balances';
  $('myBalance').textContent = mineView?.amount ?? 'Select a member';
  $('myBalance').closest('.balance-banner').dataset.tone = mineView?.tone ?? 'settled';
  $('memberCount').textContent = `${nets.length} people`;
  $('members').replaceChildren(...nets.map(member => {
    const card = element('div', '', 'member');
    const info = element('div', '');
    const view = balanceView(member.net, member.id === actor);
    const nameLine=element('strong', memberName(member)+(member.id===actor?' (you)':''));
    if(ownHandle(group.id,member.id))nameLine.append(element('small',ownHandle(group.id,member.id),'member-handle'));
    info.append(nameLine, element('small', member.net === 0 ? view.label : `${view.label} ${view.amount}`, `balance-${view.tone}`));
    card.append(element('span', memberName(member).split(' ').map(name => name[0]).join(''), 'avatar'), info);
    return card;
  }));
  const expenses = state.expenses.filter(expense => expense.groupId === group.id);
  $('expenseCount').textContent = `${expenses.length} expense${expenses.length === 1 ? '' : 's'}`;
  $('expenses').replaceChildren(...expenses.map(expense => {
    const row = element('button', '', 'expense');
    row.type = 'button';
    const info = element('div', '', 'expense-info');
    const payer = memberName(group.members.find(member => member.id === expense.paidById));
    info.append(element('strong', expense.description), element('p', `${expense.paidById===actor?'You':payer} paid · ${splitLabel(expense.split?.method || 'equal')}`));
    const date = element('span', new Intl.DateTimeFormat('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }).format(new Date(expense.date + 'T00:00:00Z')), 'expense-date');
    date.append(element('strong', String(Number(expense.date.slice(-2)))));
    const amount = element('span', money(expense.amount), 'expense-amount');
    const myShare = expense.shares.find(share => share.memberId === actor)?.amount || 0;
    amount.append(element('small', actor?`Your share ${money(myShare)}`:splitLabel(expense.split?.method || 'equal')));
    row.append(date, info, amount);
    row.addEventListener('click', event => showExpense(expense, group, event));
    return row;
  }));
  if(!expenses.length)$('expenses').append(element('p','No expenses yet. Add one to get started.','list-note'));
  renderRecurring(group);
}
function renderLists() {
  $('groupCards').replaceChildren(); $('activityList').replaceChildren();
  for (const group of state.groups) {
    const card=element('button','','directory-group'); card.type='button';
    const label=element('span','','directory-info');label.append(element('strong',group.name),element('small',`${group.members.length} members · ${group.type}`));
    const net=balances(state,group.id).find(m=>m.id===actors.get(group.id))?.net;
    const view=net===undefined?null:balanceView(net);
    const balance=element('span','',`directory-balance ${view?.tone??'settled'}`);
    balance.append(element('small',view?.label??'choose member'),element('strong',view?.amount??'View group'));
    card.append(element('span',group.name[0],'directory-icon'),label,balance);
    card.addEventListener('click',()=>{showView('groups');render(group);});$('groupCards').append(card);
  }
  if(!state.expenses.length)$('activityList').append(element('p','No activity yet. Add an expense to get started.','list-note'));
  for (const expense of [...state.expenses].reverse()) {
    const group=state.groups.find(g=>g.id===expense.groupId);
    const row=element('button','','activity-row');row.type='button';
    const info=element('span','','activity-info');info.append(element('strong',expense.description),element('small',`${group.name} · ${expense.date}`));
    row.append(element('span',group.name[0],'directory-icon'),info,element('strong',money(expense.amount),'activity-amount'));
    row.addEventListener('click',event=>showExpense(expense,group,event));$('activityList').append(row);
  }
}
// Re-checks the history after every load, save, reload and restore. Shows counts only, never names or amounts.
let historyStatus=null;
async function checkHistory(){
  const shown=state,signer=await signerReady;
  let r;try{r=await verifyChain(shown,{deviceKeyId:signer?.keyId});}catch{r={status:'error',blocks:0,signedHere:0,unsigned:0,problems:[]};}
  if(shown!==state)return r;
  const plural=(n,word)=>`${n} ${word}${n===1?'':'s'}`;
  $('historyStatus').textContent=r.status==='none'?'No history yet. It starts with your next confirmed change.'
    :r.status==='ok'?`History verified · ${plural(r.blocks,'block')}${r.signedHere?` · ${r.signedHere} signed on this device`:''}${r.unsigned?` · ${r.unsigned} unsigned`:''}.`
    :r.status==='error'?'History could not be checked in this browser.'
    :`History check failed: ${plural(r.problems.length,'problem')}. Data may have been changed outside the app, or saved from an older open tab.`;
  $('restartHistory').hidden=r.status!=='broken';
  if(r.status==='broken'&&historyStatus!=='broken')$('ledgerStatus').textContent='History check found changes made outside the app. See About & privacy.';
  historyStatus=r.status;return r;
}
function refresh() {
  ledgerChanged=false;
  state=snapshot.state;
  void checkHistory();
  const wasOpen=document.body.dataset.groupOpen;
  renderLists();render(state.groups.find(g=>g.id===activeGroup.id) || state.groups[0]);
  document.body.dataset.groupOpen=wasOpen;
  if(document.body.dataset.view==='groups'&&wasOpen!=='true'){
    $('pageTitle').textContent='Your groups';
  }
  $('ledgerStatus').textContent=snapshot.error || '';
  $('reloadLedger').hidden=!snapshot.error;
}
function showView(view) {
  window.scrollTo(0,0);
  document.body.dataset.view=view;$('activityPanel').hidden=view!=='activity';
  $('pageTitle').textContent=view==='activity'?'Recent activity':'Your groups';
  $('groupsTab').setAttribute('aria-current',view==='groups'?'page':'false');
  $('activityTab').setAttribute('aria-current',view==='activity'?'page':'false');
}
function showGroups(){showView('groups');document.body.dataset.groupOpen='false';$('pageTitle').textContent='Your groups';}
function attribution(expense,group) {
  const name=id=>memberName(group.members.find(m=>m.id===id));
  return `Added by ${expense.createdById?name(expense.createdById):'not recorded'}${expense.updatedById?` · Corrected by ${name(expense.updatedById)}`:''}`;
}
function fillMembers(expense) {
  const group=(flow?.groups||state.groups).find(g=>g.id===$('entryGroup').value);
  const empty=element('option','Choose payer');empty.value='';
  $('paidBy').replaceChildren(empty,...group.members.map(m=>{const o=element('option',memberName(m));o.value=m.id;return o;}));
  $('paidBy').value=expense?.paidById || actors.get(group.id) || '';
  // The same split editor as the multi-expense review: Equal, Exact, % or Shares, checked like a spoken split.
  manualEditor=mountSplitEditor($('participants'),{doc:document,members:group.members,prefix:'manual',handles:Object.fromEntries(group.members.filter(m=>ownHandle(group.id,m.id)).map(m=>[m.id,ownHandle(group.id,m.id)])),getAmount:()=>{try{return parseMoney($('amount').value);}catch{return null;}}});
  manualEditor.set(editorState(expense,group.members));
}
function syncForm(value) {
  $('description').value=value?.description || '';
  $('amount').value=value?.amount?(value.amount/100).toFixed(2):'';
  $('expenseDate').value=value?.date || today();fillMembers(value);
}
// Hindi is written in Devanagari (owner request, 9 December 2026): the words box, live words and preview words show it,
// while the app keeps reading the Latin words they were shown for unless the box is edited. English words also get a
// हिंदी line, for reading only.
let heardHindi='',boxWords={source:'',shown:''};
function showHindi(id,text,words=language){const hindi=String(text||'').trim()&&!inHindi(words)?toDevanagari(text):'';$(id).textContent=hindi?`हिंदी: ${hindi}`:'';$(id).hidden=!hindi;return hindi;}
function showWords(text,heard='',words=language){boxWords={source:text,shown:shownWords(text,words,heard)};$('transcript').value=boxWords.shown;$('transcript').lang=inHindi(words)?'hi':'en';}
const transcriptText=()=>{const value=$('transcript').value;return value===boxWords.shown?boxWords.source:sourceWords(value,boxWords.source,boxWords.shown);};
function clearLiveWords(){$('pageVoiceWords').hidden=true;$('pageVoiceText').textContent='';$('pageVoiceHindi').textContent='';}
function resetPageVoice(){
  $('pageVoiceLabel').textContent='Tap to speak';$('addExpenseButton').disabled=false;$('addExpenseButton').setAttribute('aria-pressed','false');$('addExpenseButton').dataset.voice='idle';clearLiveWords();
}
const aiClient=createInterpreter({getToken:async()=>{if(cloudReady)await cloudReady;return cloud?.getAccessToken?.()||null;}});
const aiRunner=createAIRunner({client:aiClient,currentFlow:()=>flow,onAction:handle,
  onNotice:message=>{$('aiInterpretationStatus').textContent=message;},
  onBusy(active){if(!flow)return;showFlow();if(active)$('assistantText').textContent='Understanding your words…';else if(flow.phase==='preview')$(flow.batch?'confirmBatch':'confirmExpense').focus({preventScroll:true});}
});
void aiClient.availability().then(enabled=>{$('aiAvailability').textContent=enabled?'Groq interpretation configured. Words and relevant group/member names are sent for interpretation.':enabled===false?'Groq key not set. Rule-based and manual entry remain available.':'Could not check AI availability. Try speaking again or type your entry.';});
function offerWorkspaceVoice(text){
  // A private group has its own membership and cannot hand its command to a shared ledger.
  if(flow?.contextGroup||flow?.expense)return false;
  const navigation=workspaceIntent(text);
  if(['groups','activity','about','mode'].includes(navigation.kind))return false;
  if(navigation.kind==='open'){
    const name=navigation.target.toLowerCase();
    if(sharedGroups.openNamed(name))return true;
    if(state.groups.some(g=>g.name.toLowerCase()===name))return false;
  }
  return sharedGroups.offerVoice(text);
}
function receiveWords(text,confidence,ticket,captureNotice=''){
  if(!flow||ticket?.generation!==flow.generation)return;
  if(offerWorkspaceVoice(text)){aiRunner.cancel();speech.stop();$('expenseDialog').close();return;}
  flow.captureNotice=captureNotice;flow.wordsChanged=false;const heard=text;text=prepareTranscript(text,true);showWords(text,heard);heardHindi=showHindi('transcriptHindi',heard);const captured=flow;void aiRunner.run(captured,text,ticket,{uncertain:!Number.isFinite(confidence)||confidence===null||confidence<.65,fallback:()=>handle(captured.receiveSpeech(text,confidence,ticket))});
}
function speechError(message){$('voiceStatus').textContent=message;$('voiceStatus').dataset.state='error';if(flow){flow.message=prompt('speechError',language);showFlow();}}
// Business words are shown like Personal ones: Hindi in Devanagari, numeric amounts. The session language follows them.
const hearKhata=(text,confidence,ticket,notice)=>{const words=prepareWords(text,{spoken:true,fallback:language});language=words.language;khata.hear(words.text,confidence,ticket,notice,shownWords(words.text,language,text));};
const pageCapture=createCaptureReview({
  show(result){
    resetPageVoice();$('pageVoiceStatus').hidden=true;
    // Business words go to the Khata dialog, which checks its own listening ticket.
    if(appMode==='khata'){if(result.error)khata.error(result.error);else hearKhata(result.text,null,result.ticket,result.captureNotice);return;}
    if(!flow||result.ticket&&result.ticket.generation!==flow.generation)return;
    if(!result.error&&offerWorkspaceVoice(result.text)){speech.stop();flow?.close();flow=null;return;}
    openDialog($('expenseDialog'));
    if(result.error)speechError(result.error);else receiveWords(result.text,null,result.ticket,result.captureNotice);
    $('transcriptDetails').open=true;
  },
  cancel(){speech.stop();flow?.close();flow=null;khata.discard();resetPageVoice();clearLiveWords();$('pageVoiceStatus').textContent='Voice entry cancelled. Tap to try again.';}
});
// The microphone's state, as speech.js last reported it: tap-to-speak reads it to know whether a tap starts or stops.
const RECORDING=['starting','listening','speech','ended','restarting'];let voiceState='idle';
// One tap opens the microphone and the button turns red at once; the status line below still says when to speak.
const voiceLabel=status=>status==='processing'?'Processing…':status==='ended'?'Tap to review':RECORDING.includes(status)?'Listening… (tap to stop)':'Tap to speak';
// Known people for the best-of-three pick: khata customers and vendors in Business mode, group members otherwise.
function hearingNames(){
  if(groupVoice.groupId)return sharedGroups.hearingNames(groupVoice.groupId);
  if(appMode==='khata'||khata.isOpen)return ((shop.store??khataStore)?.state?.parties??[]).map(p=>nameVariants(p.displayName,p.aliases));
  if(flow?.contextGroup||flow?.expense)return activeGroup.members.filter(m=>m.id!=='you').map(m=>nameVariants(m.name));
  return sharedGroups.hearingNames();
}
const speech=createVoiceSpeech(window,{
  choose:candidates=>bestHearing(candidates,hearingNames()),
  onText(text,confidence,ticket,metadata){const captureNotice=metadata?.notice;if(groupVoice.receive(ticket,text,captureNotice))return;if(pageCapture.receive({text,confidence,ticket,captureNotice}))return;if(khata.isOpen)hearKhata(text,confidence,ticket,captureNotice);else receiveWords(text,confidence,ticket,captureNotice);},
  // Live words while recording: beside the page button, in the open dialog, or in the Khata dialog. Shown only; never read until the second tap.
  onPreview(text,ticket){
    if(ticket?.sharedVoice)return;
    const words=prepareWords(text,{spoken:true,fallback:language}),shown=shownWords(words.text,words.language,text);
    if(pageCapture.active){$('pageVoiceWords').hidden=false;$('pageVoiceText').textContent=shown;$('pageVoiceText').lang=inHindi(words.language)?'hi':'en';showHindi('pageVoiceHindi',text,words.language);}
    if(khata.isOpen){khata.interim(shown,ticket);return;}
    if(flow&&ticket?.generation===flow.generation){showWords(words.text,text,words.language);showHindi('transcriptHindi',text,words.language);}
  },
  onState(status){
    voiceState=status;const active=RECORDING.includes(status);
    const messages={restarting:'The browser paused speech. Resuming… wait for Speak now.',starting:'Starting… Allow access if asked.',listening:'Speak now. Tap again when finished.',speech:'Hearing speech… tap again when finished.',ended:'Microphone stopped. Tap to review captured words.',processing:'Processing your words…',idle:'Tap, wait for “Speak now”, speak, then tap again.'};
    if(groupVoice.groupId){groupVoice.state(status,messages[status]||messages.idle);return;}
    if(pageCapture.active){
      $('pageVoiceStatus').hidden=false;$('pageVoiceStatus').textContent=messages[status]||messages.idle;
      $('addExpenseButton').disabled=status==='processing';$('addExpenseButton').setAttribute('aria-pressed',String(active));$('addExpenseButton').dataset.voice=status;
      $('pageVoiceLabel').textContent=voiceLabel(status);
    }
    $('khataVoice').dataset.voice=khata.isOpen?status:'idle';
    if(khata.isOpen){khata.status(messages[status]||messages.idle);$('khataVoice').setAttribute('aria-pressed',String(active));$('khataVoiceLabel').textContent=voiceLabel(status);$('khataWords').readOnly=active||status==='processing';}
    $('voiceStatus').textContent=messages[status] || messages.idle;$('voiceStatus').dataset.state=status;
    $('startVoice').hidden=false;$('startVoice').disabled=status==='processing'||saving||aiRunner.busy;
    $('startVoice').setAttribute('aria-pressed',String(active));$('startVoice').dataset.voice=status;$('holdVoiceLabel').textContent=voiceLabel(status);
    $('transcript').readOnly=active||status==='processing';$('useTranscript').disabled=active||status==='processing'||saving;
  },
  onError(message){if(groupVoice.error(message))return;if(pageCapture.receive({error:message}))return;if(khata.isOpen)khata.error(message);else speechError(message);}
}, {getToken:async()=>{if(cloudReady)await cloudReady;return cloud?.getAccessToken?.()||null;}});
function prepareTranscript(text,spoken=false){
  const words=prepareWords(text,{spoken,fallback:language});
  // Presentation language must not clear an uncertain transcript or invalidate its listening ticket.
  language=words.language;flow.language=language;return words.text;
}
function showFlow() {
  if(!flow)return;
  const busy=saving||aiRunner.busy;
  $('captureNotice').textContent=flow.captureNotice||'';$('captureNotice').hidden=!flow.captureNotice;
  if(![...$('entryGroup').options].some(option=>option.value===flow.groupId)){
    const option=element('option',flow.group.name);option.value=flow.groupId;$('entryGroup').append(option);
  }
  if($('entryGroup').value!==flow.groupId){$('entryGroup').value=flow.groupId;syncForm(flow.expense);}
  $('entryGroup').disabled=busy||Boolean(flow.expense||flow.batch)||Boolean(flow.workspaceAction);
  const workspace=flow.mode!=='expense'&&!flow.batch,review=['preview','saving'].includes(flow.phase);
  $('composerHeading').textContent=workspace?(flow.mode==='group'?'Create group':flow.mode==='members'?'Add members':'Voice'):flow.expense?'Correct expense':flow.workspaceAction?'Create group & split':'Add expense';
  if(review)$('composerHeading').textContent=flow.workspaceAction?(workspace?'Review group':'Review group & split'):'Review expense';
  if(flow.batch)$('composerHeading').textContent=flow.workspaceAction?'Review group & expenses':'Review expenses';
  $('composerGroup').textContent=workspace?'VOICE SPLIT':'INR · Smart split';
  document.querySelector('.entry-context').hidden=workspace;document.querySelector('.entry-identity').hidden=workspace||(!flow.actorId&&flow.phase!=='identity'&&!flow.batch?.needsIdentity);
  $('workspacePreview').hidden=!flow.workspaceAction;
  $('manualExpense').hidden=!workspace||Boolean(flow.workspaceAction);
  const name=flow.actorId?memberName(flow.group.members.find(m=>m.id===flow.actorId)):null;
  const identityRequired=flow.phase==='identity'||Boolean(flow.batch?.needsIdentity);
  document.querySelector('.entry-identity label').textContent=identityRequired?'Who’s adding this expense?':'Adding as (optional)';
  const empty=element('option',identityRequired?'Choose name':'Not specified');empty.value='';empty.disabled=true;
  $('entryMember').replaceChildren(empty,...flow.group.members.map(member=>{const option=element('option',memberName(member)+(ownHandle(flow.group.id,member.id)?` · ${ownHandle(flow.group.id,member.id)}`:''));option.value=member.id;return option;}));
  $('entryMember').value=flow.actorId || '';
  $('entryMember').disabled=busy || (flow.batch?Boolean(flow.actorId):Boolean(flow.pending) || (flow.phase!=='identity' && (flow.dirty || manualDirty)));
  $('manualDetails').hidden=workspace || (!name&&!flow.draft&&!manualDirty) || flow.phase==='preview' || flow.phase==='saving';
  $('assistantText').textContent=flow.message;$('assistantText').hidden=!busy && !workspace && flow.phase==='identity' && !flow.pending;$('assistantDetail').textContent=flow.detail;
  $('useTranscript').textContent=flow.pending?'Good to go':'Continue';
  $('useTranscript').hidden=Boolean(flow.pending?.previewed&&!flow.wordsChanged);
  $('transcript').placeholder=workspace?'Create a group called Goa trip with Priya and Rahul Sharma.':inHindi(language)?'मैंने 900 रुपये खाने के लिए दिए। राहुल शर्मा और मैं के बीच बराबर बांटो।':'I paid ₹900 for dinner. Split equally between Rahul Sharma and me.';
  $('clarificationChoices').replaceChildren(...(flow.pending || flow.phase==='identity'?[]:flow.choices).map(choice=>{
    const button=element('button',choice.label,choice.suggested?'button suggested':'button');button.type='button';button.disabled=busy;
    button.onclick=()=>{speech.stop();flow.invalidate();handle(flow.choose(choice.value));};return button;
  }));
  const preview=!flow.batch && !workspace && ['preview','saving'].includes(flow.phase);
  $('batchReview').hidden=!flow.batch;if(flow.batch)renderBatchReview();
  if(flow.workspaceAction)renderWorkspacePreview();
  $('expenseDialog').dataset.stage=flow.batch?'batch':preview?'preview':'entry';
  $('expenseDialog').setAttribute('aria-busy',String(busy));
  $('startVoice').disabled=busy;$('useTranscript').disabled=busy;
  if($('expenseDialog').dataset.previousPhase!==flow.phase){$('transcriptDetails').open=!preview;$('expenseDialog').dataset.previousPhase=flow.phase;}
  if(flow.pending)$('transcriptDetails').open=true;
  for(const id of ['transcriptDetails','voiceHint','voiceStatus','startVoice','aiInterpretationStatus','composerSafety'])$(id).hidden=review;
  if(review){$('assistantText').hidden=false;$('assistantText').textContent=saving?flow.message:'Review the details below. Tap Good to go to save.';}
  $('savePreview').hidden=!preview;$('confirmExpense').disabled=busy || Boolean(flow.wordsChanged) || Boolean(flow.pending&&!flow.pending.previewed);
  $('confirmExpense').textContent='Good to go';
  $('backToEntry').disabled=busy || Boolean(flow.wordsChanged) || Boolean(flow.pending&&!flow.pending.previewed);
  $('reviewExpense').textContent=editingPreview?'Update preview':'Review expense';
  if(preview){
    draft=flow.draft;
    const summary=previewText(draft,flow.groups,language);
    $('previewSummary').textContent=summary+(flow.expense?` ${attribution(flow.expense,flow.group)} · Correcting as ${name}`:'');
    sharesIn($('previewShares'),validateDraft(draft,flow.groups),flow.group,draft.split,draft._assumed,Boolean(draft._split));
    if(draft.receipt){const items=draft.receipt.items.length,charges=draft.receipt.charges.length;$('previewSummary').textContent+=` · From an itemized bill: ${items} item${items===1?'':'s'}${charges?`, ${charges} ${charges===1?'tax or charge':'taxes and charges'}`:''}.`;}
    // How the words were read, collapsed so the preview stays short; not shown for a form-built preview.
    const words=flow.session?.manual?'':transcriptText().trim();
    $('previewWordsDetails').hidden=!words;showHindi('previewHindi',words&&(heardHindi||words));
    if(words)$('previewWords').replaceChildren(...wordRoles(words,draft,flow.group).map(piece=>{
      const text=shownWords(piece.text,language);
      if(!piece.role)return document.createTextNode(text);
      const mark=element('mark',text,`w-${piece.role}`);mark.title=WORD_ROLES[piece.role];return mark;
    }));
    $('roundingNote').textContent=draft.split?'Any leftover paise go to the largest remainders, payer first.':'Any leftover paise go to the payer if included, otherwise the first participant.';
  }

}
function handle(action={}) {
  if(!flow)return;
  if(action.cancel){const message=flow.message;$('expenseDialog').close();$('ledgerStatus').textContent=message;return;}
  if(action.navigate){
    const group=state.groups.find(g=>g.id===action.groupId);
    $('expenseDialog').close();
    if(action.navigate==='groups')showGroups();
    else if(action.navigate==='activity')showView('activity');
    else if(action.navigate==='about')openDialog($('aboutDialog'));
    else if(action.navigate==='mode')setMode(action.mode);
    else {showView('groups');render(group);if(action.navigate==='simplify'){$('simplifyDetails').open=true;$('simplifyDetails').scrollIntoView({block:'center'});}}
    return;
  }
  if(action.saveBatch){saveExpense(null,action.batch);return;}
  if(action.saveWorkspace){saveWorkspace(action.operation);return;}
  if(action.balance){
    const saved=load(storage);
    if(saved.error){flow.message=prompt('failed',language);flow.detail=saved.error;}
    else{flow.message=balanceText(saved.state,action.groupId,action.actorId,language);flow.detail='Saved entries only. Drafts excluded.';}
  }
  if(action.identity || action.preview){renderLists();render(activeGroup);syncForm(flow.draft || flow.expense);}
  showFlow();
  if(action.batchPreview)$('confirmBatch').focus({preventScroll:true});
  if(action.preview)$('confirmExpense').focus({preventScroll:false});
  if(action.save)saveExpense(action.draft);
}
function startEntry(event, expense=null,showDialog=true) {
  if(!account?.signedIn){void openAccount(event);return false;}
  const privateContext=expense||document.body.dataset.view==='groups'&&document.body.dataset.groupOpen==='true';
  if(!privateContext&&!sharedGroups.listed){
    if(!profile?.handle){void openAccount(event);return false;}
    $('pageVoiceStatus').hidden=false;
    $('pageVoiceStatus').textContent='Checking your shared groups. When they load, tap again to start.';
    void sharedGroups.refresh().then(()=>{
      if(account?.signedIn)$('pageVoiceStatus').textContent=sharedGroups.listed?'Shared groups ready. Tap to speak or type your command.':'Shared groups could not load. Tap Refresh and try again.';
    });
    return false;
  }
  sharedGroups.cancelVoice();aiRunner.cancel();$('aiInterpretationStatus').textContent='';
  entryRaw=snapshot.raw;manualDirty=false;draft=null;editingPreview=false;
  flow=new WorkspaceFlow({state,groups:state.groups,contextGroup:document.body.dataset.view==='groups'&&document.body.dataset.groupOpen==='true',groupId:expense?.groupId || activeGroup.id,actors,requestId:crypto.randomUUID(),expense,language,due:expense?[]:dueOccurrences(state)});
  delete $('expenseDialog').dataset.previousPhase;
  $('composerSafety').textContent=privateContext?(cloudEnabled?'Private device group · Guest backup enabled.':'Private device group · Saved on this device.'):'Review your command before saving.';
  $('composerHeading').textContent=expense?'Correct expense':'What would you like to do?';$('composerGroup').textContent='INR · Smart split';
  $('entryGroup').replaceChildren(...state.groups.map(g=>{const o=element('option',g.name);o.value=g.id;return o;}));
  $('entryGroup').value=flow.groupId;$('entryGroup').disabled=Boolean(expense);
  showWords('');heardHindi=showHindi('transcriptHindi','');$('voiceMemberInput').value='';$('micPrivacy').hidden=true;
  $('manualDetails').open=false;$('commandForm').hidden=false;syncForm(expense);showFlow();
  $('voiceStatus').textContent=speech.supported?'Tap, wait for “Speak now”, speak, then tap again.':'Browser speech unavailable. Type or use device dictation.';
  if(showDialog)openDialog($('expenseDialog'),event);
}
$('typeCommand').onclick=event=>{if(appMode==='khata'){khata.open(event);$('khataWords').focus();return;}if(startEntry(event)!==false)$('transcript').focus();};
$('khataType').onclick=event=>{khata.open(event);$('khataWords').focus();};
function switchMember(){
  flow.mode='expense';speech.stop();flow.invalidate();
  if(flow.dirty || manualDirty || flow.pending){flow.message=prompt('finish',language);showFlow();return;}
  flow.actorId=null;flow.phase='identity';flow.message=prompt('identity',language);showFlow();
}
$('entryMember').onchange=()=>{
  if(!flow || saving)return;
  if(flow.batch){speech.stop();handle(flow.selectIdentity($('entryMember').value,true));return;}
  if(flow.pending || (flow.phase!=='identity' && (flow.dirty || manualDirty))){showFlow();return;}
  flow.mode='expense';speech.stop();flow.invalidate();handle(flow.selectIdentity($('entryMember').value,true));
};
$('switchIdentity').onclick=event=>{startEntry(event);switchMember();};
$('entryGroup').addEventListener('change',()=>{
  speech.stop();flow.invalidate();
  if(flow.dirty || manualDirty || flow.pending){$('entryGroup').value=flow.groupId;flow.message=prompt('finish',language);showFlow();return;}
  flow=new WorkspaceFlow({state,groups:state.groups,contextGroup:true,groupId:$('entryGroup').value,actors,requestId:flow.requestId,language,due:dueOccurrences(state)});syncForm();showFlow();
});
const groupVoice=createSharedVoiceDialog({doc:document,openDialog,speech,language:()=>language,
  getOwner:()=>account?.signedIn?profile?.id:null,
  review:(id,result)=>sharedGroups.reviewRecording(id,result),
  returnToGroup:id=>sharedGroups.openDetail(id)
});
function startPersonalCapture(){
  if(pageCapture.active||saving||aiRunner.busy||voiceState==='processing')return false;
  const ready=speech.supported;
  clearLiveWords();
  if(ready)micConsent=true;
  if(startEntry(undefined,null,!ready)===false)return false;
  if(ready)pageCapture.begin();
  return startMicrophone();
}
bindTapToSpeak([$('addExpenseButton'),$('startVoice'),$('khataVoice')],{
  recording:()=>RECORDING.includes(voiceState),
  begin(source){
    if(saving||aiRunner.busy||khata.busy||voiceState==='processing')return false;
    aiClient.warm();
    // Business: the page button captures first and opens the Khata dialog after the second tap; the dialog button listens in place.
    if(source===$('khataVoice')){if(!khata.flow||!speech.supported){khata.status('Browser speech is unavailable here. Type your entry instead.');return false;}micConsent=true;speech.start(language,khata.flow.ticket(),{hold:true});return true;}
    if(source===$('addExpenseButton')&&appMode==='khata'){
      if(pageCapture.active)return false;
      if(!speech.supported){$('pageVoiceStatus').hidden=false;$('pageVoiceStatus').textContent='Browser speech is unavailable here. Use “type an entry” below.';return false;}
      micConsent=true;const ticket=khata.prepare().ticket();pageCapture.begin();speech.start(language,ticket,{hold:true});return true;
    }
    if(source===$('addExpenseButton'))return startPersonalCapture();
    return startMicrophone();
  },
  finish(){speech.finish();}
});
$('editExpense').addEventListener('click',event=>{$('detailDialog').close();startEntry(event,selectedExpense);});
$('transcriptForm').onsubmit=event=>{
  event.preventDefault();if(aiRunner.busy)return;speech.stop();flow.invalidate();
  if(manualDirty){flow.message=prompt('finish',language);showFlow();return;}
  const rawWords=transcriptText();
  if(offerWorkspaceVoice(rawWords)){aiRunner.cancel();$('expenseDialog').close();return;}
  const text=prepareTranscript(rawWords);showWords(text);
  if(flow.pending&&text===flow.pending.text){handle(flow.submitTranscript(text));return;}
  if(flow.pending?.before){const {actors,revision,generation}=flow;Object.assign(flow,flow.pending.before);flow.actors=actors;flow.language=language;flow.revision=revision+1;flow.generation=generation+1;flow.pending=null;}
  else flow.pending=null;
  flow.wordsChanged=false;const captured=flow,ticket={generation:flow.generation,phase:flow.phase,revision:flow.revision};
  void aiRunner.run(captured,text,ticket,{fallback:()=>handle(captured.submitTranscript(text))});
};
$('transcript').oninput=()=>{if(!flow||saving)return;heardHindi=showHindi('transcriptHindi',$('transcript').value);aiRunner.cancel();speech.stop();flow.invalidate();flow.wordsChanged=true;flow.message='Words changed. Continue to update the preview before saving.';showFlow();};
function startMicrophone(){
  if(!account?.signedIn){void openAccount();return false;}
  if(!flow||saving||aiRunner.busy)return false;
  if(!micConsent){$('micPrivacy').hidden=false;return false;}
  if(flow.workspaceAction&&$('voiceMemberInput').value.trim()&&!addVoiceMembers())return false;
  if(manualDirty){flow.message=prompt('finish',language);showFlow();return false;}
  if(flow.message===prompt('speechError',language)){
    if(flow.mode==='route')flow.say('welcome');
    else if(flow.workspaceAction)flow.say(flow.phase==='preview'?'review':flow.actionField==='name'?'groupName':'members');
    else flow.message=prompt(flow.phase==='clarification'?flow.session?.field:flow.phase,language);
    showFlow();
  }
  speech.start(language,flow.ticket(),{hold:true});return speech.supported;
}
$('allowMicrophone').onclick=()=>{micConsent=true;$('micPrivacy').hidden=true;$('startVoice').focus();$('voiceStatus').textContent='Ready. Tap the microphone button, wait for “Speak now”, speak, then tap again.';};
$('keepTyping').onclick=()=>{$('micPrivacy').hidden=true;$('transcript').focus();};
$('cancelEntry').onclick=()=>{if(!saving)$('expenseDialog').close();};
$('commandForm').oninput=()=>{
  aiRunner.cancel();
  speech.dispose();flow.invalidate();manualDirty=true;
  flow.phase='entry';flow.session=null;flow.pending=null;flow.queued=null;draft=null;$('savePreview').hidden=true;
};
$('amount').addEventListener('input',()=>manualEditor?.refresh());
$('commandForm').addEventListener('submit',event=>{
  event.preventDefault();speech.dispose();flow.invalidate();
  try {
    const amount=parseMoney($('amount').value),paidById=$('paidBy').value;
    const value={requestId:flow.requestId,...(flow.expense?{editId:flow.expense.id,baseVersion:flow.expense.version}:{}),groupId:flow.groupId,description:$('description').value,amount,date:$('expenseDate').value,paidById,...manualEditor.read(amount,paidById)};
    const action=flow.manual(value);manualDirty=false;handle(action);$('confirmExpense').focus();
  } catch(error){flow.detail=error.message;showFlow();}
});
$('backToEntry').onclick=()=>{
  if(flow?.pending?.previewed)flow.acceptTranscript(transcriptText());
  const value=flow?.editPreview();if(!value)return;
  speech.dispose();syncForm(value);draft=null;manualDirty=true;editingPreview=true;
  $('manualDetails').open=true;showFlow();$('description').focus();
};
// Web Locks coordinate this app's tabs where supported; local storage alone is not transactional.
const locked = action => navigator.locks ? navigator.locks.request(STORAGE_KEY,action) : Promise.resolve().then(action);
// Tamper-evident history: each confirmed change is sealed inside the same lock, just before it is written.
// Sealing never blocks a save; if it fails, the change is saved without a block and the history check reports it.
async function sealed(before,next,kind){
  if(next===before)return next;
  try{return await sealChain(before,next,{kind,signer:await signerReady});}catch{return next;}
}
async function saveExpense(value,batch=null){
  if(saving || (!value&&!batch) || flow.phase!=='saving')return;
  const batchValue=batch?structuredClone(batch):null,submitted=structuredClone(batch?batch.drafts[0]:value),operation=flow.workspaceAction?structuredClone(flow.workspaceAction):null,expected=entryRaw,submittedFlow=flow;
  saving=true;speech.dispose();submittedFlow.invalidate();submittedFlow.message=prompt('saving',language);showFlow();
  for(const control of $('expenseDialog').querySelectorAll('button,input,select,textarea'))control.disabled=true;
  try {
    await locked(async()=>{
      const current=load(storage);
      if(current.error)throw Error(current.error);
      let committed=batchValue?commitExpenseBatch(current.state,batchValue):operation?commitWorkspaceExpense(current.state,operation,submitted):commitDraft(current.state,submitted);
      // An itemized bill saved with “Remember …” ticked keeps that group's drinks and veg settings in the same save.
      if(submitted.preferences&&committed!==current.state)committed=rememberPreferences(committed,submitted.groupId,submitted.preferences);
      const next=await sealed(current.state,committed,batchValue?(batchValue.operation?'group+batch':'batch'):operation?'group+expense':submitted.editId?'edit':'expense');
      const raw=next===current.state?current.raw:persist(storage,next,expected);
      snapshot={state:next,raw,error:null};
    });
    if(submitted.receipt)receiptReview.clear();
    submittedFlow.saved();refresh();showView('groups');render(state.groups.find(g=>g.id===submitted.groupId));if(cloudEnabled)cloudStatus('pending');void cloud?.sync();$('expenseDialog').close();draft=null;$('ledgerStatus').textContent=batchValue?`${batchValue.drafts.length} expenses saved together.`:submittedFlow.message;
  } catch(error){submittedFlow.failed(error.message);}
  finally{
    saving=false;
    for(const control of $('expenseDialog').querySelectorAll('button,input,select,textarea'))control.disabled=false;
    if(flow){$('entryGroup').disabled=Boolean(flow.expense);showFlow();}
  }
}
$('confirmExpense').onclick=()=>{if(!saving&&flow)handle(flow.confirmPreview(transcriptText()));};
$('expenseDialog').addEventListener('close',()=>{aiRunner.cancel();speech.dispose();flow?.close();flow=null;draft=null;});
$('reloadLedger').addEventListener('click',()=>{snapshot=load(storage);refresh();});
window.addEventListener('storage',event=>{
  if(event.key===STORAGE_KEY || event.key===null){ledgerChanged=true;$('simplifyDetails').open=false;$('simplifyDetails').hidden=true;$('ledgerStatus').textContent='Saved data changed in another tab. Load the latest data. Any open draft is kept; reopen it after loading to use the latest ledger.';$('reloadLedger').hidden=false;}
});
function exportLocal() {
  $('exportStatus').textContent='';
  try {
    const raw=storage.getItem(STORAGE_KEY);
    const blob=new Blob([raw ?? JSON.stringify(state,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='voice-split-ledger.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }catch{$('exportStatus').textContent='Storage cannot be read. Nothing was exported.';}
}
$('exportLedger').addEventListener('click',exportLocal);
$('resetLedger').addEventListener('click',()=>{
  const current=load(storage);resetRaw=current.error?current.recoveryRaw:current.raw;
  $('resetReview').hidden=false;$('resetStatus').textContent='Export first if you want to keep your data.';
});
$('cancelReset').addEventListener('click',()=>{$('resetReview').hidden=true;});
$('confirmReset').addEventListener('click',async()=>{
  if(saving)return;saving=true;$('confirmReset').disabled=true;
  try{await locked(async()=>{
    const current=load(storage);
    if(current.error){snapshot=reset(storage,resetRaw);return;}
    // The history is kept and records the reset as its own block.
    const next=await sealed(current.state,{...seedState(),revision:current.state.revision+1,chain:current.state.chain},'reset');
    snapshot={state:next,raw:persist(storage,next,resetRaw),error:null};
  });refresh();if(cloudEnabled)cloudStatus('pending');void cloud?.sync();$('resetReview').hidden=true;$('resetStatus').textContent='';$('aboutDialog').close();$('ledgerStatus').textContent='Voice Split reset to fictional samples.';}
  catch(error){$('resetStatus').textContent=error.message;}
  finally{saving=false;$('confirmReset').disabled=false;}
});
$('checkHistory').onclick=()=>void checkHistory();
// After a failed check has been reviewed, the owner may accept the data as it is now as a new starting point.
// Earlier blocks stay, so a broken link or signature further back is still reported.
$('restartHistory').onclick=async()=>{
  if(saving)return;saving=true;$('restartHistory').disabled=true;
  try{
    await locked(async()=>{
      const current=load(storage);if(current.error)throw Error(current.error);
      const next=await restartChain({...current.state,revision:current.state.revision+1},{signer:await signerReady});
      snapshot={state:next,raw:persist(storage,next,current.raw),error:null};
    });
    refresh();if(cloudEnabled)cloudStatus('pending');void cloud?.sync();
  }catch(error){$('historyStatus').textContent=error.message;}
  finally{saving=false;$('restartHistory').disabled=false;}
};
for(const id of ['aboutButton','aboutTab'])$(id).addEventListener('click',event=>openDialog($('aboutDialog'),event));
for(const [button,dialog] of [['closeExpenseButton','expenseDialog'],['closeGroupButton','groupDialog'],['closeDetailButton','detailDialog'],['closeAboutButton','aboutDialog']])$(button).addEventListener('click',()=>{if(!saving)$(dialog).close();});
$('groupsTab').addEventListener('click',showGroups);
$('backToGroups').addEventListener('click',()=>{showGroups();$('groupsTab').focus();});
$('activityTab').addEventListener('click',()=>showView('activity'));
// The Business khata lives in its own device store and is loaded the first time Business mode is shown.
let khataStore=null,guestKhataReady=null;
// With cloud settings the khata lives in the Mumbai project (Phase 9); the copy here opens at once and Realtime keeps it current.
const khataStoreLoaded=()=>{
  if(!khataStore){
    khataStore=cloudEnabled?new CloudKhataStore(storage):new LocalKhataStore(storage);khataStore.load();
    if(cloudEnabled)guestKhataReady=khataStore.connect(connectKhataCloud(storage),()=>{if(appMode==='khata')khata.refresh();}).then(connected=>{if(appMode==='khata')khata.refresh();return connected;});
  }
  return khataStore;
};
// Shops on a Voice Split account (plan B1′, /api/khata): signed in, Business opens the account's shop instead of this
// device's guest khata. With no shop yet it offers to move this device's khata there, start with the fictional demo or
// start empty. Signing out goes back to the guest khata and removes the shop's copy from this device.
const shop={client:null,store:null,status:'off',message:'',notice:''};
const khataStoreFor=()=>shop.store??khataStoreLoaded();
function showShop(){
  const card=$('shopCard'),texts={checking:'Opening your shop…',none:'You’re signed in. Choose how to start the shop on your account. Use fictional names only; real business data isn’t supported yet.',open:'This shop is saved on your account; this device keeps a copy. Changes made on another device show up within half a minute.',error:shop.message};
  card.hidden=shop.status==='off';$('shopText').textContent=texts[shop.status]??'';
  $('shopChoices').hidden=shop.status!=='none';$('shopMove').hidden=!cloudEnabled;$('shopRetry').hidden=shop.status!=='error';
  $('shopNotice').hidden=!shop.notice;$('shopNotice').textContent=shop.notice;$('shopTeam').hidden=shop.status!=='open';
}
// Staff (plan B3): the owner invites by email; the invited person signs in with that address and chooses to join. Staff
// record entries and queue payouts; the server refuses anything else, and the screens hide what staff can't change.
const TEAM_TEXT={owner:'Invite staff by email. They sign in with that address and choose to join; this app sends no email, so tell them yourself. Staff record entries and queue payouts. Only you approve payouts and change vendor details, GST and AutoPay.',staff:'You’re staff here: you record entries and queue payouts. The owner approves payouts and changes vendor details, GST and AutoPay.'};
function teamItem(text,action){
  const item=document.createElement('li');const label=document.createElement('span');label.textContent=text;item.append(label);
  if(action){const button=document.createElement('button');button.type='button';button.className='text-button';button.textContent=action.label;button.onclick=()=>void teamChange(action.run);item.append(button);}
  return item;
}
function renderTeam(team){
  const owner=team.role==='owner';
  $('teamText').textContent=TEAM_TEXT[owner?'owner':'staff'];$('teamInviteForm').hidden=!owner;$('teamLeave').hidden=owner;
  $('teamList').replaceChildren(
    ...team.members.map(member=>teamItem([member.name??(member.handle?'@'+member.handle:'A Voice Split user'),member.name&&member.handle?'@'+member.handle:'',member.role==='owner'?'· Owner':'· Staff',member.me?'(you)':''].filter(Boolean).join(' '),
      owner&&member.role==='staff'?{label:'Remove',run:()=>shop.client.remove(member.id)}:null)),
    ...team.invites.map(invite=>teamItem(invite.email+' · invited',{label:'Withdraw',run:()=>shop.client.revoke(invite.email)})));
}
async function loadTeam(){
  $('teamError').textContent='';if(!shop.client||shop.status!=='open')return;
  try{const team=await shop.client.team();if(team)renderTeam(team);}catch(error){$('teamError').textContent=error.message;}
}
async function teamChange(run){
  $('teamError').textContent='';if(!shop.client||shop.status!=='open')return;
  try{const team=await run();if(team)renderTeam(team);}catch(error){$('teamError').textContent=error.message;}
}
// Invitations for this account's verified addresses (the server asks Clerk), shown beside the ways to start a shop.
async function showInvites(){
  const box=$('shopInvites');box.replaceChildren();box.hidden=true;
  let invites=[];try{invites=await shop.client.invites();}catch{return;}
  if(shop.status!=='none')return;
  for(const invite of invites){const button=document.createElement('button');button.type='button';button.className='button primary';button.textContent='Join '+invite.shopName+' as staff';button.onclick=()=>startShop(()=>shop.client.join(invite.merchantId));box.append(button);}
  box.hidden=!invites.length;
}
// A check found this account no longer reaches the shop (removed by the owner, or left on another device).
function shopGone(){
  if(!shop.store)return;
  leaveShop();shop.notice='You’re no longer on that shop’s team, so its copy was removed from this device.';syncShop();
}
function shopStore(merchantId,role){
  const store=new CloudKhataStore(storage,undefined,{key:`${KHATA_KEY}:shop:${merchantId}`,cloudKey:`${KHATA_CLOUD_KEY}:shop:${merchantId}`});
  // Payouts are approved on the server (plan B2′): the owner, after the device PIN, with an email code from the last 5 minutes.
  store.serverApproval={approve:async ids=>{await shop.client.approve(ids);await store.pull();},startCode:()=>account.startReverify(),confirmCode:code=>account.confirmReverify(code)};
  store.role=role;store.load();return store;
}
async function openShop(found){
  const store=shopStore(found.merchantId,found.role);
  const connected=await store.connect(shop.client.remote,()=>{if(appMode==='khata')khata.refresh();},{create:false});
  if(!account?.signedIn){store.dispose({forget:true});return;}
  shop.store?.dispose();shop.store=store;shop.notice='';document.body.dataset.shopRole=found.role;shop.status=connected?'open':'error';shop.message=connected?'':'Your shop couldn’t be reached. Showing the copy on this device; saving is paused.';
}
async function checkShop(){
  shop.client??=createShopClient({getToken:()=>account.sessionToken(),onGone:shopGone});
  shop.status='checking';showShop();
  try{const found=await shop.client.shop();if(found)await openShop(found);else if(shop.status==='checking'){shop.status='none';void showInvites();}}
  catch(error){shop.status='error';shop.message=error.message;}
  showShop();if(appMode==='khata')khata.refresh();
}
function leaveShop(){
  const had=Boolean(shop.store);shop.store?.dispose({forget:true});delete document.body.dataset.shopRole;$('shopTeam').open=false;$('teamList').replaceChildren();
  shop.store=null;shop.client=null;shop.status='off';shop.message='';showShop();if(appMode==='khata')khata.refresh();
  return had;
}
// Called when Business is shown and when sign-in changes.
function syncShop(){
  if(account?.signedIn){if(appMode==='khata'&&shop.status==='off')void checkShop();}
  else if(shop.status!=='off')leaveShop();
}
async function startShop(task){
  const controls=$('shopChoices').querySelectorAll('button,input');for(const control of controls)control.disabled=true;$('shopError').textContent='';
  try{const found=await task();await openShop(found);showShop();khata.refresh();}
  catch(error){$('shopError').textContent=error.message;}
  finally{for(const control of controls)control.disabled=false;}
}
$('shopDemo').onclick=()=>startShop(()=>shop.client.create('demo'));
$('shopEmptyForm').onsubmit=event=>{event.preventDefault();void startShop(()=>shop.client.create('empty',$('shopName').value));};
// Moving: the guest session proves it owns this device's cloud khata; it then belongs to the account, with its pay links.
$('shopMove').onclick=()=>startShop(async()=>{
  khataStoreLoaded();if(!await guestKhataReady)throw Error('This device’s khata isn’t in the cloud yet. Try again in a moment.');
  if(cloudReady)await cloudReady;const guestToken=await cloud?.getAccessToken?.();
  if(!guestToken)throw Error('This device’s guest session isn’t ready. Reload and try again.');
  const found=await shop.client.adopt(guestToken);
  khataStore.dispose({forget:true});khataStore=null;guestKhataReady=null;
  return found;
});
$('shopRetry').onclick=()=>{shop.status='off';syncShop();};
$('shopTeam').addEventListener('toggle',()=>{if($('shopTeam').open)void loadTeam();});
$('teamInviteForm').onsubmit=event=>{event.preventDefault();void teamChange(async()=>{const team=await shop.client.invite($('teamEmail').value);$('teamEmail').value='';return team;});};
// Leaving takes two taps; the shop's copy then leaves this device.
$('teamLeave').onclick=async()=>{
  const button=$('teamLeave');
  if(button.dataset.armed!=='1'){button.dataset.armed='1';button.textContent='Tap again to leave. This shop’s copy leaves this device.';return;}
  delete button.dataset.armed;button.textContent='Leave this shop';
  try{await shop.client.leave();leaveShop();shop.notice='You left the shop. Its copy was removed from this device.';syncShop();}
  catch(error){$('teamError').textContent=error.message;}
};
const khata=createKhataScreen({doc:document,getStore:khataStoreFor,client:aiClient,openDialog,today,onMode:mode=>setMode(mode),stopSpeech:()=>speech.stop()});
// A payment in another tab (the simulated pay page) updates this one: balances, ledger and collect screen.
window.addEventListener('storage',event=>{const current=shop.store??khataStore;if(!current||event.key!==current.key)return;current.load();if(appMode==='khata')khata.refresh();});
function showKhata(){
  syncShop();
  try{khata.renderHome();}catch{$('khataStatus').hidden=false;$('khataStatus').textContent='The khata could not be shown. Personal mode still works.';}
}
function applyMode(){
  document.body.dataset.mode=appMode;
  for(const button of document.querySelectorAll('[data-mode-option]'))button.setAttribute('aria-pressed',String(button.dataset.modeOption===appMode));
  if(appMode==='khata'&&account?.signedIn)showKhata();
}
// Mode is remembered per device. It never changes while a draft is open or saving: the entry dialog is modal,
// and the voice command is refused by WorkspaceFlow until the draft is finished or cancelled.
function setMode(mode){
  if(!account?.signedIn){void openAccount();return false;}
  if(saving||pageCapture.active||!Object.hasOwn(MODES,mode))return false;
  const changed=mode!==appMode;appMode=mode;saveMode(storage,mode);applyMode();
  $('pageVoiceStatus').hidden=false;$('pageVoiceStatus').textContent=changed?`Switched to ${MODES[mode].label}.`:`Already in ${MODES[mode].label}.`;
  if(changed)window.scrollTo(0,0);
  return true;
}
for(const button of document.querySelectorAll('[data-mode-option]'))button.addEventListener('click',()=>setMode(button.dataset.modeOption));
applyMode();
refresh();showGroups();
// The workspace tour is available from About after sign-in; the landing page needs no tour.
const tour=()=>account?.signedIn?startCoachTour(document,{storage}):null;
$('replayTour').onclick=()=>{$('aboutDialog').close();tour();};

for (const id of ['expenseDialog','aboutDialog','groupDialog']) $(id).addEventListener('cancel',event=>{if(saving)event.preventDefault();});

function cloudStatus(status){
  const labels={unconfigured:'Cloud backup not configured · Your local ledger still works.',connecting:'Connecting private guest backup…',ready:'Private guest backup ready · Mumbai, India',synced:'Private guest backup synced · Mumbai, India',pending:'Saved here · Newer changes are waiting for cloud backup.',error:'Cloud backup unavailable · Confirmed entries remain on this device.',conflict:'Cloud backup changed · Export your local ledger before restoring the cloud copy.'};
  $('cloudStatus').textContent=labels[status] || labels.error;
  $('retryCloud').hidden=!['error','conflict','pending'].includes(status);
  $('restoreCloud').hidden=status!=='conflict';
}
async function startCloud(){
  if(!account?.signedIn)return;
  if(cloudConnecting)return;const before=load(storage).raw;cloudConnecting=true;cloudStatus('connecting');
  try{cloud=await connectCloud(storage,cloudStatus,()=>{
    snapshot=load(storage);refresh();
    if(flow)$('ledgerStatus').textContent='Cloud backup loaded. Your open draft is kept; reopen it before saving against the updated ledger.';
  });if(cloud && load(storage).raw!==before)void cloud.sync();}finally{cloudConnecting=false;}
}
$('retryCloud').onclick=()=>cloud?void cloud.sync():void startCloud();
$('restoreCloud').onclick=()=>{cloudRestoreRaw=load(storage).raw;$('cloudRestoreReview').hidden=false;};
$('cancelCloudRestore').onclick=()=>{$('cloudRestoreReview').hidden=true;};
$('confirmCloudRestore').onclick=async()=>{
  if(saving || !cloud)return;saving=true;$('confirmCloudRestore').disabled=true;
  try{await locked(()=>cloud.restore(cloudRestoreRaw));$('cloudRestoreReview').hidden=true;}
  catch{$('cloudStatus').textContent='Cloud restore was interrupted. Load the latest local data and retry backup.';}
  finally{saving=false;$('confirmCloudRestore').disabled=false;}
};
window.addEventListener('online',()=>{if(account?.signedIn)cloud?void cloud.sync():void startCloud();});

let groupMembers=[];
function renderGroupMembers(){
  $('memberChips').replaceChildren(...groupMembers.map((name,index)=>{
    const chip=element('li','', 'member-chip'),label=element('span',name),remove=element('button','×');
    remove.type='button';remove.setAttribute('aria-label',`Remove ${name}`);
    remove.onclick=()=>{if(saving)return;groupMembers.splice(index,1);renderGroupMembers();$('groupError').textContent='';$('newGroupMembers').focus();};
    chip.append(label,remove);return chip;
  }));
  $('newGroupMemberCount').textContent=`${groupMembers.length} member${groupMembers.length===1?'':'s'} · ${groupMembers.length<2?'Add at least 2':'Up to 20'}`;
}
function collectGroupMembers(){
  try{
    groupMembers=addMemberNames(groupMembers,$('newGroupMembers').value);
    $('newGroupMembers').value='';$('groupError').textContent='';renderGroupMembers();return true;
  }catch(error){$('groupError').textContent=error.message;return false;}
}
$('addGroupMember').onclick=()=>{if(!saving){collectGroupMembers();$('newGroupMembers').focus();}};
$('newGroupMembers').addEventListener('keydown',event=>{
  if(event.key==='Enter'&&!event.isComposing){event.preventDefault();if(!saving)collectGroupMembers();}
});
$('newGroupMembers').addEventListener('input',event=>{
  if(!saving&&!event.isComposing&&$('newGroupMembers').value.endsWith(','))collectGroupMembers();
});
$('newGroupMembers').addEventListener('paste',event=>{
  const text=event.clipboardData.getData('text');
  if(saving||!/[\r\n]/u.test(text))return;
  event.preventDefault();const input=$('newGroupMembers');
  input.setRangeText(text.replace(/[\r\n]+/gu,','),input.selectionStart,input.selectionEnd,'end');collectGroupMembers();
});
$('createLocalGroup').onclick=event=>{
  groupRequest=crypto.randomUUID();groupRaw=snapshot.raw;groupMembers=[];$('createGroupForm').reset();renderGroupMembers();$('groupError').textContent='';openDialog($('groupDialog'),event);
};
$('createGroupForm').onsubmit=async event=>{
  event.preventDefault();if(saving || !groupRequest)return;
  if(!collectGroupMembers())return;
  const submitted={requestId:groupRequest,name:$('newGroupName').value,memberNames:[...groupMembers]},expected=groupRaw;
  saving=true;$('groupError').textContent='';
  for(const control of $('groupDialog').querySelectorAll('button,input,textarea'))control.disabled=true;
  try{
    await locked(async()=>{
      const current=load(storage);if(current.error)throw Error(current.error);
      const next=await sealed(current.state,commitGroup(current.state,submitted),'group');
      const raw=next===current.state?current.raw:persist(storage,next,expected);
      snapshot={state:next,raw,error:null};
    });
    refresh();showView('groups');render(state.groups.find(g=>g.id==='group-'+submitted.requestId));
    $('groupDialog').close();$('ledgerStatus').textContent='Group created. Choose who’s adding the first expense.';
    if(cloudEnabled)cloudStatus('pending');void cloud?.sync();
  }catch(error){$('groupError').textContent=error.message;}
  finally{saving=false;for(const control of $('groupDialog').querySelectorAll('button,input,textarea'))control.disabled=false;}
};
$('groupDialog').addEventListener('close',()=>{groupRequest=null;});

// Recurring expenses (recurring.js): the open group's waiting drafts and its templates. A waiting draft is worked out
// from the template each time and never saved, so it can't touch balances; “Add who paid” opens the usual entry with
// name, people, split and date filled in, and only the confirmed expense is saved.
// render() runs before this part of the module on load, so its helpers are hoisted function declarations.
let recurringRequest=null,recurringEditing=null;
function shortDate(date){return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(new Date(date+'T00:00:00Z'));}
function peopleIn(group,ids){return ids.map(id=>memberName(group.members.find(m=>m.id===id))).join(', ');}
function recurringButton(label,onclick){const button=element('button',label,'text-button');button.type='button';button.onclick=onclick;return button;}
function renderRecurring(group){
  const due=dueOccurrences(state).filter(item=>item.groupId===group.id);
  $('recurringDue').replaceChildren(...due.map(item=>{
    const card=element('article','','recurring-card due'),head=element('header','');
    head.append(element('strong',`${item.name} · ${shortDate(item.dueDate)}`),element('span',item.review?'Review split':'Awaiting payment details',`recurring-badge${item.review?' review':''}`));
    const actions=element('div','','recurring-actions');
    actions.append(recurringButton('Add who paid',event=>startRecurringEntry(item,event)),recurringButton('Skip this one',()=>changeRecurring(skipOccurrence,{id:item.recurringId,dueDate:item.dueDate},`${item.name} for ${shortDate(item.dueDate)} skipped.`)));
    card.append(head,element('small',`${splitLabel(item.draft.method)} · ${peopleIn(group,item.draft.participants)}${item.review?' · Members changed since this was set up':''}`),actions);
    return card;
  }));
  $('recurringList').replaceChildren(...(state.recurring??[]).filter(template=>template.groupId===group.id).map(template=>{
    const card=element('article','','recurring-card'),head=element('header',''),next=nextDueDate(template);
    head.append(element('strong',template.name));
    if(template.paused)head.append(element('span','Paused','recurring-badge paused'));
    const when=`${template.frequency==='weekly'?'Every week':'Every month'} from ${shortDate(template.startDate)}`;
    const actions=element('div','','recurring-actions');
    actions.append(recurringButton('Edit',event=>openRecurring(template,event)),recurringButton(template.paused?'Resume':'Pause',()=>changeRecurring(setPaused,{id:template.id,paused:!template.paused},template.paused?`${template.name} resumed. The next draft appears on its next due date.`:`${template.name} paused. No drafts until you resume.`)));
    card.append(head,element('small',`${when} · ${splitLabel(template.split?.method||'equal')} · ${peopleIn(group,template.participants)}${!template.paused&&next?` · Next ${shortDate(next)}`:''}`),actions);
    return card;
  }));
}
// Itemized bills (receipt-review.js): the review builds an exact split with its item summary, and the usual preview
// and Good to go save it like any other expense. render() never calls these, so load order is not a concern.
function showReceiptLines(expense,group){
  $('detailReceipt').hidden=!expense.receipt;$('detailReceipt').open=false;
  if(!expense.receipt)return;
  const names=ids=>ids.map(id=>memberName(group.members.find(m=>m.id===id)??{name:id})).join(', ');
  const scope={ALCOHOL:'on drinks',FOOD:'on food',ALL:'on everything'};
  $('detailReceiptLines').replaceChildren(
    ...expense.receipt.items.map(item=>element('li',`${item.name} · ${money(item.amount)} · ${names(item.people)}`)),
    ...expense.receipt.charges.map(charge=>element('li',`${charge.name} · ${money(charge.amount)} · ${scope[charge.scope]}`)),
    ...(expense.receipt.adjustment?[element('li',`${expense.receipt.adjustment>0?'Round-off':'Discount'} · ${money(Math.abs(expense.receipt.adjustment))} · by what each person had`)]:[]));
}
// Bill photos use the same guest token and AI allowance as voice interpretation (one scan = one use).
const receiptScanner=createReceiptScanner({getToken:async()=>{if(cloudReady)await cloudReady;return cloud?.getAccessToken?.()||null;}});
const receiptReview=createReceiptReview({money,today,memberName,scanner:receiptScanner,shrinkImage,readPdf:pdfPageImage,saved:group=>preferencesFor(state,group),actorFor:group=>actors.get(group.id)||null,prepare:text=>prepareWords(text,{spoken:true,fallback:'en'}).text,onReview(value,event){
  startEntry(event);flow.mode='expense';
  try{handle(flow.manual({...value,requestId:flow.requestId}));}catch(error){flow.message=error.message;showFlow();}
}});
$('splitBill').onclick=event=>{if(!saving)receiptReview.open(activeGroup,event,openDialog);};
$('scanBill').onclick=event=>{if(!saving)receiptReview.open(activeGroup,event,openDialog,{scan:true});};
// 🎤 in the bill review: its own recognizer, tap to start and tap to stop like every other mic; the words only change the
// open review (receipt-words.js), never save anything, and are never read aloud.
let receiptVoiceState='idle';
const receiptSpeech=createVoiceSpeech(window,{
  choose:candidates=>bestHearing(candidates,hearingNames()),
  onText(text){receiptReview.hear(text);},
  onState(status){
    receiptVoiceState=status;const on=RECORDING.includes(status);
    $('receiptVoice').setAttribute('aria-pressed',String(on));$('receiptVoice').textContent=on?'■':'🎤';$('receiptVoice').setAttribute('aria-label',on?'Stop and use these words':'Speak who had what');
    if(on)receiptReview.say(['listening','speech'].includes(status)?'Speak now. Tap ■ when finished.':'Starting… Allow access if asked.');
    else if(status==='processing')receiptReview.say('Reading your words…');
  },
  onError(message){receiptReview.say(message);},
}, {getToken:async()=>{if(cloudReady)await cloudReady;return cloud?.getAccessToken?.()||null;}});
bindTapToSpeak($('receiptVoice'),{
  recording:()=>RECORDING.includes(receiptVoiceState),
  begin(){if(!receiptSpeech.supported){receiptReview.say('Browser speech is unavailable here. Type who had what instead.');return false;}receiptSpeech.start(language,null,{hold:true});return true;},
  finish(){receiptSpeech.finish();},
});
$('receiptDialog').addEventListener('close',()=>receiptSpeech.stop());
function startRecurringEntry(item,event){
  if(saving)return;
  startEntry(event);handle(flow.prefillRecurring(item));$('transcript').focus();
}
async function changeRecurring(change,args,done){
  const group=activeGroup,actorId=actors.get(group.id),expected=snapshot.raw;
  if(saving)return;
  if(!actorId){$('ledgerStatus').textContent='Choose who’s adding in this group first.';return;}
  saving=true;
  try{
    await locked(async()=>{
      const current=load(storage);if(current.error)throw Error(current.error);
      const next=await sealed(current.state,change(current.state,{...args,requestId:crypto.randomUUID(),actorId}),'recurring');
      const raw=next===current.state?current.raw:persist(storage,next,expected);
      snapshot={state:next,raw,error:null};
    });
    refresh();$('ledgerStatus').textContent=done;if(cloudEnabled)cloudStatus('pending');void cloud?.sync();
  }catch(error){$('ledgerStatus').textContent=error.message;}
  finally{saving=false;}
}
function recurringValues(){
  const method=$('recurringMethod').value,group=activeGroup;
  const chosen=[...$('recurringPeople').querySelectorAll('input:checked')].map(input=>input.value);
  const old=new Map([...$('recurringValues').querySelectorAll('input')].map(input=>[input.dataset.member,input.value]));
  $('recurringValues').replaceChildren(...(method==='equal'?[]:chosen.map(id=>{
    const label=element('label',memberName(group.members.find(m=>m.id===id))),input=element('input','');
    Object.assign(input,{type:'number',inputMode:'decimal',min:method==='percent'?'0.01':'1',max:method==='percent'?'100':'1000',step:method==='percent'?'0.01':'1',required:true});
    input.dataset.member=id;input.value=old.get(id)??(method==='shares'?'1':'');input.setAttribute('aria-label',`${method==='percent'?'Percentage':'Shares'} for ${label.textContent}`);
    label.append(input);return label;
  })));
}
function openRecurring(template,event){
  const group=activeGroup,actorId=actors.get(group.id);
  if(!actorId){$('ledgerStatus').textContent='Choose who’s adding in this group first.';return;}
  recurringEditing=template;recurringRequest=crypto.randomUUID();
  $('recurringTitle').textContent=template?'Edit recurring expense':'Add a recurring expense';
  $('recurringName').value=template?.name??'';$('recurringFrequency').value=template?.frequency??'monthly';
  $('recurringStart').value=template?.startDate??today();$('recurringStart').disabled=Boolean(template);
  $('recurringEditNote').hidden=!template;$('recurringError').textContent='';
  const chosen=new Set(template?.participants??group.members.map(m=>m.id));
  $('recurringPeople').replaceChildren(element('legend','Split between'),...group.members.map(member=>{
    const label=element('label',''),input=element('input','');input.type='checkbox';input.value=member.id;input.checked=chosen.has(member.id);
    input.onchange=recurringValues;label.append(input,element('span',memberName(member)));return label;
  }));
  $('recurringMethod').value=template?.split?.method??'equal';$('recurringValues').replaceChildren();recurringValues();
  for(const entry of template?.split?.entries??[]){const input=$('recurringValues').querySelector(`input[data-member="${CSS.escape(entry.memberId)}"]`);if(input)input.value=entry.basisPoints!==undefined?String(entry.basisPoints/100):String(entry.weight);}
  openDialog($('recurringDialog'),event);$('recurringName').focus();
}
$('addRecurring').onclick=event=>openRecurring(null,event);
$('recurringMethod').onchange=recurringValues;
$('closeRecurring').onclick=()=>$('recurringDialog').close();
$('recurringDialog').addEventListener('close',()=>{recurringRequest=null;recurringEditing=null;});
$('recurringForm').onsubmit=async event=>{
  event.preventDefault();if(saving||!recurringRequest)return;
  const group=activeGroup,actorId=actors.get(group.id),method=$('recurringMethod').value,editing=recurringEditing,expected=snapshot.raw;
  const participants=[...$('recurringPeople').querySelectorAll('input:checked')].map(input=>input.value);
  if(!participants.length){$('recurringError').textContent='Choose at least one person.';return;}
  const entries=[...$('recurringValues').querySelectorAll('input')].map(input=>method==='percent'?{memberId:input.dataset.member,basisPoints:Math.round(Number(input.value)*100)}:{memberId:input.dataset.member,weight:Number(input.value)});
  if(method==='percent'&&entries.reduce((sum,entry)=>sum+entry.basisPoints,0)!==10000){$('recurringError').textContent='The percentages must add up to 100%.';return;}
  const fields={requestId:recurringRequest,name:$('recurringName').value,frequency:$('recurringFrequency').value,participants,split:method==='equal'?null:{method,entries},actorId};
  saving=true;$('recurringError').textContent='';
  for(const control of $('recurringDialog').querySelectorAll('button,input,select'))control.disabled=true;
  try{
    await locked(async()=>{
      const current=load(storage);if(current.error)throw Error(current.error);
      const changed=editing?updateRecurring(current.state,{...fields,id:editing.id,baseVersion:editing.version}):commitRecurring(current.state,{...fields,groupId:group.id,startDate:$('recurringStart').value});
      const next=await sealed(current.state,changed,'recurring');
      const raw=next===current.state?current.raw:persist(storage,next,expected);
      snapshot={state:next,raw,error:null};
    });
    $('recurringDialog').close();refresh();$('ledgerStatus').textContent=editing?'Recurring expense updated. Changes apply from today.':'Recurring expense saved. A draft appears on each due date.';
    if(cloudEnabled)cloudStatus('pending');void cloud?.sync();
  }catch(error){$('recurringError').textContent=error.message;}
  finally{saving=false;for(const control of $('recurringDialog').querySelectorAll('button,input,select'))control.disabled=false;if(recurringEditing)$('recurringStart').disabled=true;}
};

function markBatchInput(){
  if(!flow?.batch||saving)return;
  speech.stop();flow.markBatchEdited();$('confirmBatch').disabled=true;$('updateBatch').hidden=false;
  for(const shares of $('batchExpenses').querySelectorAll('.batch-shares'))shares.hidden=true;
}
function renderBatchReview(){
  const batch=flow.batch,busy=saving||aiRunner.busy,group=flow.group;batchEditors=[];
  $('batchExpenses').replaceChildren(...batch.drafts.map((draft,index)=>{
    const values=batch.edits?.[index],card=element('fieldset','','batch-expense');card.dataset.index=index;card.disabled=busy;
    card.append(element('legend',`Expense ${index+1}`));
    function field(labelText,name,type,value,parent=card){const label=element('label',labelText),input=document.createElement('input');input.name=name;input.type=type;input.value=value??'';input.id=`batch-${index}-${name}`;label.htmlFor=input.id;parent.append(label,input);return input;}
    field('Description','description','text',values?.description??draft.description).maxLength=120;
    const pair=element('div','','entry-pair'),amountField=element('div',''),dateField=element('div','');pair.append(amountField,dateField);card.append(pair);
    const amount=field('Amount (INR)','amount','text',values?.amount??(draft.amount?(draft.amount/100).toFixed(2):''),amountField);amount.inputMode='decimal';
    const date=field('Date','date','date',values?.date??(draft.needsDate?'':draft.date),dateField);date.min='2000-01-01';date.max='2099-12-31';
    const label=element('label','Paid by'),payer=document.createElement('select');payer.name='paidById';payer.id=`batch-${index}-payer`;label.htmlFor=payer.id;
    const empty=element('option','Choose payer');empty.value='';payer.append(empty,...group.members.map(member=>{const option=element('option',memberName(member));option.value=member.id;return option;}));payer.value=values?.paidById??draft.paidById??'';card.append(label,payer);
    // The same split editor as the manual form; an unstated method stays unchosen until the user picks one.
    const people=element('fieldset','','batch-participants'),holder=element('div','');people.append(element('legend','Split'),holder);card.append(people);
    const editor=mountSplitEditor(holder,{doc:document,members:group.members,prefix:`batch-${index}`,getAmount:()=>{try{return parseMoney(amount.value);}catch{return null;}}});
    editor.set(values?.editor??editorState(draft,group.members,null));amount.addEventListener('input',editor.refresh);batchEditors.push(editor);
    const shares=element('div','','batch-shares');shares.hidden=batch.dirty;
    try{sharesIn(shares,validateBatchDraft(draft,flow.groups),group,draft.split,draft._assumed,Boolean(draft._split));}catch{/* Missing fields are shown beside their expense. */}
    card.append(shares,element('p',batch.errors[index]||'','batch-expense-error'));return card;
  }));
  $('batchError').textContent=batch.groupError||'';
  $('updateBatch').hidden=!batch.dirty&&!batch.errors.some(Boolean)&&!batch.groupError;$('updateBatch').disabled=busy;
  $('confirmBatch').disabled=busy||batch.dirty||batch.errors.some(Boolean)||Boolean(batch.groupError)||Boolean(flow.wordsChanged);
}
$('batchForm').oninput=markBatchInput;
$('batchForm').onsubmit=event=>{
  event.preventDefault();if(!flow?.batch||saving)return;speech.stop();
  const inputs=[...$('batchExpenses').children].map((card,index)=>({description:card.querySelector('[name=description]').value,amount:card.querySelector('[name=amount]').value,date:card.querySelector('[name=date]').value,paidById:card.querySelector('[name=paidById]').value,editor:batchEditors[index].get()}));
  const splitErrors=[];
  const drafts=inputs.map((value,index)=>{
    let amount=null;try{amount=parseMoney(value.amount);}catch{/* Validation below identifies this expense. */}
    // The editor checks the split with the split engine; if it can't, the expense keeps its ticks and says why.
    let picked;try{picked=batchEditors[index].read(amount,value.paidById);}catch(error){splitErrors[index]=error.message;picked={participants:value.editor.rows.filter(r=>r.on).map(r=>r.memberId),method:null};}
    return {description:value.description,amount,date:value.date,paidById:value.paidById,...picked,needsDate:false};
  });
  flow.updateBatch(drafts);
  splitErrors.forEach((message,index)=>{if(message)flow.batch.errors[index]=message;});
  if(flow.workspaceAction){try{const names=addMemberNames(flow.workspaceAction.memberNames,$('voiceMemberInput').value);flow.updateBatchGroup($('voiceGroupName').value,names);if(!flow.batch.groupError){$('voiceMemberInput').value='';flow.batch.groupNameInput=null;}}catch(error){flow.batch.groupError=error.message;}}
  flow.batch.dirty=false;flow.batch.edits=flow.batch.errors.some(Boolean)?inputs:null;showFlow();
};
$('confirmBatch').onclick=()=>{if(!saving&&flow?.batch)handle(flow.confirmPreview(transcriptText()));};

function renderWorkspacePreview(){
  const op=flow.workspaceAction,adding=op.kind==='members',combined=Boolean(flow.expenseText||flow.batch),busy=saving||aiRunner.busy||Boolean(flow.pending&&!flow.batch);
  $('workspacePreviewLabel').textContent=adding?'REVIEW NEW MEMBERS':'REVIEW GROUP';
  $('voiceGroupNameLabel').hidden=adding;$('voiceGroupName').hidden=adding;
  const groupName=flow.batch?.groupNameInput??op.name;
  if($('voiceGroupName').value!==groupName)$('voiceGroupName').value=groupName||'';
  $('voiceGroupName').disabled=busy;$('voiceMemberInput').disabled=busy;$('voiceAddMember').disabled=busy;
  const group=state.groups.find(g=>g.id===op.groupId);
  $('workspaceMemberContext').textContent=adding?`${group.name} · ${group.members.length} existing members. Existing splits stay unchanged.`:'Members · Full names help distinguish people.';
  $('voiceMemberChips').replaceChildren(...op.memberNames.map((name,index)=>{
    const chip=element('li','','member-chip'),remove=element('button','×');remove.type='button';remove.disabled=busy;remove.setAttribute('aria-label',`Remove ${name}`);
    remove.onclick=()=>{if(flow.batch?.dirty){$('batchError').textContent='Update review before changing members.';return;}speech.stop();const names=[...op.memberNames];names.splice(index,1);handle(flow.updateAction(op.name||'',names));};
    chip.append(element('span',name),remove);return chip;
  }));
  $('workspacePreviewHint').textContent=combined?flow.batch?'The group and all expenses below will be saved together.':'New group and expense will be saved together after you check the split below.':flow.phase==='preview'?`${op.memberNames.length} ${adding?'new ':''}member${op.memberNames.length===1?'':'s'} · Check the names before saving.`:adding?'Add at least one new member to review.':'Add a group name and at least 2 members to review.';
  $('confirmWorkspace').hidden=combined;
  $('confirmWorkspace').textContent='Good to go';$('confirmWorkspace').disabled=saving||aiRunner.busy||Boolean(flow.wordsChanged)||Boolean(flow.pending&&!flow.pending.previewed)||flow.phase!=='preview';
}
function addVoiceMembers(){
  if(!flow?.workspaceAction||saving||(flow.pending&&!flow.batch))return false;
  if(flow.batch){$('batchForm').requestSubmit();return true;}
  try{
    const op=flow.workspaceAction,names=addMemberNames(op.memberNames,$('voiceMemberInput').value);speech.stop();
    $('voiceMemberInput').value='';handle(flow.updateAction(op.name||'',names));return true;
  }catch(error){flow.detail=error.message;showFlow();return false;}
}
$('voiceAddMember').onclick=addVoiceMembers;
$('voiceMemberInput').oninput=()=>{speech.stop();if(flow?.batch)markBatchInput();else flow?.invalidate();};
$('voiceMemberInput').onkeydown=event=>{if(event.key==='Enter'&&!event.isComposing){event.preventDefault();addVoiceMembers();}};
$('voiceMemberInput').onpaste=event=>{
  const text=event.clipboardData.getData('text');if(!/[\r\n]/u.test(text))return;
  event.preventDefault();const input=$('voiceMemberInput');input.setRangeText(text.replace(/[\r\n]+/gu,','),input.selectionStart,input.selectionEnd,'end');addVoiceMembers();
};
$('voiceGroupName').oninput=()=>{if(!flow?.workspaceAction||saving||(flow.pending&&!flow.batch))return;speech.stop();if(flow.batch){flow.batch.groupNameInput=$('voiceGroupName').value;markBatchInput();return;}handle(flow.updateAction($('voiceGroupName').value,flow.workspaceAction.memberNames));};
$('confirmWorkspace').onclick=()=>{
  if(!flow||saving||(flow.pending&&!flow.pending.previewed))return;
  if($('voiceMemberInput').value.trim()){addVoiceMembers();return;}
  handle(flow.confirmPreview(transcriptText()));
};
async function saveWorkspace(operation){
  if(saving||flow?.phase!=='saving')return;
  const submittedFlow=flow,submitted=structuredClone(operation),expected=entryRaw;saving=true;speech.dispose();submittedFlow.invalidate();showFlow();
  try{
    await locked(async()=>{
      const current=load(storage);if(current.error)throw Error(current.error);
      const next=await sealed(current.state,submitted.kind==='group'?commitGroup(current.state,submitted):commitMembers(current.state,submitted),submitted.kind==='group'?'group':'members');
      const raw=next===current.state?current.raw:persist(storage,next,expected);snapshot={state:next,raw,error:null};
    });
    submittedFlow.saved();refresh();showView('groups');render(state.groups.find(g=>g.id===(submitted.groupId||'group-'+submitted.requestId)));
    $('expenseDialog').close();$('ledgerStatus').textContent=submitted.kind==='group'?'Group created. Tap Voice to add an expense.':'Members added. Existing splits are unchanged.';
    if(cloudEnabled)cloudStatus('pending');void cloud?.sync();
  }catch(error){submittedFlow.failed(error.message);}
  finally{saving=false;if(flow)showFlow();}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){groupVoice.close();aiRunner.cancel();pageCapture.cancel();speech.dispose();receiptSpeech.stop();flow?.invalidate();khata.invalidate();}});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&pageCapture.active){event.preventDefault();pageCapture.cancel();}});

$('manualExpense').onclick=()=>{if(!flow||saving||flow.dirty||flow.pending)return;speech.stop();flow.invalidate();flow.mode='expense';flow.phase='entry';manualDirty=true;flow.message=prompt('entry',language);showFlow();$('manualDetails').open=true;$('description').focus();};

// Optional sign-in (account.js, owner request 9 December 2026). Clerk keeps the session; /api/profile keeps the Voice
// Split profile. Signing in or out never changes what is saved on this device. Your @username shows beside the
// member you are Adding as, in member lists and split pickers; other members are names only.
function showAccount(){
  const button=$('accountButton');button.hidden=false;
  const signedIn=Boolean(account?.signedIn);
  button.textContent=!signedIn?'Sign in':profile?.handle?`@${profile.handle}`:profile?.displayName||'Profile';
  button.dataset.nudge=String(signedIn&&Boolean(profile)&&!profile.handle);
  button.setAttribute('aria-label',signedIn?'Profile settings':'Sign in');
}
function accountChanged(){
  showAccount();accessGate.sync();syncShop();sharedGroups.sync();
  if(!account?.signedIn)return;
  applyMode();if(cloudEnabled&&!cloud&&!cloudConnecting)cloudReady=startCloud();
  if(activeGroup&&document.body.dataset.groupOpen==='true')render(state.groups.find(g=>g.id===activeGroup.id)||activeGroup);
}
let profileLoading=null,profileLoadIdentity=null;
function showProfileLoad(message,event,loading=false){
  $('profileTitle').textContent='Your account';$('profileEyebrow').textContent='YOUR ACCOUNT';
  $('profileNote').textContent='You’re signed in. Your profile keeps your username and optional UPI ID.';
  $('profileLoadState').hidden=false;$('profileLoadMessage').textContent=message;
  $('retryProfile').hidden=loading;$('profileForm').hidden=true;$('upiRow').hidden=true;$('receivePayment').hidden=true;
  if(!$('profileDialog').open)openDialog($('profileDialog'),event);
}
async function loadProfile(event){
  const identity=account.identity;
  if(profileLoading&&profileLoadIdentity===identity)return profileLoading;
  const run=(async()=>{
    try{
      const loaded=await account.profile();
      if(!account.signedIn||account.identity!==identity)return;
      profile=loaded;accountChanged();
      if(!profile.handle){
        $('sharedGroupsStatus').textContent='Finish your profile to use shared groups.';
        openProfile(true,event);
      }
      else if($('profileDialog').open)openProfile(false,event);
    }catch(error){
      if(!account.signedIn||account.identity!==identity)return;
      profile=null;$('ledgerStatus').textContent=error.message;
      showProfileLoad('Your profile could not load. Try again. You do not need to sign in again.',event);
      accountChanged();
    }
  })();
  profileLoading=run;profileLoadIdentity=identity;
  try{await run;}finally{if(profileLoading===run)profileLoading=null;}
}
$('retryProfile').onclick=async event=>{showProfileLoad('Loading your profile…',event,true);await loadProfile(event);};
// The initial HTML and session gate agree until Clerk resolves. Profile loading is independent.
let startupState=accountEnabled&&!signInSite?'checking':'signed-out';
const sessionState=()=>account?(account.signedIn?'signed-in':'signed-out'):startupState;
let accountLoading=null;
function startAccount(){
  if(!accountEnabled||signInSite||account)return Promise.resolve();
  showAccount();
  accountLoading??=(async()=>{
    const slow=setTimeout(()=>{
      if(!account){startupState='delayed';accessGate.sync();}
    },12000);
    try{
      const clerk=await loadClerk();account=createAccount({clerk});
      showAccount();accessGate.sync();
      let wasSignedIn=account.signedIn,previousIdentity=account.identity;
      clerk.addListener?.(()=>{
        const signedIn=account.signedIn;
        const switched=signedIn&&wasSignedIn&&previousIdentity!==account.identity;
        const justSignedIn=signedIn&&(!wasSignedIn||switched);
        wasSignedIn=signedIn;previousIdentity=account.identity;
        if(switched)closeAccountWorkspace();
        if(!signedIn){paymentQr.close();$('profileDialog').close();$('upiDialog').close();profile=null;accountChanged();}
        else if(justSignedIn){profile=null;showAccount();accessGate.sync();sharedGroups.sync();$('signInDialog').close();void loadProfile();}
      });
      if(account.signedIn){$('signInDialog').close();await loadProfile();}
    }catch(error){startupState='unavailable';accessGate.sync();$('ledgerStatus').textContent=error.message;}
    finally{clearTimeout(slow);accountLoading=null;showAccount();}
  })();
  return accountLoading;
}
function showCodeStep(on){$('emailForm').hidden=on;$('codeForm').hidden=!on;$('signInError').textContent='';}
function openSignIn(event){
  if(account?.signedIn){void openAccount(event);return;}
  showCodeStep(false);$('signInEmail').value='';$('signInCode').value='';
  $('emailForm').hidden=!accountEnabled||Boolean(signInSite);$('signInUnavailable').hidden=accountEnabled;
  $('signInDomainNotice').hidden=!signInSite;
  if(signInSite)$('signInSiteLink').href=signInSite;
  openDialog($('signInDialog'),event);if(signInSite)$('signInSiteLink').focus();else $('signInEmail').focus();
}
async function busy(form,task,errorBox){
  form.dataset.busy='true';
  const controls=form.querySelectorAll('button,input');for(const control of controls)control.disabled=true;errorBox.textContent='';
  try{return await task();}catch(error){errorBox.textContent=error.message;return undefined;}
  finally{for(const control of controls)control.disabled=false;form.dataset.busy='false';if(form.id==='codeForm')syncResend();}
}
async function openAccount(event){
  if(!account?.signedIn){
    openSignIn(event);
    if(accountEnabled&&!signInSite&&!account){$('signInError').textContent='Loading sign-in…';await startAccount();$('signInError').textContent=account?'':'Could not load sign-in. Check your connection and try again.';}
    return;
  }
  if(!profile){showProfileLoad('Loading your profile…',event,true);await loadProfile(event);if(!profile)return;}
  if(!$('profileDialog').open)openProfile(!profile.handle,event);
}
$('accountButton').onclick=openAccount;
$('closeSignIn').onclick=()=>$('signInDialog').close();
$('signInDialog').addEventListener('close',()=>account?.cancelCode());
$('emailForm').onsubmit=async event=>{
  event.preventDefault();
  if(account?.signedIn){$('signInDialog').close();await openAccount(event);return;}
  if(!account){$('signInError').textContent='Sign-in is still loading. Please try again.';return;}
  const email=$('signInEmail').value.trim();
  if(await busy($('emailForm'),()=>account.sendCode(email),$('signInError'))===undefined)return;
  if(!$('signInDialog').open)return;
  showCodeStep(true);$('codeSentTo').textContent=`We sent a 6-digit code to ${email}. It may take a minute.`;$('signInCode').focus();
  startCodeCooldown();
};
let resendTimer=null;
function syncResend(){const button=$('resendCode'),remaining=Math.max(0,Math.ceil((Number(button.dataset.readyAt||0)-Date.now())/1000));button.textContent=remaining?`Resend in ${remaining}s`:'Resend code';button.disabled=remaining>0||$('codeForm').dataset.busy==='true';}
function startCodeCooldown(){
  clearInterval(resendTimer);$('resendCode').dataset.readyAt=String(Date.now()+30000);syncResend();
  resendTimer=setInterval(()=>{syncResend();if(!$('resendCode').disabled)clearInterval(resendTimer);},1000);
}
$('signInDialog').addEventListener('close',()=>clearInterval(resendTimer));
$('resendCode').onclick=async()=>{
  if(await busy($('codeForm'),()=>account.sendCode($('signInEmail').value.trim()),$('signInError'))===undefined)return;
  if(!$('signInDialog').open)return;
  $('signInCode').value='';startCodeCooldown();$('signInCode').focus();
};
$('changeEmail').onclick=()=>{account.cancelCode();showCodeStep(false);$('signInEmail').focus();};
$('codeForm').onsubmit=async event=>{
  event.preventDefault();
  if(await busy($('codeForm'),async()=>{await account.verifyCode($('signInCode').value);return true;},$('signInError'))!==true)return;
  if(!$('signInDialog').open)return;
  $('signInDialog').close();$('ledgerStatus').textContent='Signed in. Everything on this device stays as it was.';
  await loadProfile();
};
let profileOnboarding=false;
function openProfile(onboarding,event){
  profileOnboarding=onboarding;
  $('profileLoadState').hidden=true;$('profileForm').hidden=false;
  $('profileNote').textContent='Your username identifies you in Voice Split. Your UPI ID is separate.';
  $('profileTitle').textContent=onboarding?'Make it yours':'Your profile';$('profileEyebrow').textContent=onboarding?'WELCOME TO VOICE SPLIT':'YOUR ACCOUNT';
  $('profileName').value=profile?.displayName??'';$('profileHandle').value=profile?.handle??'';
  $('profileError').textContent='';$('profileHandle').required=onboarding;$('profileSave').textContent=onboarding?'Start using Voice Split':'Save profile';
  $('onboardingUpiRow').hidden=!onboarding;$('onboardingUpiInput').value='';$('receivePayment').hidden=true;
  $('profileNameRow').hidden=false;
  $('upiRow').hidden=onboarding;if(!onboarding)void showUpi();
  openDialog($('profileDialog'),event);(onboarding||!profile?.handle?$('profileHandle'):$('profileName')).focus();
}
$('closeProfile').onclick=()=>$('profileDialog').close();
$('profileForm').onsubmit=async event=>{
  event.preventDefault();
  const name=normalizeDisplayName($('profileName').value),handle=normalizeHandle($('profileHandle').value),fields={};
  if(profileOnboarding&&!handle){$('profileError').textContent='Choose a username to finish setting up your account.';$('profileHandle').focus();return;}
  const upiId=profileOnboarding?normalizeUpi($('onboardingUpiInput').value):'';
  if(upiId&&upiProblem(upiId)){$('profileError').textContent=upiProblem(upiId);$('onboardingUpiInput').focus();return;}
  if(name&&name!==profile?.displayName){const problem=displayNameProblem(name);if(problem){$('profileError').textContent=problem;$('profileName').focus();return;}fields.displayName=name;}
  if(handle&&handle!==profile?.handle){const problem=handleProblem(handle);if(problem){$('profileError').textContent=problem;$('profileHandle').focus();return;}fields.handle=handle;}
  let field=null;const owner=profile?.id;
  const saved=await busy($('profileDialog'),async()=>{
    let updated=profile;
    try{if(Object.keys(fields).length)updated=await account.saveProfile(fields);}
    catch(error){field=error.field;throw error;}
    if(!account?.signedIn||profile?.id!==owner)throw Error('Your account changed. Please try again.');
    profile=updated;
    if(upiId)try{await account.saveUpi(upiId);}catch(error){field='upiId';throw Error('Username saved. Your UPI ID could not be saved. Retry, or leave it blank to continue.');}
    if(!account?.signedIn||profile?.id!==owner)throw Error('Your account changed. Please try again.');
    return profile;
  },$('profileError'));
  if(!saved){if(field==='handle')$('profileHandle').focus();return;}
  profile=saved;void sharedGroups.refresh?.();$('profileDialog').close();$('ledgerStatus').textContent='Profile saved.';accountChanged();
};
$('signOut').onclick=async()=>{
  if(await busy($('profileForm'),async()=>{await account.signOut();return true;},$('profileError'))!==true)return;
  paymentQr.close();
  profile=null;$('profileDialog').close();
  $('ledgerStatus').textContent=leaveShop()?'Signed out. Your shop stays on your account; its copy on this device was removed.':'Signed out. Everything on this device stays as it was.';accountChanged();
};
// Optional UPI ID (upi-rules.js, /api/upi): collected during onboarding, and added, changed,
// shown or removed from Profile Settings. It is masked unless the owner taps Show, is never prefilled into a form,
// and is never part of the ledger, voice words or AI requests. Nothing here pays, requests money or settles.
let upiTimer=null;
function renderUpi(upi){
  clearTimeout(upiTimer);
  $('upiMasked').textContent=!upi?'Not added':upi.unreadable?'Saved, but it can’t be read now. Remove it and add it again.':upi.masked;
  $('upiShow').hidden=!upi?.masked;$('upiShow').textContent='Show';
  $('upiRemove').hidden=!upi;$('upiEdit').textContent=upi?'Change':'Add';$('upiEdit').hidden=false;
  $('upiMasked').dataset.masked=upi?.masked??'';
  $('receivePayment').hidden=!upi?.masked;
}
async function showUpi(){
  const owner=profile?.id;
  for(const id of ['upiShow','upiEdit','upiRemove'])$(id).hidden=true;
  $('upiMasked').textContent='Checking…';
  try{const value=await account.upi();if(profile?.id===owner&&account?.signedIn&&$('profileDialog').open)renderUpi(value);}
  catch(error){$('upiMasked').textContent=error.status===503?'UPI IDs aren’t set up on this site yet.':error.message;}
}
function openUpiDialog(onboarding,event){
  $('upiTitle').textContent=onboarding||$('upiEdit').textContent==='Add'?'Add your UPI ID':'Change your UPI ID';
  $('upiSkip').textContent=onboarding?'Skip for now':'Cancel';
  $('upiInput').value='';$('upiError').textContent='';
  openDialog($('upiDialog'),event);$('upiInput').focus();
}
$('upiEdit').onclick=event=>openUpiDialog(false,event);
$('closeUpi').onclick=()=>$('upiDialog').close();
$('upiSkip').onclick=()=>$('upiDialog').close();
$('upiShow').onclick=async()=>{
  if($('upiShow').textContent==='Hide'){renderUpi({masked:$('upiMasked').dataset.masked});return;}
  const owner=profile?.id,upi=await busy($('profileDialog'),()=>account.revealUpi(),$('profileError'));
  if(!upi?.upiId||profile?.id!==owner||!account?.signedIn||!$('profileDialog').open)return;
  $('upiMasked').textContent=upi.upiId;$('upiShow').textContent='Hide';
  upiTimer=setTimeout(()=>renderUpi({masked:upi.masked}),30000);
};
$('upiRemove').onclick=async()=>{
  if(await busy($('profileDialog'),async()=>{await account.removeUpi();return true;},$('profileError'))!==true)return;
  renderUpi(null);$('ledgerStatus').textContent='UPI ID removed.';
};
$('upiForm').onsubmit=async event=>{
  event.preventDefault();
  const upiId=normalizeUpi($('upiInput').value),problem=upiProblem(upiId);
  if(problem){$('upiError').textContent=problem;$('upiInput').focus();return;}
  const saved=await busy($('upiForm'),()=>account.saveUpi(upiId),$('upiError'));
  if(!saved)return;
  $('upiInput').value='';$('upiDialog').close();
  if($('profileDialog').open)renderUpi(saved);
  $('ledgerStatus').textContent='UPI ID saved. It’s stored encrypted and shown masked.';
};
$('upiDialog').addEventListener('close',()=>{$('upiInput').value='';});
$('profileDialog').addEventListener('close',()=>{
  renderUpi(null);$('upiMasked').textContent='';
  $('onboardingUpiInput').value='';
});
const paymentQr=createPaymentQr({doc:document,getAccount:()=>account,getProfile:()=>profile,openDialog});
$('receivePayment').onclick=event=>void paymentQr.open(event);
const sharedGroups=createSharedGroups({doc:document,getAccount:()=>account,getProfile:()=>profile,openDialog,
  startVoice:(id,name,callbacks)=>groupVoice.open(id,name,callbacks),storage:{getItem:k=>sessionStorage.getItem(k),setItem:(k,v)=>sessionStorage.setItem(k,v),removeItem:k=>sessionStorage.removeItem(k)},
  allowUnqualified:()=>!flow?.expense&&!flow?.contextGroup});
$('createGroupButton').onclick=event=>{if(!profile?.handle){void openAccount(event);return;}sharedGroups.openCreate(event);};
function closeAccountWorkspace(){
  groupVoice.close();aiRunner.cancel();pageCapture.cancel();speech.dispose();receiptSpeech.stop();flow?.close();flow=null;khata.invalidate();paymentQr.close();
  for(const dialog of document.querySelectorAll('dialog[open]'))if(dialog.id!=='signInDialog')dialog.close();
}
const accessGate=createAccessGate({doc:document,sessionState,requestSignIn:event=>void openAccount(event),onLock:closeAccountWorkspace});
void startAccount();
