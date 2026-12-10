import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

test('local auth config serves only a validated publishable key, without requiring a static build', async () => {
  const key = 'pk_test_' + Buffer.from('fictional.clerk.accounts.dev$').toString('base64');
  const script = `const {server}=await import('./server.mjs'); await new Promise(r=>server.listen(0,'127.0.0.1',r));try { const r=await fetch('http://127.0.0.1:'+server.address().port+'/auth-config.js');console.log(JSON.stringify({status:r.status,body:await r.text(),cache:r.headers.get('cache-control'),csp:r.headers.get('content-security-policy')})); }finally{await new Promise(r=>server.close(r));}`;
  const run = promisify(execFile);
  for (const configured of [key, 'sk_test_fictional_not_a_publishable_key']) {
    const { stdout } = await run(process.execPath, ['--input-type=module', '-e', script], { cwd: new URL('..', import.meta.url), env: { ...process.env, SERVE_DIST: '0', CLERK_PUBLISHABLE_KEY: configured, CLERK_SECRET_KEY: 'server_secret_fixture' } });
    const response = JSON.parse(stdout); assert.equal(response.status, 200); assert.ok(!response.body.includes('server_secret_fixture'));
    if (configured === key) { assert.equal(response.body, `export default ${JSON.stringify({ publishableKey: key })};\n`); assert.equal(response.cache, 'no-store'); }
    else { assert.ok(!response.body.includes(configured)); assert.match(response.body, /export default \{\}/); }
  }
});
