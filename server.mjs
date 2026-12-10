import { createServer } from 'node:http';
import {Readable} from 'node:stream';
import {routeFor} from './lib/router.js';
import {contentSecurityPolicy} from './lib/csp.js';
import {frontendApi} from './lib/clerk-auth.js';
import { readFile, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve, sep, extname } from 'node:path';

const root = fileURLToPath(new URL(process.env.SERVE_DIST === '1' ? './dist/' : './public/', import.meta.url));
// Development serves vendored libraries straight from node_modules; the build copies them into dist/vendor.
const vendored = new Map(Object.entries({
  '/vendor/qrcode.js': './node_modules/qrcode-generator/dist/qrcode.mjs',
  '/vendor/pdf.js': './node_modules/pdfjs-dist/legacy/build/pdf.min.mjs',
  '/vendor/pdf.worker.js': './node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs',
}).map(([path, file]) => [path, fileURLToPath(new URL(file, import.meta.url))]));
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const clerkHost = frontendApi(process.env.CLERK_PUBLISHABLE_KEY);
// A production Clerk instance (clerk.<domain>) is allowed here automatically; vercel.json needs it added by hand.
const policy = contentSecurityPolicy(clerkHost && !clerkHost.endsWith('.clerk.accounts.dev') ? clerkHost : null);
export const server = createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=(self)');
  res.setHeader('Content-Security-Policy', policy);
  const handler=routeFor(req.url?.split('?')[0]);
  if(handler){
    try{const request=new Request('http://'+req.headers.host+req.url,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});const response=await handler(request);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));}
    catch{res.writeHead(400,{'Content-Type':'application/json'});res.end('{"error":"Invalid request."}');}
    return;
  }
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end(); }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.split('/').some(part => part.startsWith('.'))) { res.writeHead(404); return res.end(); }
    if (vendored.has(pathname)) { try { const data = await readFile(vendored.get(pathname)); res.writeHead(200, { 'Content-Type': types['.js'], 'Cache-Control': 'no-cache' }); return res.end(req.method === 'HEAD' ? undefined : data); } catch {} }
    if (pathname === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end(req.method === 'HEAD' ? undefined : '{"ok":true}'); }
    if (pathname === '/auth-config.js' && clerkHost) {
      res.writeHead(200, { 'Content-Type': types['.js'], 'Cache-Control': 'no-store' });
      return res.end(req.method === 'HEAD' ? undefined : `export default ${JSON.stringify({publishableKey:process.env.CLERK_PUBLISHABLE_KEY})};\n`);
    }
    const path = resolve(root, '.' + (pathname.endsWith('/') ? `${pathname}index.html` : pathname));
    if (!path.startsWith(root.endsWith(sep) ? root : root + sep) || !types[extname(path)]) { res.writeHead(404); return res.end(req.method === 'HEAD' ? undefined : 'Not found'); }
    const canonical = await realpath(path);
    if (!canonical.startsWith(root.endsWith(sep) ? root : root + sep)) { res.writeHead(404); return res.end(); }
    const data = await readFile(canonical);
    res.writeHead(200, { 'Content-Type': types[extname(path)], 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404); res.end(req.method === 'HEAD' ? undefined : 'Not found'); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(Number(process.env.PORT || 8080), '0.0.0.0', () => console.log(`Voice Split: http://localhost:${server.address().port}`));
}
