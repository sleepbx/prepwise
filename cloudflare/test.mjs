// node --test cloudflare/test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { asleep, awake, handle } from './worker.mjs';

const site = (STRIP_API = 'no') => ({ BACKEND: 'https://server.example', HEALTH: '/health', STRIP_API, ASSETS: { fetch: async () => new Response('page') } });
const replies = (make) => { const calls = []; const f = async (url, init) => { calls.push({ url, init }); return make(url, init); }; f.calls = calls; return f; };
const ok = () => Response.json({ ok: true });

test('pages come from the static files', async () => {
  const f = replies(ok);
  assert.equal(await (await handle(new Request('https://a.dev/dashboard'), site(), f)).text(), 'page');
  assert.equal(f.calls.length, 0);
});

test('PrepWise keeps /api in the path, TravelAI drops it', async () => {
  const f = replies(ok);
  await handle(new Request('https://a.dev/api/auth/login?x=1'), site(), f);
  await handle(new Request('https://a.dev/api/trips/my?y=2'), site('yes'), f);
  assert.deepEqual(f.calls.map((c) => c.url), ['https://server.example/api/auth/login?x=1', 'https://server.example/trips/my?y=2']);
});

test('sign-in and body go through, the browser address does not', async () => {
  const f = replies(ok);
  await handle(new Request('https://a.dev/api/x', { method: 'POST', body: '{"a":1}', headers: { origin: 'https://a.dev', authorization: 'Bearer t', 'content-type': 'application/json' } }), site(), f);
  const { init } = f.calls[0];
  assert.equal(init.method, 'POST');
  assert.equal(init.headers.get('authorization'), 'Bearer t');
  assert.equal(init.headers.get('origin'), null);
  assert.equal(await new Response(init.body).text(), '{"a":1}');
});

test('only the one server can be reached', async () => {
  const f = replies(ok);
  for (const p of ['/api//evil.example/x', '/api/../../evil.example', '/api/@evil.example'])
    await handle(new Request('https://a.dev' + p), site('yes'), f);
  for (const c of f.calls) assert.equal(new URL(c.url).host, 'server.example');
});

test('a sleeping server becomes a clear message, the app\'s own errors pass through', async () => {
  const r = await handle(new Request('https://a.dev/api/x'), site(), replies(() => new Response('', { status: 429 })));
  assert.equal(r.status, 503);
  assert.match((await r.json()).message, /waking up/);
  const own = await handle(new Request('https://a.dev/api/x'), site(), replies(() => Response.json({ error: 'slow down' }, { status: 429 })));
  assert.equal(own.status, 429);
  const down = await handle(new Request('https://a.dev/api/x'), site(), replies(() => { throw new Error('gone'); }));
  assert.equal(down.status, 503);
  assert.equal(asleep(new Response('', { status: 401 })), false);
});

test('Render\'s own loading page does not count as awake', async () => {
  const html = { headers: { 'content-type': 'text/html' } };
  assert.equal(await awake(site(), replies(() => new Response('<html>', html))), false);
  assert.equal(await awake(site(), replies(() => new Response('', { status: 429 }))), false);
  assert.equal(await awake(site(), replies(() => new Response('', { status: 503, headers: { 'x-render-routing': 'hibernate-wake-error' } }))), false);
  assert.equal(await awake(site(), replies(() => new Response('', { status: 401 }))), true);
  assert.equal(await awake(site(), replies(() => new Response('OK', { headers: { 'content-type': 'text/plain' } }))), true);
  assert.equal(await awake(site(), replies(ok)), true);
  assert.deepEqual(await (await handle(new Request('https://a.dev/_wake'), site(), replies(ok))).json(), { awake: true });
});

test('settings: names never clash with another site, and only PrepWise has a timer', () => {
  const read = (n) => JSON.parse(readFileSync(new URL(`./${n}.jsonc`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
  const p = read('prepwise'), t = read('travelai');
  assert.deepEqual([p.name, t.name], ['prepwise', 'travelai']);
  assert.deepEqual(p.triggers.crons, ['*/10 3-20 * * *']);
  assert.equal(t.triggers, undefined);
});
