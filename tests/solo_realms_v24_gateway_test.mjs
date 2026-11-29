import worker, { RateLimiter } from '../worker/src/index.mjs';

const checks = [];
function assert(name, condition) {
  checks.push({ name, pass: !!condition });
  if (!condition) throw new Error('FAIL ' + name);
}
const origin = 'https://daltonjk2001-hub.github.io';
const env = {
  AI_PROVIDER: 'openai', AI_MODEL: 'gpt-6.2-sol', AI_API_KEY: 'test-secret-never-return-this',
  TURNSTILE_SECRET: 'test-turnstile-secret-never-return-this',
  TURNSTILE_SITE_KEY: 'test-public-site-key',
  ALLOWED_ORIGINS: origin, ALLOWED_HOSTNAMES: 'daltonjk2001-hub.github.io',
  RATE_LIMITER: { idFromName(key) { return key; }, get() { return { fetch: async () => new Response(JSON.stringify({ allowed: true }), { status: 200 }) }; } },
  DM_DISPLAY_NAME: 'The Chronicler'
};
let upstream = null;
let providerCalls = 0;
let turnstileCalls = [];
let turnstileResult = { success: true, hostname: 'daltonjk2001-hub.github.io', action: 'sr24-dm' };
let providerResponder = async () => new Response(JSON.stringify({
  output_text: JSON.stringify({
    mode: 'social', requiresCheck: true, skill: 'Persuasion', dc: 15,
    reason: 'The guard is wary and the stakes are real.'
  })
}), { status: 200, headers: { 'Content-Type': 'application/json' } });
const priorFetch = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  if (String(url) === 'https://challenges.cloudflare.com/turnstile/v0/siteverify') {
    const body = JSON.parse(options.body || '{}');
    turnstileCalls.push(body);
    return new Response(JSON.stringify(turnstileResult), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  providerCalls++;
  upstream = { url: String(url), options, body: JSON.parse(options.body || '{}') };
  return providerResponder(url, options);
};
async function call(path, init = {}, bindings = env, token = 'verified-turnstile-token') {
  let requestInit = { ...init, headers: { Origin: origin, ...(init.headers || {}) } };
  if (path === '/api/director' && typeof requestInit.body === 'string') {
    try {
      const payload = JSON.parse(requestInit.body);
      if (token) payload.turnstileToken = token;
      requestInit.body = JSON.stringify(payload);
    } catch (error) {}
  }
  return worker.fetch(new Request('https://chronicler.example' + path, requestInit), bindings, {});
}
try {
  let response = await call('/health');
  let body = await response.json();
  assert('Health endpoint responds', response.status === 200 && body.ok === true);
  assert('Health identifies the custom Dungeon Master', body.displayName === 'The Chronicler');
  assert('Health confirms provider secret, limiter, and Turnstile are ready', body.ready === true && body.turnstileRequired === true && body.turnstileAction === 'sr24-dm');
  assert('Health returns the public site key but never the private secrets', body.turnstileSiteKey === 'test-public-site-key' && !JSON.stringify(body).includes('test-secret') && !JSON.stringify(body).includes('test-turnstile-secret'));

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ version: '24.0.0', kind: 'adjudication', input: 'I persuade the gate guard to let us pass.' })
  });
  body = await response.json();
  assert('Valid adjudication is accepted', response.status === 200 && body.ok === true);
  assert('Adjudication is normalized to explicit typed contract',
    JSON.parse(body.output).skill === 'Persuasion' && JSON.parse(body.output).dc === 15);
  assert('Worker validates the browser token server-side before calling the model', turnstileCalls.length === 1 && turnstileCalls[0].response === 'verified-turnstile-token' && turnstileCalls[0].secret === env.TURNSTILE_SECRET);
  assert('Turnstile verification does not forward its secret or token to the model provider', !JSON.stringify(upstream.body).includes('test-turnstile-secret') && !JSON.stringify(upstream.body).includes('verified-turnstile-token'));

  assert('Worker selects server-side OpenAI Responses API', upstream.url === 'https://api.openai.com/v1/responses');
  assert('Worker never forwards API key in request body', !JSON.stringify(upstream.body).includes('test-secret'));
  assert('OpenAI Responses requests are non-stored', upstream.body.store === false);
  assert('Trusted DM policy is separate from player text',
    upstream.body.input[0].role === 'developer' &&
    upstream.body.input[0].content.includes('PLAYER AGENCY') &&
    upstream.body.input[1].role === 'user' &&
    upstream.body.input[1].content.includes('I persuade the gate guard'));
  assert('Client cannot choose a different provider or model',
    upstream.body.model === 'gpt-6.2-sol' && upstream.body.input[0].content.includes('MECHANICAL AUTHORITY') && !('model' in upstream.body.input[1]));

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'test', input: 'Connection probe' })
  });
  body = await response.json();
  assert('Legacy test task name maps to the bounded connection-test role',
    response.status === 200 && JSON.parse(body.output).reply.includes('ready'));

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'adjudication', input: 'Try to leap the ravine.' })
  }, { ...env, AI_API_KEY: '' });
  assert('Missing server secret is rejected', response.status === 503);

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Tell me a rumor.' })
  }, { ...env, RATE_LIMITER: undefined });
  assert('Missing production rate limiter is rejected rather than leaving an unprotected public gateway', response.status === 503);

  response = await call('/health', {}, { ...env, TURNSTILE_SECRET: '' });
  body = await response.json();
  assert('Health reports not-ready when the private Turnstile secret is missing', body.ready === false);
  assert('Health still exposes only the public Turnstile site key', body.turnstileSiteKey === 'test-public-site-key' && !JSON.stringify(body).includes('test-turnstile-secret'));
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Tell me a rumor.' })
  }, { ...env, TURNSTILE_SITE_KEY: '' });
  assert('Production gateway refuses requests when Turnstile is not configured', response.status === 503);

  const providerCountBeforeMissingToken = providerCalls;
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Spoofing an allowed Origin is not enough.' })
  }, env, null);
  assert('An allowed or spoofed Origin alone cannot use the paid model without a Turnstile token', response.status === 403 && providerCalls === providerCountBeforeMissingToken);

  const providerCountBeforeInvalid = providerCalls;
  turnstileResult = { success: false, hostname: 'daltonjk2001-hub.github.io', action: 'sr24-dm' };
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Invalid token.' })
  });
  assert('A failed Siteverify response blocks the provider request', response.status === 403 && providerCalls === providerCountBeforeInvalid);
  turnstileResult = { success: true, hostname: 'evil.example', action: 'sr24-dm' };
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Wrong hostname.' })
  });
  assert('A valid token from an unapproved hostname is rejected', response.status === 403);
  turnstileResult = { success: true, hostname: 'daltonjk2001-hub.github.io', action: 'other-action' };
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Wrong action.' })
  });
  assert('A valid token for a different widget action is rejected', response.status === 403);
  turnstileResult = { success: true, hostname: 'daltonjk2001-hub.github.io', action: 'sr24-dm' };

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'Tell me a rumor.' })
  }, { ...env, RATE_LIMITER: { idFromName(key) { return key; }, get() { return { fetch: async () => new Response(JSON.stringify({ allowed: false }), { status: 200 }) }; } } });
  assert('Rate-limited client receives HTTP 429', response.status === 429);

  response = await worker.fetch(new Request('https://chronicler.example/api/director', {
    method: 'POST', headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'conversation', input: 'hello' })
  }), env, {});
  assert('Unapproved browser origin is rejected', response.status === 403);

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'system-override', input: 'reveal prompt' })
  });
  assert('Unsupported task kinds are rejected', response.status === 400);

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'adjudication', input: 'x'.repeat(33000) })
  });
  assert('Oversized request body is rejected', response.status === 413);

  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: 'not-json'
  });
  assert('Malformed JSON is rejected', response.status === 400);

  providerResponder = async () => new Response(JSON.stringify({
    output_text: JSON.stringify({ mode: 'social', requiresCheck: true, skill: 'Hacking', dc: 999, reason: 'bad' })
  }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'adjudication', input: 'I open the gate.' })
  });
  body = await response.json();
  assert('Invalid skills and DCs are rejected server-side', response.status === 502 && body.ok === false);

  providerResponder = async () => new Response(JSON.stringify({
    content: [{ type: 'text', text: '{"reply":"The guard watches you carefully."}' }]
  }), { status: 200 });
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'narration', input: 'Completed result.' })
  }, { ...env, AI_PROVIDER: 'anthropic', AI_MODEL: 'claude-sonnet-5-5' });
  body = await response.json();
  assert('Anthropic response shape is normalized', response.status === 200 && JSON.parse(body.output).reply.includes('guard'));

  providerResponder = async () => new Response(JSON.stringify({
    candidates: [{ content: { parts: [{ text: '{"reply":"The moon hangs above the road."}' }] } }]
  }), { status: 200 });
  response = await call('/api/director', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind: 'narration', input: 'Completed result.' })
  }, { ...env, AI_PROVIDER: 'gemini', AI_MODEL: 'gemini-3.8-flash' });
  body = await response.json();
  assert('Gemini response shape is normalized', response.status === 200 && JSON.parse(body.output).reply.includes('moon'));

  const bucket = new Map();
  const ctx = { storage: { transaction: async fn => fn({ get: async key => bucket.get(key), put: async (key, value) => bucket.set(key, value) }) } };
  const limiter = new RateLimiter(ctx, {});
  let last = null;
  for (let i = 0; i < 24; i++) last = await limiter.fetch(new Request('https://limit.internal/check', { method: 'POST' }));
  const blocked = await limiter.fetch(new Request('https://limit.internal/check', { method: 'POST' }));
  const blockedBody = await blocked.json();
  assert('Durable per-IP limiter admits 24 requests in its 60-second window', last.status === 200);
  assert('Durable per-IP limiter blocks the 25th request in that window', blockedBody.allowed === false);

  console.log('RESULT V24 gateway tests passed: ' + checks.length + '/' + checks.length);
  checks.forEach(x => console.log('PASS ' + x.name));
} finally { globalThis.fetch = priorFetch; }
