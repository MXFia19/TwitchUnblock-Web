// Vérifications des changements faits par l'outil du développeur
// (tools/reports.mjs --done / --reopen / --test / --wontdo / --reply), sans
// réseau ni Discord — retours et clé inventés, jamais ceux du vrai Worker :
//  - le Worker (worker.js copié en .mjs, fausse base D1 en mémoire sur
//    node:sqlite) : « wontdo » accepté, rangé pour le bot sans `done` (le bot
//    d'avant, qui ne lit que lui, rouvrirait la carte) ; Done garde `done` ;
//    un autre état est refusé ; une réponse (`reply`) écrite dans la
//    discussion comme depuis /stats, l'état en option juste après, vide,
//    trop longue ou d'un retour inconnu refusée ;
//  - le bot (docker/discord-bot.mjs) : todoActionPlan garde « wontdo » ;
//  - l'outil : --wontdo refuse une clé de retour et une carte déjà dans
//    --done, avant toute requête ; --reply lit le texte (argument ou
//    --file), refuse vide, trop long et les mélanges, --dry affiche la
//    requête sans rien envoyer ; envoi de bout en bout vers le faux Worker
//    servi sur 127.0.0.1.
// Lancer : node tools/todo-actions-check.mjs (Node 22.13 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { promisify } from 'node:util'
import { copyFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WORKER = 'https://test2.example.workers.dev'
const KEY = 'k'.repeat(40)

const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

const tmp = mkdtempSync(join(tmpdir(), 'tu-todo-'))
process.on('exit', () => { try { rmSync(tmp, { recursive: true, force: true }) } catch {} })
const workerFile = join(tmp, 'worker.mjs')
copyFileSync(join(ROOT, 'worker.js'), workerFile)
const worker = (await import(pathToFileURL(workerFile).href)).default
const bot = await import(pathToFileURL(join(ROOT, 'docker/discord-bot.mjs')).href)

const db = new DatabaseSync(':memory:')
function fakeD1() {
  const plain = (args) => args.map((v) => (typeof v === 'boolean' ? Number(v) : v === undefined ? null : v))
  function exec(sql, args) {
    const st = db.prepare(sql)
    if (/\bRETURNING\b/i.test(sql) || /^\s*(SELECT|WITH|PRAGMA)\b/i.test(sql)) {
      return { success: true, results: st.all(...args).map((r) => ({ ...r })), meta: { changes: 0 } }
    }
    const r = st.run(...args)
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }
  }
  const statement = (sql, args = []) => ({
    sql, args,
    bind: (...a) => statement(sql, plain(a)),
    first: async (col) => { const row = exec(sql, args).results[0] ?? null; return col ? (row ? row[col] : null) : row },
    all: async () => exec(sql, args),
    run: async () => exec(sql, args),
  })
  return {
    prepare: (sql) => statement(sql),
    batch: async (list) => list.map((s) => exec(s.sql, s.args)),
  }
}
const env = { DB: fakeD1(), REPORTS_KEY: KEY }
const ctx = { waitUntil() {}, passThroughOnException() {} }

async function ask(body) {
  const r = await worker.fetch(new Request(`${WORKER}/api/admin/reports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.7' },
    body: JSON.stringify(body),
  }), env, ctx)
  return { status: r.status, json: await r.json() }
}
const queued = () => JSON.parse(db.prepare("SELECT value FROM kv WHERE key LIKE '%todo_actions'").get()?.value || '[]')

test('Worker : « wontdo » rangé pour le bot sans `done`, Done garde `done`, autre état refusé', async () => {
  const a = await ask({ action: 'todo', ids: ['1577713027279757514'], state: 'wontdo' })
  assert.equal(a.status, 200, JSON.stringify(a.json))
  assert.equal(a.json.state, 'wontdo')
  assert.equal(a.json.done, false)
  const b = await ask({ action: 'todo', ids: ['1577731492522491927'], state: 'done', done: true })
  assert.equal(b.status, 200)
  const list = queued()
  const w = list.find((x) => x.id === '1577713027279757514')
  assert.equal(w.state, 'wontdo')
  assert.equal('done' in w, false, 'sans `done` : le bot d\x27avant la laisse en file au lieu de rouvrir la carte')
  assert.equal(list.find((x) => x.id === '1577731492522491927').done, true)
  const c = await ask({ action: 'todo', ids: ['1577731492522491927'], state: 'nope' })
  assert.equal(c.status, 400)
  assert.match(c.json.error, /wontdo/)
})

test('Bot : todoActionPlan garde « wontdo » (la plus récente demande par carte)', () => {
  const plan = bot.todoActionPlan([
    { id: '1577713027279757514', done: true, state: 'done', at: 1 },
    { id: '1577713027279757514', state: 'wontdo', at: 2 },
    { id: '1577731492522491927', state: 'bogus', at: 3 },
  ])
  assert.deepEqual(plan.cards, [{ id: '1577713027279757514', state: 'wontdo' }])
  assert.equal(plan.entries.length, 2)
})

test('Outil : --wontdo refuse une clé de retour et une carte déjà dans --done, avant toute requête', () => {
  const run = (...args) => {
    try {
      execFileSync(process.execPath, [join(ROOT, 'tools/reports.mjs'), ...args], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, TU_REPORTS_KEY: '' } })
      return ''
    } catch (e) { return String(e.stderr || '') + String(e.stdout || '') }
  }
  assert.match(run('--wontdo', 'fb_mx63975u_ce649142'), /--to refused/)
  assert.match(run('--wontdo', '1577713027279757514', '--done', '1577713027279757514'), /--wontdo et --done/)
})

// ── Réponses (--reply) ────────────────────────────────────────────────────
// Un retour inventé, envoyé au faux Worker comme depuis l'app.
let ip = 20
async function newReport() {
  const r = await worker.fetch(new Request(`${WORKER}/api/feedback`, {
    method: 'POST',
    headers: { 'CF-Connecting-IP': `198.51.100.${ip++}`, 'Content-Type': 'application/json', 'User-Agent': 'TwitchUnblock/1.7 CFNetwork' },
    body: JSON.stringify({ kind: 'bug', message: 'Le lecteur gèle au changement de qualité', platform: 'ios', version: '1.7.4' }),
  }), env, ctx)
  const json = await r.json()
  assert.equal(r.status, 200, JSON.stringify(json))
  return json.id
}
async function thread(id) {
  const r = await worker.fetch(new Request(`${WORKER}/api/admin/reports?id=${id}`, {
    headers: { Authorization: `Bearer ${KEY}`, 'CF-Connecting-IP': '203.0.113.7' },
  }), env, ctx)
  const json = await r.json()
  assert.equal(r.status, 200, JSON.stringify(json))
  return json.item
}

test('Worker : réponse écrite dans la discussion comme depuis /stats, état en option juste après', async () => {
  const id = await newReport()
  const a = await ask({ action: 'reply', key: id, message: '  Merci !\nCorrigé dans le prochain build.  ' })
  assert.equal(a.status, 200, JSON.stringify(a.json))
  assert.equal(a.json.replied, true)
  assert.equal(a.json.n, 1)
  assert.equal(a.json.status, 'new')
  assert.equal(a.json.unchanged, true)
  let item = await thread(id)
  const last = item.thread.at(-1)
  assert.equal(last.from, 'developer')
  assert.equal(last.text, 'Merci !\nCorrigé dans le prochain build.', 'nettoyé comme /stats (espaces du bout retirés)')
  assert.equal(item.status, 'new', 'sans `status`, l\x27état ne bouge pas (comme une réponse de /stats)')
  const b = await ask({ action: 'reply', key: id, message: 'C\x27est dans le build de test.', status: 'test' })
  assert.equal(b.status, 200, JSON.stringify(b.json))
  assert.equal(b.json.previous, 'new')
  assert.equal(b.json.status, 'test')
  assert.equal(b.json.unchanged, false)
  item = await thread(id)
  assert.equal(item.status, 'test')
  const [reply, state] = item.thread.slice(-2)
  assert.equal(reply.text, 'C\x27est dans le build de test.', 'la réponse d\x27abord…')
  assert.equal(state.status, 'test', '… puis l\x27état')
  const ok = await ask({ action: 'reply', key: id, message: 'x'.repeat(2000) })
  assert.equal(ok.status, 200, '2 000 caractères : acceptés')
})

test('Worker : réponse vide, trop longue, pas du texte, état ou retour inconnus : refusée, rien d\x27écrit', async () => {
  const id = await newReport()
  const before = (await thread(id)).thread.length
  for (const [body, code, why] of [
    [{ action: 'reply', key: id, message: '  \n ' }, 400, /vide/],
    [{ action: 'reply', key: id, message: 'x'.repeat(2001) }, 400, /2000/],
    [{ action: 'reply', key: id, message: { text: 'objet' } }, 400, /texte/],
    [{ action: 'reply', key: id, message: 'ok', status: 'new' }, 400, /status/],
    [{ action: 'reply', key: 'pas-une-cle', message: 'ok' }, 400, /Clé/],
    [{ action: 'reply', key: 'fb_zzzzzz_00000000', message: 'ok' }, 404, /introuvable/],
  ]) {
    const r = await ask(body)
    assert.equal(r.status, code, JSON.stringify(r.json))
    assert.match(r.json.error, why)
  }
  assert.equal((await thread(id)).thread.length, before)
  const c = await ask({ action: 'delete', key: id })
  assert.equal(c.status, 400)
  assert.match(c.json.error, /reply, status ou todo/)
})

// L'outil avec une clé inventée (jamais celle de ce PC) : rien ne part, sauf
// vers le faux Worker servi sur 127.0.0.1 (dernier essai).
const toolEnv = { ...process.env, TU_REPORTS_KEY: KEY, TU_WORKER_URL: '' }
const tool = (...args) => {
  try {
    return { code: 0, out: execFileSync(process.execPath, [join(ROOT, 'tools/reports.mjs'), ...args], { encoding: 'utf8', stdio: 'pipe', env: toolEnv }) }
  } catch (e) { return { code: e.status, out: String(e.stderr || '') + String(e.stdout || '') } }
}
const FB = 'fb_mx63975u_ce649142'

test('Outil : --reply --dry affiche la requête exacte sans rien envoyer ; --file lu en UTF-8', () => {
  const a = tool('--reply', FB, 'Thanks!\r\nFixed in the next build.', '--to', 'done', '--dry', `--url=${WORKER}`)
  assert.equal(a.code, 0, a.out)
  assert.match(a.out, /rien n'est envoyé/)
  assert.ok(a.out.includes(`POST ${WORKER}/api/admin/reports`))
  assert.ok(a.out.includes(JSON.stringify({ action: 'reply', key: FB, message: 'Thanks!\nFixed in the next build.', status: 'done' })), a.out)
  assert.ok(!a.out.includes(KEY), 'la clé n\x27est jamais affichée')
  const file = join(tmp, 'reponse.txt')
  writeFileSync(file, Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('Ligne 1 — é\r\nLigne 2\r\n', 'utf8')]))
  const b = tool(`--reply=${FB}`, '--file', file, '--dry', `--url=${WORKER}`)
  assert.equal(b.code, 0, b.out)
  assert.ok(b.out.includes(JSON.stringify({ action: 'reply', key: FB, message: 'Ligne 1 — é\nLigne 2' })), b.out)
  assert.match(b.out, /État : inchangé/)
  writeFileSync(file, Buffer.from([0x41, 0xff, 0x42]))
  assert.match(tool('--reply', FB, '--file', file, '--dry').out, /pas en UTF-8/)
})

test('Outil : --reply refuse vide, trop long, clé dans le texte et les mélanges, avant toute requête', () => {
  const refused = (re, ...args) => {
    const r = tool(...args)
    assert.notEqual(r.code, 0, r.out)
    assert.match(r.out, re)
  }
  refused(/Réponse vide/, '--reply', FB, '  ')
  refused(/2001 caractères, 2000 au plus/, '--reply', FB, 'x'.repeat(2001), '--dry')
  refused(/contient la clé/, '--reply', FB, `voici ${KEY}`, '--dry')
  refused(/--reply attend la clé/, '--reply', 'fb_a,fb_b', 'texte')
  refused(/--reply fb_… "texte"/, '--reply', FB)
  refused(/pas les deux/, '--reply', FB, 'texte', '--file', 'x.txt')
  refused(/--to :/, '--reply', FB, 'texte', '--to', 'new')
  refused(/se combine seulement/, '--reply', FB, 'texte', '--done', FB)
  refused(/se combine seulement/, '--reply', FB, 'texte', '--status', FB, '--to', 'done')
  refused(/--dry ne sert qu'avec --reply/, '--dry')
  refused(/--file ne sert qu'avec --reply/, '--status', FB, '--to', 'done', '--file', 'x.txt')
  refused(/Argument en trop/, '--reply', FB, 'deux', 'mots')
})

test('Outil : --reply envoyé de bout en bout au faux Worker (127.0.0.1), état compris', async () => {
  const id = await newReport()
  const server = createServer(async (req, res) => {
    const chunks = []
    for await (const c of req) chunks.push(c)
    const headers = { 'CF-Connecting-IP': '203.0.113.8' }
    for (const h of ['authorization', 'content-type', 'accept']) if (req.headers[h]) headers[h] = req.headers[h]
    const r = await worker.fetch(new Request(`${WORKER}${req.url}`, { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env, ctx)
    res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/json' })
    res.end(Buffer.from(await r.arrayBuffer()))
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  try {
    const url = `--url=http://127.0.0.1:${server.address().port}`
    const run = (...args) => promisify(execFile)(process.execPath, [join(ROOT, 'tools/reports.mjs'), ...args], { encoding: 'utf8', env: toolEnv })
    const a = await run('--reply', id, 'Fixed, thanks for the report!', '--to', 'done', url)
    assert.match(a.stdout, /réponse envoyée \(réponse 1 de la discussion\) : « Fixed, thanks for the report! »/)
    assert.match(a.stdout, /État : Nouveau → \*\*Fait\*\*/)
    assert.ok(!a.stdout.includes(KEY))
    const b = await run('--reply', id, 'One more note.', url)
    assert.match(b.stdout, /État : Fait \(inchangé\)/)
    const item = await thread(id)
    assert.equal(item.status, 'done')
    assert.deepEqual(item.thread.filter((x) => x.from === 'developer' && x.text).map((x) => x.text), ['Fixed, thanks for the report!', 'One more note.'])
  } finally {
    server.close()
  }
})
