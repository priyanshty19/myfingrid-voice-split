import {transcriptProblem} from '../public/command-text.js';
import {transcriptionPrompt} from '../public/speech-vocabulary.js';
import {serverVoiceEvent} from './voice-events-endpoint.js';
import { crossOrigin, defaultLogger, diagnostics, failure, readText } from './http.js';
import { reserve } from './interpret-endpoint.js';
import { receiptEnabled } from './receipt-endpoint.js';

export const SPEECH_MODEL = 'whisper-large-v3';
export const MAX_AUDIO_BYTES = 2_000_000;
const types = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' };
function audioFile(body) {
  if (!body || !['audio,type','audio,terms,type'].includes(Object.keys(body).sort().join()) || !types[body.type] || typeof body.audio !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(body.audio)) throw failure('Send one microphone recording.', 400);
  const bytes = Buffer.from(body.audio, 'base64');
  if (bytes.length < 16 || bytes.length > MAX_AUDIO_BYTES || bytes.toString('base64') !== body.audio) throw failure('Recording is empty or too large. Try a shorter recording.', 400);
  const valid = body.type === 'audio/webm' ? bytes.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) : body.type === 'audio/ogg' ? bytes.toString('ascii', 0, 4) === 'OggS' : bytes.toString('ascii', 4, 8) === 'ftyp';
  if (!valid) throw failure('Unsupported recording format. Type instead.', 400);
  return new Blob([bytes], { type: body.type });
}
export async function handleTranscription(request, { env = process.env, fetcher = fetch, logger = defaultLogger } = {}) {
  const { state, reply } = diagnostics('voice_transcription', logger);
  if (request.method === 'GET') return reply({ enabled: receiptEnabled(env) });
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'GET, POST', 'Cache-Control': 'no-store' } });
  if (!receiptEnabled(env)) return reply({ error: 'Groq voice transcription is not configured. Type instead.' }, 503);
  if (crossOrigin(request)) return reply({ error: 'Same-origin requests only.' }, 403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '')) return reply({ error: 'Send a recording as JSON.' }, 415);
  try {
    let body;
    try { body = JSON.parse(await readText(request, Math.ceil(MAX_AUDIO_BYTES / 3) * 4 + 8000)); } catch (error) { throw error.status ? error : failure('Send one microphone recording.', 400); }
    const file = audioFile(body);let prompt;try{prompt=transcriptionPrompt(body.terms);}catch{throw failure('Invalid speech spelling context.',400);}
    state.stage = 'guest_quota';
    await reserve(request, env, fetcher);
    const form = new FormData();
    form.set('file', file, 'recording.' + types[body.type]);
    form.set('model', SPEECH_MODEL);
    form.set('response_format', 'verbose_json');
    form.set('temperature', '0');if(prompt)form.set('prompt',prompt);
    // No forced language and no translation: English, Hindi and code-switching share the same transcription path.
    state.stage = 'groq';
    const response = await fetcher('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + env.GROQ_API_KEY }, body: form, signal: AbortSignal.any([request.signal, AbortSignal.timeout(25000)]) });
    if (!response.ok) throw failure(response.status === 429 ? 'Groq voice allowance reached. Retry later or type instead.' : 'Voice transcription is unavailable. Retry or type instead.', response.status === 429 ? 429 : 502);
    const result = await response.json(), text = result.text?.trim();
    if (typeof text !== 'string' || !text || result.segments?.length && result.segments.every(s => s.no_speech_prob > 0.6)) throw failure('No clear speech was heard. Retry or type instead.', 422);
    if (text.length > 800) throw failure('This command is too long. Please record a shorter command (up to 800 characters).', 422);
    const problem=transcriptProblem(text);
    if(problem){
      await serverVoiceEvent(request,'transcription_rejected',{transcript:text.slice(0,800),details:{model:SPEECH_MODEL,status:422,kind:problem}},{env,fetcher});
      state.stage='quality';
      return reply({error:'The recording was not recognised clearly in English, Hindi or Hinglish. Retry the recording, speak again or type instead.',retryRecording:true},422);
    }
    await serverVoiceEvent(request,'transcription_complete',{transcript:text,details:{model:SPEECH_MODEL,status:200}},{env,fetcher});
    state.stage = 'complete';
    return reply({ text });
  } catch (error) {
    await serverVoiceEvent(request,'transcription_failed',{details:{kind:state.stage,status:error.status||502,message:error.name||'Error'}},{env,fetcher});
    if (['TimeoutError', 'AbortError'].includes(error.name)) return reply({ error: 'Transcription timed out or was cancelled. Retry or type instead.' }, 504);
    return reply({ error: error.status ? error.message : 'Voice transcription failed. Retry or type instead.' }, error.status || 502);
  }
}
