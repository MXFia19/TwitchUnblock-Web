// Vérifications de la liste des sources du direct (/api/sources), sans réseau :
//  - sources.js : liste reçue, ordre de chacun complété, ordre enregistré ;
//  - worker.js : lecture publique, modification réservée au propriétaire,
//    adresses refusées, relais muet, /api/get-live et les statistiques.
// Les mêmes cas d'ordre sont dans les apps (iOS, Android).
// Lancer : node tools/sources-check.mjs (Node 22.13 ou plus).
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = new URL('../', import.meta.url)
const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')
const dir = mkdtempSync(join(tmpdir(), 'tu-sources-'))
after(() => rmSync(dir, { recursive: true, force: true }))
copyFileSync(new URL('worker.js', ROOT), join(dir, 'worker.mjs'))
copyFileSync(new URL('public/assets/js/sources.js', ROOT), join(dir, 'sources.mjs'))
const kept = new Map()
globalThis.localStorage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) }
const { cleanSources, completeOrder, orderToSave, storedSources, storeSources, DEFAULT_SOURCES } = await import(pathToFileURL(join(dir, 'sources.mjs')))

const RO = { id: 'xro', url: 'https://ro.twitchunblock.tech', country: 'RO', name: 'Romania' }

test('liste reçue : adresses de notre domaine seulement, Twitch toujours là', () => {
  assert.deepEqual(cleanSources([RO, { id: 'twitch' }]), [RO, { id: 'twitch' }])
  assert.deepEqual(cleanSources([RO]).at(-1), { id: 'twitch' })
  for (const url of ['https://evil.example', 'http://ro.twitchunblock.tech', 'https://ro.twitchunblock.tech.evil.example', 'https://twitchunblock.tech',
    'https://a@ro.twitchunblock.tech', 'https://ro.twitchunblock.tech/x', 'https://ro.twitchunblock.tech:8443', 'https://eviltwitchunblock.tech', undefined]) {
    assert.deepEqual(cleanSources([{ ...RO, url }]), [{ id: 'twitch' }], String(url))
  }
  for (const id of ['custom', 'proxy2', 'account', 'auto', 'eu', 'X1', 'a', '../x']) assert.deepEqual(cleanSources([{ ...RO, id }]), [{ id: 'twitch' }], id)
  for (const bad of [null, [], {}, 'x', Array(13).fill(RO)]) assert.equal(cleanSources(bad), null)
})

test('liste gardée sur l’appareil ; illisible : celle d’origine', () => {
  assert.deepEqual(storedSources(), { list: DEFAULT_SOURCES, at: 0 })
  storeSources([RO, { id: 'twitch' }])
  assert.deepEqual(storedSources().list, [RO, { id: 'twitch' }])
  kept.set('tu_sources', '{oups')
  assert.deepEqual(storedSources().list, DEFAULT_SOURCES)
})

const CASES = [
  // [enregistré, ordre automatique, sources perso réglées, attendu]
  [[], ['xro', 'bg', 'twitch'], [], ['xro', 'bg', 'twitch']],
  [['bg', 'twitch'], ['xro', 'bg', 'twitch'], [], ['xro', 'bg', 'twitch']],            // jamais touché
  [['bg', 'twitch'], ['xro', 'twitch'], [], ['xro', 'twitch']],                          // Moldavie remplacée
  [['custom', 'bg', 'twitch'], ['xro', 'twitch'], ['custom'], ['custom', 'xro', 'twitch']],
  [['custom', 'bg', 'twitch'], ['bg', 'twitch'], [], ['bg', 'twitch']],                 // source perso retirée
  [['twitch', 'bg'], ['xro', 'bg', 'twitch'], [], ['twitch', 'xro', 'bg']],              // son premier choix reste
  [['twitch'], ['bg', 'twitch'], [], ['twitch', 'bg']],
  [['bg', 'xro', 'twitch'], ['xro', 'xhu', 'bg', 'twitch'], [], ['bg', 'xro', 'xhu', 'twitch']],
  [['custom'], ['bg', 'twitch'], ['custom'], ['custom', 'bg', 'twitch']],
  [['bg', 'twitch', 'mine'], ['twitch', 'bg'], [], ['bg', 'twitch']],                    // vrai choix
  [['bg', 'bg', 'nope', 'twitch'], ['bg', 'twitch'], [], ['bg', 'twitch']],
  [['bg', 'twitch'], ['twitch'], [], ['twitch']],
]
test('ordre de chacun, complété', () => {
  for (const [saved, ids, known, want] of CASES) assert.deepEqual(completeOrder(saved, ids, (id) => known.includes(id)), want, `${saved} / ${ids}`)
})
test('ordre enregistré : automatique reconnu, choix gardé', () => {
  const ids = ['xro', 'bg', 'twitch']
  assert.deepEqual(orderToSave(ids, ids), ['bg', 'twitch'])
  assert.deepEqual(orderToSave(['custom', ...ids], ids), ['custom', 'bg', 'twitch'])
  assert.deepEqual(orderToSave(['bg', 'xro', 'twitch'], ids), ['bg', 'xro', 'twitch'])
  assert.deepEqual(orderToSave(['bg', 'twitch'], ['twitch', 'bg']), ['bg', 'twitch', 'mine'])
  assert.deepEqual(orderToSave(['bg', 'twitch'], ['bg', 'twitch']), ['bg', 'twitch'])
  // Aller-retour : ce qu'on enregistre redonne l'ordre choisi.
  for (const order of [ids, ['bg', 'xro', 'twitch'], ['twitch', 'bg', 'xro'], ['custom', 'twitch', 'xro', 'bg']]) {
    assert.deepEqual(completeOrder(orderToSave(order, ids), ids, () => true), order)
  }
})

// ── Worker ────────────────────────────────────────────────────────────────
const load = async () => {
  const f = join(dir, `w${Math.random().toString(36).slice(2)}.mjs`)
  copyFileSync(new URL('worker.js', ROOT), f)
  return (await import(pathToFileURL(f))).default
}
const health = { 'bg.twitchunblock.tech': { relay: 'ok', live: {} }, 'ro.twitchunblock.tech': { relay: 'ok', live: {} }, 'vieux.twitchunblock.tech': { relay: 'ok' } }
const asked = []
globalThis.fetch = async (input, init) => {
  const u = new URL(String(input?.url ?? input))
  asked.push(u.hostname + u.pathname)
  if (u.hostname === 'id.twitch.tv') return Response.json({ user_id: new Headers(init?.headers).get('Authorization')?.includes('autre') ? '7' : '42', login: 'essai', client_id: 'uyvqdqrz614y5wx5l4kev6c4ln7u9a', expires_in: 9999 })
  if (u.pathname === '/health') { const j = health[u.hostname]; if (!j) throw new TypeError('fetch failed'); return Response.json(j) }
  if (u.pathname === '/api/get-live') return u.hostname === 'ro.twitchunblock.tech' ? Response.json({ links: { Auto: 'https://ro.twitchunblock.tech/api/proxy?url=x' } }) : new Response('{}', { status: 404 })
  return new Response('{}', { status: 404 })
}
function d1() {
  const db = new DatabaseSync(':memory:')
  const plain = (a) => a.map((v) => (typeof v === 'boolean' ? Number(v) : v ?? null))
  const exec = (sql, args) => { const st = db.prepare(sql); return /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql) || /\bRETURNING\b/i.test(sql) ? { results: st.all(...args).map((r) => ({ ...r })), meta: {} } : { results: [], meta: { changes: Number(st.run(...args).changes) } } }
  const stmt = (sql, args = []) => ({ sql, args, bind: (...a) => stmt(sql, plain(a)), first: async (c) => { const r = exec(sql, args).results[0] ?? null; return c ? r?.[c] ?? null : r }, all: async () => exec(sql, args), run: async () => exec(sql, args) })
  return { exec, DB: { prepare: (q) => stmt(q), batch: async (l) => l.map((s) => exec(s.sql, s.args)) } }
}
const base = d1()
const env = { DB: base.DB, OFFICIAL_ADMIN_TWITCH_IDS: '42' }
const worker = await load()
const call = async (path, { body, token, e = env, w = worker } = {}) => {
  const waits = []
  const r = await w.fetch(new Request(`https://w.example${path}`, { method: body ? 'POST' : 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) }), e, { waitUntil: (p) => waits.push(p), passThroughOnException() {} })
  await Promise.all(waits)
  return { status: r.status, body: await r.json().catch(() => null), headers: r.headers }
}
const save = (sources, extra = {}) => call('/api/admin/sources', { token: 'a', body: { sources, ...extra } })
const BG = { id: 'bg', url: 'https://bg.twitchunblock.tech', on: true }, TW = { id: 'twitch', on: true }

test('lecture publique : la liste d’origine, sans base comme avec', async () => {
  for (const e of [env, {}]) {
    const r = await call('/api/sources', { e })
    assert.equal(r.status, 200)
    assert.deepEqual(r.body, { v: 1, sources: [{ id: 'bg', url: 'https://bg.twitchunblock.tech' }, { id: 'twitch' }] })
    assert.equal(r.headers.get('access-control-allow-origin'), '*')
  }
})
test('modification : le propriétaire seul', async () => {
  for (const [token, want] of [[undefined, 401], ['autre', 403]]) {
    assert.equal((await call('/api/admin/sources', { token })).status, want)
    assert.equal((await call('/api/admin/sources', { token, body: { sources: [TW] } })).status, want)
  }
})
test('adresses refusées ; jamais le Worker ni le relais de Paris', async () => {
  for (const url of ['https://evil.example', 'http://ro.twitchunblock.tech', 'https://api.twitchunblock.tech', 'https://relais.twitchunblock.tech', 'https://twitchunblock.tech', '']) {
    assert.equal((await save([{ url, country: 'RO' }, TW])).status, 400, url)
  }
  assert.equal((await save([BG, { ...BG, id: undefined, country: 'RO' }, TW])).status, 400, 'en double')
  assert.equal((await save([{ url: 'https://ro.twitchunblock.tech' }, TW])).status, 400, 'sans nom')
})
test('relais muet ou qui ne sert pas les directs : pas enregistré sans confirmation', async () => {
  for (const n of ['mort', 'vieux']) {
    const r = await save([{ url: `https://${n}.twitchunblock.tech`, country: 'RO' }, TW])
    assert.equal(r.status, 409); assert.equal(r.body.dead.length, 1)
  }
  assert.equal((await call('/api/sources')).body.sources[0].id, 'bg')
  // Coupé : accepté tel quel, et pas donné aux clients.
  assert.equal((await save([{ url: 'https://mort.twitchunblock.tech', country: 'RO', on: false }, BG, TW])).status, 200)
  assert.deepEqual((await call('/api/sources')).body.sources.map((s) => s.id), ['bg', 'twitch'])
  assert.equal((await save([{ url: 'https://mort.twitchunblock.tech', country: 'RO' }, TW], { force: true })).status, 200)
})
test('relais ajouté : donné aux clients, essayé par get-live, compté, noté au journal', async () => {
  const r = await save([{ url: 'https://ro.twitchunblock.tech/', country: 'ro' }, BG])
  assert.equal(r.status, 200)
  const id = r.body.sources[0].id
  assert.match(id, /^x[a-z]{2}\d?$/)
  assert.deepEqual(r.body.sources.map((s) => s.id), [id, 'bg', 'twitch'])
  const pub = (await call('/api/sources')).body.sources
  assert.deepEqual(pub[0], { id, url: 'https://ro.twitchunblock.tech', country: 'RO', name: 'Romania' })
  assert.deepEqual(cleanSources(pub), pub, 'le site garde tout ce que donne le Worker')
  // Un site d'avant la liste n'envoie que « bg,twitch » : bg muet ici, l'ajouté sert.
  const live = await call('/api/get-live?name=essai&order=twitch,bg')
  assert.equal(live.body.source, id)
  asked.length = 0
  await call(`/api/get-live?name=essai&order=${id},bg,twitch`)
  assert.equal(asked[0], 'ro.twitchunblock.tech/api/get-live')
  const hour = new Date().toISOString().slice(0, 13)
  const ping = await worker.fetch(new Request('https://w.example/api/ping', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://twitchunblock.tech', 'User-Agent': 'Mozilla/5.0 Chrome/140' },
    body: JSON.stringify({ id: '6f1d1c4e-1111-4222-8333-444455556666', version: '2026.12.16', platform: 'web', ev: { [`live_${id}`]: 2, live_xzz9: 5 }, adh: { [`${hour}|${id}|mid`]: 1, [`${hour}|xzz9|mid`]: 1 } }) }), env, { waitUntil() {}, passThroughOnException() {} })
  assert.equal(ping.status, 200)
  const metrics = base.exec('SELECT metric, n FROM stats_day', []).results.map((m) => `${m.metric}=${m.n}`)
  assert.ok(metrics.includes(`ev_web_live_${id}=2`), metrics.join())
  assert.ok(metrics.some((m) => m.startsWith('adh_web_') && m.includes(`_${id}_mid`)))
  assert.ok(!metrics.some((m) => m.includes('xzz9')))
  assert.match(JSON.stringify(base.exec("SELECT meta FROM kv WHERE key LIKE 'audit_%'", []).results), /sources\.save/)
  assert.deepEqual((await call('/api/stats')).body.sources, [{ id, name: undefined, country: 'RO' }].map(({ id: i, country }) => ({ id: i, country })))
})
test('identifiant gardé d’un enregistrement à l’autre ; retour à la liste d’origine', async () => {
  const now = (await call('/api/admin/sources', { token: 'a' })).body
  assert.equal(now.state.bg, 'ok')
  const again = await save([BG, { ...now.sources[0], name: 'Bucarest' }, TW])
  assert.deepEqual(again.body.sources.map((s) => s.id), ['bg', now.sources[0].id, 'twitch'])
  assert.equal((await call('/api/sources')).body.sources[1].name, 'Bucarest')
  assert.equal((await call('/api/admin/sources', { token: 'a', body: { reset: true } })).status, 200)
  assert.deepEqual((await call('/api/sources')).body.sources.map((s) => s.id), ['bg', 'twitch'])
})
test('base illisible : 503, pas la liste d’origine ; get-live marche encore', async () => {
  const w = await load()
  const e = { ...env, DB: { prepare() { throw new Error('D1 en panne') }, batch() { throw new Error('D1 en panne') } } }
  assert.equal((await call('/api/sources', { e, w })).status, 503)
  assert.equal((await call('/api/get-live?name=essai', { e, w })).status, 404)
})
test('site, app TV et tableau de bord branchés dessus', () => {
  const read = (p) => readFileSync(new URL(p, ROOT), 'utf8')
  assert.match(read('public/assets/js/main.js'), /loadAnnouncement\(true\)\s+api\.refreshSources\(\)/)
  assert.match(read('webos/src/main.js'), /^refreshSources\(\)$/m)
  assert.match(read('public/assets/js/dashboard/page.js'), /sourcesSection\(api\)/)
  for (const f of ['public/assets/js/main.js', 'webos/src/watch.js', 'webos/src/screens/settings.js']) assert.match(read(f), /liveSourceOrder = api\.sourceOrderToSave\(order\)/, f)
})
