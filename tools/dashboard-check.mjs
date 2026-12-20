// Vérifications du tableau de bord du propriétaire (/dashboard), sans réseau :
//  - docker/minutes.mjs : compteurs d'une minute, avec une horloge simulée ;
//  - le parcours entier, avec le vrai relais (relay.mjs, dans un dossier
//    temporaire comme dans l'image), le vrai worker.js et une base D1 en
//    mémoire : relevé signé, minutes réunies après un redémarrage, accès
//    réservé au propriétaire ;
//  - les réglages : image, variables, cache hors ligne du site.
// Lancer : node tools/dashboard-check.mjs (Node 22.13 ou plus).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import http from 'node:http'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { adAtEnd, createMinutes, deviceOf, FIELDS, KEEP_HOURS } from '../docker/minutes.mjs'

const ROOT = new URL('../', import.meta.url)
const read = (p) => readFileSync(new URL(p, ROOT), 'utf8')
const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

const dir = mkdtempSync(join(tmpdir(), 'tu-dash-'))
copyFileSync(new URL('worker.js', ROOT), join(dir, 'worker.mjs'))
for (const f of ['relay', 'live-share', 'minutes', 'clients']) copyFileSync(new URL(`docker/${f}.mjs`, ROOT), join(dir, `${f}.mjs`))
const worker = (await import(pathToFileURL(join(dir, 'worker.mjs')))).default

const LIVE = (title = 'live', extra = '') => `#EXTM3U\n#EXT-X-TWITCH-ELAPSED-SECS:1\n#EXT-X-MEDIA-SEQUENCE:5\n${extra}#EXTINF:2.000,live\nhttps://a/1.ts\n#EXTINF:2.000,${title}\nhttps://a/2.ts\n`
const AD = LIVE('Amazon|123', '#EXT-X-DATERANGE:ID="stitched-ad-1",CLASS="twitch-stitched-ad"\n')

test('appareil : site, apps, TV', () => {
  assert.equal(deviceOf('https://twitchunblock.tech', 'Mozilla/5.0 (iPhone)'), 'web')
  assert.equal(deviceOf('', 'AppleCoreMedia/1.0.0.21A (iPhone; U; CPU OS 17_0 like Mac OS X)'), 'ios')
  assert.equal(deviceOf('', 'AppleCoreMedia/1.0.0.21J (Apple TV; U; CPU OS 17_0 like Mac OS X)'), 'tv')
  assert.equal(deviceOf('', /USER_AGENT|Mozilla\/5\.0 \(Windows/.test('') || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Safari/537.36'), 'android')
  assert.equal(deviceOf('file://com.mxfia19.twitchunblock-webos', 'Web0S'), 'tv')
  assert.equal(deviceOf('', 'VLC/3.0'), 'other')
})

test('pub : seulement quand la fin du direct en est une', () => {
  assert.equal(adAtEnd(LIVE()), false)
  assert.equal(adAtEnd(AD), true)
  // Pause finie : la pub est encore annoncée, la chaîne est revenue.
  assert.equal(adAtEnd(AD + '#EXTINF:2.000,live\nhttps://a/3.ts\n'), false)
  assert.equal(adAtEnd('#EXTM3U\n#EXT-X-TWITCH-INFO:X="1"\n#EXT-X-STREAM-INF:BANDWIDTH=1\nhttps://a'), null)
  assert.equal(adAtEnd('#EXTM3U\n#EXT-X-PLAYLIST-TYPE:EVENT\n#EXT-X-TWITCH-TOTAL-SECS:9\n#EXTINF:10,\n0.ts'), null)
})

const system = () => ({ cpu: 5, load: 10, ram: 60, lag: 2 })
test('une minute : personnes distinctes, pubs, attente, erreurs ; jamais la minute en cours', () => {
  let t = Date.parse('2026-12-16T13:59:10Z')
  const m = createMinutes({ now: () => t, system })
  for (let i = 0; i < 30; i++) m.hit({ ip: '1.1.1.1', ua: 'a', origin: 'https://s', live: true, chan: 'x', bytes: 1024, wait: 10 + i })
  m.hit({ ip: '2.2.2.2', ua: 'AppleCoreMedia (iPhone)', live: true, ad: true, chan: 'y', wait: 500 })
  m.hit({ ip: '3.3.3.3', ua: 'b', origin: 'https://s', vod: true, bytes: 2048 })
  m.hit({ status: 502 }); m.hit({ status: 404 }); m.opened('open'); m.opened('share')
  assert.deepEqual(m.since(), {})
  t += 60_000
  const h = m.since()['2026-12-16T13']
  const at = Object.fromEntries(FIELDS.map((f) => [f, h[f][59]]))
  assert.deepEqual(at, { v: 3, web: 2, ios: 1, tv: 0, android: 0, other: 0, live: 2, vod: 1, ad: 1, chans: 2, open: 1, share: 1,
    req: 34, kb: 32, p50: 25, p95: 39, e4: 1, e5: 1, cpu: 5, load: 10, ram: 60, lag: 2, tok: 0, tnone: 0, tbad: 0, texp: 0, ext: 0 })
  assert.equal(h.v[58], null)
  // Minute sans personne : zéro, pas un trou.
  t += 60_000
  assert.equal(m.since('2026-12-16T14')['2026-12-16T14'].v[0], 0)
  assert.equal(m.since('2026-12-16T14')['2026-12-16T13'], undefined)
})

test('aucune adresse ni chaîne dans ce qui est rendu ; heures gardées bornées', () => {
  let t = Date.parse('2026-12-16T00:00:00Z')
  const m = createMinutes({ now: () => t, system })
  for (let i = 0; i < 60 * 40; i++) { m.hit({ ip: '9.8.7.6', ua: 'Secret', origin: 'https://s', live: true, chan: 'machaine' }); t += 60_000 }
  const all = m.since()
  assert.ok(Object.keys(all).length <= KEEP_HOURS)
  const text = JSON.stringify(all)
  assert.ok(!/9\.8\.7\.6|Secret|machaine/.test(text))
  assert.match(text, /^[{}[\]",:0-9a-zT.null-]+$/)
})

// ── Parcours entier ───────────────────────────────────────────────────────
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
const ctx = { waitUntil() {}, passThroughOnException() {} }
const ask = (path, init) => worker.fetch(new Request(`https://w.test${path}`, init), env, ctx)
const as = (token) => ({ headers: { Authorization: `Bearer ${token}` } })
// Jetons Twitch simulés ; le reste (le relais local) passe par le réseau.
const realFetch = globalThis.fetch
globalThis.fetch = async (input, init) => {
  const u = String(input?.url ?? input)
  if (!u.includes('id.twitch.tv')) return realFetch(input, init)
  const t = /(?:OAuth|Bearer) (\w+)/.exec(new Headers(init?.headers).get('Authorization') || '')?.[1]
  const who = { owner: ['42', 'uyvqdqrz614y5wx5l4kev6c4ln7u9a'], other: ['7', 'uyvqdqrz614y5wx5l4kev6c4ln7u9a'], foreign: ['42', 'autreappli'] }[t]
  return who ? Response.json({ user_id: who[0], login: t, client_id: who[1], expires_in: 9999, scopes: [] }) : Response.json({}, { status: 401 })
}

const keyServer = http.createServer(async (req, res) => {
  const r = await ask(req.url)
  res.writeHead(r.status, { 'Content-Type': 'application/json' }); res.end(await r.text())
})
await new Promise((r) => keyServer.listen(0, '127.0.0.1', r))
const KEYS = `http://127.0.0.1:${keyServer.address().port}`
const PORT = 20000 + Math.floor(Math.random() * 20000)
let relay = null
async function startRelay() {
  relay = spawn(process.execPath, [join(dir, 'relay.mjs')], { env: { ...process.env, RELAY_PORT: String(PORT), STATS_WORKER: KEYS, NTFY_WORKER: '', LIVE_SOURCE: 'twitch', GIT_SHA: 'abcdef1234567', DISCORD_BOT_TOKEN: '' }, stdio: 'ignore' })
  for (let i = 0; i < 100; i++) {
    try { if ((await realFetch(`http://127.0.0.1:${PORT}/health`)).ok) return } catch {}
    await new Promise((r) => setTimeout(r, 100))
  }
  throw new Error('relais muet')
}
after(() => { relay?.kill(); keyServer.close(); try { rmSync(dir, { recursive: true, force: true }) } catch {} })

test('relevé : signé seulement ; relais rangé, minutes réunies', async () => {
  await startRelay()
  const url = `http://127.0.0.1:${PORT}/minutes`
  assert.equal((await realFetch(url)).status, 405)
  assert.equal((await realFetch(url, { method: 'POST', body: '{}' })).status, 403)
  assert.equal((await realFetch(url, { method: 'POST', body: '{}', headers: { Authorization: 'Bearer a.b.c' } })).status, 403)

  env.STATS_RELAYS = `paris=http://127.0.0.1:${PORT},absent=http://127.0.0.1:1`
  const r = await ask('/api/admin/dashboard?days=30', as('owner'))
  assert.equal(r.status, 200)
  const j = await r.json()
  assert.equal(j.relays.paris.ok, true)
  assert.equal(j.relays.paris.version, 'abcdef1')
  assert.deepEqual(j.relays.absent, { ok: false, error: 'injoignable' })
  assert.deepEqual(j.events.filter((e) => e.type === 'relay').map((e) => e.src), ['paris'])
})

test('réservé au propriétaire', async () => {
  assert.equal((await ask('/api/admin/dashboard')).status, 401)
  assert.equal((await ask('/api/admin/dashboard', as('other'))).status, 403)
  assert.equal((await ask('/api/admin/dashboard', as('foreign'))).status, 403)
})

test('minutes réunies : un redémarrage n’efface pas celles d’avant ; totaux de l’heure', async () => {
  const h = new Date().toISOString().slice(0, 13)
  const col = (o) => Array.from({ length: 60 }, (_, i) => o[i] ?? null)
  const answers = [{ v: col({ 0: 5, 1: 7 }), kb: col({ 0: 10, 1: 10 }) }, { v: col({ 1: 9, 3: 2 }), kb: col({ 3: 4 }), 'x<y': col({}) }]
  const before = globalThis.fetch
  let n = 0
  globalThis.fetch = async (i, o) => (String(i).startsWith('https://r.test/') ? Response.json({ boot: 1000 + n, version: 'abcdef1', hours: { [h]: answers[n++], 'pas une heure': {} } }) : before(i, o))
  try {
    env.STATS_RELAYS = 'r=https://r.test'
    await ask('/api/admin/dashboard', as('owner'))
    const j = await (await ask('/api/admin/dashboard?days=1', as('owner'))).json()
    const row = j.minutes.find((x) => x.src === 'r')
    assert.deepEqual(row.v.v.slice(0, 5), [5, 9, null, 2, null])
    assert.deepEqual(Object.keys(row.v).sort(), ['kb', 'v'])
    assert.deepEqual(j.hourly.find((x) => x.src === 'r').a, { n: 3, s: { v: 16, kb: 24 }, m: { v: 9, kb: 10 } })
  } finally { globalThis.fetch = before }
})

test('période : 48 heures au plus (et celle en cours), valeurs inventées ignorées', async () => {
  env.STATS_RELAYS = ''
  const j = async (q) => (await ask(`/api/admin/dashboard?${q}`, as('owner'))).json()
  const a = await j('from=2026-01-01T00&to=2026-12-16T10')
  assert.deepEqual([a.from, a.to], ['2026-12-14T10', '2026-12-16T10'])
  const b = await j(`from=${encodeURIComponent("2026' OR 1")}&to=x`)
  assert.equal((Date.parse(`${b.to}:00Z`) - Date.parse(`${b.from}:00Z`)) / 3600000, 5)
})

test('signal : appareils actifs et lectures comptés par heure', async () => {
  const r = await ask('/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://twitchunblock.tech', 'User-Agent': 'Mozilla/5.0 Chrome/140' },
    body: JSON.stringify({ id: '11111111-2222-4333-8444-555555555555', version: '1', platform: 'web', ev: { live_bg: 3, live_twitch: 1, live_fail: 1, live_ad_break: 9, vod: 2 } }) })
  assert.equal((await r.json()).ok, true)
  const j = await (await ask('/api/admin/dashboard?days=1', as('owner'))).json()
  assert.deepEqual(Object.fromEntries(j.active.map(([, m, n]) => [m, n])), { p_web: 1, l_web: 4, o_web: 2, x_web: 1 })
})

test('image, variables et cache hors ligne', () => {
  assert.match(read('Dockerfile'), /COPY docker\/minutes\.mjs \.\/minutes\.mjs/)
  assert.match(read('Dockerfile'), /COPY docker\/clients\.mjs \.\/clients\.mjs/)
  const toml = read('wrangler.toml')
  assert.equal(toml.match(/^STATS_RELAYS = /gm)?.length, 1)
  assert.ok(toml.indexOf('STATS_RELAYS') < toml.indexOf('[env.fallback]'))
  assert.match(read('public/sw.js'), /\\\/dashboard/)
})
