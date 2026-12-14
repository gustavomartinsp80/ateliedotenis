/* Ateliê do Tênis · service worker: recebe as notificações push e abre o sistema ao tocar */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

/* Cache dos arquivos fixos do próprio site, para abrir mais rápido nas próximas vezes.
   - Arquivos com ?v= (app.js, supa.js...): cache primeiro; a versão antiga do mesmo arquivo é apagada.
   - Fontes, bibliotecas, imagens e ícones: mostra o que está no cache e atualiza em segundo plano.
   - A página (index.html) e o banco (Supabase) sempre vão para a rede. */
const CACHE = 'atelie-estatico-v1';
const FIXOS = /\/(fonts|vendor|ajuda)\/|\.(png|jpg|webp|woff2|webmanifest)$/;
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.origin !== self.location.origin || r.mode === 'navigate') return;
  const versao = u.searchParams.has('v');
  if (!versao && !FIXOS.test(u.pathname)) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const salvo = await c.match(r);
    const rede = fetch(r).then(async resp => {
      if (resp.ok) {
        if (versao) for (const k of await c.keys()) { const ku = new URL(k.url); if (ku.pathname === u.pathname && ku.search !== u.search) c.delete(k); }
        c.put(r, resp.clone());
      }
      return resp;
    });
    if (salvo) { rede.catch(() => {}); return salvo; }
    return rede;
  }));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Ateliê do Tênis', {
    body: d.body || '', icon: 'icone-192.png', badge: 'icone-192.png', tag: d.tag || 'atelie', renotify: true,
    data: { url: d.url || './' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const alvo = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    for (const c of cs) if (c.url.startsWith(self.registration.scope)) { c.navigate(alvo); return c.focus(); }
    return self.clients.openWindow(alvo);
  }));
});
