import { mkdir, cp, rm, writeFile, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { frontendApi } from '../public/account.js';
const output = new URL('../dist/', import.meta.url);
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
await cp(new URL('../public/', import.meta.url), output, { recursive: true });
await build({entryPoints:[fileURLToPath(new URL('./vendor-supabase.mjs',import.meta.url))],outfile:fileURLToPath(new URL('vendor/supabase.js',output)),bundle:true,format:'esm',platform:'browser',minify:true,legalComments:'inline'});
await mkdir(new URL('vendor/licenses/',output),{recursive:true});
for(const name of ['@supabase/supabase-js','@supabase/auth-js','@supabase/functions-js','@supabase/postgrest-js','@supabase/realtime-js','@supabase/storage-js','@supabase/phoenix','iceberg-js','tslib']){
  for(const file of ['LICENSE','LICENSE.md','LICENSE.txt']){
    try{await cp(new URL('../node_modules/'+name+'/'+file,import.meta.url),new URL('vendor/licenses/'+name.replaceAll('/','-')+'.txt',output));break;}
    catch(error){if(error.code!=='ENOENT')throw error;}
  }
}
// QR codes for pay links: qrcode-generator (MIT, Kazuhiko Arase). Its licence header stays in the copied file.
const qr=new URL('../node_modules/qrcode-generator/dist/qrcode.mjs',import.meta.url);
await cp(qr,new URL('vendor/qrcode.js',output));
await writeFile(new URL('vendor/licenses/qrcode-generator.txt',output),(await readFile(qr,'utf8')).split('\n').slice(0,17).join('\n')+'\n');
// PDF bills: Mozilla pdf.js (Apache-2.0), its legacy build for older phone browsers, with its licence.
for(const [from,to] of [['legacy/build/pdf.min.mjs','pdf.js'],['legacy/build/pdf.worker.min.mjs','pdf.worker.js'],['LICENSE','licenses/pdfjs-dist.txt']])await cp(new URL('../node_modules/pdfjs-dist/'+from,import.meta.url),new URL('vendor/'+to,output));
const url=process.env.SUPABASE_URL, publishableKey=process.env.SUPABASE_PUBLISHABLE_KEY;
if(url || publishableKey){
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url || '') || !/^sb_publishable_[\w-]+$/.test(publishableKey || ''))throw Error('Use a Supabase project URL and public publishable key. Secret/service-role keys are forbidden.');
  await writeFile(new URL('cloud-config.js',output),`export default ${JSON.stringify({url,publishableKey})};\n`);
}
// Clerk sign-in (owner request, 9 December 2026): only the publishable key goes to the browser. A secret key here is
// refused; a missing key leaves sign-in off and the app device-only, and only the variable's name is reported.
const clerkKey=process.env.CLERK_PUBLISHABLE_KEY;
if(clerkKey){
  if(!/^pk_(?:test|live)_[A-Za-z0-9+/=_-]+$/.test(clerkKey))throw Error('CLERK_PUBLISHABLE_KEY must be a Clerk publishable key (pk_test_ or pk_live_). Secret keys are forbidden in the browser build.');
  await writeFile(new URL('auth-config.js',output),`export default ${JSON.stringify({publishableKey:clerkKey})};\n`);
  // Open the connection to Clerk while the app loads, so “Checking your sign-in…” ends sooner.
  const clerkHost=frontendApi(clerkKey),page=new URL('index.html',output),html=await readFile(page,'utf8');
  if(clerkHost)await writeFile(page,html.replace('</head>',`  <link rel="preconnect" href="https://${clerkHost}" crossorigin>\n</head>`));
}
// One small file instead of 90-odd modules fetched import by import. It is built from the copied app, after the two
// public config files above are written. Supabase, QR and pdf.js stay separate and still load only when needed.
const separateVendors={name:'separate-vendors',setup({onResolve}){onResolve({filter:/\/vendor\//},({path})=>({path:'./vendor/'+path.split('/').pop(),external:true}));}};
await build({entryPoints:[fileURLToPath(new URL('app.js',output))],outfile:fileURLToPath(new URL('app.js',output)),allowOverwrite:true,bundle:true,plugins:[separateVendors],format:'esm',platform:'browser',charset:'utf8',minify:true});
// Exercise the actual review UI on a phone without connecting a preview to live accounts.
if(process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='fix/hindi-group-expense-review'){
  const form=await readFile(new URL('./preview/hindi-form.html',import.meta.url),'utf8');
  const original=await readFile(new URL('index.html',output),'utf8');
  const page=original.replace('src="/app.js"','src="/hindi-review.js"')
    .replace('</head>','<meta name="robots" content="noindex"><link rel="stylesheet" href="/hindi-review.css"></head>')
    .replace('<a id="skipLink"',form+'<a id="skipLink"')
    .replace('Invite by @username</label>','Invite by test @username (@shaurya or @piyush)</label>');
  await writeFile(new URL('hindi-review.html',output),page);
  await cp(new URL('./preview/hindi-review.js',import.meta.url),new URL('hindi-review.js',output));
  await cp(new URL('./preview/hindi-review.css',import.meta.url),new URL('hindi-review.css',output));
}
// Server secrets must never reach the static build (plan section 11): their values, or anything shaped like a secret key.
const secrets=['SUPABASE_SERVICE_ROLE_KEY','MOCK_WEBHOOK_SECRET','GROQ_API_KEY','CRON_SECRET','CLERK_SECRET_KEY','UPI_ENCRYPTION_KEY'].map(name=>process.env[name]).filter(value=>value&&value.length>=8);
for(const file of await readdir(output,{recursive:true})){
  if(!/\.(?:js|mjs|html|css|json|txt|svg)$/u.test(file))continue;
  const text=await readFile(new URL(file.replaceAll('\\','/'),output),'utf8');
  if(secrets.some(value=>text.includes(value))||/sb_secret_[\w-]{20,}|sk_(?:test|live)_[A-Za-z0-9]{20,}/u.test(text))throw Error('A server secret was found in the build output: '+file);
}
console.log('Built static app in dist/ (cloud backup '+(url?'configured':'optional, not configured')+'; sign-in '+(clerkKey?'configured':'off, CLERK_PUBLISHABLE_KEY not set')+').');
