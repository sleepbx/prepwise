// Serves a Cloudflare copy of a site. The pages are static files; everything under /api goes to the
// same Render server that the Vercel site uses, so both copies share one backend and one database.

const HOP = ['origin', 'referer', 'cf-connecting-ip', 'cf-ipcountry', 'cf-ray', 'cf-visitor', 'x-real-ip'];

const json = (body, status) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const isJson = (r) => (r.headers.get('content-type') || '').includes('json');

/**
 * True only when the app itself answers. HEALTH is an address that the app answers in data, not in a page:
 * asking PrepWise for its problems without signing in gives 401, which proves that the app is running.
 */
export async function awake(env, fetcher = fetch, ms = 10_000) {
  try {
    const r = await fetcher(env.BACKEND + env.HEALTH, { signal: AbortSignal.timeout(ms), redirect: 'manual' });
    await r.body?.cancel?.();
    const page = (r.headers.get('content-type') || '').includes('html');
    const held = (r.headers.get('x-render-routing') || '').includes('hibernat');
    return [200, 401, 403].includes(r.status) && !page && !held;
  } catch {
    return false;
  }
}

/** Render answers for a sleeping server with 429, 502 or 503 and no JSON from the app. */
export const asleep = (r) => [429, 502, 503].includes(r.status) && !isJson(r);

export async function handle(request, env, fetcher = fetch) {
  const url = new URL(request.url);

  if (url.pathname === '/_wake') return json({ awake: await awake(env, fetcher) }, 200);

  if (url.pathname.startsWith('/api/')) {
    const path = env.STRIP_API === 'yes' ? url.pathname.slice(4) : url.pathname;
    const headers = new Headers(request.headers);
    for (const name of HOP) headers.delete(name); // the browser sees one address, so no cross-site rules are needed
    const body = ['GET', 'HEAD'].includes(request.method) ? undefined : request.body;
    try {
      const r = await fetcher(env.BACKEND + path + url.search, {
        method: request.method, headers, body, redirect: 'manual', ...(body && { duplex: 'half' }),
      });
      if (!asleep(r)) return r;
      await r.body?.cancel?.();
    } catch { /* the server can't be reached: say so below */ }
    const text = 'The server is waking up. Please try again in a minute.';
    return json({ message: text, detail: text, error: text }, 503);
  }

  return env.ASSETS.fetch(request);
}

export default {
  fetch: (request, env) => handle(request, env),
  // The timer in prepwise.jsonc. A visit every 10 minutes keeps the free server from falling asleep.
  async scheduled(event, env) {
    console.log(JSON.stringify({ timer: event.cron, awake: await awake(env, fetch, 25_000) }));
  },
};
