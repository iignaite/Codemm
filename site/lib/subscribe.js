const KEY = 'codemm:release-emails';
const EMAIL = /^[a-z0-9][a-z0-9._%+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const answer = (status, headers) => new Response(null, { status, headers });

export async function subscribe(request, env, send = fetch) {
  if (request.method !== 'POST') return answer(405, { allow: 'POST' });
  if (!request.headers.get('content-type')?.startsWith('application/json')) return answer(415);

  const text = await request.text();
  let body = null;
  try { if (text.length <= 1000) body = JSON.parse(text); } catch {}
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (email.length > 254 || !EMAIL.test(email)) return answer(400);
  if (body.website) return answer(204);

  if (!env.KV_REST_API_URL || !env.KV_REST_API_TOKEN) return answer(503);
  try {
    const saved = await send(env.KV_REST_API_URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.KV_REST_API_TOKEN}` },
      body: JSON.stringify(['HSETNX', KEY, email, new Date().toISOString()]),
      signal: AbortSignal.timeout(5000),
    });
    return answer(saved.ok ? 204 : 503);
  } catch {
    return answer(503);
  }
}
