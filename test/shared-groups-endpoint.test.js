import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {handlePersonalGroups} from '../lib/personal-groups-endpoint.js';
import {routeFor} from '../lib/router.js';
const pair=generateKeyPairSync('rsa',{modulusLength:2048}),NOW=Date.UTC(2026,11,12),HOST='fictional.clerk.accounts.dev',ORIGIN='https://voicesplit.example';
const env={CLERK_PUBLISHABLE_KEY:`pk_test_${Buffer.from(HOST+'$').toString('base64')}`,CLERK_SECRET_KEY:'fictional-test-only'};
const jwk={...pair.publicKey.export({format:'jwk'}),kid:'fixture'};
const jwt=(claims={})=>{const parts=[{alg:'RS256',kid:'fixture',typ:'JWT'},{sub:'user_FictionalShared',sid:'sess_Fictional',iss:'https://'+HOST,azp:ORIGIN,exp:NOW/1000+60,nbf:NOW/1000-5,...claims}].map(v=>Buffer.from(JSON.stringify(v)).toString('base64url'));return parts.join('.')+'.'+sign('RSA-SHA256',Buffer.from(parts.join('.')),pair.privateKey).toString('base64url');};
const request=(body=null,overrides={})=>new Request(ORIGIN+'/api/personal-groups',{method:body?'POST':'GET',headers:{Authorization:'Bearer '+jwt(),Origin:ORIGIN,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),...overrides});
const options=database=>({env,now:NOW,fetcher:async()=>Response.json({keys:[jwk]}),database,logger:()=>{}});
const R='11111111-1111-4111-8111-111111111111',P='22222222-2222-4222-8222-222222222222';
test('shared endpoint verifies Clerk and supplies its actor, never a browser persona',async()=>{
  const calls=[],logs=[],db={personalGroups:async(...args)=>{calls.push(args);return {groups:[],invitations:[]};}};
  const response=await handlePersonalGroups(request(),{...options(db),logger:r=>logs.push(r)});
  assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(calls,[['user_FictionalShared',{action:'list'}]]);
  assert.deepEqual(Object.keys(logs[0]).sort(),['elapsedMs','event','requestId','stage','status']);assert.ok(!JSON.stringify(logs).includes('user_Fictional'));
  assert.equal(routeFor('/api/personal-groups'),handlePersonalGroups);
  const bad=await handlePersonalGroups(request({action:'lookup',handle:'kabir',actorId:P}),options(db));assert.equal(bad.status,400);assert.equal(calls.length,1);
});
test('create and invitations pass strict reviewed handles and stable request IDs to transactional storage',async()=>{
  const calls=[],db={personalGroups:async(user,command)=>{calls.push({user,command});return {groupId:P};}};
  const response=await handlePersonalGroups(request({action:'create',name:'Goa',invitees:[{id:P,handle:'@KABIR'}],requestId:R}),options(db));
  assert.equal(response.status,200);assert.equal(calls[0].command.invitees[0].handle,'kabir');assert.equal(calls[0].command.requestId,R);
});
test('cross-origin, missing/forged credentials, malformed requests and missing setup never reach storage',async()=>{
  let calls=0;const db={personalGroups:()=>{calls++;}};
  for(const [req,status] of [
    [request(null,{headers:{Origin:'https://evil.example'}}),403],
    [request(null,{headers:{}}),401],
    [request(null,{headers:{Authorization:'Bearer fake'}}),401],
    [request(null,{method:'DELETE'}),405],
    [request({action:'lookup',handle:'x'}),400],
    [request({action:'lookup',handle:'kabir'},{headers:{Authorization:'Bearer '+jwt(),Origin:ORIGIN,'Content-Type':'text/plain'}}),415],
  ])assert.equal((await handlePersonalGroups(req,options(db))).status,status);
  assert.equal(calls,0);
  assert.equal((await handlePersonalGroups(request(),options(null))).status,503);
});
test('known storage failures are safe, actionable and do not expose SQL or private details',async()=>{
  for(const [code,status] of [['42501',403],['40001',409],['23505',409],['54000',429],['PGRST202',503],['P0002',404]]){
    const db={personalGroups:async()=>{throw Object.assign(Error('private SQL and names'),{code,status:502});}};
    const response=await handlePersonalGroups(request(),options(db));assert.equal(response.status,status);assert.ok(!(await response.text()).includes('private SQL'));
  }
});
test('an eligible QR lookup returns only recipient payment details and excludes them from diagnostics',async()=>{
  const {sealUpi}=await import('../lib/upi-crypto.js'),key=Buffer.alloc(32,7);
  const recipient={id:P,handle:'fictional',...sealUpi('fictional@demo',P,key)};
  const action={action:'recipientQr',groupId:R,version:1,toId:P,amount:5000},logs=[];
  const db={personalGroups:async()=>({recipient})};
  const opts={...options(db),env:{...env,UPI_ENCRYPTION_KEY:key.toString('base64')},logger:event=>logs.push(event)};
  const response=await handlePersonalGroups(request(action),opts);
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.deepEqual(await response.json(),{recipient:{handle:'fictional',upiId:'fictional@demo'}});
  assert.ok(!JSON.stringify(logs).includes('fictional@demo'));
  recipient.id=R;
  assert.deepEqual(await (await handlePersonalGroups(request(action),opts)).json(),{recipient:null});
  assert.equal((await handlePersonalGroups(request({...action,amount:-1}),opts)).status,400);
});
