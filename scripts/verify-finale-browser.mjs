// Optional real Chrome verification. All accounts, provider responses and ledger writes are fictional.
import assert from 'node:assert/strict';
import {server} from '../server.mjs';
import {voiceEvents as validateVoiceEvents} from '../lib/voice-events-endpoint.js';
import {expenseShares} from '../public/shared-expense-rules.js';
import {transcriptionPrompt} from '../public/speech-vocabulary.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const spoken='Priyansh paid 900 for dinner, split it across all three of us. Piyush paid 500 for repairs, split that between Piyush and Shivam.';

async function verify(width,height) {
  const context=await browser.newContext({viewport:{width,height},permissions:['microphone']});
  const group={id:crypto.randomUUID(),name:'Weekend rehearsal',version:1,invites:[],members:
    ['Priyansh','Piyush','Shivam'].map((displayName,i)=>({id:crypto.randomUUID(),profileId:crypto.randomUUID(),displayName,handle:'tester_'+i}))};
  const owner=group.members[0];group.ownerId=owner.profileId;let hiddenGroup=false;
  const newPerson={id:crypto.randomUUID(),handle:'nisha',displayName:'Nisha'};
  const ledger=[],writes=[],groupWrites=[],businessRequests=[],errors=[],voiceEvents=[];let failGroupSave=true;
  let words=spoken,uploads=0,failNextRead=false,dropAcknowledgement=true,failTranscription=false;const recordingBodies=[];
  const list=Promise.withResolvers();
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  await context.addInitScript(()=>{
    localStorage.setItem('myfingrid-voice-split:mode','khata');
    window.Clerk={user:{id:'user_fixture'},session:{getToken:async()=>'fictional'},load:async()=>{},addListener(){}};
  });
  await page.route('**/auth-config.js',route=>route.fulfill({contentType:'text/javascript',body:"export default {publishableKey:'pk_test_"+Buffer.from('fixture.example$').toString('base64')+"'}"}));
  await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(path==='/api/khata')businessRequests.push(request.url());
    if(path==='/api/voice-events'){validateVoiceEvents(request.postDataJSON());voiceEvents.push(...request.postDataJSON());return route.fulfill({json:{stored:true}});}
    if(path==='/api/receipt'){if(request.method()==='GET')return route.fulfill({json:{enabled:true}});assert.match(request.postDataJSON().image,/^data:image\/jpeg;base64,/);return route.fulfill({json:{receipt:{merchant:'Fictional cafe',date:'2026-12-13',printedTotal:73500,roundOff:null,skipped:0,lines:[{name:'Paneer',amount:50000,tag:'VEG'},{name:'Rice',amount:20000,tag:'VEG'},{name:'GST',amount:3500,tag:'SHARED_TAX_CHARGE'}]}}});}
    if(path==='/api/profile')return route.fulfill({json:{profile:{id:owner.profileId,displayName:owner.displayName,handle:owner.handle}}});
    if(path==='/api/transcribe'){
      if(request.method()==='GET')return route.fulfill({json:{enabled:true}});
      assert.ok(request.postDataJSON().audio.length>0);if(request.postDataJSON().terms)transcriptionPrompt(request.postDataJSON().terms);uploads++;recordingBodies.push(request.postDataJSON().audio);if(failTranscription){failTranscription=false;return route.fulfill({status:503,json:{error:'Transcription unavailable. Retry or type instead.'}});}
      return route.fulfill({json:{text:words}});
    }
    if(path!=='/api/personal-groups')return route.fulfill({json:{enabled:false}});
    if(request.method()==='GET'){
      await list.promise;
      return route.fulfill({json:{groupManagement:true,groups:hiddenGroup?[]:[group],hiddenGroups:hiddenGroup?[group]:[],invitations:[],positions:{[group.id]:{net:ledger.length?60000:0,pending:0}},activity:[]}});
    }
    const command=request.postDataJSON();
    if(command.action==='lookup'){const found=group.members.find(p=>p.handle===command.handle);return route.fulfill({json:{person:found?{id:found.profileId,handle:found.handle,displayName:found.displayName}:command.handle===newPerson.handle?newPerson:null}});}
    if(command.action==='create'){groupWrites.push(command);if(failGroupSave){failGroupSave=false;return route.fulfill({status:503,json:{error:'Fictional connection interrupted. Try again.'}});}return route.fulfill({json:{groupId:crypto.randomUUID()}});}
    assert.equal(command.groupId,group.id);
    if(command.action==='hideGroup'){assert.equal(command.version,group.version);hiddenGroup=command.hidden;return route.fulfill({json:{groupId:group.id}});}
    if(command.action==='deleteGroup')return route.fulfill({status:409,json:{error:'This group has financial history and cannot be deleted. Hide it from your list instead.'}});
    if(command.action==='ledger'){
      if(failNextRead){failNextRead=false;return route.fulfill({status:503,json:{error:'Fixture connection interrupted.'}});}
      return route.fulfill({json:{group,expenses:ledger,settlements:[]}});
    }
    assert.equal(command.action,'saveExpenses');
    writes.push(command);
    if(writes.length===1||command.requestId!==writes[0].requestId){
      for(const item of command.items)ledger.push({...item,id:crypto.randomUUID(),revision:1,shares:expenseShares(item,group.id)});
      group.version++;
    }else assert.deepEqual(command,writes[0]);
    if(dropAcknowledgement){dropAcknowledgement=false;return route.abort('failed');}
    failNextRead=true;return route.fulfill({json:{groupId:group.id}});
  });
  try{
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    assert.deepEqual(await page.locator('[id]').evaluateAll(nodes=>nodes.map(n=>n.id).filter((id,i,ids)=>ids.indexOf(id)!==i)),[],'each control has a unique DOM ID');
    await page.locator('#sharedGroupsStatus').filter({hasText:'Loading shared groups'}).waitFor();
    assert.equal(await page.locator('body').getAttribute('data-mode'),'personal');
    assert.equal(await page.locator('#modeSwitch').isVisible(),false);
    assert.equal(await page.locator('#khataPanel').isVisible(),false);
    await page.locator('#addExpenseButton').click();
    assert.equal(uploads,0);assert.equal(await page.locator('#expenseDialog').isVisible(),false);
    await page.locator('#pageVoiceStatus').filter({hasText:'Checking your shared groups'}).waitFor();
    list.resolve();await page.locator('#sharedGroupCards').getByRole('button',{name:'View group'}).waitFor();
    await page.locator('#typeCommand').click();await page.locator('#transcript').fill('switch to business');await page.locator('#transcriptForm button[type=submit]').click();
    await page.locator('#pageVoiceStatus').filter({hasText:'Personal expense splitting is available'}).waitFor();
    assert.equal(await page.locator('body').getAttribute('data-mode'),'personal');assert.equal(await page.locator('#khataPanel').isVisible(),false);assert.deepEqual(businessRequests,[]);
    await page.locator('#sharedGroupCards').getByRole('button',{name:'View group'}).click();
    async function capture(button,transcript){
      words=transcript;await button.click();
      const stop=page.locator('#stopGroupVoice');
      await page.locator('#stopGroupVoice:enabled').waitFor();
      // The recorder emits real media from Chrome's synthetic device before the app's stop gesture.
      await page.waitForTimeout(350);await stop.click();await page.locator('#sharedVoiceDialog').waitFor({state:'hidden'});
    }
    await capture(page.locator('#speakSharedDetail'),'मुझे अपने दो दोस्तों इस ग्रुप बनाना है शौरया और पियूश ग्रुप का नाम रहेगा गोआ और उसमें अभी के लिए शौरया ने 500 रुपए का खाना खाया है दिन में शौरया और पियूश ने खाया है और मैंने सिर्फ 100 रुपए खड़चे है टैक्सी में जो हम तीनों में बटेंगे');
    await page.locator('#sharedGroupDialog[open]').waitFor();
    assert.equal(await page.locator('#sharedGroupName').inputValue(),'गोआ');
    assert.match(await page.locator('#sharedExpenseNotes').textContent(),/₹500.*Choose who paid.*₹100.*Paid by you/u);
    assert.match(await page.locator('#confirmSharedGroup').textContent(),/Choose account for/);
    await page.locator('#confirmSharedGroup').click();
    assert.equal(await page.evaluate(()=>document.activeElement.id),'sharedUsername');
    assert.equal(groupWrites.length,0);
    await page.locator('#closeSharedGroup').click();
    await capture(page.locator('#speakSharedDetail'),'Mei ek bangalore trip pe ja rha hu group ka naam hoga scaler and मैं प्यूश, हेमंग ,शौर्य और प्रियांज, अम तीनों कैब करके हजार रुपे में आते हैं, हमारा स्प्लिट एक़ुअल है।');
    await page.locator('#sharedGroupDialog[open]').waitFor();
    assert.equal(await page.locator('#sharedGroupName').inputValue(),'scaler');
    assert.match(await page.locator('#sharedExpenseNotes').textContent(),/4 friends.*3 people.*₹1000/u);
    assert.match(await page.locator('#confirmSharedGroup').textContent(),/Choose account for/);
    await page.locator('#closeSharedGroup').click();
    await capture(page.locator('#speakSharedDetail'),'ek group pondicherry naam ka jisme meine 1000 rupay khrcha kia and ye hemang priyansh shivam and piyush m divide hoga equally');
    await page.locator('#sharedGroupDialog[open]').waitFor();
    assert.equal(await page.locator('#sharedGroupName').inputValue(),'pondicherry');
    assert.match(await page.locator('#sharedGroupError').textContent(),/Separate each/);
    assert.match(await page.locator('#sharedExpenseNotes').textContent(),/₹1000/);
    await page.locator('#closeSharedGroup').click();
    await capture(page.locator('#speakSharedDetail'),spoken);
    const body=page.locator('#sharedLedgerBody'),summary=body.locator('.ledger-summary');
    await summary.getByText(/2 expenses · ₹1,400/).waitFor();
    assert.match(await summary.textContent(),/₹600/);assert.match(await summary.textContent(),/₹550/);
    assert.equal(await body.getByText(spoken,{exact:true}).count(),1);assert.equal(writes.length,0);
    const go=body.getByRole('button',{name:'Good to go',exact:true});
    await capture(body.getByRole('button',{name:'Speak again'}),'Dusra expense 600 kar do.');
    await summary.getByText(/2 expenses · ₹1,500/).waitFor();
    await body.getByRole('button',{name:'Edit words'}).click();
    await body.locator('textarea').fill('दूसरा खर्चा ५०० कर दो।');
    await body.getByRole('button',{name:'Update review'}).click();
    await summary.getByText(/2 expenses · ₹1,400/).waitFor();
    assert.ok(await go.isEnabled());assert.equal(writes.length,0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector('#sharedLedgerDialog').scrollWidth<=document.querySelector('#sharedLedgerDialog').clientWidth+1));
    await go.click();await body.getByRole('button',{name:'Retry this save'}).click();
    await page.locator('#sharedLedgerStatus').filter({hasText:/saved.*balances.*unavailable/i}).waitFor();
    assert.equal(writes.length,2);assert.equal(ledger.length,2);
    await body.getByRole('button',{name:'Retry',exact:true}).click();
    await body.getByText(/@tester_2 · owes ₹550/).waitFor();
    const ledgerMic=body.getByRole('button',{name:'Speak an expense or payment'});
    await capture(ledgerMic,'मैं प्यूश, हेमंग, शौर्य और प्रियांज, अम तीनों कैब करके हजार रुपे में आते हैं, हमारा स्प्लिट एक़ुअल है।');
    await body.getByLabel('Who is “हेमंग” in '+group.name+'?',{exact:true}).selectOption(group.members[1].profileId);
    await body.getByLabel('Paid by',{exact:true}).getByRole('option',{name:'हेमंग · @tester_1',exact:true}).waitFor({state:'attached'});
    assert.equal(await body.getByLabel('Amount (₹)',{exact:true}).inputValue(),'1000');
    assert.equal(await go.isDisabled(),true);
    await body.getByRole('button',{name:'Discard this draft'}).click();
    for(const transcript of ['Maine dinner ke liye 900 diye, sab mein barabar baanto.',
      'मैंने खाने के लिए नौ सौ दिए, सब में बराबर बाँट दो।']){
      await capture(ledgerMic,transcript);
      await summary.getByText(/1 expense · ₹900/).waitFor();
      assert.ok(await go.isEnabled());assert.equal(writes.length,2);
      await body.getByRole('button',{name:'Discard this draft'}).click();
    }
    for(const transcript of [
      'Maine breakfast ke liye 215 aur toll ke liye 85 diye, dono sab mein barabar baanto.',
      'For the 1000 room bill, I paid 650 and Piyush paid 350, split equally between everyone.'
    ]){
      await capture(ledgerMic,transcript);
      await summary.getByText(transcript.startsWith('For')?/2 expenses · ₹1,000/:/2 expenses · ₹300/).waitFor();
      assert.ok(await go.isEnabled());assert.equal(writes.length,2);
      await body.getByRole('button',{name:'Discard this draft'}).click();
    }
    await page.evaluate(()=>{
      window.__fixtureMicrophone=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied by fixture','NotAllowedError');};
    });
    await ledgerMic.click();await page.locator('#groupVoiceStatus').filter({hasText:/permission was denied/}).waitFor();
    await page.locator('#groupVoiceCommand').fill('I paid 900 for dinner, Piyush pays 70% and Shivam pays 50%.');
    await page.locator('#groupVoiceForm button[type=submit]').click();
    await go.waitFor();assert.ok(await go.isDisabled());
    await go.evaluate(node=>node.onclick());
    assert.equal(writes.length,2);assert.equal(uploads,10);assert.deepEqual(errors,[]);
    assert.equal(await page.locator('#voiceTraceStatus').count(),0,'Home omits diagnostic status; authenticated trace events remain verified below');
    assert.ok(voiceEvents.some(e=>e.stage==='transcript_received'&&e.transcript===spoken));
    assert.ok(voiceEvents.some(e=>e.stage==='expense_review'));
    assert.ok(voiceEvents.some(e=>e.stage==='action_failed'&&e.details.operation==='saveExpenses'));
    assert.ok(voiceEvents.some(e=>e.stage==='action_succeeded'&&e.details.operation==='saveExpenses'));
    await body.getByRole('button',{name:'Discard this draft',exact:true}).click();
    await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=window.__fixtureMicrophone;delete window.__fixtureMicrophone;});
    await body.getByRole('button',{name:'Scan or read an invoice',exact:true}).click();
    await page.locator('#receiptDialog[open]').waitFor();
    await page.locator('#receiptPhoto').setInputFiles({name:'fictional-bill.png',mimeType:'image/png',buffer:Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=8;c.height=8;c.getContext('2d').fillRect(0,0,8,8);return c.toDataURL('image/png').split(',')[1];}),'base64')});
    await page.locator('#receiptScanStatus').filter({hasText:/Read 3 lines/}).waitFor();
    assert.equal(await page.locator('#receiptReview').isDisabled(),true,'missing consumers and payer cannot be assumed');
    words='Paneer Priyansh pays 60% and Piyush pays 40%; Rice split equally between everyone; paid by Priyansh';failTranscription=true;
    await page.locator('#receiptVoice').click();await page.locator('#receiptVoice[aria-pressed=true]').waitFor();
    await page.waitForTimeout(500);await page.locator('#receiptVoice').click();
    await page.locator('#retryReceiptRecording:visible').waitFor();assert.equal(writes.length,2);
    await page.locator('#retryReceiptRecording').click();
    await page.locator('#receiptReview:enabled').waitFor();assert.equal(writes.length,2);
    assert.equal(recordingBodies.at(-1),recordingBodies.at(-2));
    await page.getByRole('button',{name:'Edit Paneer',exact:true}).click();assert.equal(await page.locator('#receiptReview').isDisabled(),true);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#sharedGroupCards').getByRole('button',{name:'View group',exact:true}).click();await page.locator('#openSharedLedger').click();
    await body.getByRole('button',{name:'Scan or read an invoice',exact:true}).click();
    await page.locator('#receiptScanStatus').filter({hasText:/draft was restored/}).waitFor();
    assert.equal(await page.locator('#receiptItemName').inputValue(),'Paneer');assert.equal(await page.locator('#receiptReview').isDisabled(),true);assert.equal(writes.length,2);
    await page.locator('#cancelReceiptLineEdit').click();assert.equal(await page.locator('#receiptReview').isEnabled(),true);
    await page.locator('#receiptReview').click();await go.waitFor();assert.equal(writes.length,2);
    assert.equal(await go.isEnabled(),true);await go.click();
    await page.locator('#sharedLedgerStatus').filter({hasText:/Expenses saved/}).waitFor();
    assert.equal(writes.length,3);const invoice=writes[2].items[0];assert.equal(invoice.amount,73500);
    assert.deepEqual(invoice.split.entries.map(e=>e.amount),[38501,28000,6999]);
    assert.equal(invoice.receipt.items[0].split.method,'percent');assert.equal(uploads,12);
    assert.deepEqual(errors,[]);
    if(await body.getByRole('button',{name:'Retry',exact:true}).count())await body.getByRole('button',{name:'Retry',exact:true}).click();
    words='I paid 300 for tea split equally between everyone';failTranscription=true;
    await body.getByRole('button',{name:'Speak an expense or payment',exact:true}).click();await page.locator('#stopGroupVoice:enabled').waitFor();await page.waitForTimeout(350);await page.locator('#stopGroupVoice').click();
    await page.locator('#retryGroupRecording:visible').waitFor();assert.equal(writes.length,3);
    await page.locator('#retryGroupRecording').click();await page.locator('#sharedVoiceDialog').waitFor({state:'hidden'});await go.waitFor();
    assert.equal(uploads,14);assert.equal(recordingBodies.at(-1),recordingBodies.at(-2));assert.equal(writes.length,3);assert.equal(await go.isEnabled(),true);
    await body.getByRole('button',{name:'Discard this draft',exact:true}).click();assert.deepEqual(errors,[]);
    await capture(ledgerMic,"Create a group named Mountain with me, tester_1 and Nisha and I've added an expense named cab for 1000s");
    await page.locator('#sharedGroupDialog[open]').waitFor();assert.equal(await page.locator('#sharedGroupName').inputValue(),'Mountain');
    await page.locator('#sharedSelectedPeople').getByText(/tester_1.*@tester_1/).waitFor();await page.locator('#sharedLookupStatus').filter({hasText:/Is @nisha the right account for Nisha/}).waitFor();
    assert.equal(writes.length,3);await page.getByRole('button',{name:'Link @nisha to Nisha',exact:true}).click();assert.equal(await page.locator('#sharedSelectedPeople > li').count(),2);assert.equal(writes.length,3);
    assert.ok(await page.locator('#sharedGroupDialog').evaluate(d=>d.scrollWidth<=d.clientWidth+1));
    const confirmGroup=page.locator('#confirmSharedGroup');assert.equal(await confirmGroup.textContent(),'Good to go');assert.equal(await confirmGroup.isEnabled(),true);
    await confirmGroup.click();await page.locator('#sharedGroupError').filter({hasText:/Fictional connection interrupted/}).waitFor();
    assert.equal(groupWrites.length,1);assert.equal(await confirmGroup.isEnabled(),true);assert.equal(await confirmGroup.textContent(),'Good to go');
    await confirmGroup.dblclick();await page.locator('#sharedGroupDialog').waitFor({state:'hidden'});
    assert.equal(groupWrites.length,2);assert.deepEqual(groupWrites[0],groupWrites[1]);assert.equal(groupWrites[1].invitees.length,2);assert.equal(uploads,15);assert.deepEqual(errors,[]);assert.deepEqual(businessRequests,[]);
    if(await page.locator('#sharedLedgerDialog').isVisible())await page.locator('#closeSharedLedger').click();
    if(!await page.locator('#sharedDetailDialog').isVisible())await page.locator('#sharedGroupCards').getByRole('button',{name:'View group',exact:true}).click();
    await page.locator('#deleteSharedGroup').click();assert.equal(await page.locator('#confirmSharedGroup').textContent(),'Confirm group name');
    await page.locator('#sharedDeleteName').fill(group.name);await page.locator('#confirmSharedGroup').click();
    await page.locator('#sharedGroupError').filter({hasText:/financial history/}).waitFor();assert.equal(ledger.length,3);await page.locator('#closeSharedGroup').click();
    await page.locator('#sharedGroupCards').getByRole('button',{name:'View group',exact:true}).click();await page.locator('#hideSharedGroup').click();await page.locator('#confirmSharedGroup').click();
    await page.locator('#sharedGroupDialog').waitFor({state:'hidden'});await page.locator('#hiddenSharedGroups:visible').waitFor();assert.equal(await page.locator('#sharedGroupCards > article').count(),0);
    await page.locator('#hiddenSharedGroups summary').click();await page.getByRole('button',{name:'Restore '+group.name,exact:true}).click();await page.locator('#confirmSharedGroup').click();
    await page.locator('#sharedGroupDialog').waitFor({state:'hidden'});await page.locator('#sharedGroupCards').getByRole('button',{name:'View group',exact:true}).click();await page.locator('#openSharedLedger').click();
    await capture(body.getByRole('button',{name:'Speak an expense or payment',exact:true}),'800 cab ka hua usme se 500 Piyush ka baaki mera');
    await body.locator('input[aria-label="Amount (₹)"]').waitFor();
    assert.equal(await body.locator('input[aria-label="Amount (₹)"]').inputValue(),'800');assert.equal(await body.locator('input[aria-label="Purpose"]').inputValue(),'cab');
    assert.equal(await body.locator('select[aria-label="Paid by"]').inputValue(),'');assert.equal(await go.isDisabled(),true);
    await body.locator('select[aria-label="Paid by"]').selectOption(owner.profileId);await go.waitFor();assert.equal(await go.isEnabled(),true);assert.equal(writes.length,3);
    await body.getByRole('button',{name:'Discard this draft',exact:true}).click();assert.equal(uploads,16);assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' Chrome: English/Hindi/Hinglish synthetic microphone turns, delayed directory, voice correction, denied mic → typed invalid split, calculations, retry after lost acknowledgement and offline refresh, scanned shared invoice → voice equal/unequal allocations → reload recovery of pending line edit → one confirmed save, same-recording retry after provider failure, Personal-only startup despite remembered Business mode, spoken known-account prefill and unfamiliar-account approval → Good to go → failed group save → same-request retry, hidden group restore, financial-history deletion refusal, colloquial ₹800/₹500/remainder with explicit payer choice, no overflow.');
  }catch(error){console.error(JSON.stringify({receiptScan:await page.locator('#receiptScanStatus').textContent(),receiptWords:await page.locator('#receiptWordsStatus').textContent(),receiptError:await page.locator('#receiptError').textContent(),pageErrors:errors}));throw error;}finally{list.resolve();await context.close();}
}
try { for(const [width,height] of [[1440,900],[390,844]])await verify(width,height); }
finally{await browser.close();server.closeAllConnections();server.close();}
