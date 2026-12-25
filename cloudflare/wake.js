// Shows a short note while the free server starts. Nothing appears when the server is already up.
(() => {
  const check = () => fetch('/_wake', { cache: 'no-store' }).then((r) => r.json()).then((j) => j.awake === true, () => false);
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  // Render can refuse to start a sleeping server for a caller that many sites share, as Cloudflare is.
  // So the visitor's own browser asks the server too, the way the Vercel sites do.
  const server = document.currentScript?.dataset.server;
  const knock = () => server && fetch(server, { mode: 'no-cors', cache: 'no-store', credentials: 'omit' }).catch(() => {});
  let note = null, hidden = false;

  const show = () => {
    note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:2147483647;max-width:440px;margin:0 auto;padding:16px;border-radius:14px;background:#111827;color:#f9fafb;font:15px/1.45 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.35)';
    const title = document.createElement('strong');
    title.textContent = 'Waking up the server';
    const text = document.createElement('p');
    text.textContent = 'It runs on a free plan and sleeps when nobody is using it. This usually takes about two minutes, and the page refreshes by itself when it\u2019s ready.';
    text.style.cssText = 'margin:6px 0 12px;color:#d1d5db';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Look around meanwhile';
    button.style.cssText = 'padding:8px 14px;border:0;border-radius:9px;background:#f9fafb;color:#111827;font:600 14px system-ui,sans-serif;cursor:pointer';
    button.onclick = () => { hidden = true; note.remove(); };
    note.append(title, text, button);
    document.body.append(note);
  };

  (async () => {
    const first = check();
    if (await Promise.race([first, wait(2500).then(() => null)])) return;
    if (await Promise.race([first, wait(0).then(() => null)])) return;
    show();
    knock();
    let knocked = Date.now();
    const until = Date.now() + 6 * 60_000;
    let up = await first;
    while (!up && Date.now() < until) {
      await wait(5000);
      if (Date.now() - knocked > 60_000) { knock(); knocked = Date.now(); }
      up = await check();
    }
    if (up && !hidden) { location.reload(); return; }
    if (!up && !hidden) {
      note.querySelector('strong').textContent = 'The server isn\u2019t answering';
      note.querySelector('p').textContent = 'You can still look around. Please try again in a few minutes.';
    }
  })();
})();
