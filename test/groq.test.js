import {test} from 'node:test';
import assert from 'node:assert/strict';
import {seedState,validateState,validateDraft} from '../public/domain.js';
import {WorkspaceFlow,commitWorkspaceExpense} from '../public/workspace-voice.js';
import {interpretationSchema,validateInterpretation,interpretationContext} from '../public/ai-fields.js';
import {interpretWithGroq,MODEL,validateRequest} from '../lib/groq.js';
import {handleInterpretation} from '../lib/interpret-endpoint.js';
import {khataContext} from '../public/khata/khata-fields.js';
import {createAIRunner} from '../public/ai-runner.js';
import {createInterpreter} from '../public/ai-client.js';
const text='Please put Priyansh, Piyush and Shivam together in a new group Test. Priyansh covered rupees 900 for dinner; spread equal between everyone.';
// The validator returns the v2 shape: a reply without shares (v1) gains shares:null.
const v2=p=>({...p,expense:p.expense&&{...p.expense,shares:null}});
const proposal=()=>({kind:'create_group',groupName:'Test',memberNames:['Priyansh','Piyush','Shivam'],speakerText:null,expense:{amountText:'900.00',description:'dinner',payerText:'Priyansh',participantTexts:['everyone'],splitMethod:'equal',dateText:null}});
const fixture=()=>{const state=seedState();return new WorkspaceFlow({state,groups:state.groups,groupId:'flat',requestId:'groq-test',actors:new Map()});};
const input=()=>({...interpretationContext(fixture()),transcript:text});
const modelResponse=value=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(value)}}]});
test('Groq adapter sends a strict schema with bounded context, never records or browser credentials',async()=>{
 let sent;const result=await interpretWithGroq({...input(),ledger:{secret:'do not send'}},{apiKey:'test-server-key',fetcher:async(url,options)=>{assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');sent=JSON.parse(options.body);assert.equal(options.headers.Authorization,'Bearer test-server-key');return modelResponse(proposal());}});
 assert.equal(sent.model,MODEL);assert.equal(sent.response_format.json_schema.strict,true);assert.equal(sent.temperature,0);assert.equal(sent.max_completion_tokens,3000);assert.ok(!JSON.stringify(sent).includes('do not send'));assert.deepEqual(result,v2(proposal()));
});
test('model output is grounded: invented people, group, description, money, identity, save fields and unsupported intent are rejected',()=>{
 for(const mutate of [p=>p.memberNames.push('Rohan'),p=>p.groupName='Invented group',p=>p.expense.description='Invented meal',p=>p.expense.amountText='901',p=>p.speakerText='Priyansh',p=>p.save=true,p=>p.expense.participantTexts=['Rohan'],p=>p.expense.amountText='900.001']){const p=proposal();mutate(p);assert.throws(()=>validateInterpretation(p,text));}
 assert.throws(()=>validateInterpretation(proposal(),text.replace('spread equal','split unequally')));
 assert.throws(()=>validateInterpretation(proposal(),text.replace('rupees 900','rupees 900 or 800')));
});
test('English, Hindi and Hinglish proposed fields use exact maths, optional attribution and one confirmation',()=>{
 const variants=[
  [text,proposal()],
  ['टेस्ट ग्रुप में प्रिया और आशा जोड़ो। प्रिया ने १५० रुपये चाय के लिए दिए। सभी में बराबर बांटो।',{kind:'create_group',groupName:'टेस्ट',memberNames:['प्रिया','आशा'],speakerText:null,expense:{amountText:'150',description:'चाय',payerText:'प्रिया',participantTexts:['everyone'],splitMethod:'equal',dateText:null}}],
  ['Chai group banao Asha aur Kabir ke saath. Asha ne dedh sau rupaye chai ke liye diye, sabhi mein barabar baanto.',{kind:'create_group',groupName:'Chai',memberNames:['Asha','Kabir'],speakerText:null,expense:{amountText:'150',description:'chai',payerText:'Asha',participantTexts:['everyone'],splitMethod:'equal',dateText:null}}]
 ];
 for(const [words,p] of variants){const f=fixture(),old=f.ticket();assert.equal(f.receiveInterpretation(p,words,old,true).preview,true);assert.equal(f.phase,'preview');assert.ok(f.pending);assert.equal(f.ledger.groups.length,3);assert.equal(f.submit('confirm expense').save,undefined);assert.equal(f.draft.actorId,undefined);const shares=validateDraft(f.draft,f.groups);assert.equal(shares.reduce((n,s)=>n+s.amount,0),f.draft.amount);const next=commitWorkspaceExpense(f.ledger,f.operation,f.confirmPreview(words).draft);validateState(next);assert.equal(next.groups.at(-1).members.length,p.memberNames.length);assert.strictEqual(commitWorkspaceExpense(next,f.operation,f.draft),next);}
});
test('AI previews remain editable and refreshed shares reject old confirmations',()=>{
 const f=fixture();f.receiveInterpretation(proposal(),text,f.ticket());const old=f.ticket(),edit=f.editPreview();f.manual({...edit,amount:1001});assert.deepEqual(validateDraft(f.draft,f.groups).map(s=>s.amount),[335,333,333]);assert.equal(f.submit('confirm expense',old).save,undefined);assert.equal(f.confirmPreview(text).save,true);
 const g=fixture();g.receiveInterpretation(proposal(),text,g.ticket());g.updateAction('Test',['Piyush','Priyansh','Shivam']);assert.equal(g.phase,'preview');assert.equal(g.group.members.find(m=>m.id===g.draft.paidById).name,'Priyansh');
});
test('missing, duplicate and personal identities ask focused questions without discarding model fields',()=>{
 const f=fixture();const words='Rahul paid 900 rupees for dinner in Flatmates. Split equally between Rahul Sharma and me.';
 f.contextGroup=true;
 const p={kind:'expense',groupName:'Flatmates',memberNames:[],speakerText:null,expense:{amountText:'900',description:'dinner',payerText:'Rahul',participantTexts:['Rahul Sharma','me'],splitMethod:'equal',dateText:null}};
 f.receiveInterpretation(p,words,f.ticket());assert.equal(f.phase,'identity');f.selectIdentity('priya',true);assert.equal(f.session.field,'payer');assert.equal(f.draft.amount,90000);f.choose('rahul-s');assert.equal(f.phase,'preview');assert.equal(f.draft.actorId,'priya');
 const g=fixture();p.expense.participantTexts=null;p.expense.payerText='Rahul Sharma';g.contextGroup=true;g.receiveInterpretation(p,'Rahul Sharma paid 900 rupees for dinner in Flatmates. Split equally.',g.ticket());assert.equal(g.session.field,'participants');assert.equal(g.draft.amount,90000);
});
test('new groups and member additions use their existing confirmation paths; no automatic ledger write',()=>{
 const f=fixture(),p={...proposal(),expense:null};const groupWords='Create Test with Priyansh, Piyush and Shivam';f.receiveInterpretation(p,groupWords,f.ticket(),true);assert.equal(f.phase,'preview');assert.equal(f.pending.previewed,true);assert.equal(f.confirmPreview(groupWords).saveWorkspace,true);assert.equal(f.ledger.groups.length,3);
 const g=fixture();g.contextGroup=true;const add={kind:'add_members',groupName:'Flatmates',memberNames:['New Person'],speakerText:null,expense:null};g.receiveInterpretation(add,'Add New Person to Flatmates',g.ticket());assert.equal(g.phase,'preview');assert.equal(g.confirmPreview('').saveWorkspace,true);
});
test('partial uncertain AI drafts retain all fields after accepting the words; dates and unsupported splits clarify',()=>{
 const f=fixture(),p=proposal();p.expense.amountText=null;f.receiveInterpretation(p,text.replace('rupees 900','some money'),f.ticket(),true);assert.ok(f.pending.ai);assert.equal(f.phase,'clarification');f.acceptTranscript();assert.equal(f.session.field,'amount');assert.equal(f.draft.description,'dinner');assert.equal(f.operation.memberNames.length,3);f.submit('900 rupees');assert.equal(f.phase,'preview');
 for(const dateText of ['yesterday','2026-11-28']){const g=fixture(),q=proposal();q.expense.dateText=dateText;g.receiveInterpretation(q,text+' yesterday',g.ticket());assert.equal(g.session.field,'date');assert.equal(g.submit('confirm expense').save,undefined);}
 const h=fixture(),bad=proposal();bad.expense.splitMethod='unsupported';h.receiveInterpretation(bad,text.replace('spread equal','split unequally'),h.ticket());assert.equal(h.session.field,'method');
});
test('invalid AI response cannot mutate an active flow or save by injecting confirmations',()=>{
 const f=fixture(),before=structuredClone({...f}),p=proposal();p.expense.amountText='999';assert.throws(()=>f.receiveInterpretation(p,text,f.ticket()));assert.equal(f.operation,null);assert.equal(f.ledger.groups.length,before.ledger.groups.length);
 const g=fixture();g.close();assert.deepEqual(g.receiveInterpretation(proposal(),text,g.ticket()),{});assert.equal(g.ledger.groups.length,3);
});
const request=(body=input(),headers={})=>new Request('https://voice.example/api/interpret',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://voice.example',...headers},body:JSON.stringify(body)});
const env={VERCEL:'1',GROQ_API_KEY:'server-key',SUPABASE_URL:'https://jedpanaruusromvzvuzv.supabase.co',SUPABASE_PUBLISHABLE_KEY:'public-fixture'};
test('endpoint stays key-free, rejects unsafe requests and never calls provider without verified guest quota',async()=>{
 let calls=0;const fetcher=async()=>{calls++;throw Error('should not call');};
 assert.deepEqual(await(await handleInterpretation(new Request('https://voice.example/api/interpret'),{env:{},fetcher})).json(),{enabled:false});
 assert.equal((await handleInterpretation(request(),{env:{},fetcher})).status,503);
 assert.equal((await handleInterpretation(request(),{env,fetcher})).status,401);
 assert.equal((await handleInterpretation(request(input(),{Origin:'https://evil.example'}),{env,fetcher})).status,403);
 assert.equal((await handleInterpretation(request(input(),{'Content-Type':'text/plain'}),{env,fetcher})).status,415);
 assert.equal((await handleInterpretation(request({...input(),transcript:'x'.repeat(801)}),{env,fetcher})).status,422);
 assert.equal((await handleInterpretation(request(input(),{'Content-Length':'20000'}),{env,fetcher})).status,413);assert.equal(calls,0);
});
test('authenticated endpoint reserves durable allowance before Groq and hides all keys/errors',async()=>{
 const seen=[];const fetcher=async(url,options)=>{seen.push(url);if(url.includes('/rpc/')){assert.equal(options.headers.Authorization,'Bearer valid.jwt.here');return Response.json(true);}assert.equal(options.headers.Authorization,'Bearer server-key');return modelResponse(proposal());};
 const response=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),{env,fetcher});assert.equal(response.status,200);assert.deepEqual((await response.json()).result,v2(proposal()));assert.match(seen[0],/reserve_voice_ai_usage$/);assert.equal(seen.length,2,'one database round trip before Groq');assert.match(response.headers.get('server-timing'),/^input;dur=\d+, quota;dur=\d+, groq;dur=\d+, total;dur=\d+$/);
 for(const failure of ['auth','quota','rate','model']){let provider=0;const failing=async url=>{if(url.includes('/rpc/'))return failure==='auth'?new Response('',{status:401}):failure==='quota'?new Response('denied',{status:400}):Response.json(true);provider++;return failure==='rate'?new Response('server-key should never leak',{status:429}):Response.json({choices:[{finish_reason:'length',message:{content:'server-key'}}]});};const r=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),{env,fetcher:failing});assert.equal(r.status,failure==='auth'?401:failure==='quota'||failure==='rate'?429:422);assert.ok(!(await r.text()).includes('server-key'));assert.equal(provider,['auth','quota'].includes(failure)?0:1);}
});
test('browser client never sends a secret key, handles disabled config and forwards only a guest bearer',async()=>{
 const calls=[];const client=createInterpreter({getToken:async()=>'guest-token',fetcher:async(url,options={})=>{calls.push([url,options]);return Response.json(options.method==='POST'?{result:proposal()}:{enabled:true});}});await client.interpret(input());await client.interpret(input());assert.equal(calls.filter(([,o])=>!o.method).length,1);assert.equal(calls[1][1].headers.Authorization,'Bearer guest-token');assert.ok(!JSON.stringify(calls).includes('server-key'));
 const disabled=createInterpreter({fetcher:async()=>Response.json({enabled:false})});assert.deepEqual(await disabled.interpret(input()),{disabled:true});
});
test('async model results cannot replace a cancelled, edited or newer draft; failures fall back once',async()=>{
 for(const change of ['cancel','edit','close','new-flow']){const f=fixture();let current=f,resolve,actions=0,fallbacks=0;const runner=createAIRunner({client:{interpret:()=>new Promise(r=>resolve=r)},currentFlow:()=>current,onBusy(){},onNotice(){},onAction(){actions++;}});const task=runner.run(f,text,f.ticket(),{fallback:()=>fallbacks++});if(change==='cancel')runner.cancel();if(change==='edit'){f.wordsChanged=true;f.invalidate();}if(change==='close')f.close();if(change==='new-flow')current=fixture();resolve({result:proposal()});await task;assert.equal(actions,0);assert.equal(fallbacks,0);assert.equal(f.operation,null);}
 const f=fixture();let fallbacks=0;const runner=createAIRunner({client:{interpret:async()=>{throw Error('quota');}},currentFlow:()=>f,onBusy(){},onNotice(){},onAction(){}});await runner.run(f,text,f.ticket(),{fallback:()=>fallbacks++});assert.equal(fallbacks,1);assert.equal(runner.busy,false);
});

test('explicit source roles and subsets cannot be overwritten by model defaults or missing fields',()=>{
 const f=fixture(),p=proposal();p.expense.participantTexts=['everyone'];p.expense.amountText=null;p.expense.description=null;
 const words=text.replace('between everyone','between Priyansh and Shivam');f.receiveInterpretation(p,words,f.ticket());assert.equal(f.phase,'preview');assert.equal(f.draft.amount,90000);assert.equal(f.draft.description,'dinner');assert.equal(f.draft.participants.length,2);
 const g=fixture(),wrong=proposal();wrong.expense.payerText='Shivam';assert.throws(()=>g.receiveInterpretation(wrong,text,g.ticket()));assert.equal(g.operation,null);
 const h=fixture();assert.throws(()=>h.receiveInterpretation({...proposal(),expense:null},text,h.ticket()));assert.equal(h.operation,null);
});

test('manual AI preview edits remain authoritative after renaming the new group',()=>{
 const f=fixture();f.receiveInterpretation(proposal(),text,f.ticket());const edit=f.editPreview();f.manual({...edit,amount:1001,description:'Updated dinner',paidById:f.group.members[2].id,date:'2026-11-28'});f.updateAction('Test revised',f.operation.memberNames);assert.equal(f.phase,'preview',f.detail);assert.equal(f.draft.amount,1001);assert.equal(f.draft.description,'Updated dinner');assert.equal(f.draft.date,'2026-11-28');assert.equal(f.group.members.find(m=>m.id===f.draft.paidById).name,'Shivam');
});

test('repeated events reserve one request, and cancellation exits even if auth/config never resolves',async()=>{
 const f=fixture();let calls=0;const runner=createAIRunner({client:{interpret:async()=>{calls++;return new Promise(()=>{});}},currentFlow:()=>f,onBusy(){},onNotice(){},onAction(){}});const ticket=f.ticket();const pending=runner.run(f,text,ticket,{fallback(){assert.fail('cancelled request must not fall back');}});await runner.run(f,text,ticket,{fallback(){}});assert.equal(calls,1);runner.cancel();await pending;assert.equal(runner.busy,false);
});
test('AI context excludes historical records and unrelated groups and member names',()=>{
 const f=fixture();let c=interpretationContext(f,'Create a new group Party with Asha and Kabir');assert.deepEqual(c.groups,[]);assert.equal(c.contextGroup,null);f.contextGroup=true;c=interpretationContext(f,'I paid 900 for dinner');assert.equal(c.groups.length,1);assert.equal(c.contextGroup.id,'flat');assert.ok(!JSON.stringify(c).includes('sample-'));assert.ok(!JSON.stringify(c).includes('Goa weekend'));
});

test('the stored You identifier supplies only Guest member display context',()=>{
 const f=fixture();f.contextGroup=true;f.selectIdentity('you',true);const context=interpretationContext(f,'I paid 900 for dinner');assert.equal(context.contextGroup.speaker,'Guest member');assert.ok(context.contextGroup.members.some(m=>m.name==='Guest member'));assert.equal(validateRequest({...context,transcript:'I paid 900 for dinner'}).contextGroup.speaker,'Guest member');
});

test('fallback notices distinguish limits, expired sessions and unverifiable interpretations without exposing raw errors',async()=>{
 for(const [error,expected] of [[{status:429},/limit reached/],[{status:401},/connection expired/],[{status:503},/not configured/],[{status:502},/service is unavailable/],[{status:422},/could not verify/],[{status:422,validationCode:'V19'},/^AI doesn’t read this kind of split\. Using rule-based entry; your words are kept\.$/],[{code:'AI_TIMEOUT'},/took too long/],[{status:504},/took too long/]]){
  const f=fixture();let notice='',fallbacks=0;const runner=createAIRunner({client:{interpret:async()=>{throw Object.assign(Error('private provider details'),error);}},currentFlow:()=>f,onBusy(){},onAction(){},onNotice:message=>notice=message});await runner.run(f,text,f.ticket(),{fallback:()=>fallbacks++});assert.match(notice,expected);assert.ok(!notice.includes('private'));assert.equal(fallbacks,1);assert.equal(f.ledger.groups.length,3);
 }
 const client=createInterpreter({getToken:async()=>null,fetcher:async(_url,options)=>options?.method==='POST'?Response.json({error:'quota'},{status:429}):Response.json({enabled:true})});await assert.rejects(client.interpret(input()),error=>error.status===429);
});


test('server timeouts report timeout status without raw provider details',async()=>{
 const fetcher=async url=>{if(url.endsWith('/user'))return Response.json({id:'guest'});if(url.includes('/rpc/'))return Response.json(true);throw Object.assign(Error('private timeout detail'),{name:'TimeoutError'});};
 const r=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),{env,fetcher});assert.equal(r.status,504);assert.match((await r.json()).error,/took too long/);
});

test('request diagnostics identify status and validation stage without recording input, identities, tokens or provider data',async()=>{
 const logs=[];let invalid=true;const fetcher=async url=>{if(url.endsWith('/user'))return Response.json({id:'private-guest'});if(url.includes('/rpc/'))return Response.json(true);const p=proposal();if(invalid)p.expense.amountText='901';return modelResponse(p);};
 const options={env,fetcher,logger:entry=>logs.push(entry)};const rejected=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),options);assert.equal(rejected.status,422);assert.match((await rejected.json()).error,/V18/);assert.equal(logs[0].stage,'validation');assert.equal(logs[0].code,'V18');assert.equal(logs[0].status,422);assert.equal(logs[0].requestId,rejected.headers.get('X-Voice-Request-ID'));assert.deepEqual(Object.keys(logs[0]).sort(),['code','elapsedMs','event','requestId','stage','status']);
 invalid=false;const ok=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),options);assert.equal(ok.status,200);assert.equal(logs[1].stage,'complete');assert.notEqual(logs[0].requestId,logs[1].requestId);
 for(const privateValue of [text,'private-guest','valid.jwt.here','server-key','Priyansh','dinner'])assert.ok(!JSON.stringify(logs).includes(privateValue),privateValue);
 const brokenLogging=await handleInterpretation(request(input(),{Authorization:'Bearer valid.jwt.here'}),{env,fetcher,logger(){throw Error('log unavailable');}});assert.equal(brokenLogging.status,200);
});
test('the field-level validation reason survives HTTP without exposing arbitrary provider messages',async()=>{
 const client=createInterpreter({fetcher:async(_url,options)=>options?.method==='POST'?Response.json({error:'AI fields could not be verified (V17-item2-payer). private details'},{status:422,headers:{'X-Voice-Request-ID':'support-id'}}):Response.json({enabled:true})});
 let captured;try{await client.interpret(input());}catch(error){captured=error;}assert.equal(captured.validationCode,'V17-item2-payer');assert.equal(captured.requestId,'support-id');
 const f=fixture();let notice='';const runner=createAIRunner({client:{interpret:async()=>{throw captured;}},currentFlow:()=>f,onBusy(){},onAction(){},onNotice:value=>notice=value});await runner.run(f,text,f.ticket(),{fallback(){}});assert.match(notice,/Expense 2:.*payer/);assert.ok(!notice.includes('private details'));assert.ok(!notice.includes('V17'));
});
test('closing an unsaved first preview does not prevent a fresh second entry from calling AI',async()=>{
 const actors=new Map(),make=()=>{const state=seedState();return new WorkspaceFlow({state,groups:state.groups,groupId:'flat',requestId:crypto.randomUUID(),actors});};let current=make(),calls=0,actions=0,fallbacks=0;const runner=createAIRunner({client:{interpret:async()=>{calls++;return {result:proposal()};}},currentFlow:()=>current,onBusy(){},onNotice(){},onAction(){actions++;}});
 const first=current;await runner.run(first,text,first.ticket(),{uncertain:true,fallback:()=>fallbacks++});assert.equal(first.phase,'preview');runner.cancel();first.close();current=make();await runner.run(current,text,current.ticket(),{uncertain:true,fallback:()=>fallbacks++});assert.equal(current.phase,'preview');assert.equal(calls,2);assert.equal(actions,2);assert.equal(fallbacks,0);assert.equal(current.ledger.groups.length,3);assert.equal(first.ledger.groups.length,3);
});

test('one-item expense lists and identical redundant legacy fields normalize to the single-expense review',()=>{
 const p=proposal(),sourceText='Priyansh covered rupees 900 for dinner; spread equal between everyone.';
 const canonical={kind:p.kind,groupName:p.groupName,memberNames:p.memberNames,speakerText:null,expenses:[{sourceText,...p.expense}]};
 const result=validateInterpretation(canonical,text);assert.deepEqual(result.expense,v2(p).expense);assert.deepEqual(result.expenses,[]);
 const legacy=validateInterpretation({...canonical,expense:p.expense},text);assert.deepEqual(legacy,result);
 const f=fixture();f.receiveInterpretation(canonical,text,f.ticket(),true);assert.equal(f.phase,'preview');assert.equal(f.draft.amount,90000);assert.equal(f.group.members.length,3);assert.equal(f.ledger.groups.length,3);assert.equal(f.confirmPreview(text).save,true);
});

test('provider schema has one expense representation and normalizes empty lists without inventing expenses',()=>{
 assert.ok(!Object.hasOwn(interpretationSchema.properties,'expense'));assert.ok(!interpretationSchema.required.includes('expense'));assert.ok(interpretationSchema.required.includes('expenses'));
 const words='Create Test with Priyansh, Piyush and Shivam';const result=validateInterpretation({kind:'create_group',groupName:'Test',memberNames:['Priyansh','Piyush','Shivam'],speakerText:null,expenses:[]},words);assert.equal(result.expense,null);assert.deepEqual(result.expenses,[]);const f=fixture();f.receiveInterpretation(result,words,f.ticket());assert.equal(f.phase,'preview');assert.equal(f.mode,'group');assert.equal(f.ledger.groups.length,3);
 const p=proposal();assert.throws(()=>validateInterpretation({...p,expenses:[{sourceText:'invented source',...p.expense}]},text));assert.throws(()=>validateInterpretation({...p,expense:{...p.expense,amountText:'901'},expenses:[{sourceText:'Priyansh covered rupees 900 for dinner; spread equal between everyone.',...p.expense}]},text));
});

test('split-share reason codes (V20 to V22) keep their support code in the client',async()=>{
 for(const code of ['V20','V21','V22-item2']){
  const client=createInterpreter({fetcher:async(_url,options)=>options?.method==='POST'?Response.json({error:`AI fields could not be verified (${code}).`},{status:422}):Response.json({enabled:true})});
  await assert.rejects(client.interpret({transcript:'x'}),error=>error.validationCode===code);
 }
});
test('pressing to speak wakes the AI function at most once a minute, and only when AI is on',async()=>{
 const settle=()=>new Promise(resolve=>setTimeout(resolve,0));
 for(const on of [true,false]){
  const calls=[];const client=createInterpreter({fetcher:async(url,options)=>{calls.push([url,options?.method??'GET']);return Response.json({enabled:on});}});
  client.warm(0);await settle();assert.deepEqual(calls,[['/api/interpret','GET']],'the first check is the wake-up');
  client.warm(30_000);await settle();assert.equal(calls.length,1);
  client.warm(61_000);await settle();assert.equal(calls.length,on?2:1);
 }
 const broken=createInterpreter({fetcher:async()=>{throw Error('offline');}});
 broken.warm(0);await settle();assert.equal(await broken.enabled(),false);
});

test('Business is sent best-effort and Personal strict; a Groq refusal logs only its status and short code',async()=>{
 const sent=[],logs=[],headers={Authorization:'Bearer valid.jwt.here'};
 const fetcher=async(url,options)=>{if(url.includes('/rpc/'))return Response.json(true);sent.push(JSON.parse(options.body));return Response.json({error:{message:'Ramesh owes 1000 (private words)',type:'invalid_request_error',code:'json_validate_failed'}},{status:400});};
 const options={env,fetcher,logger:entry=>logs.push(entry)};
 const personal=await handleInterpretation(request(input(),headers),options);
 const khata=await handleInterpretation(request({...khataContext(),transcript:'ABC Distributors ko 10000 bhejo'},headers),options);
 assert.equal(personal.status,502);assert.equal(khata.status,502);
 assert.equal(sent[0].response_format.json_schema.strict,true);assert.equal(sent[1].response_format.json_schema.strict,false);
 for(const log of logs){assert.equal(log.provider,'400:json_validate_failed');assert.equal(log.stage,'groq');assert.ok(!JSON.stringify(log).includes('Ramesh'));}
 assert.ok(!JSON.stringify(await khata.json()).includes('json_validate_failed'));
});

test('temporary availability errors retry on the next interpretation and share in-flight probes',async()=>{
  for(const broken of [()=>Promise.reject(new TypeError('offline')),()=>new Response('',{status:504}),()=>Response.json({})]){
    let gets=0,posts=0;
    const client=createInterpreter({fetcher:async(_url,options)=>{
      if(options.method==='POST'){posts++;return Response.json({result:'fixture'});}
      return ++gets===1?broken():Response.json({enabled:true});
    }});
    assert.deepEqual(await Promise.all([client.availability(),client.availability()]),[null,null]);
    assert.equal(gets,1);assert.equal(posts,0);
    assert.deepEqual(await client.interpret({}),{result:'fixture'});assert.equal(gets,2);assert.equal(posts,1);
  }
});
