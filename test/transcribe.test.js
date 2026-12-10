import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleTranscription, SPEECH_MODEL } from '../lib/transcribe-endpoint.js';
import { routeFor } from '../lib/router.js';
const env = { GROQ_API_KEY: 'fictional', VERCEL: '1', SUPABASE_URL: 'https://jedpanaruusromvzvuzv.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'fictional' };
const audio = Buffer.concat([Buffer.from([0x1a,0x45,0xdf,0xa3]),Buffer.alloc(20)]).toString('base64');
const payload = { audio, type: 'audio/webm' };
const request = (body = payload, headers = {}) => new Request('https://app.example/api/transcribe', { method: 'POST', headers: { Origin: 'https://app.example', 'Content-Type': 'application/json', Authorization: 'Bearer fictional.guest', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });
const run = (req, options = {}) => handleTranscription(req, { env, logger() {}, ...options });
for (const words of ['Priyansh paid 900 for dinner, split equally with Piyush and Shivam.', 'प्रियांश ने खाने के लिए ९०० रुपये दिए, सभी में बराबर बांटो।', 'Maine dedh sau rupaye chai ke liye diye, Piyush aur mere beech barabar baanto.']) {
  test('Whisper transcribes without forced language or translation: ' + words.slice(0,25), async () => {
    const calls = [], logs = [];
    const response = await run(request(), { logger: log => logs.push(log), fetcher: async (url, options) => { calls.push({url,options}); return url.includes('/rpc/') ? Response.json(true) : Response.json({ text: words, segments: [{no_speech_prob:0.01}] }); } });
    assert.equal(response.status, 200); assert.deepEqual(await response.json(), { text: words });
    assert.equal(calls.length, 2); assert.match(calls[0].url, /reserve_voice_ai_usage/);
    assert.equal(calls[1].url, 'https://api.groq.com/openai/v1/audio/transcriptions');
    const form = calls[1].options.body;
    assert.equal(form.get('model'), SPEECH_MODEL); assert.equal(SPEECH_MODEL, 'whisper-large-v3');
    assert.equal(form.get('language'), null); assert.equal(form.get('prompt'), null);
    assert.equal(form.get('file').name, 'recording.webm'); assert.equal(form.get('temperature'), '0');
    assert.ok(!JSON.stringify(logs).includes(words)); assert.ok(!JSON.stringify(logs).includes(audio));
  });
}
test('transcription rejects invalid formats, size, origin and unauthenticated requests before Groq', async () => {
  let calls = 0; const fetcher = async () => { calls++; return Response.json(true); };
  for (const [req, status] of [[request({...payload,type:'audio/wav'}),400], [request({...payload,audio:Buffer.alloc(30).toString('base64')}),400], [request({...payload,audio:'A'.repeat(2_700_000)}),413], [request('bad json'),400], [request(payload,{Origin:'https://evil.example'}),403], [request(payload,{'Content-Type':'text/plain'}),415], [request(payload,{Authorization:''}),401]]) assert.equal((await run(req,{fetcher})).status,status);
  assert.equal(calls,0);
  assert.equal((await run(request(),{env:{}})).status,503);
  assert.deepEqual(await (await run(new Request('https://app.example/api/transcribe'),{env:{}})).json(),{enabled:false});
  assert.equal((await run(new Request('https://app.example/api/transcribe',{method:'PUT'}))).status,405);
  assert.equal(routeFor('/api/transcribe'),handleTranscription);
});
test('quota, provider errors, silence, timeout and unusable words return safe errors',async()=>{
  const cases = [
    [()=>Response.json(false),422],
    [()=>new Response('private provider details',{status:429}),429],
    [()=>new Response('private provider details',{status:500}),502],
    [()=>Response.json({text:'',segments:[]}),422],
    [()=>Response.json({text:'Thank you',segments:[{no_speech_prob:0.99}]}),422],
    [()=>Response.json({text:'x'.repeat(801)}),422],
    [()=>{throw new DOMException('private provider details','TimeoutError');},504],
  ];
  for(const [provider,status] of cases){
    const response=await run(request(),{fetcher:async url=>url.includes('/rpc/')?Response.json(true):provider()});
    assert.equal(response.status,status);
    assert.ok(!(await response.text()).includes('private provider details'));
  }
  let groq=false;const response=await run(request(),{fetcher:async url=>{if(url.includes('/rpc/'))return Response.json(false);groq=true;}});assert.equal(response.status,429);assert.equal(groq,false);
});

test('Safari MP4 and Ogg containers reach Groq with matching extensions',async()=>{
  for(const [type,bytes,extension] of [['audio/mp4',Buffer.concat([Buffer.from([0,0,0,24]),Buffer.from('ftypisom'),Buffer.alloc(20)]),'m4a'],['audio/ogg',Buffer.concat([Buffer.from('OggS'),Buffer.alloc(20)]),'ogg']]){
    let file;const response=await run(request({type,audio:bytes.toString('base64')}),{fetcher:async(url,options)=>{if(url.includes('/rpc/'))return Response.json(true);file=options.body.get('file');return Response.json({text:'dinner 900'});}});assert.equal(response.status,200);assert.equal(file.name,'recording.'+extension);assert.equal(file.type,type);
  }
});
