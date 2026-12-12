// Optional real Chrome verification. All accounts, provider responses and ledger writes are fictional.
import assert from 'node:assert/strict';
import {server} from '../server.mjs';
import {expenseShares} from '../public/shared-expense-rules.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const spoken='Priyansh paid 900 for dinner, split it across all three of us. Piyush paid 500 for repairs, split that between Piyush and Shivam.';

async function verify(width,height) {
  const context=await browser.newContext({viewport:{width,height},permissions:['microphone']});
  const group={id:crypto.randomUUID(),name:'Weekend rehearsal',version:1,invites:[],members:
    ['Priyansh','Piyush','Shivam'].map((displayName,i)=>({id:crypto.randomUUID(),profileId:crypto.randomUUID(),displayName,handle:'tester_'+i}))};
  const owner=group.members[0];
  const ledger=[],writes=[],errors=[];
  let words=spoken,uploads=0,failNextRead=false,dropAcknowledgement=true;
  const list=Promise.withResolvers();
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  page.on('dialog',dialog=>dialog.accept());
  await context.addInitScript(()=>{
    window.Clerk={user:{id:'user_fixture'},session:{getToken:async()=>'fictional'},load:async()=>{},addListener(){}};
  });
  await page.route('**/auth-config.js',route=>route.fulfill({contentType:'text/javascript',body:"export default {publishableKey:'pk_test_"+Buffer.from('fixture.example$').toString('base64')+"'}"}));
  await page.route('**/api/**',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(path==='/api/profile')return route.fulfill({json:{profile:{id:owner.profileId,displayName:owner.displayName,handle:owner.handle}}});
    if(path==='/api/transcribe'){
      if(request.method()==='GET')return route.fulfill({json:{enabled:true}});
      assert.ok(request.postDataJSON().audio.length>0);uploads++;
      return route.fulfill({json:{text:words}});
    }
    if(path!=='/api/personal-groups')return route.fulfill({json:{enabled:false}});
    if(request.method()==='GET'){
      await list.promise;
      return route.fulfill({json:{groups:[group],invitations:[],positions:{[group.id]:{net:ledger.length?60000:0,pending:0}},activity:[]}});
    }
    const command=request.postDataJSON();assert.equal(command.groupId,group.id);
    if(command.action==='ledger'){
      if(failNextRead){failNextRead=false;return route.fulfill({status:503,json:{error:'Fixture connection interrupted.'}});}
      return route.fulfill({json:{group,expenses:ledger,settlements:[]}});
    }
    assert.equal(command.action,'saveExpenses');
    writes.push(command);
    if(writes.length===1){
      for(const item of command.items)ledger.push({...item,id:crypto.randomUUID(),revision:1,shares:expenseShares(item,group.id)});
      group.version++;
    }else assert.deepEqual(command,writes[0]);
    if(dropAcknowledgement){dropAcknowledgement=false;return route.abort('failed');}
    failNextRead=true;return route.fulfill({json:{groupId:group.id}});
  });
  try{
    await page.goto(origin,{waitUntil:'domcontentloaded'});
    await page.locator('#sharedGroupsStatus').filter({hasText:'Loading shared groups'}).waitFor();
    await page.locator('#addExpenseButton').click();
    assert.equal(uploads,0);assert.equal(await page.locator('#expenseDialog').isVisible(),false);
    await page.locator('#pageVoiceStatus').filter({hasText:'Checking your shared groups'}).waitFor();
    list.resolve();await page.locator('#sharedGroupCards').getByRole('button',{name:'View group'}).click();
    async function capture(button,transcript){
      words=transcript;await button.click();
      const stop=page.locator('#stopGroupVoice');
      await page.locator('#stopGroupVoice:enabled').waitFor();
      // The recorder emits real media from Chrome's synthetic device before the app's stop gesture.
      await page.waitForTimeout(350);await stop.click();await page.locator('#sharedVoiceDialog').waitFor({state:'hidden'});
    }
    await capture(page.locator('#speakSharedDetail'),spoken);
    const body=page.locator('#sharedLedgerBody'),summary=body.locator('.ledger-summary');
    await summary.getByText(/2 expenses · ₹1,400/).waitFor();
    assert.match(await summary.textContent(),/₹600/);assert.match(await summary.textContent(),/₹550/);
    assert.equal(await body.getByText(spoken,{exact:true}).count(),1);assert.equal(writes.length,0);
    const go=body.getByRole('button',{name:'Good to go',exact:true});
    await capture(body.getByRole('button',{name:'Speak again'}),'Change the second expense to 600');
    await summary.getByText(/2 expenses · ₹1,500/).waitFor();
    await body.getByRole('button',{name:'Edit words'}).click();
    await body.locator('textarea').fill('Change the second expense to 500');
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
    for(const transcript of ['Maine dinner ke liye 900 diye, sab mein barabar baanto.',
      'मैंने खाने के लिए नौ सौ दिए, सब में बराबर बाँट दो।']){
      await capture(ledgerMic,transcript);
      await summary.getByText(/1 expense · ₹900/).waitFor();
      assert.ok(await go.isEnabled());assert.equal(writes.length,2);
      await body.getByRole('button',{name:'Discard this draft'}).click();
    }
    await page.evaluate(()=>{
      navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('denied by fixture','NotAllowedError');};
    });
    await ledgerMic.click();await page.locator('#groupVoiceStatus').filter({hasText:/permission was denied/}).waitFor();
    await page.locator('#groupVoiceCommand').fill('I paid 900 for dinner, Piyush pays 70% and Shivam pays 50%.');
    await page.locator('#groupVoiceForm button[type=submit]').click();
    await go.waitFor();assert.ok(await go.isDisabled());
    await go.evaluate(node=>node.onclick());
    assert.equal(writes.length,2);assert.equal(uploads,4);assert.deepEqual(errors,[]);
    console.log(width+'×'+height+' Chrome: English/Hindi/Hinglish synthetic microphone turns, delayed directory, voice correction, denied mic → typed invalid split, calculations, retry after lost acknowledgement and offline refresh, no overflow.');
  }finally{list.resolve();await context.close();}
}
try { for(const [width,height] of [[1440,900],[390,844]])await verify(width,height); }
finally{await browser.close();server.closeAllConnections();server.close();}
