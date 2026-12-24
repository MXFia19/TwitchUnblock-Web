// Vérifications de l'assistant du serveur Discord (réponses automatiques
// tirées de la doc, Workers AI), sans réseau :
//  - le Worker (worker.js copié en .mjs, fausse base D1 sur node:sqlite,
//    faux Workers AI) : ai-usage, ai-embed (forme { text }, puis
//    { contexts }), ai-answer (Gemma 4 sans raisonnement), plafond du jour,
//    quota de Cloudflare (4006), service occupé, Worker sans liaison AI ;
//  - le bot (docker/discord-bot.mjs) branché sur ce Worker, avec une fausse
//    passerelle Discord et une petite doc à la place de GitHub : doc
//    découpée sans les sections pour développeurs, réponse dans un salon de
//    l'assistant et dans ses fils, silence (bavardage, administrateur, réponse
//    à quelqu'un d'autre, autre salon sans mention, NONE du modèle),
//    mention ailleurs, question de suite, une réponse toutes les 30 s par
//    personne, quota atteint (un mot, une fois), ligne de /status.
// Lancer : node tools/assistant-check.mjs (Node 22.13 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const WORKER = 'https://test2.example.workers.dev'
const SECRET = 'bot-secret-0123456789'
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// node:sqlite est encore « expérimental » : son avertissement est tu.
const warn = process.emitWarning
process.emitWarning = (w, ...rest) => (String(w).includes('SQLite') ? undefined : warn.call(process, w, ...rest))
const { DatabaseSync } = await import('node:sqlite')

const tmp = mkdtempSync(join(tmpdir(), 'tu-assistant-'))
process.on('exit', () => { try { rmSync(tmp, { recursive: true, force: true }) } catch {} })
const workerFile = join(tmp, 'worker.mjs')
copyFileSync(join(ROOT, 'worker.js'), workerFile)
let imports = 0
/** Une instance neuve du Worker par essai : il ne prépare la base qu'une fois
 *  par instance (ensureSchema), une base neuve en demande donc une neuve. */
const freshWorker = async () => (await import(`${pathToFileURL(workerFile).href}?n=${++imports}`)).default
let worker = null

/** Base D1 en mémoire (prepare/bind/first/all/run, batch), sur un vrai SQLite. */
function fakeD1() {
  const db = new DatabaseSync(':memory:')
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

/** Faux Workers AI : vecteurs « sac de mots » (des mots en commun : vecteurs
 *  proches), réponse qui reprend la question ; `ai.mode` change sa conduite. */
function fakeAI() {
  const ai = { calls: [], mode: {} }
  const vec = (text) => {
    const v = new Array(256).fill(0)
    for (const w of String(text).toLowerCase().match(/\p{L}{3,}/gu) || []) {
      let h = 0
      for (const c of w) h = (h * 31 + c.charCodeAt(0)) >>> 0
      v[h % 256] += 1
    }
    return v
  }
  ai.run = async (model, input) => {
    ai.calls.push({ model, input })
    if (ai.mode.throw) throw new Error(ai.mode.throw)
    if (model.includes('bge')) {
      if (ai.mode.textFails && input.text) throw new Error('5006: Type validation error: must have required property contexts')
      const list = input.text || input.contexts.map((c) => c.text)
      return input.text ? { shape: [list.length, 256], data: list.map(vec) } : { response: list.map(vec) }
    }
    const q = input.messages.at(-1).content
    const text = /weather/i.test(q) ? 'NONE' : `Open Settings › Playback. (${q.split('\n').at(-1).slice(0, 60)})`
    return { choices: [{ message: { role: 'assistant', content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 3000, completion_tokens: 50 } }
  }
  return ai
}

const ctx = { waitUntil() {}, passThroughOnException() {} }
const botCall = (env, body, secret = SECRET) => worker.fetch(new Request(`${WORKER}/api/feedback/discord`, {
  method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
}), env, ctx)
const newEnv = (extra = {}) => ({ DB: fakeD1(), FEEDBACK_BOT_SECRET: SECRET, FEEDBACK_WEBHOOK: 'https://discord.com/api/webhooks/1/abc', AI: fakeAI(), ...extra })

test('Worker : actions de l’assistant (Workers AI)', async () => {
  worker = await freshWorker()
  const env = newEnv()
  const ask = async (body, e = env) => { const r = await botCall(e, body); return { status: r.status, body: await r.json() } }
  let r = await ask({ action: 'ai-usage' })
  assert.deepEqual([r.status, r.body.neurons, r.body.cap], [200, 0, 9000])
  assert.equal((await ask({ action: 'ai-usage' }, newEnv({ AI: undefined }))).status, 404, 'sans liaison AI')
  assert.equal((await botCall(env, { action: 'ai-usage' }, 'wrong-secret-0123456789')).status, 403)

  r = await ask({ action: 'ai-embed', texts: ['hello', 'world'] })
  assert.equal(r.status, 200)
  assert.equal(r.body.vectors.length, 2)
  env.AI.mode = { textFails: true }
  env.AI.calls.length = 0
  r = await ask({ action: 'ai-embed', texts: ['a', 'b', 'c'] })
  assert.equal(r.body.vectors.length, 3, 'forme { contexts } en second')
  assert.equal(env.AI.calls[1].input.truncate_inputs, true)
  assert.equal((await ask({ action: 'ai-embed', texts: Array(17).fill('x') })).status, 400, '16 textes au plus')

  env.AI.mode = {}
  env.AI.calls.length = 0
  r = await ask({ action: 'ai-answer', system: 'rules', messages: [{ role: 'user', content: 'how?' }], maxTokens: 450 })
  assert.equal(r.status, 200)
  assert.match(r.body.text, /^Open Settings/)
  const input = env.AI.calls[0].input
  assert.equal(env.AI.calls[0].model, '@cf/google/gemma-4-26b-a4b-it')
  assert.equal(input.chat_template_kwargs.enable_thinking, false, 'sans raisonnement')
  assert.equal(input.max_tokens, 450)
  assert.equal(input.messages[0].role, 'system')
  assert.equal((await ask({ action: 'ai-answer', system: 'rules', messages: [{ role: 'assistant', content: 'x' }] })).status, 400)
  r = await ask({ action: 'ai-usage' })
  assert.ok(r.body.neurons > 25 && r.body.neurons < 40, `neurones comptés : ${r.body.neurons}`)

  env.AI.mode = { throw: '3040: Capacity temporarily exceeded, please try again.' }
  r = await ask({ action: 'ai-answer', system: 'rules', messages: [{ role: 'user', content: 'q' }] })
  assert.deepEqual([r.status, r.body.reason], [503, 'busy'])
  env.AI.mode = { throw: '4006: you have used up your daily free allocation of 10,000 neurons, please upgrade' }
  r = await ask({ action: 'ai-answer', system: 'rules', messages: [{ role: 'user', content: 'q' }] })
  assert.deepEqual([r.status, r.body.reason], [429, 'quota'])
  assert.ok(r.body.retryAt > Date.now())
  env.AI.mode = {}
  env.AI.calls.length = 0
  assert.equal((await ask({ action: 'ai-embed', texts: ['a'] })).status, 429, 'quota : refusé…')
  assert.equal(env.AI.calls.length, 0, '… sans appeler le modèle')
  assert.ok((await ask({ action: 'ai-usage' })).body.neurons >= 9000)
})

// Petite doc à la place de GitHub (une section pour développeurs dans chaque).
const DOCS = {
  'TwitchUnblock/TwitchUnblock/HEAD/README.md': '# TwitchUnblock\n\n## 📲 Install\n\nInstall the iPhone app with SideStore or AltStore: add the source, then tap Install.\n\n## 🛠️ Build from source\n\nOpen the Xcode project and run XCODEONLY.\n',
  'TwitchUnblock/TwitchUnblock/HEAD/DOCUMENTATION.md': '# TwitchUnblock — full documentation\n\n## ✨ Features\n\n### Watching\n\n* **Quality** — change the stream quality in Settings › Playback › Quality; Auto follows your connection.\n* **Ads** — the stream plays without ads through the relays.\n\n### Chat\n\n* **Live chat** — read and send messages; scroll up to pause, tap Follow to resume.\n',
  'TwitchUnblock/TwitchUnblock-Android/HEAD/README.md': '# TwitchUnblock for Android\n\n## 📲 Install\n\nDownload the APK from the releases and open it to install the Android app.\n\n<details>\n<summary><b>Construire</b> · build</summary>\n\nGRADLEONLY assembleRelease.\n\n</details>\n',
  'TwitchUnblock/TwitchUnblock-Web/HEAD/README.md': '# TwitchUnblock — Web\n\n## Features\n\nWatch Twitch without ads in your browser, chat included.\n',
  'TwitchUnblock/TwitchUnblock-Web/HEAD/DOCUMENTATION.md': '# Web: full documentation\n\n## Features\n\n### Player\n\nThe player picks the quality on its own; change it in the gear menu.\n\n## Deployment\n\n### Worker (Cloudflare)\n\nDEPLOYONLY wrangler settings.\n',
}

/** Fausse passerelle : HELLO à l'ouverture, READY après IDENTIFY, puis les
 *  événements envoyés par le test (emit). */
class FakeGateway {
  static last = null
  constructor() {
    this.listeners = {}
    this.readyState = 1   // ouverte : le bot n'envoie rien sinon
    FakeGateway.last = this
    setTimeout(() => this.emit({ op: 10, d: { heartbeat_interval: 45000 } }), 0)
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) }
  send(data) {
    const p = JSON.parse(data)
    if (p.op === 2) {
      setTimeout(() => this.emit({ op: 0, t: 'READY', s: 1, d: { session_id: 's', resume_gateway_url: 'wss://gw.example', user: { id: 'BOT', username: 'bot' }, application: { id: 'APP' }, guilds: [{ id: 'G' }] } }), 0)
    }
    if (p.op === 1) setTimeout(() => this.emit({ op: 11 }), 0)
  }
  close(code = 1000) { for (const fn of this.listeners.close || []) fn({ code }) }
  emit(p) { for (const fn of this.listeners.message || []) fn({ data: JSON.stringify(p) }) }
}

test('Bot : l’assistant répond tout seul, quand il le faut', async () => {
  worker = await freshWorker()
  const env = newEnv()
  // Réglages du bot (comme /setup) : C1 en salon de l'assistant, CT en test.
  const kv = await botCall(env, { action: 'set', key: 'settings', value: { assistant: ['C1', 'CT'], assistantTest: ['CT'] } })
  assert.equal(kv.status, 200)
  const posts = []
  const reactions = []
  const realFetch = globalThis.fetch
  const realWs = globalThis.WebSocket
  globalThis.WebSocket = FakeGateway
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input)
    const method = init.method || 'GET'
    if (url.startsWith(`${WORKER}/`)) return worker.fetch(new Request(url, init), env, ctx)
    if (url.startsWith('https://discord.com/api/webhooks/')) return json({ channel_id: 'FORUM', guild_id: 'G' })
    if (url.startsWith('https://raw.example/')) {
      const doc = DOCS[url.slice('https://raw.example/'.length)]
      return doc ? new Response(doc) : new Response('not found', { status: 404 })
    }
    if (url.startsWith('https://discord.example/api/')) {
      const path = url.slice('https://discord.example/api'.length).split('?')[0]
      if (method === 'POST' && /^\/channels\/\w+\/messages$/.test(path)) {
        const body = JSON.parse(init.body)
        posts.push({ channel: path.split('/')[2], id: `B${posts.length + 1}`, ...body })
        return json({ id: `B${posts.length}` })
      }
      if (method === 'PUT' && path.includes('/reactions/')) { reactions.push(path); return new Response(null, { status: 204 }) }
      if (method === 'GET' && /^\/channels\/\w+$/.test(path)) {
        const id = path.split('/')[2]
        return json({ id, parent_id: id === 'TH1' ? 'C1' : 'CAT' })
      }
      return method === 'GET' ? json([]) : new Response(null, { status: 204 })
    }
    return json({})
  }
  const logs = []
  const log = { log: (m) => logs.push(String(m)), info() {}, warn: (m) => logs.push(String(m)), error: (m) => logs.push(String(m)) }
  const { startDiscordBridge } = await import('../docker/discord-bot.mjs')
  const bridge = startDiscordBridge({
    token: 'bot-token', secret: SECRET, worker: WORKER, admins: ['ADMIN'], timers: false, log, fallbacks: [],
    api: 'https://discord.example/api', gateway: 'wss://gateway.example', github: 'https://github.example', rawBase: 'https://raw.example',
    // Échelle du faux modèle (sac de mots), plus basse que celle de bge-m3.
    aiMinScore: 0.3,
  })
  let seq = 1
  const answers = () => env.AI.calls.filter((c) => c.model.includes('gemma'))
  /** Un message du serveur ; attend une réponse du bot (`expect`), ou un instant. */
  async function message(m, expect = false) {
    const before = posts.length
    FakeGateway.last.emit({ op: 0, t: 'MESSAGE_CREATE', s: ++seq, d: { guild_id: 'G', type: m.ref ? 19 : 0, mentions: [], mention_roles: [], attachments: [], ...m, referenced_message: m.ref || null } })
    for (let i = 0; i < (expect ? 200 : 15); i++) {
      await sleep(10)
      if (expect && posts.length > before) break
    }
    return posts.slice(before)
  }
  try {
    for (let i = 0; i < 100 && !logs.some((l) => l.includes('connected')); i++) await sleep(10)
    assert.ok(logs.some((l) => l.includes('connected')), logs.join('\n'))

    let out = await message({ id: 'Q1', channel_id: 'C1', author: { id: 'U1' }, content: 'How do I change the stream quality on my iPhone?' }, true)
    assert.equal(out.length, 1, logs.join('\n'))
    assert.equal(out[0].message_reference.message_id, 'Q1')
    assert.deepEqual(out[0].allowed_mentions.parse, [], 'jamais de mention')
    assert.match(out[0].content, /^Open Settings › Playback\./)
    assert.match(out[0].content, /Automatic answer from the docs/)
    const embedded = env.AI.calls.filter((c) => c.model.includes('bge')).map((c) => JSON.stringify(c.input)).join(' ')
    assert.match(embedded, /Settings › Playback › Quality/, 'la doc est indexée')
    assert.doesNotMatch(embedded, /XCODEONLY|GRADLEONLY|DEPLOYONLY/, 'sans les sections pour développeurs')
    const system = answers().at(-1).input.messages[0].content
    assert.match(system, /Documentation:/)
    assert.doesNotMatch(system, /excerpt/i, 'jamais « extraits » : le modèle reprendrait le mot')
    assert.match(system, /Quality[*]* — change the stream quality/, 'le bon passage est donné au modèle')
    assert.match(system, /or if the documentation below doesn’t answer it, reply with exactly: NONE/, 'sans mention : silence si la doc ne répond pas')

    assert.equal((await message({ id: 'Q2', channel_id: 'C1', author: { id: 'U2' }, content: 'lol nice stream today guys' })).length, 0, 'bavardage')
    assert.equal((await message({ id: 'Q3', channel_id: 'C1', author: { id: 'ADMIN' }, content: 'How do I install the Android app?' })).length, 0, 'administrateur')
    assert.equal((await message({ id: 'Q4', channel_id: 'C1', author: { id: 'U3' }, content: 'How do I install the Android app?', ref: { id: 'X', author: { id: 'U9' }, content: 'hi' }, mentions: [{ id: 'U9' }] })).length, 0, 'réponse à quelqu’un d’autre')
    assert.equal((await message({ id: 'Q5', channel_id: 'C2', author: { id: 'U4' }, content: 'How do I install the Android app?' })).length, 0, 'autre salon, sans mention')
    out = await message({ id: 'Q6', channel_id: 'C2', author: { id: 'U4' }, content: '<@BOT> how do I install the Android app?', mentions: [{ id: 'BOT' }] }, true)
    assert.equal(out.length, 1, 'mention dans un autre salon')
    assert.match(answers().at(-1).input.messages[0].content, /suggest \/bug to report a problem/, 'mention : il dit quand la doc ne répond pas')
    assert.equal((await message({ id: 'Q7', channel_id: 'C2', author: { id: 'U4' }, content: '<@BOT> and on iPhone?', mentions: [{ id: 'BOT' }] })).length, 0)
    await sleep(50)
    assert.ok(reactions.some((r) => r.includes('/Q7/')), 'même personne avant 30 s : ⏳')
    assert.equal((await message({ id: 'Q8', channel_id: 'TH1', author: { id: 'U5' }, content: 'Why does the live chat pause when I scroll up?' }, true)).length, 1, 'fil d’un salon de l’assistant')
    const first = posts[0]
    out = await message({ id: 'Q9', channel_id: 'C1', author: { id: 'U6' }, content: 'and on Android?', ref: { id: first.id, author: { id: 'BOT' }, content: first.content }, mentions: [{ id: 'BOT' }] }, true)
    assert.equal(out.length, 1, 'question de suite')
    assert.match(answers().at(-1).input.messages.at(-1).content, /Earlier question: How do I change the stream quality/)
    assert.equal((await message({ id: 'Q10', channel_id: 'C2', author: { id: 'U7' }, content: 'nice update!', ref: { id: 'ANN', author: { id: 'BOT' }, content: 'Version 1.7.3 is out' }, mentions: [{ id: 'BOT' }] })).length, 0, 'réponse à une annonce du bot')
    const asked = answers().length
    assert.equal((await message({ id: 'Q11', channel_id: 'C1', author: { id: 'U8' }, content: 'what is the weather like where you live?' })).length, 0, 'hors sujet')
    await sleep(100)
    assert.equal(answers().length, asked, 'trop loin de la doc : le modèle n’est pas appelé')
    assert.equal((await message({ id: 'Q11b', channel_id: 'C1', author: { id: 'U11' }, content: 'Does the weather make the live chat pause when I scroll up?' })).length, 0, 'NONE du modèle')
    await sleep(100)
    assert.equal(answers().length, asked + 1, 'proche de la doc : le modèle est appelé, et se tait')
    assert.equal((await message({ id: 'Q12', channel_id: 'CT', author: { id: 'ADMIN' }, content: 'How do I install the Android app?' }, true)).length, 1, 'administrateur dans un salon de test')

    // Quota du jour atteint (Cloudflare) : un mot à qui mentionne, une fois.
    env.AI.mode = { throw: '4006: you have used up your daily free allocation of 10,000 neurons' }
    out = await message({ id: 'Q13', channel_id: 'C1', author: { id: 'U10' }, content: '<@BOT> how do I install it?', mentions: [{ id: 'BOT' }] }, true)
    assert.equal(out.length, 1)
    assert.match(out[0].content, /used up my free answers/)
    assert.equal((await message({ id: 'Q14', channel_id: 'C1', author: { id: 'U10' }, content: '<@BOT> still there?', mentions: [{ id: 'BOT' }] })).length, 0)

    const line = (await bridge.run.statusText()).split('\n').find((l) => l.startsWith('**Assistant**')) || ''
    assert.match(line, /<#C1> <#CT> \(test\)/)
    assert.match(line, /9,000 \/ 9,000 neurons/)
    assert.match(line, /⏸️ until/)
  } finally {
    bridge.stop()
    globalThis.fetch = realFetch
    globalThis.WebSocket = realWs
  }
})
