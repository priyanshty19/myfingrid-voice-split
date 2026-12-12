import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createVoiceSpeech } from '../public/voice-speech.js';
const settle = async () => { for(let i=0;i<15;i++)await new Promise(resolve=>setImmediate(resolve)); };
function fixture({type='audio/webm;codecs=opus',enabled=true,permission,post,check,consent=()=>true}={}){
  const states=[],texts=[],errors=[],calls=[],recorders=[],timers=new Map();let id=0,stopped=0,streams=0;
  const track={stop(){stopped++;},onended:null};const stream={getTracks:()=>[track]};
  class Recorder{
    static isTypeSupported(value){return value===type;}
    constructor(source,options){assert.equal(source,stream);this.options=options;this.state='inactive';recorders.push(this);}
    start(){this.state='recording';}
    stop(){this.state='inactive';this.ondataavailable?.({data:new Blob(['fictional audio'])});this.onstop?.();}
  }
  const host={MediaRecorder:Recorder,navigator:{mediaDevices:{getUserMedia:async()=>{streams++;return permission?permission():stream;}}},btoa:value=>Buffer.from(value,'binary').toString('base64'),setTimeout(fn,ms){timers.set(++id,{fn,ms});return id;},clearTimeout(key){timers.delete(key);}};
  const voice=createVoiceSpeech(host,{onText:(...args)=>texts.push(args),onState:state=>states.push(state),onError:error=>errors.push(error)},{consent,getToken:async()=> 'guest.token',fetcher:async(url,options={})=>{calls.push({url,options});return options.method==='POST'?post?post(options):Response.json({text:'Piyush paid 500 for repair split between Piyush and Shivam'}):check?check():Response.json({enabled});}});
  return {voice,states,texts,errors,calls,recorders,timers,track,stream,get stopped(){return stopped;},get streams(){return streams;}};
}
for(const type of ['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'])test('record once, stop microphone, transcribe and pass uncertain words to review: '+type,async()=>{
  const f=fixture({type});await f.voice.start('hi',{generation:7},{hold:true});assert.equal(f.states.at(-1),'listening');assert.equal(f.calls.filter(c=>c.options.method==='POST').length,0);assert.equal(f.texts.length,0);
  f.voice.finish();f.recorders[0].onstop?.();f.voice.finish();await settle();
  const sent=f.calls.find(c=>c.options.method==='POST');assert.equal(sent.options.headers.Authorization,'Bearer guest.token');assert.equal(JSON.parse(sent.options.body).type,type.split(';')[0]);assert.equal(f.stopped,1);
  assert.equal(f.calls.filter(c=>c.options.method==='POST').length,1);assert.equal(f.texts.length,1);assert.equal(f.texts[0][1],null,'never asserts confident words or confirms an expense');assert.deepEqual(f.texts[0][2],{generation:7});assert.equal(f.errors.length,0);assert.equal(f.timers.size,0);
});
test('cancellation during permission, transcription and restart ignores stale audio and responses',async()=>{
  let grant;const f=fixture({permission:()=>new Promise(resolve=>{grant=resolve;})});const start=f.voice.start();await settle();f.voice.stop();grant(f.stream);await start;assert.equal(f.stopped,1);assert.equal(f.recorders.length,0);
  let resolve;const g=fixture({post:()=>new Promise(done=>{resolve=done;})});await g.voice.start();g.voice.finish();await settle();const signal=g.calls.at(-1).options.signal;g.voice.stop();assert.equal(signal.aborted,true);resolve(Response.json({text:'confirm expense'}));await settle();assert.equal(g.texts.length,0);assert.equal(g.errors.length,0);
  await g.voice.start();assert.equal(g.recorders.length,2);g.voice.stop();assert.equal(g.timers.size,0);
});
test('permission denial, declined disclosure, recorder error and provider failure stay editable without words',async()=>{
  const denied=fixture({permission:()=>{throw new DOMException('denied','NotAllowedError');}});await denied.voice.start();assert.match(denied.errors[0],/permission was denied/);assert.equal(denied.calls.length,1);
  const decline=fixture({consent:()=>false});await decline.voice.start();assert.equal(decline.streams,0);assert.match(decline.errors[0],/cancelled/);
  const f=fixture();await f.voice.start();f.recorders[0].onerror();assert.equal(f.stopped,1);assert.equal(f.texts.length,0);
  const g=fixture({post:()=>Response.json({error:'Allowance reached. Type instead.'},{status:429})});await g.voice.start();g.voice.finish();await settle();assert.match(g.errors[0],/Allowance/);assert.equal(g.texts.length,0);
});
test('90 second limit finalizes into uncertain review, while device interruption discards capture',async()=>{
  const f=fixture();await f.voice.start('en',null,{hold:true});[...f.timers.values()].find(t=>t.ms===90000).fn();await settle();assert.match(f.texts[0][3].notice,/time limit/);
  const g=fixture();await g.voice.start();g.track.onended();assert.match(g.errors[0],/access ended/);assert.equal(g.texts.length,0);assert.equal(g.calls.length,1);
});
test('early second tap cancels capability check and pending permission instead of starting late',async()=>{
  const f=fixture();const first=f.voice.start();f.voice.finish();await first;assert.equal(f.streams,0);
  let grant;const g=fixture({permission:()=>new Promise(resolve=>{grant=resolve;})});const pending=g.voice.start();await settle();g.voice.finish();grant(g.stream);await pending;assert.equal(g.recorders.length,0);assert.equal(g.stopped,1);
});
test('without a key existing browser recognition is used; no recording is uploaded',async()=>{
  const f=fixture({enabled:false});await f.voice.start();assert.equal(f.streams,0);assert.match(f.errors[0],/unavailable/);assert.equal(f.calls.length,1);
});

test('startup, finalization and upload deadlines release tracks and never emit a late result',async()=>{
  let grant;const f=fixture({permission:()=>new Promise(resolve=>{grant=resolve;})});const start=f.voice.start();await settle();[...f.timers.values()].find(t=>t.ms===15000).fn();grant(f.stream);await start;assert.equal(f.stopped,1);assert.equal(f.recorders.length,0);
  const g=fixture();await g.voice.start();g.recorders[0].stop=function(){this.state='inactive';};g.voice.finish();[...g.timers.values()].find(t=>t.ms===5000).fn();assert.equal(g.texts.length,0);assert.match(g.errors[0],/could not finish/);assert.equal(g.stopped,1);
  let resolve;const h=fixture({post:()=>new Promise(done=>{resolve=done;})});await h.voice.start();h.voice.finish();await settle();[...h.timers.values()].find(t=>t.ms===40000).fn();resolve(Response.json({text:'confirm expense'}));await settle();assert.equal(h.texts.length,0);assert.match(h.errors[0],/timed out/);
});
test('oversize audio and unsupported recording formats fail without an upload',async()=>{
  const f=fixture();await f.voice.start();f.recorders[0].ondataavailable({data:new Blob([new Uint8Array(2_000_001)])});assert.match(f.errors[0],/too large/);assert.equal(f.calls.length,1);assert.equal(f.stopped,1);
  const g=fixture({type:'unsupported'});await g.voice.start();assert.match(g.errors[0],/supported audio format/);assert.equal(g.stopped,1);assert.equal(g.calls.length,1);
});

test('a failed discovery can recover on a later explicit recording without resending audio',async()=>{
  let probes=0;
  const f=fixture({check:()=>++probes===1?Response.json({}, {status:503}):Response.json({enabled:true})});
  await f.voice.start();assert.equal(f.recorders.length,0);
  await f.voice.start();assert.equal(f.recorders.length,1);
  assert.equal(f.calls.filter(c=>c.options.method==='POST').length,0);
  f.voice.finish();await settle();assert.equal(f.texts.length,1);
});
