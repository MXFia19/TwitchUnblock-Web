// Vérifications des effacements de la progression des VODs (WEB-2), sans
// réseau :
//  - le Worker (worker.js copié en .mjs, fausse base D1 en mémoire sur
//    node:sqlite, validation du jeton Twitch simulée) : la position la plus
//    avancée gagne toujours, un effacement l'oublie et monte la génération,
//    une position d'avant (génération dépassée, ou ancienne version qui
//    n'envoie pas `gens`) ne la ramène plus ;
//  - le câblage du site (main.js, store.js, api.js), de l'iPhone
//    (AppStore.swift) et d'Android (CloudSync.kt) : `gens` et `reset`
//    envoyés, générations relues.
// Lancer : node tools/sync-reset-check.mjs (Node 22.13 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n')
const WORKER = 'https://test2.example.workers.dev'
const USER = '424242'
const TOKEN = 'tok-sync-0123456789'

// node:sqlite est encore « expérimental » : son avertissement est tu.
const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

// Validation du jeton par Twitch, simulée : seul TOKEN est valable.
const realFetch = globalThis.fetch
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url
  if (url === 'https://id.twitch.tv/oauth2/validate') {
    const auth = new Headers(init.headers || (typeof input === 'string' ? undefined : input.headers)).get('Authorization') || ''
    if (auth === `OAuth ${TOKEN}`) return new Response(JSON.stringify({ user_id: USER, login: 'tester', client_id: 'x' }), { status: 200 })
    return new Response('{}', { status: 401 })
  }
  return realFetch(input, init)
}

const tmp = mkdtempSync(join(tmpdir(), 'tu-sync-'))
process.on('exit', () => { try { rmSync(tmp, { recursive: true, force: true }) } catch {} })
const workerFile = join(tmp, 'worker.mjs')
copyFileSync(join(ROOT, 'worker.js'), workerFile)
const worker = (await import(pathToFileURL(workerFile).href)).default

/** Base D1 en mémoire (prepare/bind/first/all/run, batch), sur un vrai SQLite. */
function fakeD1() {
  const db = new DatabaseSync(':memory:')
  const plain = (args) => args.map((v) => (typeof v === 'boolean' ? Number(v) : v === undefined ? null : v))
  function exec(sql, args) {
    const st = db.prepare(sql)
    if (/\bRETURNING\b/i.test(sql) || /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)) {
      const results = st.all(...args).map((r) => ({ ...r }))
      const changes = /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql) ? 0 : Number(db.prepare('SELECT changes() AS c').get().c)
      return { success: true, results, meta: { changes } }
    }
    const r = st.run(...args)
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
  }
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...a) => statement(sql, plain(a)),
    first: async (col) => {
      const row = exec(sql, args).results[0] ?? null
      return col ? (row ? row[col] : null) : row
    },
    all: async () => exec(sql, args),
    run: async () => exec(sql, args),
  })
  return {
    prepare: (sql) => statement(sql),
    batch: async (list) => {
      db.exec('BEGIN')
      try {
        const out = list.map((s) => exec(s.sql, s.args))
        db.exec('COMMIT')
        return out
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}

const ctx = { waitUntil() {}, passThroughOnException() {} }
// Une seule base (le Worker ne crée ses tables qu'une fois par instance),
// vidée avant chaque essai.
const sharedEnv = { DB: fakeD1() }
async function freshEnv() {
  try { await sharedEnv.DB.prepare('DELETE FROM kv').run() } catch {}
  return sharedEnv
}
const auth = { Authorization: `Bearer ${TOKEN}`, 'CF-Connecting-IP': '198.51.100.9' }
async function pull(env) {
  const r = await worker.fetch(new Request(`${WORKER}/api/sync/get?userId=${USER}`, { headers: auth }), env, ctx)
  assert.equal(r.status, 200)
  return r.json()
}
async function post(env, data) {
  const r = await worker.fetch(new Request(`${WORKER}/api/sync/post`, {
    method: 'POST',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: USER, data: { history: [], ...data } }),
  }), env, ctx)
  assert.equal(r.status, 200)
  return r.json()
}

// ── Worker ────────────────────────────────────────────────────────────────
test('Worker : sans effacement, la position la plus avancée gagne (comme avant)', async () => {
  const env = await freshEnv()
  await post(env, { progress: { 100: 7800 } })
  await post(env, { progress: { 100: 900 } })               // appareil en retard
  const got = await pull(env)
  assert.equal(got.progress['100'], 7800)
  assert.deepEqual(got.gens, {})
})

test('Worker : un effacement oublie la position et monte la génération', async () => {
  const env = await freshEnv()
  await post(env, { progress: { 100: 7800, 200: 50 } })
  const res = await post(env, { progress: {}, gens: {}, reset: ['100'] })
  assert.equal(res.gens['100'], 1)
  const got = await pull(env)
  assert.equal(got.progress['100'], undefined)
  assert.equal(got.progress['200'], 50)
  assert.deepEqual(got.gens, { 100: 1 })
})

test('Worker : une position d’avant l’effacement ne revient plus', async () => {
  const env = await freshEnv()
  await post(env, { progress: { 100: 7800 } })
  await post(env, { progress: {}, gens: {}, reset: ['100'] })
  // Appareil à jour qui n'a pas encore relu (génération 0 < 1) : ignorée.
  await post(env, { progress: { 100: 7800 }, gens: {} })
  assert.equal((await pull(env)).progress['100'], undefined)
  // Ancienne version (sans gens) : ignorée tant qu'elle ne va pas plus loin.
  await post(env, { progress: { 100: 7800 } })
  assert.equal((await pull(env)).progress['100'], undefined)
  // Appareil qui connaît la génération : la nouvelle position, même basse, passe.
  await post(env, { progress: { 100: 900 }, gens: { 100: 1 } })
  assert.equal((await pull(env)).progress['100'], 900)
  // Puis la plus avancée gagne de nouveau.
  await post(env, { progress: { 100: 600 }, gens: { 100: 1 } })
  await post(env, { progress: { 100: 1500 }, gens: { 100: 1 } })
  assert.equal((await pull(env)).progress['100'], 1500)
  // Ancienne version allée plus loin que la position effacée : prise.
  await post(env, { progress: { 100: 8000 } })
  assert.equal((await pull(env)).progress['100'], 8000)
})

test('Worker : la VOD effacée par l’envoi même repart de la position envoyée', async () => {
  const env = await freshEnv()
  await post(env, { progress: { 100: 7800 } })
  const res = await post(env, { progress: { 100: 40 }, gens: {}, reset: ['100'] })
  assert.equal(res.gens['100'], 1)
  assert.equal((await pull(env)).progress['100'], 40)
  // Deuxième effacement : génération 2.
  const again = await post(env, { progress: {}, gens: { 100: 1 }, reset: ['100'] })
  assert.equal(again.gens['100'], 2)
})

test('Worker : identifiants refusés, effacements bornés, rien de neuf sans écriture', async () => {
  const env = await freshEnv()
  await post(env, { progress: { 100: 7800 } })
  const res = await post(env, { progress: {}, gens: {}, reset: ['abc', '1e5', '100', '100'] })
  assert.deepEqual(res.gens, { 100: 1 })
  const many = Array.from({ length: 80 }, (_, i) => String(1000 + i))
  const res2 = await post(env, { progress: {}, gens: {}, reset: many })
  assert.equal(Object.keys(res2.gens).length, 51)            // 50 par envoi, + celle d'avant
  const same = await post(env, { progress: {}, gens: res2.gens })
  assert.equal(same.unchanged, true)
  assert.equal(same.gens['100'], 1)
})

// ── Câblage des clients ───────────────────────────────────────────────────
test('Site : gens et reset envoyés, générations relues, × efface la position', () => {
  const main = read('public/assets/js/main.js')
  assert.match(main, /gens: syncGens\(userId\)/)
  assert.match(main, /if \(resetIds\.length\) data\.reset = resetIds/)
  assert.match(main, /data\.gens && typeof data\.gens === 'object'/)
  assert.match(main, /if \(vod\) resetVodProgress\(del\.dataset\.del\)/)
  assert.match(read('public/assets/js/store.js'), /forgetProgress\(vodId\) \{/)
  assert.match(read('public/assets/js/api.js'), /return await res\.json\(\)\.catch\(\(\) => \(\{\}\)\)/)
})

test('iPhone et Android : gens et reset envoyés, générations relues', () => {
  const ios = join(ROOT, '..', 'twitchunblock', 'Sources', 'AppStore.swift')
  const android = join(ROOT, '..', 'twitchunblock-android', 'app', 'src', 'main', 'java', 'com', 'mxfia19', 'twitchunblock', 'core', 'CloudSync.kt')
  // Dépôts voisins absents (CI du site) : rien à vérifier ici.
  if (existsSync(ios)) {
    const s = readFileSync(ios, 'utf8')
    if (s.includes('pendingProgressResets')) {
      assert.match(s, /"gens": gens\]/)
      assert.match(s, /data\["reset"\] = reset/)
      assert.match(s, /for \(id, g\) in remote\.gens where g > \(gens\[id\] \?\? 0\)/)
    }
  }
  if (existsSync(android)) {
    const k = readFileSync(android, 'utf8')
    if (k.includes('queueReset')) {
      assert.match(k, /put\("gens", gensJson\)/)
      assert.match(k, /data\.put\("reset", JSONArray\(resets\)\)/)
      assert.match(k, /json\.obj\("gens"\)/)
    }
  }
})
