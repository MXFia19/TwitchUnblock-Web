// Vérifications du jeton de séance du proxy (« tu »), côté site et app TV LG,
// sans réseau ni navigateur :
//  - public/assets/js/proxytoken.js : jeton ajouté aux adresses /api/proxy
//    de nos serveurs seulement, jamais en double, jamais ailleurs (CDN,
//    sources perso, autres routes) ; expiré remplacé par un plus frais ;
//    jeton d'un autre groupe de serveurs retiré ou remplacé ; /api/token
//    demandé une fois, en fond, 4 s au plus, puis pas avant 10 min (1 h
//    après un 404) ; renouvelé à moins d'1 h ; gardé sur l'appareil ; sans
//    jeton, adresses inchangées ;
//  - api.js : jeton lu dans les réponses JSON (Worker, relais d'un autre
//    pays, secours des VODs par les relais), ajouté par fixProxiedUrl,
//    linkMoved et les liens déplacés d'un relais à l'autre ; liveRequestUrl
//    (player.js) ; aucune différence quand le serveur n'en donne pas ;
//  - le site et l'app TV LG branchés (player.js, download.js, main.js,
//    webos/src/websession.js) ;
//  - redirections, avec deux vrais serveurs locaux : le jeton ne suit pas,
//    et celui d'un autre serveur n'est pas gardé.
// api.js et player.js sont importés avec un faux navigateur (window,
// localStorage) et un faux fetch : aucune requête ne part.
// Lancer : node tools/proxy-token-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import http from 'node:http'
import { ASK_TIMEOUT_MS, RENEW_MS, TOKEN_TTL_MS, createProxyTokens, tokenInit, tokenOf, withTokenParam } from '../public/assets/js/proxytoken.js'

const ROOT = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replace(/\r\n/g, '\n')
const tick = () => new Promise((r) => setTimeout(r, 0))
const settle = async () => { for (let i = 0; i < 20; i++) await tick() }
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const RELAY = 'https://relais.mxfia19.duckdns.org'
const SOFIA = 'https://bg.twitchunblock.tech'
const WORKER = 'https://test2.kurzmathis4.workers.dev'
const FALLBACK = 'https://test2-fallback.vxcraftmanpetit.workers.dev'
const CUSTOM = 'https://perso.example'
const CDN_SEG = 'https://7dba300ff494.j.cloudfront.hls.ttvnw.net/v1/segment/abc.ts'
/** Sous-playlist de direct laissée sans proxy par le serveur (fixProxiedUrl la passe au relais). */
const LIVE_SUB = 'https://euc13.playlist.ttvnw.net/v1/playlist/x.m3u8'
const VOD_PLAYLIST = 'https://d1m7jfoe9zdc1j.cloudfront.net/abc_chaine_123_456/1080p60/index-dvr.m3u8'
const proxied = (base, target = VOD_PLAYLIST, vod = true) => `${base}/api/proxy?url=${encodeURIComponent(target)}&isVod=${vod}`
const T1 = 'v1.AAAA-bbbb_cccc.0001'
const T2 = 'v1.DDDD-eeee_ffff.0002'
const TC = 'v1.CUSTOM.0003'
const H = 3600_000

// ── proxytoken.js : un magasin de jetons avec une fausse horloge ─────────
/** Groupes : Worker, secours et relais officiels ensemble ; le Worker
 *  personnel à part ; tout le reste : null. */
function groupOf(url) {
  let u
  try { u = new URL(url) } catch { return null }
  const base = u.origin + u.pathname.replace(/\/api\/proxy$/, '').replace(/\/+$/, '')
  if (base === CUSTOM) return { group: 'custom', base }
  if (base !== u.origin) return null
  return [RELAY, SOFIA, WORKER, FALLBACK].includes(base) ? { group: 'official', base } : null
}

function makeStore({ token = {}, status = 200, storage = null, hang = false } = {}) {
  const clock = { t: Date.parse('2026-12-20T12:00:00Z') }
  const calls = []
  const fetchImpl = async (input, init = {}) => {
    calls.push(String(input))
    if (hang) {
      return new Promise((_, reject) => init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
    }
    if (status !== 200) return json({ error: 'off' }, status)
    const base = new URL(String(input)).origin
    const t = token[base] ?? token.any
    return json(t ? { tu: t, tuExp: clock.t + 24 * H } : {})
  }
  const store = createProxyTokens({ groupOf, fetchImpl, now: () => clock.t, storage })
  return { store, clock, calls }
}

const memStorage = () => {
  const m = new Map()
  return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, String(v)) }, removeItem: (k) => { m.delete(k) } }
}

test('withTokenParam : ajouté, remplacé, retiré, le reste intact', () => {
  const u = proxied(RELAY)
  assert.equal(withTokenParam(u, T1), `${u}&tu=${T1}`)
  assert.equal(withTokenParam(`${u}&tu=${T1}`, T2), `${u}&tu=${T2}`, 'remplacé, pas doublé')
  assert.equal(withTokenParam(`${RELAY}/api/proxy?tu=${T1}&url=x&isVod=false`, T2), `${RELAY}/api/proxy?url=x&isVod=false&tu=${T2}`)
  assert.equal(withTokenParam(`${u}&tu=${T1}`, null), u, 'retiré')
  assert.equal(withTokenParam(`${RELAY}/api/proxy`, T1), `${RELAY}/api/proxy?tu=${T1}`)
  assert.equal(withTokenParam(`${u}#x`, T1), `${u}&tu=${T1}#x`)
  // tuExp, ou un « tu » encodé dans l'adresse cible, ne sont pas le jeton.
  const inner = `${RELAY}/api/proxy?url=${encodeURIComponent('https://cdn.example/x.m3u8?tu=autre&a=1')}&tuExp=5`
  assert.equal(withTokenParam(inner, T1), `${inner}&tu=${T1}`)
  assert.equal(new URL(withTokenParam(inner, T1)).searchParams.get('url'), 'https://cdn.example/x.m3u8?tu=autre&a=1')
  assert.equal(tokenOf(`${u}&tu=${T1}`), T1)
  assert.equal(tokenOf(u), null)
  assert.equal(tokenOf('pas une adresse'), null)
})

test('jeton des réponses JSON : forme et expiration vérifiées', () => {
  const { store, clock } = makeStore()
  assert.equal(store.note(WORKER, {}), false, 'sans jeton : rien')
  assert.equal(store.note(WORKER, { tu: T1 }), false, 'sans expiration')
  assert.equal(store.note(WORKER, { tu: 'a b', tuExp: clock.t + H }), false, 'caractère interdit')
  assert.equal(store.note(WORKER, { tu: 'x'.repeat(81), tuExp: clock.t + H }), false, 'plus de 80 caractères')
  assert.equal(store.note(WORKER, { tu: T1, tuExp: clock.t - 1 }), false, 'déjà expiré')
  assert.equal(store.note('https://ailleurs.example', { tu: T1, tuExp: clock.t + H }), false, 'pas un de nos serveurs')
  assert.equal(store.current(RELAY), null)
  assert.equal(store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H }), true)
  // Une clé pour le Worker et les relais : valable chez tous.
  for (const b of [WORKER, FALLBACK, RELAY, SOFIA]) assert.equal(store.current(b), T1)
  assert.equal(store.current(CUSTOM), null, 'pas chez le Worker personnel')
  // Un jeton plus ancien ne remplace pas le plus frais.
  store.note(RELAY, { tu: T2, tuExp: clock.t + 2 * H })
  assert.equal(store.current(RELAY), T1)
})

test('horloge de l’appareil en retard : jamais plus de 24 h comptées', () => {
  const { store, clock } = makeStore()
  store.note(WORKER, { tu: T1, tuExp: clock.t + 72 * H })
  clock.t += TOKEN_TTL_MS + 1
  assert.equal(store.current(WORKER), null)
})

test('ajout : nos /api/proxy seulement, une seule fois', async () => {
  const { store, clock, calls } = makeStore()
  store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H })
  const u = proxied(RELAY)
  const once = store.add(u)
  assert.equal(once, `${u}&tu=${T1}`)
  assert.equal(store.add(once), once, 'pas de doublon')
  assert.equal(new URL(once).searchParams.getAll('tu').length, 1)
  assert.equal(store.link(SOFIA, 'https://euc13.playlist.ttvnw.net/v1/playlist/x.m3u8'), `${SOFIA}/api/proxy?url=${encodeURIComponent('https://euc13.playlist.ttvnw.net/v1/playlist/x.m3u8')}&isVod=false&tu=${T1}`)
  // Jamais ailleurs : CDN, source perso, Twitch, autres routes de nos
  // serveurs, un /api/proxy d'un autre serveur, l'extension.
  for (const other of [
    CDN_SEG, VOD_PLAYLIST,
    'https://source-perso.example/live/chaine?allow_source=true',
    'https://usher.ttvnw.net/api/channel/hls/chaine.m3u8',
    `${RELAY}/health`, `${WORKER}/api/get-live?name=x`, `${WORKER}/api/token`, `${RELAY}/api/proxy/x.m3u8`,
    'https://autre.example/api/proxy?url=x', 'https://mon-proxy.example/api/proxy?url=x',
    'chrome-extension://abc/api/proxy?url=x', 'pas une adresse', '',
  ]) assert.equal(store.add(other), other, other)
  assert.equal(store.add(null), null)
  await settle()
  assert.deepEqual(calls, [], 'jeton connu et frais : aucune demande')
})

test('sans jeton : adresses inchangées, /api/token demandé une fois, en fond', async () => {
  const { store, clock, calls } = makeStore()
  const u = proxied(RELAY)
  assert.equal(store.add(u), u)
  assert.equal(store.add(proxied(WORKER)), proxied(WORKER))
  assert.equal(store.link(RELAY, VOD_PLAYLIST, true), u)
  await settle()
  assert.deepEqual(calls, [`${RELAY}/api/token`], 'une seule demande, au serveur de l’adresse')
  // Le serveur n'en a pas donné : pas de nouvelle demande avant 10 min.
  store.add(u)
  clock.t += 9 * 60_000
  store.add(u)
  await settle()
  assert.equal(calls.length, 1)
  clock.t += 2 * 60_000
  store.add(u)
  await settle()
  assert.equal(calls.length, 2)
})

test('/api/token : jeton reçu, puis ajouté ; 404 → pas avant 1 h', async () => {
  const ok = makeStore({ token: { any: T1 } })
  const u = proxied(RELAY)
  assert.equal(ok.store.add(u), u, 'la première adresse part sans attendre')
  await settle()
  assert.equal(ok.store.add(u), `${u}&tu=${T1}`)
  assert.equal(await ok.store.ready(SOFIA), T1, 'déjà connu : aucune attente')
  assert.equal(ok.calls.length, 1)

  const off = makeStore({ status: 404 })
  assert.equal(await off.store.ready(RELAY), null)
  off.clock.t += 30 * 60_000
  assert.equal(await off.store.ready(RELAY), null)
  assert.equal(off.calls.length, 1, 'fonction coupée : pas redemandé avant 1 h')
  off.clock.t += 31 * 60_000
  await off.store.ready(RELAY)
  assert.equal(off.calls.length, 2)
  // Chaque serveur a son délai : le Worker peut être demandé, lui.
  await off.store.ready(WORKER)
  assert.equal(off.calls.at(-1), `${WORKER}/api/token`)
})

test('/api/token sans réponse : abandonné à 4 s, la lecture n’attend pas', { timeout: 15_000 }, async () => {
  assert.equal(ASK_TIMEOUT_MS, 4000)
  const { store, calls } = makeStore({ hang: true })
  const u = proxied(RELAY)
  const t0 = Date.now()
  assert.equal(store.add(u), u, 'adresse rendue tout de suite')
  assert.ok(Date.now() - t0 < 100)
  const got = await store.ready(RELAY)
  const waited = Date.now() - t0
  assert.equal(got, null)
  assert.ok(waited >= 3900 && waited < 6000, `${waited} ms`)
  assert.equal(calls.length, 1, 'une seule demande pour les deux')
})

test('séance de plus de 24 h : jeton expiré remplacé par un plus frais', async () => {
  const { store, clock, calls } = makeStore({ token: { any: T2 } })
  store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H })
  const old = `${proxied(RELAY)}&tu=${T1}`
  // Plus d'1 h : rien à faire.
  clock.t += 22 * H
  assert.equal(store.add(old), old)
  await settle()
  assert.deepEqual(calls, [])
  // Moins d'1 h : un autre demandé en fond, l'adresse garde le sien.
  clock.t += 1.5 * H
  assert.ok(clock.t > Date.parse('2026-12-20T12:00:00Z') + 24 * H - RENEW_MS)
  assert.equal(store.add(old), old)
  await settle()
  assert.deepEqual(calls, [`${RELAY}/api/token`])
  assert.equal(store.current(RELAY), T2)
  // Encore valable : pas touché (les deux valent).
  assert.equal(store.add(old), old)
  // Expiré : remplacé, sans doublon.
  clock.t += 1 * H
  assert.equal(store.add(old), `${proxied(RELAY)}&tu=${T2}`)
})

test('jeton expiré sans rien de plus frais : laissé, un autre demandé', async () => {
  const { store, clock, calls } = makeStore()
  store.note(WORKER, { tu: T1, tuExp: clock.t + H / 2 })
  const old = `${proxied(RELAY)}&tu=${T1}`
  clock.t += H
  assert.equal(store.add(old), old)
  await settle()
  assert.equal(calls.length, 1)
})

test('jeton inconnu (recopié par le serveur dans une playlist) : tel quel', async () => {
  const { store, clock, calls } = makeStore()
  store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H })
  const fromPlaylist = `${proxied(RELAY)}&tu=v1.serveur.0009`
  assert.equal(store.add(fromPlaylist), fromPlaylist)
  await settle()
  assert.deepEqual(calls, [])
})

test('Worker personnel : jamais le jeton des serveurs officiels, ni l’inverse', async () => {
  const { store, clock } = makeStore()
  store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H })
  const mine = proxied(CUSTOM)
  // Lien du Worker personnel passé par un Worker officiel (linksAvoiding) :
  // son jeton ne suit pas.
  assert.equal(store.add(`${mine}&tu=${T1}`), mine, 'jeton officiel retiré')
  assert.equal(store.add(mine), mine)
  store.note(CUSTOM, { tu: TC, tuExp: clock.t + 24 * H })
  assert.equal(store.add(`${mine}&tu=${T1}`), `${mine}&tu=${TC}`)
  assert.equal(store.add(`${proxied(WORKER)}&tu=${TC}`), `${proxied(WORKER)}&tu=${T1}`)
  assert.equal(store.current(CUSTOM), TC)
  assert.equal(store.current(RELAY), T1)
})

test('gardé sur l’appareil : repris au chargement, sauf expiré ou mal formé', async () => {
  const storage = memStorage()
  const a = makeStore({ storage })
  a.store.note(WORKER, { tu: T1, tuExp: a.clock.t + 24 * H })
  const b = createProxyTokens({ groupOf, fetchImpl: async () => json({}), now: () => a.clock.t + H, storage })
  assert.equal(b.current(RELAY), T1)
  const c = createProxyTokens({ groupOf, fetchImpl: async () => json({}), now: () => a.clock.t + 25 * H, storage })
  assert.equal(c.current(RELAY), null)
  storage.setItem('tu_proxy_token', JSON.stringify({ official: { tu: 'a b', exp: a.clock.t + H } }))
  const d = createProxyTokens({ groupOf, fetchImpl: async () => json({}), now: () => a.clock.t, storage })
  assert.equal(d.current(RELAY), null)
  storage.setItem('tu_proxy_token', '{pas du json')
  assert.doesNotThrow(() => createProxyTokens({ groupOf, storage }))
  // Stockage refusé (navigation privée) : en mémoire seulement.
  const refusing = { getItem() { throw new Error('refusé') }, setItem() { throw new Error('refusé') } }
  const e = createProxyTokens({ groupOf, fetchImpl: async () => json({}), now: () => a.clock.t, storage: refusing })
  assert.equal(e.note(WORKER, { tu: T1, tuExp: a.clock.t + H }), true)
  assert.equal(e.current(RELAY), T1)
})

test('jeton refusé (403 X-TU-Token) : plus renvoyé, un autre demandé', async () => {
  const { store, clock, calls } = makeStore({ token: { any: T2 } })
  store.note(WORKER, { tu: T1, tuExp: clock.t + 24 * H })
  const u = `${proxied(RELAY)}&tu=${T1}`
  store.refused(u)
  assert.equal(store.current(RELAY), null)
  await settle()
  assert.deepEqual(calls, [`${RELAY}/api/token`])
  assert.equal(store.add(u), `${proxied(RELAY)}&tu=${T2}`)
})

// ── Redirections ──────────────────────────────────────────────────────────
const realFetch = globalThis.fetch
const listen = (handler) => new Promise((resolve) => {
  const s = http.createServer(handler).listen(0, '127.0.0.1', () => resolve({ base: `http://127.0.0.1:${s.address().port}`, close: () => { s.closeAllConnections(); s.close() } }))
})

test('redirection vers un autre serveur : le jeton ne suit pas, le sien n’est pas gardé', async () => {
  const seen = []
  const other = await listen((req, res) => {
    seen.push(req.url)
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify({ tu: T2, tuExp: Date.now() + 24 * H }))
  })
  const ours = await listen((req, res) => { res.writeHead(302, { Location: other.base + req.url }); res.end() })
  try {
    const store = createProxyTokens({ groupOf: (u) => (new URL(u).origin === ours.base ? { group: 'official', base: ours.base } : null), fetchImpl: realFetch })
    // GET /api/token redirigé : pas suivi, rien de gardé.
    assert.equal(await store.ask(ours.base), false)
    assert.equal(store.current(ours.base), null)
    // Requête avec le jeton : échoue, l'autre serveur ne voit rien.
    store.note(ours.base, { tu: T1, tuExp: Date.now() + 24 * H })
    const link = store.link(ours.base, VOD_PLAYLIST, true)
    assert.equal(tokenOf(link), T1)
    await assert.rejects(realFetch(link, tokenInit(link, { cache: 'no-store' })))
    assert.deepEqual(seen, [])
    // Réponse JSON arrivée d'ailleurs (liens d'un direct ou d'une VOD).
    const res = await realFetch(`${ours.base}/api/get-m3u8?id=1`)
    assert.equal(store.note(ours.base, await res.json(), res.url), false)
    assert.equal(store.current(ours.base), T1)
  } finally { ours.close(); other.close() }
})

test('note : réponse d’un serveur du même groupe acceptée, tokenInit sans jeton inchangé', () => {
  const { store, clock } = makeStore()
  const t = (tu) => ({ tu, tuExp: clock.t + 24 * H })
  assert.equal(store.note(WORKER, t(T1), `${WORKER}/api/get-live?name=x`), true)
  assert.equal(store.note(WORKER, t(T1), `${RELAY}/api/get-live?name=x`), true, 'entre nos serveurs')
  assert.equal(store.note(WORKER, t(T2), 'https://ailleurs.example/api/get-live'), false)
  assert.equal(store.note(CUSTOM, t(TC), `${WORKER}/api/get-live`), false, 'autre groupe')
  assert.equal(store.note(WORKER, t(T1), ''), true, 'adresse inconnue')
  const init = { cache: 'no-store' }
  assert.equal(tokenInit(proxied(RELAY), init), init)
  assert.deepEqual(tokenInit(`${proxied(RELAY)}&tu=${T1}`, init), { cache: 'no-store', redirect: 'error' })
})

// ── api.js et player.js ───────────────────────────────────────────────────
const storage = new Map()
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => { storage.set(k, String(v)) },
  removeItem: (k) => { storage.delete(k) },
  key: (i) => [...storage.keys()][i] ?? null,
  get length() { return storage.size },
}
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true } }

/** 'token' : les serveurs donnent un jeton (comme le Worker en mode
 *  « count ») ; 'none' : aucun, et /api/token répond 404 (serveur d'avant,
 *  ou fonction coupée). */
let net = 'token'
let sent = []
/** Workers injoignables (quota du jour : échec réseau, sans en-tête CORS). */
let workersDown = false
const tokenOfBase = { [WORKER]: T1, [FALLBACK]: T1, [RELAY]: T1, [SOFIA]: T1 }
globalThis.fetch = async (input) => {
  const url = new URL(String(input))
  sent.push(`${url.origin}${url.pathname}`)
  if (workersDown && (url.origin === WORKER || url.origin === FALLBACK) && url.pathname !== '/') throw new TypeError('Failed to fetch')
  const tu = net === 'token' ? tokenOfBase[url.origin] : null
  const withTu = (body) => (tu ? { ...body, tu, tuExp: Date.now() + 24 * H } : body)
  const link = (base, target, vod) => `${proxied(base, target, vod)}${tu ? `&tu=${tu}` : ''}`
  if (url.pathname === '/health' || url.pathname === '/') return json({ relay: 'ok' })
  if (url.pathname === '/api/token') return tu ? json(withTu({})) : json({ error: 'Not found' }, 404)
  if (url.pathname === '/api/get-m3u8' || url.pathname === '/api/recover-resolve') {
    return json(withTu({ links: { '1080p60': link(url.origin, VOD_PLAYLIST, true) }, variants: {} }))
  }
  if (url.pathname === '/api/get-live') {
    return json(withTu({ links: { Auto: link(url.origin, 'https://usher.ttvnw.net/api/channel/hls/chaine.m3u8', false) }, variants: {}, source: 'twitch' }))
  }
  if (url.pathname === '/api/sources') return json({ sources: [{ id: 'bg', url: SOFIA }, { id: 'twitch' }] })
  return json({ error: 'inattendu' }, 500)
}

let n = 0
async function freshApi(mode) {
  net = mode
  sent = []
  storage.clear()
  const mod = await import(`../public/assets/js/api.js?n=${++n}`)
  await settle()
  return mod
}

test('api.js : jeton lu dans la réponse du Worker, gardé par les liens déplacés', async () => {
  const api = await freshApi('token')
  const data = await api.getVodLinks('123')
  const link = data.links['1080p60']
  assert.equal(new URL(link).origin, RELAY, 'lien du Worker passé au relais')
  assert.equal(tokenOf(link), T1, 'jeton gardé')
  assert.equal(new URL(link).searchParams.getAll('tu').length, 1)
  // Gardé, puis ajouté aux adresses fabriquées par le site.
  assert.ok(storage.get('tu_proxy_token')?.includes(T1))
  const init = api.fixProxiedUrl(`${RELAY}/api/init-0.mp4`, link)
  assert.equal(new URL(init).searchParams.get('url'), VOD_PLAYLIST.replace('index-dvr.m3u8', 'init-0.mp4'))
  assert.equal(tokenOf(init), T1)
  const sub = api.fixProxiedUrl(LIVE_SUB, `${RELAY}/api/proxy?url=x&isVod=false`)
  assert.equal(tokenOf(sub), T1)
  assert.equal(new URL(sub).searchParams.get('url'), LIVE_SUB, 'adresse cible intacte')
  assert.equal(api.proxyLink(SOFIA, VOD_PLAYLIST, true), `${proxied(SOFIA)}&tu=${T1}`)
  // Relais → Sofia (moveRelay) : la même adresse, avec un jeton.
  const moved = api.linkMoved(proxied(RELAY), RELAY, SOFIA)
  assert.equal(moved, `${proxied(SOFIA)}&tu=${T1}`)
  assert.equal(api.linkMoved(link, RELAY, SOFIA), link.replace(RELAY, SOFIA), 'pas de doublon')
  // Rien ailleurs.
  assert.equal(api.withProxyToken(CDN_SEG), CDN_SEG)
  assert.equal(api.fixProxiedUrl(CDN_SEG, link), CDN_SEG)
  assert.equal(await api.proxyTokenReady(RELAY), T1)
  assert.ok(!sent.includes(`${RELAY}/api/token`), 'jeton reçu avec les liens : rien à demander')
})

test('api.js : jeton lu chez le relais d’un autre pays', async () => {
  const api = await freshApi('token')
  // Source « bg » en tête de l'ordre (liste par défaut) : demandée au relais
  // lui-même, pas au Worker.
  const live = await api.getLive('chaine')
  assert.equal(new URL(live.links.Auto).origin, SOFIA)
  assert.ok(sent.includes(`${SOFIA}/api/get-live`))
  assert.ok(!sent.includes(`${WORKER}/api/get-live`) && !sent.includes(`${FALLBACK}/api/get-live`))
  assert.equal(api.withProxyToken(proxied(RELAY)), `${proxied(RELAY)}&tu=${T1}`, 'gardé, valable chez les autres relais')
  assert.ok(!sent.some((x) => x.endsWith('/api/token')), 'pris dans la réponse, pas demandé à part')
})

test('api.js : jeton lu dans les liens des VODs donnés par les relais (Workers injoignables)', async () => {
  workersDown = true
  try {
    const api = await freshApi('token')
    const data = await api.getVodLinks('123')
    assert.equal(new URL(data.links['1080p60']).origin, RELAY)
    assert.ok(sent.includes(`${RELAY}/api/get-m3u8`))
    assert.equal(api.withProxyToken(proxied(SOFIA)), `${proxied(SOFIA)}&tu=${T1}`)
    assert.ok(!sent.some((x) => x.endsWith('/api/token')), 'pris dans la réponse, pas demandé à part')
  } finally {
    workersDown = false
  }
})

test('api.js : aucun jeton donné → adresses exactement comme avant', async () => {
  const api = await freshApi('none')
  const data = await api.getVodLinks('123')
  const link = data.links['1080p60']
  assert.equal(link, proxied(RELAY), 'lien du Worker passé au relais, sans rien de plus')
  assert.equal(api.fixProxiedUrl(`${RELAY}/api/init-0.mp4`, link), proxied(RELAY, VOD_PLAYLIST.replace('index-dvr.m3u8', 'init-0.mp4')))
  assert.equal(api.fixProxiedUrl(LIVE_SUB, `${RELAY}/api/proxy?url=x&isVod=false`), proxied(RELAY, LIVE_SUB, false))
  assert.equal(api.linkMoved(proxied(RELAY), RELAY, SOFIA), proxied(SOFIA))
  assert.equal(api.proxyLink(SOFIA, VOD_PLAYLIST, true), proxied(SOFIA))
  assert.equal(api.withProxyToken(proxied(RELAY)), proxied(RELAY))
  assert.equal(await api.proxyTokenReady(WORKER), null)
  await settle()
  // Une demande par serveur au plus, et pas de nouvelle avant 1 h (404).
  const asks = sent.filter((s) => s.endsWith('/api/token'))
  assert.ok(asks.length >= 1 && asks.length === new Set(asks).size, asks.join(', '))
  for (let i = 0; i < 5; i++) api.withProxyToken(proxied(RELAY))
  await settle()
  assert.equal(sent.filter((s) => s.endsWith('/api/token')).length, asks.length)
  assert.equal(storage.get('tu_proxy_token') ?? null, null, 'rien gardé')
})

test('player.js : liveRequestUrl ajoute le jeton aux requêtes du proxy, pas au CDN', async () => {
  net = 'token'
  storage.clear()
  const { liveRequestUrl, failedProxy } = await import('../public/assets/js/player.js')
  const api = await import('../public/assets/js/api.js')
  await api.getVodLinks('123')
  const pl = `${proxied(RELAY, 'https://euc13.playlist.ttvnw.net/v1/playlist/x.m3u8', false)}`
  // Playlist sans jeton (réécrite avant qu'il soit connu) : ajouté.
  assert.equal(tokenOf(liveRequestUrl(pl, pl)), T1)
  // Segment du CDN : en direct, sans rien.
  assert.equal(liveRequestUrl(CDN_SEG, pl), CDN_SEG)
  // CDN bloqué sur l'appareil : segment par le relais, avec le jeton.
  storage.set('tu_segment_proxy', String(Date.now() + 86_400_000))
  try {
    const seg = liveRequestUrl(CDN_SEG, pl)
    assert.equal(new URL(seg).origin, RELAY)
    assert.equal(new URL(seg).searchParams.get('url'), CDN_SEG)
    assert.equal(tokenOf(seg), T1)
  } finally {
    storage.delete('tu_segment_proxy')
  }
  // 403 « Token required » d'un relais : pas une panne du relais.
  const xhr = (h) => ({ getResponseHeader: (k) => (k.toLowerCase() === 'x-tu-token' ? h : null) })
  const err = (code, h) => ({ url: `${pl}&tu=${T1}`, response: { code }, networkDetails: xhr(h) })
  assert.equal(failedProxy(err(403, 'expired')), null)
  assert.equal(failedProxy(err(403, null)), RELAY, 'un autre 403 du relais : écarté comme avant')
  assert.equal(failedProxy(err(502, null)), RELAY)
})

test('branchements : site, téléchargements, applis externes, app TV LG', () => {
  const api = read('public/assets/js/api.js')
  const player = read('public/assets/js/player.js')
  // Tout /api/proxy fabriqué dans api.js et player.js passe par le jeton.
  for (const [name, src] of [['api.js', api], ['player.js', player]]) {
    const built = src.split('\n').filter((l) => /`\$\{[^}]+\}\/api\/proxy\?url=/.test(l))
    assert.deepEqual(built, [], `${name} : adresse /api/proxy fabriquée sans proxyLink`)
  }
  assert.match(api, /moved = proxyTokens\.add\(/)
  assert.equal(api.match(/noteProxyToken\(base, data, res\.url\)/g)?.length, 2)
  assert.match(api, /noteProxyToken\(relay, data, r\.url\)/)
  // Requêtes de la page avec le jeton : aucune redirection suivie.
  assert.match(api, /fetch\(auto, tokenInit\(auto,/)
  assert.match(api, /fetch\(link, tokenInit\(link,/)
  assert.match(player, /fetchImpl: \(u, init\) => fetch\(u, tokenInit\(u, init\)\)/)
  assert.match(read('public/assets/js/adbackup.js'), /fetch\(url, tokenInit\(url,/)
  assert.match(player, /return withProxyToken\(fixed\)/)
  assert.match(player, /proxyTokenRefused/)
  const download = read('public/assets/js/download.js')
  assert.match(download, /const link = withProxyToken\(url\)\n/)
  assert.equal(download.match(/fetch\(link, tokenInit\(link/g)?.length, 2)
  const main = read('public/assets/js/main.js')
  assert.match(main, /api\.withProxyToken\(link\)/)
  assert.match(main, /fetchPlaylist\(api\.withProxyToken\(url\)/)
  const tv = read('webos/src/websession.js')
  assert.match(tv, /api\.withProxyToken\(proxyLink\(base, usher\)\)/)
  assert.match(tv, /fetchTimeout\(url, api\.tokenInit\(url,/)
  assert.match(tv, /api\.proxyTokenReady\(/)
})
