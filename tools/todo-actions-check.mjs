// Vérifications des demandes de cartes de la liste à faire faites par l'outil
// du développeur (tools/reports.mjs --done / --reopen / --test / --wontdo),
// sans réseau ni Discord :
//  - le Worker (worker.js copié en .mjs, fausse base D1 en mémoire sur
//    node:sqlite) : « wontdo » accepté, rangé pour le bot sans `done` (le bot
//    d'avant, qui ne lit que lui, rouvrirait la carte) ; Done garde `done` ;
//    un autre état est refusé ;
//  - le bot (docker/discord-bot.mjs) : todoActionPlan garde « wontdo » ;
//  - l'outil : --wontdo refuse une clé de retour et une carte déjà dans
//    --done, avant toute requête.
// Lancer : node tools/todo-actions-check.mjs (Node 22.13 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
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
