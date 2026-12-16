import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { server } from '../server.mjs';

delete process.env.GROQ_API_KEY;
for (const name of ['DEMO_MODE', 'SUPABASE_SERVICE_ROLE_KEY', 'MOCK_WEBHOOK_SECRET']) delete process.env[name];
let base;
let outside;
const link = new URL('../public/test-outside.js', import.meta.url);
before(async () => {
  outside = await mkdtemp(join(tmpdir(), 'voice-split-'));
  await writeFile(join(outside, 'private.js'), 'private fixture');
  await symlink(join(outside, 'private.js'), link);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise(resolve => server.close(resolve));
  await rm(link, { force: true });
  await rm(outside, { recursive: true, force: true });
});
test('health and main screen work without credentials', async () => {
  assert.deepEqual(await (await fetch(`${base}/health`)).json(), { ok: true });
  const response = await fetch(base);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  const html = await response.text();
  assert.match(html, /id="sharedGroupsPanel"/);
  assert.match(html, /<summary>Device-only groups<\/summary>/);
  // Every local script, stylesheet and icon referenced by the screen must load.
  for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) {
    const asset = await fetch(base + path);
    assert.equal(asset.status, 200, path);
    assert.match(asset.headers.get('content-type'), /text\/javascript|text\/css|image\/svg\+xml/);
  }
});
test('the stylesheet’s fonts are served from this site as fonts', async () => {
  const css = await (await fetch(`${base}/styles.css`)).text();
  const urls = [...css.matchAll(/url\('([^']+)'\)/g)].map(match => match[1]);
  assert.equal(urls.length, 3);
  for (const url of urls) {
    const font = await fetch(base + url);
    assert.equal(font.status, 200, url);
    assert.equal(font.headers.get('content-type'), 'font/woff2');
  }
});
test('the speak card stays short: the Wispr notice opens with Read more, above Type instead and Voice & privacy', async () => {
  const card = (await (await fetch(base + '/')).text()).match(/<section class="speak-panel"[\s\S]*?<\/section>/)[0];
  const notice = card.match(/<details class="speak-more">([\s\S]*?)<\/details>/)[1];
  assert.match(notice, /Dictate with Wispr Flow<\/span> <span class="more">Read more/);
  assert.match(notice, /Dictate English, Hindi or Hinglish, then review your words before saving\. Personal voice diagnostics keep transcribed words and review actions in a private seven-day window\./);
  assert.ok(card.indexOf('speak-more') < card.indexOf('id="typeCommand"') && card.indexOf('id="typeCommand"') < card.indexOf('class="voice-privacy"'));
});
test('the simulated pay page and the local QR library load', async () => {
  const page = await fetch(`${base}/pay/?t=${'a'.repeat(32)}`);
  assert.equal(page.status, 200);
  const html = await page.text();
  assert.match(html, /Simulated payment/);
  for (const [, path] of html.matchAll(/(?:src|href)="(\/[^"#]+)"/g)) assert.equal((await fetch(base + path)).status, 200, path);
  const qr = await fetch(`${base}/vendor/qrcode.js`);
  assert.equal(qr.status, 200);
  assert.match(qr.headers.get('content-type'), /text\/javascript/);
  assert.match(await qr.text(), /export/);
  // PDF bills: pdf.js and its worker, from the pinned package.
  for (const path of ['/vendor/pdf.js', '/vendor/pdf.worker.js']) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /text\/javascript/);
    assert.match(await response.text(), /Mozilla Foundation/);
  }
  assert.equal((await fetch(`${base}/vendor/other.js`)).status, 404);
});
test('HEAD is bodyless and unsupported methods are rejected', async () => {
  for (const path of ['/', '/health', '/missing.js']) {
    assert.equal(await (await fetch(base + path, { method: 'HEAD' })).text(), '');
  }
  const response = await fetch(base, { method: 'POST' });
  assert.equal(response.status, 405);
  assert.equal(response.headers.get('allow'), 'GET, HEAD');
});
test('private files, traversal, malformed URLs and escaping symlinks are excluded', async () => {
  for (const path of ['/package.json', '/server.mjs', '/.git/config', '/.openai/hosting.json', '/%2e%2e%2fserver.mjs', '/%2eprivate.js', '/%ZZ', '/test-outside.js']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

test('optional AI endpoint reports key not set and never exposes server modules',async()=>{
 assert.deepEqual(await(await fetch(base+'/api/transcribe')).json(),{enabled:false});
 assert.equal((await fetch(base+'/api/transcribe',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,503);
 assert.deepEqual(await(await fetch(base+'/api/interpret')).json(),{enabled:false});
 const response=await fetch(base+'/api/interpret',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});assert.equal(response.status,503);assert.match((await response.json()).error,/key not set/);
 for(const path of ['/lib/groq.js','/api/interpret.js','/.env.local'])assert.equal((await fetch(base+path)).status,404);
});

test('server khata routes stay closed until configured', async () => {
  const demo = await fetch(base + '/api/demo?action=checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: 'A'.repeat(32) }) });
  assert.equal(demo.status, 404);
  const hook = await fetch(base + '/api/webhooks/mock', { method: 'POST', body: '{}' });
  assert.equal(hook.status, 503);
  assert.deepEqual(await hook.json(), { error: 'Payment webhooks are not configured.' });
  for (const path of ['/lib/webhooks.js', '/lib/supabase-server.js', '/api/demo.js']) assert.equal((await fetch(base + path)).status, 404, path);
});
