// Vérifications du journal détaillé joint aux retours, sans réseau :
//  - le Worker (worker.js copié en .mjs, fausse base D1 en mémoire sur
//    node:sqlite) : `journal` gardé à part (400 lignes au plus, d'une ligne
//    chacune, 64 Ko en tout, jetons et signatures retirés), les trois derniers
//    d'une discussion, rendus par /api/admin/reports?id= seulement (la liste
//    ne donne que leur taille) ;
//  - le câblage de l'iPhone (FeedbackView.swift, Logger.swift), d'Android
//    (FeedbackScreen.kt, AppLog.kt) et du site (feedback, journal.js) :
//    réglage coupé par défaut, `journal` envoyé seulement réglage activé.
// Lancer : node tools/journal-check.mjs (Node 22.13 ou plus). Les dossiers des
// apps sont cherchés à côté de ce dépôt (projets/twitchunblock,
// projets/twitchunblock-android) ; absents, leurs essais sont sautés.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const read = (p) => readFileSync(join(ROOT, p), 'utf8').replace(/\r\n/g, '\n')
const WORKER = 'https://test2.example.workers.dev'
const KEY = 'k'.repeat(40)

const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

const tmp = mkdtempSync(join(tmpdir(), 'tu-journal-'))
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
const env = { DB: fakeD1(), REPORTS_KEY: KEY }
// Une adresse par envoi : les plafonds par adresse ne gênent pas les essais.
let ip = 10
const from = () => ({ 'CF-Connecting-IP': `198.51.100.${ip++}`, 'Content-Type': 'application/json', 'User-Agent': 'TwitchUnblock/1.7 CFNetwork' })

async function send(path, body) {
  const r = await worker.fetch(new Request(`${WORKER}${path}`, { method: 'POST', headers: from(), body: JSON.stringify(body) }), env, ctx)
  const json = await r.json()
  assert.equal(r.status, 200, JSON.stringify(json))
  return json
}
async function admin(query) {
  const r = await worker.fetch(new Request(`${WORKER}/api/admin/reports?${query}`, { headers: { Authorization: `Bearer ${KEY}`, 'CF-Connecting-IP': '203.0.113.5' } }), env, ctx)
  const json = await r.json()
  assert.equal(r.status, 200, JSON.stringify(json))
  return json
}
const lines = (n, tag) => Array.from({ length: n }, (_, i) => `12:00:${String(i % 60).padStart(2, '0')}.000 · TRACE · ${tag} ligne ${i}`)
const report = (extra = {}) => send('/api/feedback', { kind: 'bug', message: 'Le lecteur gèle au changement de qualité', platform: 'ios', version: '1.7.4', ...extra })

// ── Worker ────────────────────────────────────────────────────────────────
test('Worker : journal gardé à part, rendu par ?id= seulement, 400 lignes au plus', async () => {
  const sent = lines(450, 'A')
  sent[449] = 'GET usher.ttvnw.net/api/channel/hls/x.m3u8?sig=abcdef0123&token=%7B%22a%22%3A1%7D&p=4 → 200'
  sent[448] = 'en-tête Authorization: OAuth abcdefghij0123456789 refusé'
  sent[447] = 'deux\nlignes\tcollées'
  const { id } = await report({ journal: sent })
  const one = (await admin(`id=${id}`)).item
  assert.equal(one.journalLines, 400)
  assert.equal(one.journals.length, 1)
  const j = one.journals[0]
  assert.equal(j.n, 0)
  assert.equal(j.lines, 400)
  const text = j.text.split('\n')
  assert.equal(text.length, 400)
  assert.equal(text[0], sent[50], 'les plus récentes sont gardées')
  assert.ok(text.includes('deux lignes collées'), 'une ligne reste une ligne')
  assert.ok(!j.text.includes('abcdef0123') && !j.text.includes('%7B%22a'), 'signature et jeton d\x27usher retirés')
  assert.ok(text.at(-1).includes('sig=…') && text.at(-1).includes('token=…') && text.at(-1).includes('&p=4'))
  assert.ok(!j.text.includes('abcdefghij0123456789') && j.text.includes('OAuth …'), 'en-tête d\x27autorisation retiré')
  assert.equal(one.thread[0].journalLines, 400)
  // La liste : la taille seulement, jamais le texte.
  const list = await admin('status=all&limit=50')
  const row = list.items.find((x) => x.key === id)
  assert.equal(row.journalLines, 400)
  assert.equal(row.journals, undefined)
  assert.ok(!JSON.stringify(list).includes('ligne 449'))
})

test('Worker : 64 Ko au plus, sans journal rien ne change', async () => {
  const big = Array.from({ length: 400 }, (_, i) => `${i} `.padEnd(400, 'x'))
  const { id } = await report({ journal: big })
  const j = (await admin(`id=${id}`)).item.journals[0]
  assert.ok(j.text.length <= 64 * 1024)
  assert.ok(j.lines < 400 && j.lines > 100)
  assert.ok(j.text.endsWith(big[399]))
  const none = await report({})
  const item = (await admin(`id=${none.id}`)).item
  assert.equal(item.journalLines, 0)
  assert.deepEqual(item.journals, [])
  const junk = await report({ journal: 'pas une liste' })
  assert.equal((await admin(`id=${junk.id}`)).item.journalLines, 0)
})

test('Worker : un journal par réponse, les trois derniers gardés', async () => {
  const { id, token } = await report({ journal: lines(10, 'R0') })
  for (let k = 1; k <= 3; k++) {
    await send('/api/feedback/reply', { id, token, message: `Encore figé, essai ${k}`, journal: lines(5 + k, `R${k}`) })
  }
  await send('/api/feedback/reply', { id, token, message: 'Sans journal cette fois' })
  const item = (await admin(`id=${id}`)).item
  assert.equal(item.journals.length, 3)
  assert.deepEqual(item.journals.map((x) => x.n), [1, 2, 3])
  assert.deepEqual(item.journals.map((x) => x.lines), [6, 7, 8])
  assert.ok(item.journals[2].text.includes('R3 ligne 7'))
  assert.equal(item.journalLines, 8)
  assert.equal(item.thread[3].journalLines, 8)
  assert.equal(item.thread[4].journalLines, undefined)
})

// ── Site : journal.js ─────────────────────────────────────────────────────
// Navigateur réduit au nécessaire : stockage en mémoire, adresse de la page.
const memory = new Map()
globalThis.localStorage = {
  getItem: (k) => (memory.has(k) ? memory.get(k) : null),
  setItem: (k, v) => memory.set(k, String(v)),
  removeItem: (k) => memory.delete(k),
}
globalThis.location = { href: 'https://twitchunblock.test/somebody' }
globalThis.screen = { width: 1920, height: 1080 }
globalThis.devicePixelRatio = 1
const journal = await import(pathToFileURL(join(ROOT, 'public/assets/js/journal.js')).href)
const errlog = await import(pathToFileURL(join(ROOT, 'public/assets/js/errlog.js')).href)

test('Site : rien réglage coupé, 400 lignes au plus réglage actif, erreurs mêlées dans l\x27ordre', () => {
  journal.clearTrace()
  journal.trace('lecteur', 'jamais gardée')
  assert.equal(journal.traceCount(), 0)
  assert.deepEqual(journal.journalForReport(), [])
  journal.setDetailed(true)
  for (let i = 0; i < 450; i++) journal.trace('lecteur', `ligne ${i}`, i === 449 ? 'GET x?token=abc&sig=def' : undefined)
  console.warn = () => {}
  // Une milliseconde plus tard : l'erreur vient après les lignes, dans l'ordre.
  const t0 = Date.now()
  while (Date.now() === t0) { /* attente active, 1 ms */ }
  errlog.logError('api', 'Worker : HTTP 503')
  const lines = journal.journalForReport()
  assert.equal(lines.length, 400)
  assert.match(lines.at(-1), /^⚠ .* · api · Worker : HTTP 503$/)
  assert.match(lines.at(-2), /ligne 449 — GET x\?token=…&sig=…$/)
  assert.ok(!lines.join('\n').includes('jamais gardée'))
  journal.setDetailed(false)
  assert.deepEqual(journal.journalForReport(), [])
})

test('Site : adresses sans paramètres ni signature, opération GQL, en-têtes retirés', () => {
  assert.equal(journal.describeRequest('https://usher.ttvnw.net/api/channel/hls/somebody.m3u8?sig=abc&token=x'), 'usher.ttvnw.net/api/channel/hls/somebody.m3u8')
  assert.equal(journal.describeRequest(`https://video-weaver.fra05.hls.ttvnw.net/v1/playlist/${'C'.repeat(60)}.m3u8`), 'video-weaver.fra05.hls.ttvnw.net/v1/playlist/…')
  assert.equal(journal.describeRequest('https://gql.twitch.tv/gql', JSON.stringify({ operationName: 'PlaybackAccessToken', variables: {} })), 'gql.twitch.tv/gql (PlaybackAccessToken)')
  assert.equal(journal.describeRequest('/api/live?login=x'), 'twitchunblock.test/api/live')
  assert.equal(journal.scrub('Authorization: OAuth abcdefghijklmnop'), 'Authorization: OAuth …')
})

test('Site : réglage coupé par défaut, câblé au formulaire, aux réponses et à la fenêtre du journal', () => {
  assert.match(read('public/assets/js/store.js'), /detailedLog:\s*false/)
  const main = read('public/assets/js/main.js')
  assert.match(main, /journal\.setDetailed\(store\.prefs\.detailedLog\)/)
  assert.match(main, /journal\.installFetchTrace\(\)/)
  assert.match(main, /journal\.startWatch\(\)/)
  assert.match(main, /journal\.isDetailed\(\) \? \{ journal: journal\.journalForReport\(\) \} : \{\}/)
  assert.match(main, /api\.replyFeedback\(\{[^}]*\.\.\.\(lines\.length \? \{ journal: lines \} : \{\}\)/)
  assert.match(main, /data-errlog-detailed/)
  // Le journal détaillé n'est ni sauvegardé ni repris des réglages par défaut d'une installation.
  assert.doesNotMatch(main.slice(main.indexOf('const BACKUP_SETTINGS')), /^\s*detailedLog:/m)
})

// ── Câblage des apps ──────────────────────────────────────────────────────
const ANDROID = resolve(ROOT, '..', 'twitchunblock-android')
// Le dépôt iOS se travaille dans un worktree (TU_IOS_DIR), sinon le clone.
const IOS = process.env.TU_IOS_DIR || resolve(ROOT, '..', 'twitchunblock')
const iosFile = (p) => (existsSync(join(IOS, p)) ? readFileSync(join(IOS, p), 'utf8').replace(/\r\n/g, '\n') : null)
const iosReady = iosFile('Sources/Services/Logger.swift')?.includes('func tracedData(') ? true : 'dépôt iOS absent ou sans le journal détaillé (TU_IOS_DIR)'

test('iPhone : réglage, journal joint, chaque appel réseau noté', { skip: iosReady === true ? false : iosReady }, () => {
  const logger = iosFile('Sources/Services/Logger.swift')
  assert.match(logger, /static let detailedKey = "cfg_detailed_log"/)
  assert.match(logger, /func trace\(/)
  assert.match(logger, /func journalForReport\(/)
  assert.match(iosFile('Sources/Views/Screens/FeedbackView.swift'), /body\["journal"\] = AppLogger\.shared\.journalForReport\(\)/)
  assert.match(iosFile('Sources/Services/FeedbackStore.swift'), /body\["journal"\] = journal/)
  assert.match(iosFile('TV/TVSendLog.swift'), /body\["journal"\] = appLogger\.journalForReport\(\)/)
  // Plus aucun data(for:) / data(from:) direct hors de l'extension qui les note.
  const direct = []
  for (const dir of ['Sources', 'TV']) {
    for (const f of readdirSync(join(IOS, dir), { recursive: true })) {
      const file = String(f)
      if (!file.endsWith('.swift') || file.endsWith('Logger.swift')) continue
      if (/\.data\((for|from): /.test(readFileSync(join(IOS, dir, file), 'utf8'))) direct.push(`${dir}/${file}`)
    }
  }
  assert.deepEqual(direct, [], 'appels réseau non notés')
})

test('Android : réglage, journal joint, intercepteur réseau', { skip: !existsSync(join(ANDROID, 'app')) && 'dépôt Android absent' }, () => {
  const kt = (p) => readFileSync(join(ANDROID, 'app/src/main/java/com/mxfia19/twitchunblock', p), 'utf8')
  const log = kt('core/Logger.kt')
  assert.match(log, /DETAILED_KEY = "cfg_detailed_log"/)
  assert.match(log, /fun trace\(/)
  assert.match(log, /fun journalForReport\(/)
  assert.match(kt('core/Http.kt'), /\.addInterceptor\(NetTrace\)/)
  const fb = kt('feedback/Feedback.kt')
  assert.equal((fb.match(/body\.put\("journal", JSONArray\(it\)\)/g) || []).length, 2, 'signalement et réponse')
})
