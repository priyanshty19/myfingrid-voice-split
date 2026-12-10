import { handleTranscription } from '../lib/transcribe-endpoint.js';
export const GET = request => handleTranscription(request);
export const POST = request => handleTranscription(request);
