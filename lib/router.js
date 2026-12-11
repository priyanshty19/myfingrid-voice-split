import { handlePersonalGroups } from './personal-groups-endpoint.js';
import { handleInterpretation } from './interpret-endpoint.js';
import { handleWebhook } from './webhooks.js';
import { handleDemo } from './demo.js';
import { handleProfile } from './profile-endpoint.js';
import { handleUpi } from './upi-endpoint.js';
import { handleTranscription } from './transcribe-endpoint.js';
import { handleReceipt } from './receipt-endpoint.js';
import { handleKhata } from './khata-endpoint.js';

// One route table for server.mjs (local and Docker) and the Vercel function files, so both serve the same handlers.
export const ROUTES = {
  '/api/personal-groups': handlePersonalGroups,
  '/api/interpret': handleInterpretation,
  '/api/webhooks/mock': handleWebhook,
  '/api/demo': handleDemo,
  '/api/profile': handleProfile,
  '/api/upi': handleUpi,
  '/api/receipt': handleReceipt,
  '/api/transcribe': handleTranscription,
  '/api/khata': handleKhata,
};
export const routeFor = pathname => Object.hasOwn(ROUTES, pathname) ? ROUTES[pathname] : null;
