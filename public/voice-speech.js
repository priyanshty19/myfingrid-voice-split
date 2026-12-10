import { createSpeech } from './speech.js';
const MAX_BYTES = 2_000_000;
// One completed recording -> words -> existing editable review. This module has no persistence or confirmation API.
export function createVoiceSpeech(host, callbacks, { fetcher = (...args) => host.fetch(...args), getToken = async () => null, consent = () => host.confirm('Send this microphone recording to Groq for English, Hindi or Hinglish transcription? Processing may occur outside India. This app does not store the recording.') } = {}) {
  const fallback = createSpeech(host, callbacks);
  let configuration, generation = 0, active = null, allowed = false, selecting = false;
  const enabled = async () => { try { configuration ??= fetcher('/api/transcribe', { cache: 'no-store', signal: AbortSignal.timeout(5000) }).then(r => r.ok ? r.json() : { enabled: false }); return Boolean((await configuration).enabled); } catch { return false; } };
  void enabled();
  const tracksOff = turn => { if (!turn?.stream) return; const stream = turn.stream; turn.stream = null; stream.getTracks().forEach(track => { track.onended = null; track.stop(); }); };
  function stop() {
    generation++; selecting = false; fallback.stop();
    const turn = active; active = null;
    if (!turn) return;
    host.clearTimeout(turn.timer); host.clearTimeout(turn.finalTimer); host.clearTimeout(turn.deadline); turn.controller.abort();
    if (turn.recorder) { turn.recorder.ondataavailable = turn.recorder.onstop = turn.recorder.onerror = null; if (turn.recorder.state !== 'inactive') try { turn.recorder.stop(); } catch {} }
    tracksOff(turn); turn.chunks = []; callbacks.onState('idle');
  }
  function fail(turn, message) { if (active !== turn) return; stop(); callbacks.onError(message); }
  async function upload(turn) {
    if (active !== turn || turn.uploading) return;
    turn.uploading = true;
    tracksOff(turn); host.clearTimeout(turn.finalTimer);
    try {
      const blob = new Blob(turn.chunks, { type: turn.type }); turn.chunks = [];
      if (!blob.size) throw Error('No audio was recorded. Retry or type instead.');
      const bytes = new Uint8Array(await blob.arrayBuffer()); let binary = '';
      for (const byte of bytes) binary += String.fromCharCode(byte);
      const token = await getToken();
      if (active !== turn) return;
      const response = await fetcher('/api/transcribe', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ audio: host.btoa(binary), type: turn.type }), signal: turn.controller.signal });
      const body = await response.json();
      if (active !== turn) return;
      if (!response.ok) throw Error(body.error || 'Voice transcription failed. Retry or type instead.');
      if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 800) throw Error('No usable words returned. Retry or type instead.');
      const text = body.text; stop(); callbacks.onText(text, null, turn.context, turn.notice ? { notice: turn.notice } : undefined);
    } catch (error) { fail(turn, error.message || 'Voice transcription failed. Retry or type instead.'); }
  }
  function finish() {
    if (selecting) { stop(); callbacks.onError('Microphone was not ready. Wait for “Speak now” before speaking.'); return; }
    const turn = active;
    if (!turn) { fallback.finish(); return; }
    if (turn.finishing) return;
    if (!turn.recorder || turn.recorder.state !== 'recording') { fail(turn, 'Microphone was not ready. Tap again, wait for “Speak now”, then speak.'); return; }
    turn.finishing = true; host.clearTimeout(turn.timer); callbacks.onState('processing');
    turn.deadline = host.setTimeout(() => fail(turn, 'Voice input timed out. Retry or type instead.'), 40000);
    turn.finalTimer = host.setTimeout(() => fail(turn, 'The recording could not finish. Retry or type instead.'), 5000);
    turn.recorder.stop(); tracksOff(turn);
  }
  async function start(language = 'en', context = null, options = {}) {
    stop(); const ticket = generation; selecting = true; callbacks.onState('starting');
    if (!await enabled()) { if (ticket === generation) { selecting = false; fallback.start(language, context, options); } return; }
    if (ticket !== generation) return;
    selecting = false;
    if (!host.MediaRecorder || !host.navigator?.mediaDevices?.getUserMedia) { callbacks.onState('idle'); callbacks.onError('Audio recording is unavailable in this browser. Use HTTPS, type or use keyboard dictation.'); return; }
    if (!allowed) { if (!consent()) { callbacks.onState('idle'); callbacks.onError('Recording cancelled. You can type instead.'); return; } allowed = true; }
    const turn = { context, controller: new AbortController(), chunks: [], size: 0 }; active = turn;
    turn.timer = host.setTimeout(() => fail(turn, 'Microphone did not start. Check permission and retry, or type instead.'), 15000);
    try {
      const stream = await host.navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true }, video: false });
      if (active !== turn) { stream.getTracks().forEach(track => track.stop()); return; }
      turn.stream = stream;
      const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => host.MediaRecorder.isTypeSupported(type));
      if (!mimeType) throw Error('This browser cannot record a supported audio format. Type or use keyboard dictation.');
      const recorder = new host.MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 }); turn.recorder = recorder; turn.type = mimeType.split(';')[0];
      recorder.ondataavailable = event => { if (active !== turn || !event.data.size) return; turn.size += event.data.size; if (turn.size > MAX_BYTES) { fail(turn, 'Recording is too large. Try a shorter command.'); return; } turn.chunks.push(event.data); };
      recorder.onerror = () => fail(turn, 'Microphone recording failed. Retry or type instead.');
      recorder.onstop = () => { if (active !== turn) return; if (!turn.finishing) { fail(turn, 'Recording was interrupted. Retry or type instead.'); return; } void upload(turn); };
      stream.getTracks().forEach(track => { track.onended = () => fail(turn, 'Microphone access ended. Retry or type instead.'); });
      recorder.start(1000); host.clearTimeout(turn.timer); callbacks.onState('listening');
      turn.timer = host.setTimeout(() => { turn.notice = 'Recording reached the time limit. Check that your command is complete before saving.'; finish(); }, options.hold ? 90000 : 30000);
    } catch (error) { fail(turn, error.name === 'NotAllowedError' ? 'Microphone permission was denied. Allow access in browser settings or type instead.' : error.message || 'Microphone could not start. Retry or type instead.'); }
  }
  return { get supported() { return Boolean(fallback.supported || host.MediaRecorder && host.navigator?.mediaDevices?.getUserMedia); }, start, stop, finish, dispose: stop };
}
