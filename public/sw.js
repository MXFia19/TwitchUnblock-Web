// Service worker minimal : le site s'installe comme une app, et la coque
// (HTML, CSS, JS) s'ouvre même hors ligne. Réseau d'abord, toujours : une
// mise à jour du site est servie dès qu'elle est en ligne, le cache ne sert
// que de secours. Rien d'autre que nos propres fichiers n'est mis en cache.
const CACHE = 'tu-shell-v1'
// Adresse du Worker pour le réabonnement aux notifications (écrite par
// main.js) : un cache à part, au nom qui ne change pas — changer celui du
// site coupait le réabonnement automatique. L'ancien est encore lu.
const PUSH_CACHE = 'tu-push'
// Clés gardées : « / » (index.html), « /stats », « /apps », « /classic », « /__push-api » et les
// fichiers sans query (voir fetch).
const keptKey = (u) => !u.search && (['/', '/stats', '/apps', '/classic', '/__push-api'].includes(u.pathname) || /\.[a-z0-9]+$/i.test(u.pathname))

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== PUSH_CACHE) await caches.delete(k)
    // Entrées d'avant (une copie d'index.html par adresse ouverte, rangée
    // avec sa query) : retirées.
    try {
      const c = await caches.open(CACHE)
      for (const r of await c.keys()) if (!keptKey(new URL(r.url))) await c.delete(r)
    } catch {}
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // L'API (même origine en Docker) : ni les segments vidéo ni les listes
  // n'ont leur place dans ce cache.
  if (url.pathname.startsWith('/api/')) return
  // Page du transfert entre les adresses du site (move.js) : jamais en cache,
  // et surtout pas rangée sous « / » à la place de la coque.
  if (url.pathname === '/move' || url.pathname === '/move.html') return
  // Tableau de bord du propriétaire : pareil.
  if (/^\/dashboard(\.html)?$/.test(url.pathname)) return
  // Une entrée par fichier, sans la query : les pages du site (/channel/…,
  // /vod/…) sont toutes index.html, rangé sous « / » — le cache en gardait
  // une copie par adresse ouverte, sans limite. /stats et /apps (page des
  // apps) ont leur propre page.
  const page = url.pathname.startsWith('/stats') ? '/stats' : /^\/apps(\.html)?$/.test(url.pathname) ? '/apps' : /^\/classic(\.html)?$/.test(url.pathname) ? '/classic' : '/'
  const key = req.mode === 'navigate' ? page : url.pathname
  const fromCache = async () => (await caches.match(key)) ?? (req.mode === 'navigate' ? await caches.match('/') : null)
  const fromNetwork = fetch(req).then((res) => {
    if (res.ok && res.type === 'basic' && !res.redirected) {
      const copy = res.clone()
      caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {})
    }
    return res
  })
  e.respondWith((async () => {
    // Navigation : le réseau d'abord, mais 3,5 s au plus quand une copie
    // existe (Wi-Fi faible, portail captif : des dizaines de secondes avant
    // le secours). Le réseau continue en fond et met la copie à jour.
    if (req.mode === 'navigate') {
      const first = await Promise.race([fromNetwork.catch(() => FAILED), new Promise((r) => setTimeout(() => r(SLOW), 3500))])
      if (first !== SLOW && first !== FAILED) return first
      const hit = await fromCache()
      if (hit) {
        if (first === SLOW) e.waitUntil(fromNetwork.catch(() => {}))
        return hit
      }
      if (first === FAILED) return Response.error()
      try { return await fromNetwork } catch { return Response.error() }
    }
    try { return await fromNetwork } catch { return (await fromCache()) ?? Response.error() }
  })())
})
const SLOW = Symbol('lent')
const FAILED = Symbol('échec')

// ── Notifications de live (site installé) ───────────────────────────────
// Le Worker envoie une notification chiffrée quand une chaîne suivie passe
// en live ; la toucher ouvre son direct, dans le site déjà ouvert s'il l'est.
self.addEventListener('push', (e) => {
  let data = {}
  try { data = e.data ? e.data.json() : {} } catch {}
  e.waitUntil(self.registration.showNotification(data.title || 'TwitchUnblock', {
    body: data.body || '',
    icon: data.icon || '/assets/icons/icon-192.png',
    badge: '/assets/icons/icon-192.png',
    tag: data.tag || undefined,
    data: { url: data.url || '/' },
  }))
})

// Abonnement remplacé par le navigateur (Firefox surtout) : on en reprend un
// avec la même clé, et le Worker remplace l'ancien, chaînes et langue
// reprises (adresse du Worker notée par la page dans le cache). Avant, rien
// n'arrivait plus jusqu'à la visite suivante du site.
self.addEventListener('pushsubscriptionchange', (e) => {
  const old = e.oldSubscription
  const key = old?.options?.applicationServerKey
  if (!key) return
  e.waitUntil((async () => {
    const sub = e.newSubscription ?? await self.registration.pushManager.getSubscription()
      ?? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })
    if (!sub || !old.endpoint || sub.endpoint === old.endpoint) return
    const api = await (await caches.open(PUSH_CACHE)).match('/__push-api').then((r) => r?.text())
      ?? await (await caches.open(CACHE)).match('/__push-api').then((r) => r?.text())
    if (!api) return
    await fetch(`${api}/api/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subscription: sub.toJSON(), replaces: old.endpoint }),
    })
  })().catch(() => {}))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || '/', self.location.origin)
  e.waitUntil((async () => {
    const wins = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter((w) => {
      const u = new URL(w.url)
      return u.origin === self.location.origin && !u.pathname.startsWith('/stats') && !/^\/apps(\.html)?$/.test(u.pathname)
    })
    const win = wins.find((w) => w.focused) ?? wins[0]
    if (!win) {
      // Site fermé : « notif » dit à la page qu'une notification l'ouvre
      // (réglage « Ouvrir dans l'app iPhone ») ; elle le retire de l'adresse.
      url.searchParams.set('notif', '1')
      return self.clients.openWindow(url.href)
    }
    await win.focus()
    win.postMessage({ type: 'open', url: url.href })
  })())
})
