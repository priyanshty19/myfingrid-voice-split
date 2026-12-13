// Real Chrome, fictional accounts/APIs. Exercises editing after provider rejection, not live speech accuracy.
import assert from 'node:assert/strict';
import {server} from '../server.mjs';
import {expenseShares} from '../public/shared-expense-rules.js';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({channel:'chrome',headless:true});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const stories=[
 'Create a group named Harbour with kabir and me and I want to make a split of 240 for ferry done by me split is to be done into ratio of 60 to 40 60 me 40 kabir',
 'Create a group named Harbour with kabir and me and main 240 ka split ferry ke liye karna chahta hoon payment maine kiya hai split 60 to 40 ratio mein 60 mera 40 kabir',
 'नया ग्रुप का नाम सफर होगा. उस ग्रुप में लोग होंगे कबीर और मैं और मैं २४० का स्प्लिट फेरी के लिए करना चाहता हूँ भुगतान मैंने किया है अनुपात ६०:४० ६० मेरे ४० कबीर',
 'Make a group named Harbour where me and Kabir split 240 rupees in a 60-40 ratio, for which I made the full payment of 240 for ferry.',
 'Meke a group named Harbour jisamen maine aur Kabir ne 60-40 ke ratio mein 240 rupaye kare hain jiska main payment maine kiya tha 240 for ferry',
 'नया ग्रुप का नाम सफर है जिसमें मैं और कबीर ने ६०-४० के अनुपात में २४० रुपये खर्च किए हैं जिसका पूरा भुगतान मैंने किया था २४० फेरी के लिए।'
];
async function verify(width,height,words,groupOnly=false){
 const context=await browser.newContext({viewport:{width,height}}),page=await context.newPage();
 const owner={id:crypto.randomUUID(),profileId:crypto.randomUUID(),handle:'asha'},other={id:crypto.randomUUID(),profileId:crypto.randomUUID(),handle:'kabir'};
 const groups=[],expenses=[],writes=[],errors=[];page.on('dialog',d=>d.accept());page.on('pageerror',e=>errors.push(e.message));
 await context.addInitScript(()=>{window.Clerk={user:{id:'user_fixture'},session:{getToken:async()=>'fictional'},load:async()=>{},addListener(){}};});
 await page.route('**/auth-config.js',r=>r.fulfill({contentType:'text/javascript',body:"export default {publishableKey:'pk_test_"+Buffer.from('fixture.example$').toString('base64')+"'}"}));
 await page.route('**/api/**',async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(path==='/api/profile')return route.fulfill({json:{profile:{id:owner.profileId,handle:owner.handle}}});
  if(path==='/api/voice-events')return route.fulfill({json:{stored:true}});
  if(path==='/api/interpret')return route.fulfill(request.method()==='GET'?{json:{enabled:true}}:{status:422,json:{error:'Fields could not be verified. Your words are kept.'}});
  if(path!=='/api/personal-groups')return route.fulfill({json:{enabled:false}});
  if(request.method()==='GET')return route.fulfill({json:{groupManagement:true,groups,invitations:[]}});
  const command=request.postDataJSON();
  if(command.action==='lookup')return route.fulfill({json:{person:command.handle===other.handle?{id:other.profileId,handle:other.handle}:null}});
  if(command.action==='ledger')return route.fulfill({json:{group:groups[0],expenses,settlements:[]}});
  writes.push(command);
  if(command.action==='create'){
   assert.deepEqual(command.invitees,[{id:other.profileId,handle:other.handle}]);groups.push({id:crypto.randomUUID(),name:command.name,version:1,ownerId:owner.profileId,members:[owner],guests:[{...other,pending:true}],invites:[]});
  }else{
   assert.equal(command.action,'saveExpenses');assert.equal(command.version,groups[0].version);
   for(const item of command.items)expenses.push({...item,id:crypto.randomUUID(),revision:1,shares:expenseShares(item,groups[0].id)});groups[0].version++;
  }
  return route.fulfill({json:{groupId:groups[0].id}});
 });
 try{
  await page.goto(origin,{waitUntil:'domcontentloaded'});await page.locator('#typeCommand').click();await page.locator('#transcript').fill('I paid 240 for ferry');await page.locator('#transcriptForm button[type=submit]').click();
  await page.locator('#sharedLedgerBody').getByRole('button',{name:'Create a new group',exact:true}).click();await page.locator('#sharedGroupDialog[open]').waitFor();
  const wordsBox=page.locator('#sharedVoiceWords');if(!await wordsBox.isVisible())await page.locator('#sharedVoiceDetails summary').click();
  await wordsBox.fill(words);await page.locator('#sharedVoiceForm button[type=submit]').click();await page.locator('#sharedGroupPending').waitFor({state:'hidden'});
  if(groupOnly){
   await page.locator('#sharedLookupResult').getByRole('button',{name:/^Link @kabir to /}).click();assert.equal(await page.locator('#sharedGroupName').inputValue(),'Harbour');
   assert.equal(await page.locator('#sharedExpenseNotes').textContent(),'');assert.equal(writes.length,0);await page.locator('#confirmSharedGroup').click();await page.locator('#sharedGroupDialog').waitFor({state:'hidden'});
   assert.equal(writes.length,1);assert.equal(groups[0].name,'Harbour');assert.equal(expenses.length,0);assert.deepEqual(errors,[]);console.log(width+'×'+height+': create a new group called … add … on it → literal label, exact account confirmation, one create and no expense.');return;
  }
  await page.locator('#sharedExpenseNotes').filter({hasText:'60 parts'}).waitFor();assert.equal(await page.locator('#sharedGroupName').inputValue(),words.startsWith('नया')?'सफर':'Harbour');
  await page.locator('#sharedExpenseNotes').filter({hasText:'60 parts'}).waitFor();assert.match(await page.locator('#sharedExpenseNotes').textContent(),/₹240.*Paid by you/);assert.equal(writes.length,0);
  if(await page.locator('#confirmSharedIntent').isVisible())await page.locator('#confirmSharedIntent').click();
  await page.locator('#sharedUsername').fill('kabir');await page.locator('#lookupSharedUsername').click();await page.locator('#sharedLookupResult').getByRole('button',{name:/^Link @kabir to /}).click();
  await page.locator('#sharedGroupName').fill('Edited outing');if(!await wordsBox.isVisible())await page.locator('#sharedVoiceDetails summary').click();
  await wordsBox.fill(words.replace(/(?<!\p{N})(?:60|६०)(?!\p{N})/gu,'55').replace(/(?<!\p{N})(?:40|४०)(?!\p{N})/gu,'45'));await page.locator('#sharedVoiceForm button[type=submit]').click();await page.locator('#sharedExpenseNotes').filter({hasText:'55 parts'}).waitFor();
  assert.equal(await page.locator('#sharedGroupName').inputValue(),'Edited outing');assert.match(await page.locator('#sharedSelectedPeople').textContent(),/@kabir/);
  if(await page.locator('#confirmSharedIntent').isVisible())await page.locator('#confirmSharedIntent').click();await page.locator('#confirmSharedGroup').click();
  const body=page.locator('#sharedLedgerBody'),go=body.getByRole('button',{name:'Good to go',exact:true});await go.waitFor();assert.equal(writes.length,1);assert.equal(await go.isEnabled(),true);
  assert.equal(await body.locator('select[aria-label="Paid by"]').inputValue(),owner.profileId);await go.dblclick();await page.locator('#sharedLedgerStatus').filter({hasText:'Expenses saved'}).waitFor();
  assert.equal(writes.length,2);assert.deepEqual(expenses[0].shares.map(p=>p.amount),[13200,10800]);assert.deepEqual(errors,[]);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);console.log(width+'×'+height+' '+words.slice(0,24)+': rejected interpretation → edit → retained group/payer/total/accounts → ratio edit → explicit create/save once, ₹132/₹108.');
 }finally{await context.close();}
}
try{for(const size of [[390,844],[1440,900]]){for(const words of stories)await verify(...size,words);await verify(...size,'Create a new group called Harbour add kabir and me on it',true);}}finally{await browser.close();server.closeAllConnections();server.close();}
