import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subscribe } from '../lib/subscribe.js';
import { wire } from '../public/signup.js';

const env = { KV_REST_API_URL: 'https://store.example', KV_REST_API_TOKEN: 'secret' };
const json = { 'content-type': 'application/json' };
const post = (body, headers = json) => new Request('https://codemm.example/api/subscribe', {
  method: 'POST', headers, body: typeof body === 'string' ? body : JSON.stringify(body),
});
function store(status = 200) {
  const calls = [];
  return { calls, send: async (url, init) => { calls.push({ url, init }); return new Response('{"result":1}', { status }); } };
}

test('a valid address is saved once, lowercased, with the time it was given', async () => {
  const s = store();
  const res = await subscribe(post({ email: '  Ada@Example.COM ' }), env, s.send);
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].url, 'https://store.example');
  assert.equal(s.calls[0].init.method, 'POST');
  assert.equal(s.calls[0].init.headers.authorization, 'Bearer secret');
  const command = JSON.parse(s.calls[0].init.body);
  assert.deepEqual(command.slice(0, 3), ['HSETNX', 'codemm:release-emails', 'ada@example.com']);
  assert.match(command[3], /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
  assert.equal(command.length, 4);
});

test('anything that is not an email address is refused and nothing is saved', async () => {
  const s = store();
  const bad = ['', 'nope', 'a@b', 'a b@c.co', '@c.co', 'a@.co', `${'a'.repeat(250)}@b.co`, 42, null, ['a@b.co'],
    // Nothing a spreadsheet would run as a formula when the list is opened, and no markup or separators.
    '=hyperlink("http://x@evil.co/a","click")', '=1+1@b.co', '+a@b.co', '-a@b.co', '@a@b.co', 'a@b.co/x',
    'a,b@c.co', 'a;b@c.co', '<a>@b.co', 'a"b@c.co', "a'b@c.co", 'a\u0000b@c.co', 'é@b.co', 'a@b_c.co'];
  for (const email of bad) assert.equal((await subscribe(post({ email }), env, s.send)).status, 400, JSON.stringify(email));
  assert.equal((await subscribe(post({}), env, s.send)).status, 400);
  assert.equal((await subscribe(post('not json'), env, s.send)).status, 400);
  assert.equal((await subscribe(post('"a@b.co"'), env, s.send)).status, 400);
  assert.equal((await subscribe(post({ email: 'a@b.co', note: 'x'.repeat(2000) }), env, s.send)).status, 400);
  assert.equal(s.calls.length, 0);
});

test('ordinary addresses are accepted, with dots, plus tags and subdomains', async () => {
  const s = store();
  for (const email of ['first.last+tag@sub.example.co', 'a_b%c@x-y.io', '9lives@example.com']) {
    assert.equal((await subscribe(post({ email }), env, s.send)).status, 204, email);
  }
  assert.equal(s.calls.length, 3);
});

test('only a JSON POST is accepted, so another site cannot post for a visitor', async () => {
  const s = store();
  const get = await subscribe(new Request('https://codemm.example/api/subscribe'), env, s.send);
  assert.equal(get.status, 405);
  assert.equal(get.headers.get('allow'), 'POST');
  for (const type of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data']) {
    assert.equal((await subscribe(post('{"email":"a@b.co"}', { 'content-type': type }), env, s.send)).status, 415, type);
  }
  assert.equal(s.calls.length, 0);
});

test('a filled hidden field looks saved to a bot, and nothing is saved', async () => {
  const s = store();
  assert.equal((await subscribe(post({ email: 'a@b.co', website: 'https://spam.example' }), env, s.send)).status, 204);
  assert.equal(s.calls.length, 0);
});

test('a store that is missing or failing answers 503 without the address', async () => {
  const s = store();
  for (const partial of [{}, { KV_REST_API_URL: env.KV_REST_API_URL }, { KV_REST_API_TOKEN: env.KV_REST_API_TOKEN }]) {
    assert.equal((await subscribe(post({ email: 'a@b.co' }), partial, s.send)).status, 503);
  }
  assert.equal(s.calls.length, 0);
  const down = store(500);
  const res = await subscribe(post({ email: 'a@b.co' }), env, down.send);
  assert.equal(res.status, 503);
  assert.equal(await res.text(), '');
  const offline = await subscribe(post({ email: 'a@b.co' }), env, async () => { throw new Error('offline'); });
  assert.equal(offline.status, 503);
});

function page() {
  const status = { textContent: '' };
  const button = { disabled: false };
  const form = {
    hidden: true,
    listeners: {},
    wasReset: false,
    elements: { email: { value: 'ada@example.com' }, website: { value: '' } },
    addEventListener(type, fn) { form.listeners[type] = fn; },
    querySelector: (sel) => (sel === 'button' ? button : status),
    reset() { form.wasReset = true; },
  };
  return { form, status, button };
}

test('the sign-up box appears only with scripts, and says what happened', async () => {
  const { form, status, button } = page();
  const sent = [];
  let answer = new Response(null, { status: 204 });
  wire(form, async (url, init) => { sent.push({ url, init }); assert.equal(button.disabled, true); return answer; });
  assert.equal(form.hidden, false);

  let prevented = false;
  await form.listeners.submit({ preventDefault() { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(sent[0].url, '/api/subscribe');
  assert.equal(sent[0].init.method, 'POST');
  assert.equal(sent[0].init.headers['content-type'], 'application/json');
  assert.equal(sent[0].init.credentials, 'omit');
  assert.deepEqual(JSON.parse(sent[0].init.body), { email: 'ada@example.com', website: '' });
  assert.equal(status.textContent, "Saved. You'll get an email when a new version is out.");
  assert.equal(form.wasReset, true);
  assert.equal(button.disabled, false);

  form.wasReset = false;
  answer = new Response(null, { status: 400 });
  await form.listeners.submit({ preventDefault() {} });
  assert.equal(status.textContent, 'That address didn\'t save. Check it and try again.');
  assert.equal(form.wasReset, false);

  answer = new Response(null, { status: 503 });
  await form.listeners.submit({ preventDefault() {} });
  assert.equal(status.textContent, 'That didn\'t save. Try again in a minute.');

  wire(form, async () => { throw new Error('offline'); });
  await form.listeners.submit({ preventDefault() {} });
  assert.equal(status.textContent, 'That didn\'t save. Check your connection and try again.');
  assert.equal(button.disabled, false);
});
