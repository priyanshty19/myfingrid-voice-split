// The Content-Security-Policy for server.mjs; vercel.json carries the same string (a test keeps them equal).
// Clerk sign-in (owner request, 9 December 2026) loads its headless browser script from the Clerk Frontend API and
// may show a Cloudflare Turnstile check on sign-up. Development instances live on *.clerk.accounts.dev; a production
// instance uses clerk.<your domain>, which must be added here and in vercel.json before it can sign anyone in.
// Clerk Protect needs scripts/frames and non-default HTTPS ports for Device Intelligence.
// No inline styles or scripts are allowed: Voice Split draws its own sign-in forms.
const SUPABASE = 'https://jedpanaruusromvzvuzv.supabase.co', CLERK = 'https://*.clerk.accounts.dev', TURNSTILE = 'https://challenges.cloudflare.com', PROTECT = 'https://*.protect.clerk.com';
export function contentSecurityPolicy(extraClerkHost = null) {
  const clerk = [...new Set([CLERK, 'https://clerk.voicesplit.myfingrid.com', ...(extraClerkHost ? [`https://${extraClerkHost}`] : [])])].join(' ');
  return [
    "default-src 'self'",
    `script-src 'self' ${clerk} ${TURNSTILE} ${PROTECT}`,
    "style-src 'self'",
    "img-src 'self' data:",
    `connect-src 'self' ${SUPABASE} wss://jedpanaruusromvzvuzv.supabase.co ${clerk} ${PROTECT}:*`,
    `frame-src ${TURNSTILE} ${PROTECT}`,
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}
