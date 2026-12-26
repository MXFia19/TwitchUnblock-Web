// Vérifications de la connexion à Kick côté Worker (/api/kick), sans réseau ni
// compte : un faux id.kick.com répond à la place du vrai.
// Lancer : node tools/kick-check.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const tmp = mkdtempSync(join(tmpdir(), 'tu-kick-'))
process.on('exit', () => rmSync(tmp, { recursive: true, force: true }))
copyFileSync(join(ROOT, 'worker.js'), join(tmp, 'worker.mjs'))
const { default: worker } = await import(pathToFileURL(join(tmp, 'worker.mjs')))

const env = { KICK_CLIENT_ID: 'app', KICK_CLIENT_SECRET: 'cle-secrete' }
let calls = []
let answer = () => Response.json({ access_token: 'a', refresh_token: 'r', expires_in: 7200, scope: 'user:read', token_type: 'Bearer' })
globalThis.fetch = async (url, init) => { calls.push({ url: String(url), ...init, body: Object.fromEntries(init.body) }); return answer() }

let ip = 0
const ask = (body, { e = env, method = 'POST', from = `10.0.0.${++ip}` } = {}) => {
  calls = []
  return worker.fetch(new Request('https://w.example/api/kick', { method, headers: { 'CF-Connecting-IP': from }, body: method === 'POST' ? JSON.stringify(body) : undefined }), e, { waitUntil() {} })
}
const LOGIN = { code: 'c', verifier: 'v', redirectUri: 'https://site.example/' }

test('sans clé : la route n’existe pas', async () => {
  assert.equal((await ask(LOGIN, { e: {} })).status, 404)
  assert.equal((await ask(LOGIN, { e: { KICK_CLIENT_ID: 'app' } })).status, 404)
  assert.equal(calls.length, 0)
})

test('échange du code : la clé part chez Kick, jamais au site', async () => {
  const res = await ask(LOGIN)
  const text = await res.text()
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(JSON.parse(text), { access_token: 'a', refresh_token: 'r', expires_in: 7200 })
  assert.ok(!text.includes('cle-secrete'))
  assert.equal(calls[0].url, 'https://id.kick.com/oauth/token')
  assert.deepEqual(calls[0].body, { grant_type: 'authorization_code', code: 'c', code_verifier: 'v', redirect_uri: 'https://site.example/', client_id: 'app', client_secret: 'cle-secrete' })
})

test('renouvellement et révocation', async () => {
  await ask({ refresh: 'r' })
  assert.deepEqual(calls[0].body, { grant_type: 'refresh_token', refresh_token: 'r', client_id: 'app', client_secret: 'cle-secrete' })
  const res = await ask({ revoke: 'r' })
  assert.deepEqual(await res.json(), { ok: true })
  assert.equal(calls[0].url, 'https://id.kick.com/oauth/revoke')
  assert.equal(calls[0].headers.Authorization, `Basic ${btoa('app:cle-secrete')}`)
  assert.equal(calls[0].body.client_secret, undefined)
})

test('demandes invalides : refusées sans appeler Kick', async () => {
  for (const body of [null, {}, [], { code: 'c' }, { refresh: 1 }, { ...LOGIN, verifier: '' }]) {
    assert.equal((await ask(body)).status, 400)
    assert.equal(calls.length, 0)
  }
  assert.equal((await ask(null, { method: 'GET' })).status, 405)
  // sans Content-Length : la taille se voit après lecture
  assert.equal((await ask({ refresh: 'x'.repeat(100000) })).status, 413)
  assert.equal(calls.length, 0)
})

test('refus de Kick : 400 et 401 tels quels, le reste en 502', async () => {
  const good = answer
  for (const [from, to] of [[400, 400], [401, 401], [403, 502], [429, 502], [500, 502]]) {
    answer = () => new Response('{"error":"x"}', { status: from })
    assert.equal((await ask(LOGIN)).status, to)
  }
  answer = () => { throw new Error('coupé') }
  assert.equal((await ask(LOGIN)).status, 502)
  answer = good
})

test('limite par adresse', async () => {
  const codes = []
  for (let i = 0; i < 21; i++) codes.push((await ask(LOGIN, { from: '10.1.1.1' })).status)
  assert.deepEqual([codes[19], codes[20]], [200, 429])
})
