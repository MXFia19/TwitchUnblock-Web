// Vérifications du jeton de séance du proxy côté serveurs (Worker et relais)
// et de la détection des clients extérieurs, sans réseau (le côté site et
// app TV LG : tools/proxy-token-check.mjs) :
//  - worker.js : délivrance (/api/token, réponses JSON), vérification
//    (valable, absent, faux, expiré, tolérance d'horloge), recopie dans une
//    playlist réécrite, modes (off, count, enforce → 403), clé dérivée comme
//    annoncé (la même que celle confiée aux relais) ;
//  - le vrai relais (relay.mjs, dans un dossier temporaire comme dans
//    l'image) : clé reçue par /minutes, /api/token, refus et en-tête interne
//    retiré, jetons du Worker valables chez lui et inversement, clients
//    rangés par le Worker ;
//  - docker/clients.mjs : agent inconnu, client connu sans jeton (pas
//    extérieur), boucle sur une playlist morte, jeton partagé, faux, expiré,
//    empreintes sans adresse ;
//  - l'alerte Discord : une fois par client et par jour, sans adresse ;
//  - le message à un programme extérieur (talk_agents) : Worker (agent,
//    liste maîtresse, en-tête des relais, adresses du message) et relais
//    (liste reçue par /minutes, adresse retenue, jamais le site, nos apps ni
//    un jeton, liste vidée) ;
//  - la vidéo du refus en mode enforce (msg/blocked.ts) : playlists
//    seulement, jamais au site, pas aux apps dont le jeton est faux ou
//    expiré, Worker et relais (en-tête interne x-tu-ours).
// Lancer : node tools/proxy-token-server-check.mjs (Node 22.13 ou plus).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import http from 'node:http'
import { createHmac } from 'node:crypto'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createClients, knownAgent, netOf, verdict, BAD_MIN, EXPIRED_MIN, LOOP_MIN, SHARED_NETS, UNKNOWN_MIN } from '../docker/clients.mjs'
import { createMinutes, deviceOf, FIELDS } from '../docker/minutes.mjs'

const ROOT = new URL('../', import.meta.url)
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8')
const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

const dir = mkdtempSync(join(tmpdir(), 'tu-token-'))
copyFileSync(new URL('worker.js', ROOT), join(dir, 'worker.mjs'))
for (const f of ['relay', 'live-share', 'minutes', 'clients']) copyFileSync(new URL(`docker/${f}.mjs`, ROOT), join(dir, `${f}.mjs`))
// Une instance du module par Worker simulé (la clé est gardée par instance).
const load = async (tag) => (await import(`${pathToFileURL(join(dir, 'worker.mjs')).href}?${tag}`)).default
const worker = await load('main')

const ANDROID_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Safari/537.36'
const UNKNOWN_UA = 'curl/8.4.0'
const FORM = /^([0-9a-z]{1,11})\.([A-Za-z0-9_-]{8})\.([A-Za-z0-9_-]{22})$/

function fakeD1() {
  const db = new DatabaseSync(':memory:')
  const plain = (args) => args.map((v) => (typeof v === 'boolean' ? Number(v) : v === undefined ? null : v))
  const exec = (sql, args) => {
    const st = db.prepare(sql)
    if (/\bRETURNING\b/i.test(sql) || /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)) return { success: true, results: st.all(...args).map((r) => ({ ...r })), meta: { changes: 0 } }
    return { success: true, results: [], meta: { changes: Number(st.run(...args).changes) } }
  }
  const statement = (sql, args = []) => ({
    sql, args, bind: (...a) => statement(sql, plain(a)),
    first: async (col) => { const row = exec(sql, args).results[0] ?? null; return col ? (row ? row[col] : null) : row },
    all: async () => exec(sql, args), run: async () => exec(sql, args),
  })
  return { sqlite: db, prepare: (sql) => statement(sql), batch: async (list) => list.map((s) => exec(s.sql, s.args)) }
}

const env = { DB: fakeD1(), OFFICIAL_ADMIN_TWITCH_IDS: '42' }
const pending = []
const ctx = { waitUntil(p) { pending.push(p) }, passThroughOnException() {} }
const settle = async () => { while (pending.length) await pending.shift() }
const ask = (path, init, e = env, w = worker) => w.fetch(new Request(`https://w.test${path}`, init), e, ctx)
const owner = (body) => ({ method: body ? 'POST' : 'GET', headers: { Authorization: 'Bearer owner', ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
const setMode = async (mode) => { const r = await ask('/api/admin/proxy-token', owner({ mode })); await settle(); return r }

// Réseau simulé : jetons Twitch, Twitch (GQL, usher, CDN), webhook Discord,
// relais « *.test » ; le relais local passe par le vrai réseau local.
const realFetch = globalThis.fetch
const discord = []
const relayAnswers = new Map()   // origine → () => réponse JSON de /minutes
const relayBodies = []
const MASTER = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1,RESOLUTION=1280x720,VIDEO="720p60"\nhttps://video-weaver.fra02.hls.ttvnw.net/v1/playlist/A.m3u8\n'
globalThis.fetch = async (input, init = {}) => {
  const u = String(input?.url ?? input)
  if (u.includes('id.twitch.tv')) {
    const t = /(?:OAuth|Bearer) (\w+)/.exec(new Headers(init?.headers).get('Authorization') || '')?.[1]
    const who = { owner: ['42', 'uyvqdqrz614y5wx5l4kev6c4ln7u9a'], other: ['7', 'uyvqdqrz614y5wx5l4kev6c4ln7u9a'] }[t]
    return who ? Response.json({ user_id: who[0], login: t, client_id: who[1], expires_in: 9999, scopes: [] }) : Response.json({}, { status: 401 })
  }
  if (u.startsWith('https://gql.twitch.tv/')) {
    return Response.json({ data: { streamPlaybackAccessToken: { value: '{"geoblock_reason":""}', signature: 'sig' }, user: { profileImageURL: '', broadcastSettings: { title: 'Titre', game: null } } } })
  }
  if (u.startsWith('https://usher.ttvnw.net/')) return new Response(MASTER, { headers: { 'Content-Type': 'application/vnd.apple.mpegurl' } })
  if (u.startsWith('https://d3vd9lfkzbru3h.cloudfront.net/')) return new Response(null, { status: 200 })
  if (/\.cloudfront\.net\/|vod-[a-z-]+\.twitch\.tv\//.test(u)) return new Response(null, { status: 404 })
  if (u.startsWith('https://twitchunblock.tech/assets/msg/')) return new Response(new Uint8Array([0x47, 0x40, 0x11, 0x10]))
  if (u.startsWith('https://discord.com/api/webhooks/')) { discord.push(JSON.parse(init.body)); return Response.json({ id: '1' }) }
  const relay = [...relayAnswers.keys()].find((o) => u.startsWith(`${o}/`))
  if (relay) { relayBodies.push({ to: relay, body: JSON.parse(init.body) }); return Response.json(relayAnswers.get(relay)()) }
  return realFetch(input, init)
}

/** Clé attendue, recalculée ici : HMAC-SHA256(d de la clé VAPID, « tu-proxy-token-v1 »). */
function expectedKey() {
  const v = JSON.parse(env.DB.sqlite.prepare(`SELECT value FROM kv WHERE key = 'push_vapid'`).get().value)
  return createHmac('sha256', Buffer.from(v.jwk.d, 'base64url')).update('tu-proxy-token-v1').digest()
}
const sign = (key, body) => `${body}.${createHmac('sha256', key).update(body).digest().subarray(0, 16).toString('base64url')}`
const craft = (key, exp) => sign(key, `${exp.toString(36)}.AAAAAAAA`)

const keyServer = http.createServer(async (req, res) => {
  const r = await ask(req.url)
  res.writeHead(r.status, { 'Content-Type': 'application/json' }); res.end(await r.text())
})
await new Promise((r) => keyServer.listen(0, '127.0.0.1', r))
const KEYS = `http://127.0.0.1:${keyServer.address().port}`
const PORT = 20000 + Math.floor(Math.random() * 20000)
const RELAY = `http://127.0.0.1:${PORT}`
let relay = null
after(() => { relay?.kill(); keyServer.close(); globalThis.fetch = realFetch; try { rmSync(dir, { recursive: true, force: true }) } catch {} })

// ── Worker ────────────────────────────────────────────────────────────────
let TOKEN = null
test('délivrance : /api/token, forme, 24 h, clé dérivée comme annoncé', async () => {
  const r = await ask('/api/token')
  assert.equal(r.status, 200)
  assert.equal(r.headers.get('Access-Control-Allow-Origin'), '*')
  assert.equal(r.headers.get('Cache-Control'), 'no-store')
  const { tu, tuExp } = await r.json()
  const m = FORM.exec(tu)
  assert.ok(m, tu)
  assert.ok(tu.length <= 80)
  assert.ok(Math.abs(tuExp - (Date.now() + 24 * 3600_000)) < 10_000)
  assert.equal(parseInt(m[1], 36), tuExp)
  assert.equal(tu, sign(expectedKey(), `${m[1]}.${m[2]}`), 'même clé que celle confiée aux relais')
  assert.notEqual((await (await ask('/api/token')).json()).tu, tu, 'un jeton nouveau à chaque fois')
  assert.equal((await ask('/api/token', { method: 'POST' })).status, 405)
  TOKEN = tu
})

test('mode : count par défaut, réservé au propriétaire, mode inconnu refusé', async () => {
  const g = await (await ask('/api/admin/proxy-token', owner())).json()
  assert.deepEqual(g, { mode: 'count', key: true, from: 'vapid' })
  assert.equal((await ask('/api/admin/proxy-token', { method: 'POST', headers: { Authorization: 'Bearer other' }, body: '{"mode":"enforce"}' })).status, 403)
  assert.equal((await ask('/api/admin/proxy-token', { method: 'POST', body: '{"mode":"enforce"}' })).status, 401)
  assert.equal((await setMode('strict')).status, 400)
  assert.equal((await (await ask('/api/admin/proxy-token', owner())).json()).mode, 'count')
})

const PLAYLIST = '/api/proxy?url=' + encodeURIComponent('https://usher.ttvnw.net/api/channel/hls/x.m3u8')
const variantOf = async (r) => (await r.text()).split('\n').find((l) => l.includes('video-weaver'))
test('count : servi comme avant ; jeton valable recopié dans la playlist réécrite, pas les autres', async () => {
  const plain = await ask(PLAYLIST)
  assert.equal(plain.status, 200)
  assert.equal(plain.headers.get('x-tu-token'), null, 'pas d’en-tête interne sur le Worker')
  assert.equal(await variantOf(plain), `https://w.test/api/proxy?url=${encodeURIComponent('https://video-weaver.fra02.hls.ttvnw.net/v1/playlist/A.m3u8')}&isVod=false`)
  const ok = await ask(`${PLAYLIST}&tu=${encodeURIComponent(TOKEN)}`)
  assert.ok((await variantOf(ok)).endsWith(`&isVod=false&tu=${encodeURIComponent(TOKEN)}`))
  const forged = TOKEN.slice(0, -1) + (TOKEN.endsWith('A') ? 'B' : 'A')
  for (const bad of [forged, 'n-importe-quoi', craft(expectedKey(), Date.now() - 3600_000)]) {
    const r = await ask(`${PLAYLIST}&tu=${encodeURIComponent(bad)}`)
    assert.equal(r.status, 200, 'count : servi quand même')
    assert.ok(!(await variantOf(r)).includes('tu='), 'jamais recopié')
  }
})

test('réponses JSON : jeton à la racine et dans les liens du proxy de ce serveur', async () => {
  const live = await (await ask('/api/get-live?name=chaine&source=twitch&only=1')).json()
  assert.match(live.tu, FORM)
  assert.ok(live.tuExp > Date.now())
  for (const link of Object.values(live.links)) assert.ok(link.startsWith('https://w.test/api/proxy?') && link.endsWith(`&tu=${encodeURIComponent(live.tu)}`), link)
  assert.ok(live.best.endsWith(`&tu=${encodeURIComponent(live.tu)}`))
  assert.equal(live.thumbnail, 'https://static-cdn.jtvnw.net/previews-ttv/live_user_chaine-640x360.jpg', 'les autres adresses ne changent pas')
  const rec = await (await ask('/api/recover-resolve?login=chaine&streamID=123&epoch=1700000000')).json()
  assert.ok(rec.links.Source.endsWith(`&isVod=true&tu=${encodeURIComponent(rec.tu)}`))
  const direct = await (await ask('/api/recover-resolve?login=chaine&streamID=123&epoch=1700000000&proxy=false')).json()
  assert.ok(!direct.links.Source.includes('tu='), 'adresse du CDN : pas de jeton')
  assert.equal((await ask('/api/get-live?name=a%20b')).status, 400)
})

test('enforce : 403 « Token required » sans jeton valable, et seulement là', async () => {
  const r = await setMode('enforce')
  assert.equal((await r.json()).mode, 'enforce')
  const key = expectedKey(), now = Date.now()
  const cases = [['', 'none'], ['abc', 'bad'], [TOKEN.slice(0, -2) + 'xx', 'bad'], [craft(key, now - 10 * 60_000), 'expired'], [craft(key, now + 48 * 3600_000), 'bad']]
  for (const [tu, why] of cases) {
    // Depuis le site : toujours le refus (les autres : test « vidéo du refus »).
    const res = await ask(`${PLAYLIST}${tu ? `&tu=${encodeURIComponent(tu)}` : ''}`, { headers: { Origin: 'https://twitchunblock.tech' } })
    assert.equal(res.status, 403, why)
    assert.equal(await res.text(), 'Token required')
    assert.equal(res.headers.get('X-TU-Token'), why)
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), '*')
    assert.match(res.headers.get('Access-Control-Expose-Headers'), /\bX-TU-Token\b/)
  }
  // Valable, ou juste expiré dans la tolérance d'horloge (5 min).
  for (const tu of [TOKEN, craft(key, now - 2 * 60_000)]) assert.equal((await ask(`${PLAYLIST}&tu=${encodeURIComponent(tu)}`)).status, 200)
  await settle()
  const audit = env.DB.sqlite.prepare(`SELECT meta FROM kv WHERE key LIKE 'audit_%'`).all().map((x) => JSON.parse(x.meta))
  assert.ok(audit.some((a) => a.what === 'proxy.mode' && a.detail === 'enforce'), 'noté au journal d’audit')
  await setMode('count')
})

test('off : rien de délivré ni de vérifié', async () => {
  await setMode('off')
  assert.equal((await ask('/api/token')).status, 404)
  const live = await (await ask('/api/get-live?name=chaine&source=twitch&only=1')).json()
  assert.equal(live.tu, undefined)
  assert.ok(!live.links.Auto.includes('tu='))
  const r = await ask(`${PLAYLIST}&tu=abc`)
  assert.equal(r.status, 200)
  assert.ok(!(await variantOf(r)).includes('tu='))
  await setMode('count')
})

test('sans clé (Worker de secours sans base) : comme avant ; PROXY_TOKEN_KEY : sa propre clé', async () => {
  const bare = await load('bare')
  const none = {}
  assert.equal((await ask('/api/token', undefined, none, bare)).status, 404)
  const live = await (await ask('/api/get-live?name=chaine&source=twitch&only=1', undefined, none, bare)).json()
  assert.equal(live.tu, undefined)
  assert.equal((await ask(`${PLAYLIST}&tu=abc`, undefined, none, bare)).status, 200)
  // Secret trop court : ignoré.
  const short = await load('short')
  assert.equal((await ask('/api/token', undefined, { PROXY_TOKEN_KEY: 'court' }, short)).status, 404)
  const own = await load('own')
  const secretEnv = { PROXY_TOKEN_KEY: 'x'.repeat(40), PROXY_TOKEN_MODE: 'enforce' }
  const { tu } = await (await ask('/api/token', undefined, secretEnv, own)).json()
  const key = createHmac('sha256', Buffer.from('x'.repeat(40))).update('tu-proxy-token-v1').digest()
  const m = FORM.exec(tu)
  assert.equal(tu, sign(key, `${m[1]}.${m[2]}`))
  // Une autre clé que celle de la base : le jeton du Worker principal y est faux.
  const r = await ask(`${PLAYLIST}&tu=${encodeURIComponent(TOKEN)}`, undefined, secretEnv, own)
  assert.equal(r.headers.get('X-TU-Token'), 'bad')
})

// ── Relais ────────────────────────────────────────────────────────────────
async function startRelay() {
  relay = spawn(process.execPath, [join(dir, 'relay.mjs')], { env: { ...process.env, RELAY_PORT: String(PORT), STATS_WORKER: KEYS, NTFY_WORKER: '', LIVE_SOURCE: '', DISCORD_BOT_TOKEN: '', ALLOWED_ORIGINS: '' }, stdio: ['ignore', 'pipe', 'inherit'] })
  relay.log = ''
  relay.stdout.on('data', (d) => { relay.log += d })
  for (let i = 0; i < 100; i++) {
    try { if ((await realFetch(`${RELAY}/health`)).ok) return } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('relais muet')
}
const onRelay = (path, ua = UNKNOWN_UA) => realFetch(`${RELAY}${path}`, { headers: { 'User-Agent': ua } })
const FOREIGN = '/api/proxy?url=' + encodeURIComponent('https://example.com/x')

test('relais : clé reçue par /minutes ; /api/token ; refus et en-tête interne', async () => {
  await startRelay()
  assert.equal((await onRelay('/api/token')).status, 404, 'pas encore de clé')
  assert.equal(await (await onRelay(FOREIGN)).text(), 'Hôte non autorisé', 'sans clé : comme avant')
  env.STATS_RELAYS = `r1=${RELAY}`
  assert.equal((await ask('/api/admin/dashboard', owner())).status, 200)
  const t = await onRelay('/api/token')
  assert.equal(t.status, 200)
  const { tu } = await t.json()
  const m = FORM.exec(tu)
  assert.equal(tu, sign(expectedKey(), `${m[1]}.${m[2]}`), 'la clé du Worker')
  assert.match(relay.log, /jeton du proxy : count/)
  assert.ok(!relay.log.includes(expectedKey().toString('base64url')), 'jamais la clé au journal')

  // count : servi comme avant (ici : hôte refusé par le proxy), sans en-tête interne.
  const plain = await onRelay(FOREIGN)
  assert.equal(await plain.text(), 'Hôte non autorisé')
  assert.equal(plain.headers.get('x-tu-token'), null)

  await setMode('enforce')
  const refused = await onRelay(FOREIGN)
  assert.equal(refused.status, 403)
  assert.equal(await refused.text(), 'Token required')
  assert.equal(refused.headers.get('x-tu-token'), 'none', 'montré sur le refus')
  assert.match(refused.headers.get('access-control-expose-headers'), /X-TU-Token/)
  // Jeton du Worker valable chez le relais : servi (hôte refusé), sans en-tête.
  const okRelay = await onRelay(`${FOREIGN}&tu=${encodeURIComponent(TOKEN)}`)
  assert.equal(await okRelay.text(), 'Hôte non autorisé')
  assert.equal(okRelay.headers.get('x-tu-token'), null, 'en-tête interne retiré')
  // Jeton du relais valable chez le Worker.
  assert.equal(await (await ask(`${FOREIGN}&tu=${encodeURIComponent(tu)}`)).text(), 'Hôte non autorisé')
  assert.equal(await (await ask(FOREIGN)).text(), 'Token required')
  assert.equal((await onRelay(`${FOREIGN}&tu=abc`)).headers.get('x-tu-token'), 'bad')

  // Les clients comptés par le relais, rangés par le Worker.
  const j = await (await ask('/api/admin/dashboard', owner())).json()
  assert.deepEqual(j.token, { mode: 'enforce', key: true, from: 'vapid' })
  const row = j.clients.find((c) => c.src === 'r1')
  assert.ok(row, 'heure du relais rangée')
  assert.ok(row.dev.other.none >= 1 && row.dev.other.ok >= 1 && row.dev.other.bad >= 1 && row.dev.other.off >= 1, JSON.stringify(row.dev.other))
  assert.ok(!JSON.stringify(j.clients).includes('127.0.0.1'), 'aucune adresse')
  await setMode('count')
  assert.equal(await (await onRelay(FOREIGN)).text(), 'Hôte non autorisé', 'retour en count')
  await setMode('off')
  assert.equal((await onRelay('/api/token')).status, 404, 'off : le relais oublie la clé')
  assert.match(relay.log, /jeton du proxy : off/)
  await setMode('count')
})

test('relevé : clé seulement en https (ou sur la machine), corps sous 1 Ko', async () => {
  relayAnswers.set('https://s.test', () => ({ boot: 1, version: null, hours: {} }))
  relayAnswers.set('http://n.test', () => ({ boot: 1, version: null, hours: {} }))
  env.STATS_RELAYS = 's=https://s.test,n=http://n.test'
  relayBodies.length = 0
  await ask('/api/admin/dashboard', owner())
  const s = relayBodies.find((b) => b.to === 'https://s.test').body, n = relayBodies.find((b) => b.to === 'http://n.test').body
  assert.equal(s.tm, 'count')
  assert.equal(s.tk, expectedKey().toString('base64url'))
  assert.deepEqual(n, { from: n.from, tm: 'off', ta: [] })
  assert.deepEqual(s.ta, [])
  const biggest = JSON.stringify({ from: '2026-12-20T13', tk: s.tk, tm: 'enforce', ta: Array.from({ length: 8 }, () => 'a'.repeat(60)) })
  assert.ok(Buffer.byteLength(biggest) < 1024)
  assert.match(read('docker/relay.mjs'), /const body = await readBody\(req, 1024\)/)
})

// ── Message à un programme extérieur (talk_agents) ────────────────────────
const TALK_UA = 'OutsideApp/2.1 (Windows)'
const setTalk = (list) => env.DB.sqlite.prepare(`INSERT INTO kv (key, value, meta, expires) VALUES ('talk_agents', ?, NULL, NULL)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(JSON.stringify(list))
const withUa = (ua, extra = {}) => ({ headers: { 'User-Agent': ua, ...extra } })
const viaProxy = (u) => `/api/proxy?url=${encodeURIComponent(u)}`
const VARIANT = viaProxy('https://video-weaver.fra02.hls.ttvnw.net/v1/playlist/A.m3u8')
const USHER = viaProxy('https://usher.ttvnw.net/api/channel/hls/x.m3u8?allow_source=true')
const isTalk = (text) => /https:\/\/twitchunblock\.tech\/assets\/msg\/talk\.ts\?n=\d+/.test(text)

test('message (Worker) : agent de la liste → vidéo en boucle, maîtresse pour usher ; les autres comme avant', async () => {
  setTalk(['OutsideApp', 'x', 42, 'outsideapp'])   // trop court, pas un texte, doublon : écartés
  const w = await load('talk-worker')
  const r = await ask(VARIANT, withUa(TALK_UA), env, w)
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type'), /mpegurl/)
  assert.equal(r.headers.get('cache-control'), 'no-store')
  const text = await r.text()
  const n = Number(/#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(text)?.[1])
  assert.ok(Math.abs(n - Math.floor(Date.now() / 10_000)) <= 1, text)
  assert.match(text, new RegExp(`#EXT-X-DISCONTINUITY-SEQUENCE:${n}\n`))
  assert.match(text, /#EXT-X-TARGETDURATION:10\n/)
  assert.equal(text.match(/#EXT-X-DISCONTINUITY\n#EXTINF:10\.000,\nhttps:\/\/twitchunblock\.tech\/assets\/msg\/talk\.ts\?n=\d+/g)?.length, 3)
  assert.ok(!/#EXT-X-ENDLIST/.test(text), 'un direct, sans fin')
  assert.ok(isTalk(await (await ask(VARIANT, withUa('my outsideapp build'), env, w)).text()), 'casse ignorée, nom n’importe où')

  // usher : maîtresse à une qualité → variante repère → message, même avec un autre agent.
  const master = await (await ask(USHER, withUa(TALK_UA), env, w)).text()
  assert.match(master, /^#EXTM3U\n/)
  assert.match(master, /#EXT-X-STREAM-INF:[^\n]*RESOLUTION=1280x720/)
  const variant = master.split('\n').find((l) => l.startsWith('https://w.test/api/proxy?url='))
  assert.ok(variant, master)
  assert.ok(isTalk(await (await ask(variant.slice('https://w.test'.length), withUa('VLC/3.0.20 LibVLC/3.0.20'), env, w)).text()))
  // Segment du message passé par le proxy : la vidéo, en MPEG-TS.
  const seg = await ask(viaProxy('https://twitchunblock.tech/assets/msg/talk.ts?n=5'), withUa(ANDROID_UA), env, w)
  assert.equal(seg.headers.get('content-type'), 'video/mp2t')
  assert.equal(new Uint8Array(await seg.arrayBuffer())[0], 0x47)

  // Les autres : comme avant (ici, hôte refusé par le proxy).
  for (const ua of [ANDROID_UA, UNKNOWN_UA, '']) assert.equal(await (await ask(FOREIGN, withUa(ua), env, w)).text(), 'Hôte non autorisé', ua)
  // En-tête interne des relais.
  assert.ok(isTalk(await (await ask(FOREIGN, withUa(UNKNOWN_UA, { 'x-tu-talk': '1' }), env, w)).text()))
  // Liste illisible : rien.
  env.DB.sqlite.prepare(`UPDATE kv SET value = '{oops' WHERE key = 'talk_agents'`).run()
  assert.equal(await (await ask(FOREIGN, withUa(TALK_UA), env, await load('talk-bad'))).text(), 'Hôte non autorisé')
})

test('message (relais) : liste du Worker ; agent puis même adresse sous un autre nom ; jamais le site, nos apps ni un jeton', async () => {
  env.STATS_RELAYS = `r1=${RELAY}`
  // Avant la liste : comme avant, et rien de retenu.
  assert.equal(await (await onRelay(FOREIGN, TALK_UA)).text(), 'Hôte non autorisé')
  setTalk(['OutsideApp'])
  assert.equal((await ask('/api/admin/dashboard', owner(), env, await load('talk-push'))).status, 200)
  assert.match(relay.log, /message aux programmes extérieurs : 1 nom\(s\)/)
  assert.ok(isTalk(await (await onRelay(FOREIGN, TALK_UA)).text()), 'agent de la liste')
  // Même adresse (127.0.0.1), autre agent inconnu, ni Origin ni jeton : retenue.
  assert.ok(isTalk(await (await onRelay(FOREIGN, UNKNOWN_UA)).text()), 'adresse retenue')
  const plain = async (init) => (await realFetch(`${RELAY}${FOREIGN}`, init)).text()
  assert.equal(await plain({ headers: { 'User-Agent': ANDROID_UA } }), 'Hôte non autorisé', 'notre app (agent connu)')
  assert.equal(await plain({ headers: { 'User-Agent': UNKNOWN_UA, Origin: 'https://twitchunblock.tech' } }), 'Hôte non autorisé', 'le site')
  assert.equal(await (await onRelay(`${FOREIGN}&tu=${encodeURIComponent(TOKEN)}`)).text(), 'Hôte non autorisé', 'un jeton de séance')
  assert.equal(await plain({ headers: { 'User-Agent': UNKNOWN_UA, 'X-Forwarded-For': '192.0.2.7' } }), 'Hôte non autorisé', 'une autre adresse')
  // Liste vidée : plus rien, ni l'agent ni l'adresse retenue.
  setTalk([])
  await ask('/api/admin/dashboard', owner(), env, await load('talk-clear'))
  assert.match(relay.log, /message aux programmes extérieurs : 0 nom\(s\)/)
  assert.equal(await (await onRelay(FOREIGN, TALK_UA)).text(), 'Hôte non autorisé')
  assert.equal(await (await onRelay(FOREIGN, UNKNOWN_UA)).text(), 'Hôte non autorisé')
  assert.ok(!relay.log.includes('127.0.0.1'), 'jamais d’adresse au journal')
})

// ── Vidéo du refus en mode enforce (msg/blocked.ts) ──────────────────────
const isBlocked = (text) => /https:\/\/twitchunblock\.tech\/assets\/msg\/blocked\.ts\?n=\d+/.test(text)
const withTu = (path, tu) => `${path}${tu ? `&tu=${encodeURIComponent(tu)}` : ''}`
const TWITCH_SEGMENT = viaProxy('https://video-edge-c1.fra02.abs.hls.ttvnw.net/v1/segment/A.ts')

test('vidéo du refus (Worker) : playlist sans jeton, jamais au site, pas à une app au jeton faux ou expiré', async () => {
  await setMode('enforce')
  const key = expectedKey(), now = Date.now()
  const stale = craft(key, now - 10 * 60_000)
  // Sans jeton ni Origin (vieille version d'app, programme) : maîtresse
  // d'usher vers la variante repère, qui donne la boucle.
  const master = await ask(PLAYLIST)
  assert.equal(master.status, 200)
  assert.match(master.headers.get('content-type'), /mpegurl/)
  const mt = await master.text()
  assert.match(mt, /#EXT-X-STREAM-INF:[^\n]*RESOLUTION=1280x720/)
  const variant = mt.split('\n').find((l) => l.startsWith('https://w.test/api/proxy?url='))
  assert.ok(variant && decodeURIComponent(variant).endsWith('/assets/msg/blocked.m3u8'), mt)
  const loop = await (await ask(variant.slice('https://w.test'.length))).text()
  assert.ok(isBlocked(loop) && !isTalk(loop), loop)
  assert.equal(loop.match(/#EXTINF:10\.000,\n/g)?.length, 3)
  assert.ok(!/#EXT-X-ENDLIST/.test(loop), 'en boucle, sans fin')
  assert.ok(isBlocked(await (await ask(VARIANT)).text()), 'variante demandée directement')
  // Segment de la vidéo passé par le proxy : la vidéo, en MPEG-TS.
  const seg = await ask(viaProxy('https://twitchunblock.tech/assets/msg/blocked.ts?n=3'))
  assert.equal(seg.headers.get('content-type'), 'video/mp2t')
  assert.equal(new Uint8Array(await seg.arrayBuffer())[0], 0x47)
  // Le site (et ses aperçus, l'app des TV LG) : toujours le refus.
  for (const origin of ['https://twitchunblock.tech', 'https://test-17d298.twitchunblock-web.pages.dev', 'https://w.test', 'file://com.mxfia19.twitchunblock-webos']) {
    for (const tu of ['', 'abc', stale]) assert.equal((await ask(withTu(VARIANT, tu), { headers: { Origin: origin } })).status, 403, `${origin} ${tu}`)
  }
  assert.equal((await ask(VARIANT, { headers: { Origin: 'null', 'User-Agent': 'Mozilla/5.0 (Web0S; Linux/SmartTV)' } })).status, 403, 'TV LG')
  // Sans Origin (une app, pour le Worker) : jeton faux ou expiré → le refus,
  // qui lui fait reprendre un jeton.
  for (const tu of ['abc', stale]) {
    const res = await ask(withTu(VARIANT, tu))
    assert.equal(res.status, 403, tu)
    assert.ok(['bad', 'expired'].includes(res.headers.get('X-TU-Token')))
  }
  // Un autre site : la vidéo, avec ou sans jeton.
  for (const tu of ['', 'abc', stale]) assert.ok(isBlocked(await (await ask(withTu(VARIANT, tu), { headers: { Origin: 'https://other.example' } })).text()), tu)
  assert.ok(isBlocked(await (await ask(VARIANT, { headers: { Origin: 'null' } })).text()), '« null » hors TV LG')
  // Pas une playlist (segment de Twitch, autre hôte) : le refus.
  assert.equal((await ask(TWITCH_SEGMENT)).status, 403)
  assert.equal(await (await ask(FOREIGN)).text(), 'Token required')
  // Jeton valable : la vraie liste.
  const real = await (await ask(withTu(PLAYLIST, TOKEN))).text()
  assert.ok(real.includes('video-weaver') && !isBlocked(real), real)
  // count : jamais la vidéo.
  await setMode('count')
  assert.ok(!isBlocked(await (await ask(PLAYLIST)).text()))
})

test('vidéo du refus (relais) : selon l’origine et l’agent du spectateur (x-tu-ours)', async () => {
  env.STATS_RELAYS = `r1=${RELAY}`
  await setMode('enforce')
  const stale = craft(expectedKey(), Date.now() - 10 * 60_000)
  const onRelayWith = (path, headers) => realFetch(`${RELAY}${path}`, { headers })
  // Programme extérieur (agent inconnu) : la vidéo, avec ou sans jeton.
  for (const tu of ['', 'abc', stale]) assert.ok(isBlocked(await (await onRelay(withTu(VARIANT, tu), UNKNOWN_UA)).text()), tu)
  // Vieille version d'app (agent connu, sans jeton) : la vidéo.
  assert.ok(isBlocked(await (await onRelay(VARIANT, ANDROID_UA)).text()))
  // App à jour au jeton faux ou expiré : le refus, montré.
  for (const tu of ['abc', stale]) {
    const res = await onRelay(withTu(VARIANT, tu), ANDROID_UA)
    assert.equal(res.status, 403, tu)
    assert.ok(['bad', 'expired'].includes(res.headers.get('x-tu-token')))
  }
  // Le site : toujours le refus.
  for (const tu of ['', 'abc']) assert.equal((await onRelayWith(withTu(VARIANT, tu), { 'User-Agent': UNKNOWN_UA, Origin: 'https://twitchunblock.tech' })).status, 403)
  // En-tête interne envoyé par le spectateur : ignoré (le relais refait les siens).
  assert.ok(isBlocked(await (await onRelayWith(VARIANT, { 'User-Agent': UNKNOWN_UA, 'x-tu-ours': 'site' })).text()))
  // Pas une playlist : le refus ; et l'en-tête interne du statut n'est pas
  // montré sur la vidéo.
  assert.equal((await onRelay(TWITCH_SEGMENT, UNKNOWN_UA)).status, 403)
  assert.equal((await onRelay(VARIANT, UNKNOWN_UA)).headers.get('x-tu-token'), null)
  await setMode('count')
})

// ── Clients extérieurs (clients.mjs) ──────────────────────────────────────
test('agents : connus, appareils', () => {
  for (const ua of ['AppleCoreMedia/1.0.0.21A (iPhone; U; CPU OS 17_0 like Mac OS X; fr_fr)', 'TwitchUnblock/412 CFNetwork/1494.0.7 Darwin/23.4.0',
    ANDROID_UA, 'okhttp/4.12.0', 'VLC/3.0.20 LibVLC/3.0.20', 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/87 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    'AirPlay/2.0 (App/82.105.0) MFi_AirPlay_Device (MFiModelGroup/abc)']) assert.ok(knownAgent(ua), ua)
  for (const ua of [UNKNOWN_UA, 'python-requests/2.31', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1', '']) assert.ok(!knownAgent(ua), ua)
  assert.equal(deviceOf('', ANDROID_UA), 'android')
  assert.equal(deviceOf('', 'okhttp/4.12.0'), 'android')
  assert.equal(deviceOf('', UNKNOWN_UA), 'other')
  assert.equal(deviceOf('', 'AirPlay/2.0 (App/82.105.0) MFi_AirPlay_Device (MFiModelGroup/abc)'), 'ios')
  assert.equal(netOf('203.0.113.77'), '203.0.113.0/24')
  assert.equal(netOf('::ffff:203.0.113.77'), '203.0.113.0/24')
  assert.equal(netOf('2001:db8:aa:1::5'), '2001:0db8:00aa::/48')
})

function clock(start = '2026-12-20T13:00:00Z') {
  let t = Date.parse(start)
  return { now: () => t, step: (ms) => { t += ms } }
}
const only = (out) => Object.values(out)[0]

test('agent vraiment inconnu sans Origin, avec du volume : extérieur', () => {
  const c = clock(), m = createClients({ now: c.now })
  for (let i = 0; i < UNKNOWN_MIN; i++) {
    const { outside } = m.see({ ip: '198.51.100.7', ua: UNKNOWN_UA, token: 'none', kind: 'live', subject: 'p:a', status: 200 })
    assert.equal(outside, i === UNKNOWN_MIN - 1, `requête ${i + 1}`)
    c.step(5_200)
  }
  const [x] = only(m.since()).list
  assert.deepEqual([x.why, x.ext, x.req, x.n.none, x.kinds, x.chans], [['unknown'], true, UNKNOWN_MIN, UNKNOWN_MIN, ['live'], 1])
  assert.match(x.id, /^[A-Za-z0-9_-]{8}$/)
  assert.equal(x.ua, UNKNOWN_UA)
  assert.ok(x.last > x.first)
  assert.ok(!JSON.stringify(m.since()).includes('198.51.100'), 'jamais l’adresse')
  // Même volume depuis une origine des nôtres : un navigateur sur notre site.
  const ours = createClients({ now: c.now, ourOrigin: (o) => o === 'https://twitchunblock.tech' })
  for (let i = 0; i < 300; i++) ours.see({ ip: '1.2.3.4', ua: 'Mozilla/5.0 Chrome/131', origin: 'https://twitchunblock.tech', token: 'none' })
  assert.deepEqual(only(ours.since()).list, [])
})

test('client connu sans jeton (vieille version) : jamais extérieur ; appareils comptés', () => {
  const c = clock(), m = createClients({ now: c.now })
  for (let i = 0; i < 2000; i++) {
    for (const ua of [ANDROID_UA, 'AppleCoreMedia/1.0.0.21A (iPhone; U; CPU OS 17_0 like Mac OS X)', 'okhttp/4.12.0']) {
      assert.equal(m.see({ ip: '192.0.2.10', ua, token: 'none', kind: 'live', subject: 'p:x', status: 200 }).outside, false)
    }
    m.see({ ip: '192.0.2.11', ua: 'Mozilla/5.0 Chrome/131', origin: 'https://twitchunblock.tech', token: 'ok', tu: 'site', kind: 'live', status: 200 })
    c.step(1000)
  }
  const h = only(m.since())
  assert.deepEqual(h.list, [])
  assert.deepEqual([h.dev.android.none, h.dev.ios.none, h.dev.web.ok, h.dev.other.none], [4000, 2000, 2000, 0])
})

test('boucle sur une playlist morte : montrée à part, pas extérieure', () => {
  const c = clock(), m = createClients({ now: c.now })
  for (let i = 0; i < LOOP_MIN + 10; i++) {
    assert.equal(m.see({ ip: '192.0.2.20', ua: ANDROID_UA, token: null, kind: 'live', subject: 'p:video-weaver/v1/playlist/mort.m3u8', status: 404 }).outside, false)
    c.step(5_200)
  }
  const [x] = only(m.since()).list
  assert.deepEqual([x.why, x.ext, x.e4, x.n.off], [['loop'], false, LOOP_MIN + 10, LOOP_MIN + 10])
  // Des refus sur beaucoup de playlists différentes : pas « une playlist morte ».
  const many = createClients({ now: c.now })
  for (let i = 0; i < LOOP_MIN + 10; i++) many.see({ ip: '192.0.2.21', ua: ANDROID_UA, kind: 'live', subject: `p:${i}`, status: 404 })
  assert.deepEqual(only(many.since()).list, [])
})

test('jeton partagé entre plus de 4 réseaux ; jeton faux ; jeton expiré qui revient', () => {
  const c = clock(), m = createClients({ now: c.now })
  const shared = 'abc.def.ghi'
  for (let n = 1; n <= SHARED_NETS; n++) m.see({ ip: `10.0.${n}.1`, ua: 'AppleCoreMedia/1.0 (iPhone)', token: 'ok', tu: shared })
  assert.deepEqual(only(m.since()).list, [], `${SHARED_NETS} réseaux : pas encore`)
  // Même /24 : le même réseau.
  m.see({ ip: '10.0.1.99', ua: 'AppleCoreMedia/1.0 (iPhone)', token: 'ok', tu: shared })
  assert.deepEqual(only(m.since()).list, [])
  assert.equal(m.see({ ip: '10.0.9.1', ua: ANDROID_UA, token: 'ok', tu: shared }).outside, true)
  const list = only(m.since()).list
  assert.equal(list.length, SHARED_NETS + 2, 'tous ceux qui s’en servent')
  assert.ok(list.every((x) => x.why.includes('shared') && x.ext))
  const b = createClients({ now: c.now })
  for (let i = 0; i < BAD_MIN; i++) b.see({ ip: '192.0.2.30', ua: 'AppleCoreMedia/1.0 (iPhone)', token: 'bad', tu: 'x.y.z' })
  assert.deepEqual(only(b.since()).list[0].why, ['bad'])
  const e = createClients({ now: c.now })
  for (let i = 0; i < EXPIRED_MIN - 1; i++) e.see({ ip: '192.0.2.31', ua: 'AppleCoreMedia/1.0 (iPhone)', token: 'expired', tu: 'old' })
  assert.deepEqual(only(e.since()).list, [])
  e.see({ ip: '192.0.2.31', ua: 'AppleCoreMedia/1.0 (iPhone)', token: 'expired', tu: 'old' })
  assert.deepEqual(only(e.since()).list[0].why, ['expired'])
  assert.deepEqual(verdict({ n: { bad: 0, exp: 0 }, shared: false, known: true, ours: false, req: 0, e4: 0, subjects: new Set() }), { why: [], ext: false })
})

test('heures : la précédente gardée en rapport ; empreinte du jour', () => {
  const c = clock('2026-12-20T23:30:00Z'), m = createClients({ now: c.now })
  for (let i = 0; i < 130; i++) m.see({ ip: '198.51.100.8', ua: 'python-requests/2.31', token: 'none' })
  const before = only(m.since('2026-12-20T23')).list[0].id
  c.step(31 * 60_000)
  for (let i = 0; i < 130; i++) m.see({ ip: '198.51.100.8', ua: 'python-requests/2.31', token: 'none' })
  const all = m.since('2026-12-20T23')
  assert.deepEqual(Object.keys(all), ['2026-12-20T23', '2026-12-21T00'])
  assert.equal(all['2026-12-20T23'].list[0].id, before)
  assert.notEqual(all['2026-12-21T00'].list[0].id, before, 'nouveau jour : nouveau sel')
  assert.deepEqual(Object.keys(m.since('2026-12-21T00')), ['2026-12-21T00'])
})

test('minutes : compteurs du jeton et des extérieurs', () => {
  let t = Date.parse('2026-12-20T13:00:10Z')
  const m = createMinutes({ now: () => t, system: () => ({ cpu: 0, load: 0, ram: 0, lag: 0 }) })
  for (const token of ['ok', 'ok', 'none', 'bad', 'expired', null]) m.hit({ token, outside: token === 'bad' })
  t += 60_000
  const h = m.since()['2026-12-20T13']
  assert.deepEqual(['tok', 'tnone', 'tbad', 'texp', 'ext', 'req'].map((f) => h[f][0]), [2, 1, 1, 1, 1, 6])
  for (const f of ['tok', 'tnone', 'tbad', 'texp', 'ext']) assert.ok(FIELDS.includes(f) && /^[a-z0-9]{1,10}$/.test(f))
})

// ── Rangement et alerte (Worker) ──────────────────────────────────────────
test('alerte Discord : client extérieur notable, une fois par jour ; boucle sans alerte ; jamais d’adresse', async () => {
  const h = new Date().toISOString().slice(0, 13), at = Date.now() - 60_000
  const counts = (o) => ({ ok: 0, none: 0, bad: 0, exp: 0, off: 0, ...o })
  const list = [
    { id: 'abCD12_-', ua: 'curl/8.4.0`\n@everyone', origin: '', dev: 'other', why: ['unknown'], ext: true, req: 400, e4: 0, n: counts({ none: 400 }), kinds: ['live'], chans: 1, first: at, last: at, ip: '198.51.100.9' },
    { id: 'small001', ua: 'python-requests/2.31', origin: '', dev: 'other', why: ['unknown'], ext: true, req: 150, e4: 0, n: counts({ none: 150 }), kinds: ['vod'], chans: 2, first: at, last: at },
    { id: 'loop0001', ua: ANDROID_UA, origin: '', dev: 'android', why: ['loop'], ext: false, req: 700, e4: 700, n: counts({ none: 700 }), kinds: ['live'], chans: 1, first: at, last: at },
    { id: 'bad', why: ['unknown'] },
  ]
  let boot = 5
  relayAnswers.set('https://m.test', () => ({ boot, version: 'abcdef1', hours: {}, clients: { [h]: { dev: { other: counts({ none: 550 }), android: counts({ none: 700 }) }, list } } }))
  env.STATS_RELAYS = 'moldova=https://m.test'
  env.ALERT_WEBHOOK = 'https://discord.com/api/webhooks/1/secret'
  discord.length = 0
  await ask('/api/admin/dashboard', owner())
  assert.equal(discord.length, 1)
  const msg = discord[0]
  assert.deepEqual(msg.allowed_mentions, { parse: [] })
  assert.match(msg.content, /Outside use of the proxy\*\* on the Moldova relay/)
  assert.match(msg.content, /agent `curl\/8\.4\.0' @everyone`/, 'agent entre accents graves, sans en sortir')
  assert.match(msg.content, /Why: unknown agent without our Origin/)
  assert.match(msg.content, /\/dashboard#outside>/)
  assert.ok(msg.content.includes(`Seen <t:${Math.floor(at / 1000)}:t>`), 'heure en millisecondes gardée')
  assert.ok(!/198\.51|small001|loop0001|secret/.test(msg.content))
  // Relevé suivant (même jour, même client) : pas de nouvelle alerte.
  await ask('/api/admin/dashboard', owner())
  assert.equal(discord.length, 1)
  // Rangé : la liste nettoyée (rien d'inattendu), réunie après un redémarrage.
  boot = 6
  const j = await (await ask('/api/admin/dashboard', owner())).json()
  const row = j.clients.find((c) => c.src === 'moldova' && c.h === h)
  assert.equal(row.dev.other.none, 1100, 'deux démarrages ajoutés')
  assert.ok(row.list.every((x) => x.ip === undefined && x.id !== 'bad'))
  assert.ok(!row.list[0].ua.includes('\n'), 'agent sans retour à la ligne')
  assert.equal(row.list[0].first, at)
  const ev = j.events.filter((e) => e.type === 'outside' || e.type === 'loop')
  assert.ok(ev.some((e) => e.type === 'loop' && e.text.startsWith('loop0001')))
  assert.ok(ev.some((e) => e.type === 'outside' && e.why.includes('unknown')))
  delete env.ALERT_WEBHOOK
})

test('image, schéma et tableau de bord', () => {
  assert.match(read('Dockerfile'), /COPY docker\/clients\.mjs \.\/clients\.mjs/)
  const w = read('worker.js')
  assert.match(w, /CREATE TABLE IF NOT EXISTS stats_clients/)
  assert.match(w, /\['stats_minute', 'stats_hour', 'stats_clients'\]/)
  assert.match(w, /QUOTA_PLAYBACK_ROUTES = new Set\(\[[^\]]*'\/api\/token'/)
  assert.match(read('public/assets/js/dashboard/page.js'), /outsideSection\(/)
  assert.match(read('public/assets/js/dashboard/outside.js'), /\/api\/admin\/proxy-token/)
})
