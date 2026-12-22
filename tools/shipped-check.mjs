// Vérifications du salon des nouveautés du bot Discord (/setup use: Shipped),
// sans réseau ni vrai Discord — cartes, retours et personnes inventés :
//  - fonctions pures de docker/discord-bot.mjs : titre court d'un retour
//    nettoyé (ni lien, e-mail, mention, code ni saut de ligne, 100
//    caractères), décision d'annoncer (In test build / Done, jamais deux fois
//    de suite le même), message construit (merci et mention dans le texte,
//    encadré jaune ou vert, bouton 🔕), allowed_mentions avec et sans
//    personne qui a coupé, carte lue (Reported by, conversation, format
//    d'avant), retour lu (app, site, Discord, suggestion, développeur),
//    mémoire bornée ;
//  - le bot entier sur une fausse passerelle, un faux Worker et une fausse
//    API de Discord : historique au premier /setup (cartes Done, de la plus
//    ancienne à la plus récente, sans notifier), boutons des cartes, demandes
//    de l'outil du PC (todo_actions), conversation, carte du développeur,
//    retours (étiquette posée depuis /stats : « 📌 Status: »), réponse dans un
//    vieux retour fait et doublon sans annonce, bouton 🔕 / 🔔 et
//    /shipped-mentions dans la langue de la personne, reprise de l'historique
//    après un redémarrage, /help et commandes enregistrées.
// Lancer : node tools/shipped-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const bot = await import(pathToFileURL(join(ROOT, 'docker/discord-bot.mjs')).href)
const {
  shippedTitle, shouldAnnounce, shippedMessage, shippedMentions, mentionedIds, shippedCard,
  shippedReportItem, shippedSeenMap, fitShippedSeen, todoEmbed, conversationEmbed,
} = bot

const U1 = '111111111111111111'
const U2 = '222222222222222222'
const U3 = '333333333333333333'
const ADMIN = '999999999999999999'
const GUILD = '500000000000000001'
const YELLOW = 0xf1c40f
const GREEN = 0x2ecc71
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// ── Fonctions pures ─────────────────────────────────────────────────────────
test('shippedTitle : 1re ligne nettoyée, 100 caractères au plus, jamais le reste', () => {
  assert.equal(shippedTitle('Chat freezes on https://twitch.tv/x and <https://a.b/c> www.site.com discord.gg/abc'), 'Chat freezes on and')
  assert.equal(shippedTitle('Mail me at someone.name+tu@example.co.uk please'), 'Mail me at please')
  assert.equal(shippedTitle('Hey <@123456789012345678> <@!123456789012345678> <@&123456789012345678> <#123456789012345678> ' + ['@everyone', '@here', '@user2'].join(' ') + ' look'), 'Hey look')
  assert.equal(shippedTitle('```js\nconst token = 1\n```\nThe `secret` part breaks'), 'The part breaks')
  assert.equal(shippedTitle('Run `rm -rf` then [click here](https://evil.example) ok'), 'Run then click here ok')
  assert.equal(shippedTitle('First line\nSecond line with private details'), 'First line')
  assert.equal(shippedTitle('https://only-a-link.example/path\n\nReal title here'), 'Real title here', 'une ligne qui n’est qu’un lien est sautée')
  assert.equal(shippedTitle('> # **Bold** __under__ ~~strike~~ ||spoiler|| \\escaped'), 'Bold under strike spoiler escaped')
  assert.equal(shippedTitle('- list item'), 'list item')
  assert.equal(shippedTitle('Zero\u200bwidth\u202eflip'), 'Zero width flip')
  assert.equal(shippedTitle('<a:catJAM:123456789012345678> <t:1700000000:R> dance'), 'dance')
  assert.equal(shippedTitle(''), '')
  assert.equal(shippedTitle('https://x.example\n<@123456789012345678>'), '', 'rien de lisible : vide')
  const long = shippedTitle('word '.repeat(60))
  assert.ok(long.length <= 100 && long.endsWith('…'), long)
  const emoji = shippedTitle(`${'a'.repeat(98)}😀😀😀`)
  assert.ok(emoji.length <= 100, 'jamais plus de 100')
  assert.doesNotMatch(emoji, /[\uD800-\uDBFF]…$/, 'un emoji n’est pas coupé en deux')
  assert.equal(shippedTitle('x'.repeat(300), 40).length, 40)
})

test('shouldAnnounce : In test build ou Done, et différent du dernier annoncé', () => {
  assert.equal(shouldAnnounce(undefined, 'test'), true)
  assert.equal(shouldAnnounce(undefined, 'done'), true)
  assert.equal(shouldAnnounce('t', 'test'), false, 'pas deux fois')
  assert.equal(shouldAnnounce('d', 'done'), false, 'pas deux fois')
  assert.equal(shouldAnnounce('t', 'done'), true)
  assert.equal(shouldAnnounce('d', 'test'), true, 'repassé en test après une sortie')
  for (const s of ['open', 'wontdo', 'refused', 'new', 'seen', 'accepted', 'progress', undefined, '']) {
    assert.equal(shouldAnnounce(undefined, s), false, `rien pour ${s}`)
  }
})

test('shippedMentions : jamais `@everyone` ni les rôles, sans les personnes qui ont coupé', () => {
  assert.deepEqual(shippedMentions([U1, U2]), { parse: [], users: [U1, U2] })
  assert.deepEqual(shippedMentions([U1, U2], new Set([U2])), { parse: [], users: [U1] })
  assert.deepEqual(shippedMentions([U1, U1, 'nope', '12']), { parse: [], users: [U1] })
  assert.deepEqual(shippedMentions([U1], new Set(), true), { parse: [], users: [] }, 'historique : personne')
  assert.equal(shippedMentions(Array.from({ length: 150 }, (_, n) => String(10n ** 17n + BigInt(n)))).users.length, 100)
  assert.deepEqual(mentionedIds(`Thanks <@${U1}>, <@!${U2}> and <@${U1}>! <@&${U3}>`), [U1, U2])
})

test('shippedMessage : texte, encadré, bouton et mentions', () => {
  const at = '2026-12-22T10:00:00.000Z'
  const url = `https://discord.com/channels/${GUILD}/600000000000000001/700000000000000001`
  const t = shippedMessage({ state: 'test', title: 'Dark mode', url, people: [{ id: U1, name: 'user1' }], at })
  assert.equal(t.content, `Thanks <@${U1}> for the idea!`)
  assert.deepEqual(t.allowed_mentions, { parse: [], users: [U1] })
  const e = t.embeds[0]
  assert.equal(e.color, YELLOW)
  assert.equal(e.author.name, '🧪 In test build')
  assert.equal(e.title, 'Dark mode')
  assert.equal(e.url, url)
  assert.equal(e.description, `It’s in the test builds now, and I’ll ship it to everyone with the next release.\n[See the to-do card](${url})`)
  assert.deepEqual(e.fields, [{ name: 'Suggested by', value: `<@${U1}> (user1)`, inline: true }])
  assert.equal(e.timestamp, at)
  assert.equal(t.components[0].components[0].custom_id, 'shm:off')
  assert.equal(t.components[0].components[0].label, 'Stop mentioning me')
  assert.equal(t.components[0].components[0].emoji.name, '🔕')
  assert.doesNotMatch(JSON.stringify(t), /\bwe\b/i, 'jamais « we »')

  const d = shippedMessage({ state: 'done', kind: 'bug', title: 'Crash', people: [{ id: U2 }], at })
  assert.equal(d.content, `Thanks <@${U2}> for the report!`)
  assert.equal(d.embeds[0].color, GREEN)
  assert.equal(d.embeds[0].author.name, '✅ Done')
  assert.equal(d.embeds[0].description, 'The fix is out now, available for everyone.')
  assert.deepEqual(d.embeds[0].fields, [{ name: 'Reported by', value: `<@${U2}>`, inline: true }])
  assert.equal(d.embeds[0].url, undefined, 'sans lien')

  assert.equal(shippedMessage({ state: 'done', title: 'x' }).embeds[0].description, 'It’s out now, available for everyone.')

  // Retour des apps ou du site : pas de mention, d'où il vient.
  const app = shippedMessage({ state: 'test', kind: 'bug', title: 'Chat freezes', from: 'app', at })
  assert.equal(app.content, undefined)
  assert.equal(app.components, undefined, 'personne mentionnée : pas de bouton')
  assert.deepEqual(app.embeds[0].fields, [{ name: 'Sent from', value: 'The app', inline: true }])
  assert.deepEqual(app.allowed_mentions, { parse: [], users: [] })
  assert.equal(app.embeds[0].description, 'It’s fixed in the test builds now, and I’ll ship the fix to everyone with the next release.')
  assert.deepEqual(shippedMessage({ state: 'done', title: 'x', from: 'site' }).embeds[0].fields, [{ name: 'Sent from', value: 'The website', inline: true }])

  // Plusieurs personnes (conversation), dont une qui a coupé.
  const conv = shippedMessage({ state: 'test', title: 'Chat', people: [{ id: U1 }, { id: U2 }, { id: U3 }], muted: new Set([U2]), at })
  assert.equal(conv.content, `Thanks <@${U1}>, <@${U2}> and <@${U3}> for the idea!`, 'qui a coupé reste nommé')
  assert.deepEqual(conv.allowed_mentions, { parse: [], users: [U1, U3] }, '… sans être notifié')
  assert.ok(conv.components, 'bouton : quelqu’un est mentionné')
  // Noms seuls (conversation illisible) : nommés, sans mention.
  const names = shippedMessage({ state: 'done', title: 'Chat', people: [{ name: 'user1' }, { name: 'user2' }], at })
  assert.equal(names.content, undefined)
  assert.equal(names.embeds[0].fields[0].value, 'user1, user2')
  assert.deepEqual(names.allowed_mentions.users, [])

  // Carte de la liste à faire : idée ou bug, on ne sait pas → formule neutre.
  const c = shippedMessage({ state: 'done', kind: 'card', title: 'Card', url, people: [{ id: U1, name: 'user1' }], at })
  assert.equal(c.content, `Thanks <@${U1}>!`)
  assert.deepEqual(c.embeds[0].fields, [{ name: 'From', value: `<@${U1}> (user1)`, inline: true }])
  assert.deepEqual(c.allowed_mentions, { parse: [], users: [U1] })
  assert.equal(c.embeds[0].description, `It’s out now, available for everyone.\n[See the to-do card](${url})`)

  // Historique : les noms en texte simple (jamais « <@…> »), personne de notifié, pas de bouton.
  const h = shippedMessage({ state: 'done', title: 'Old', url, people: [{ id: U1, name: 'user1' }, { id: U2 }], history: true, at: '2026-11-30T08:00:00.000Z' })
  assert.equal(h.content, 'Thanks user1 for the idea!', 'sans nom connu : pas nommé')
  assert.deepEqual(h.embeds[0].fields, [{ name: 'Suggested by', value: 'user1', inline: true }])
  assert.doesNotMatch(JSON.stringify(h), /<@/)
  const hc = shippedMessage({ state: 'done', kind: 'card', title: 'Old', people: [{ id: U1, name: 'user1' }, { name: 'user2' }], history: true })
  assert.equal(hc.content, 'Thanks user1 and user2!')
  assert.equal(hc.embeds[0].fields[0].name, 'From')
  assert.equal(shippedMessage({ state: 'done', title: 'Old', people: [{ id: U1 }], history: true }).content, undefined)
  assert.deepEqual(h.allowed_mentions, { parse: [], users: [] })
  assert.equal(h.components, undefined)
  assert.equal(h.embeds[0].footer.text, '📜 From the history')
  assert.equal(h.embeds[0].timestamp, '2026-11-30T08:00:00.000Z')

  // Bornes de Discord.
  const big = shippedMessage({ state: 'test', title: 'y'.repeat(400), people: Array.from({ length: 40 }, (_, n) => ({ id: String(10n ** 17n + BigInt(n)) })) })
  assert.equal(big.embeds[0].title.length, 256)
  assert.equal(big.allowed_mentions.users.length, 25)
  assert.ok(big.content.length < 2000)
  assert.equal(shippedMessage({ state: 'test', title: '  ' }).embeds[0].title, '(no title)')
})

const cardMessage = (id, embed, extra = {}) => ({ id, channel_id: '600000000000000001', author: { id: 'BOT' }, timestamp: '2026-11-01T10:00:00.000Z', embeds: [embed], ...extra })

test('shippedCard : carte lue (Reported by, conversation, format d’avant)', () => {
  const ctx = { me: 'BOT', guild: GUILD, channel: '600000000000000001' }
  const c = shippedCard(cardMessage('700000000000000001', todoEmbed({ status: 'done', title: 'Dark mode', reporter: `<@${U1}> (user1\\_x)` }), { edited_timestamp: '2026-12-01T10:00:00.000Z' }), ctx)
  assert.equal(c.status, 'done')
  assert.equal(c.title, 'Dark mode')
  assert.equal(c.url, `https://discord.com/channels/${GUILD}/600000000000000001/700000000000000001`)
  assert.deepEqual(c.people, [{ id: U1, name: 'user1\\_x' }])
  assert.equal(c.at, '2026-12-01T10:00:00.000Z', 'date du changement (Done)')
  assert.equal(shippedCard(cardMessage('700000000000000002', todoEmbed({ status: 'test', title: 'By hand' })), ctx).people.length, 0, '/todo : personne')
  assert.equal(shippedCard(cardMessage('700000000000000003', todoEmbed({ title: 'x' }), { author: { id: 'OTHER' } }), ctx), null, 'pas une carte du bot')
  assert.equal(shippedCard({ id: '700000000000000004', author: { id: 'BOT' }, embeds: [{ title: 'Hello' }] }, ctx), null)

  const list = [
    { id: '800000000000000001', channel_id: '610000000000000001', author: { id: U1, username: 'user1' }, content: 'Could the chat be bigger?', type: 0 },
    { id: '800000000000000002', channel_id: '610000000000000001', author: { id: U2, username: 'user2' }, content: 'Yes please', type: 0 },
  ]
  const conv = shippedCard(cardMessage('700000000000000005', conversationEmbed(list, { guild: GUILD, by: 'Added by dev', where: '#general' })), ctx)
  assert.equal(conv.title, 'Could the chat be bigger?')
  assert.deepEqual(conv.people, [{ name: 'user1' }, { name: 'user2' }])
  assert.match(conv.conversation.first, /\/610000000000000001\/800000000000000001$/)
  assert.match(conv.conversation.last, /\/800000000000000002$/)

  // Format d'avant le 22/11 : titre « ✅ Suggestion », la personne en haut et son avatar.
  const old = shippedCard(cardMessage('700000000000000006', {
    title: '✅ Suggestion',
    description: 'Picture in picture\nOn iPad too\n\n[Original message](https://discord.com/channels/1/2/3)',
    author: { name: 'user3', icon_url: `https://cdn.discordapp.com/avatars/${U3}/abc.png` },
  }), ctx)
  assert.equal(old.status, 'done')
  assert.equal(old.title, 'Picture in picture')
  assert.deepEqual(old.people, [{ id: U3, name: 'user3' }])
})

test('shippedReportItem : titre court, d’où il vient, jamais le reste du retour', () => {
  const head = (content, platform) => ({ content, embeds: [{ fields: [{ name: 'Platform', value: platform }, { name: 'Name', value: 'Secret Name (Twitch)' }, { name: 'Contact', value: 'me@example.com' }, { name: 'Info', value: 'install: abc' }] }] })
  const staff = (id) => id === ADMIN
  const app = shippedReportItem({ s: { key: 'fb_a_1', status: 'test', kind: 'bug', discord: false }, head: head('Chat freezes <https://x.example/y>\nmy log follows', 'iOS app · 1.7.4'), guild: GUILD, staff })
  assert.deepEqual(app, { kind: 'bug', title: 'Chat freezes', people: [], from: 'app' })
  assert.doesNotMatch(JSON.stringify(app), /Secret|example|log follows|fb_|install/)
  assert.equal(shippedReportItem({ s: { status: 'done', kind: 'idea' }, head: head('Add X', 'Website · 2026.12.22'), guild: GUILD }).from, 'site')
  assert.equal(shippedReportItem({ s: { status: 'done', kind: 'bug' }, head: head('x', 'Android app · 0.1.141'), guild: GUILD }).from, 'app')
  assert.equal(shippedReportItem({ s: { status: 'done', kind: 'bug' }, head: head('x', 'Apple TV app · 0.1.84'), guild: GUILD }).from, 'app')
  const dc = shippedReportItem({ s: { status: 'done', kind: 'bug', discord: true, du: U2 }, head: head('Crash on start', 'Discord · iOS'), guild: GUILD, staff })
  assert.deepEqual(dc, { kind: 'bug', title: 'Crash on start', people: [{ id: U2 }], from: null })
  assert.deepEqual(shippedReportItem({ s: { status: 'done', kind: 'bug', discord: true, du: ADMIN }, head: head('Mine', 'Discord'), guild: GUILD, staff }).people, [], 'le développeur : pas de mention')
  const sg = shippedReportItem({ s: { status: 'done', kind: 'idea', discord: true, du: U1, suggestion: { card: { c: '620000000000000001', m: '720000000000000001' } } }, head: head('Clips tab\n\nlonger text', 'Discord · Suggestion'), guild: GUILD })
  assert.equal(sg.title, 'Clips tab')
  assert.equal(sg.url, `https://discord.com/channels/${GUILD}/620000000000000001/720000000000000001`)
  assert.equal(sg.linkLabel, 'See the suggestion')
  // Premier message illisible ou sans texte (capture seule).
  assert.equal(shippedReportItem({ s: { status: 'test', kind: 'bug' }, head: null, guild: GUILD }).title, 'A bug fix')
  assert.equal(shippedReportItem({ s: { status: 'test', kind: 'idea' }, head: { embeds: [] }, guild: GUILD }).title, 'An idea')
  assert.equal(shippedReportItem({ s: { status: 'test', kind: 'bug' }, head: null, guild: GUILD }).from, null)
})

test('mémoire shipped_seen : bornée, les plus anciens oubliés d’abord', () => {
  const seen = new Map()
  for (let n = 0; n < 2000; n++) seen.set(`c${10n ** 17n + BigInt(n)}`, n % 2 ? 'd' : 't')
  const out = fitShippedSeen(seen)
  const text = JSON.stringify(out)
  assert.ok(text.length <= 19_000, `${text.length}`)
  const keys = Object.keys(out)
  assert.equal(keys.at(-1), `c${10n ** 17n + 1999n}`, 'les plus récents gardés')
  assert.ok(!(`c${10n ** 17n}` in out), 'les plus anciens oubliés')
  assert.ok(keys.length > 600, `${keys.length} éléments gardés`)
  const back = shippedSeenMap(JSON.parse(text))
  assert.deepEqual([...back.keys()], keys, 'ordre gardé')
  assert.deepEqual(fitShippedSeen(new Map()), {})
  assert.deepEqual(fitShippedSeen(new Map([['c123456', 't']]), 5), {}, 'rien ne tient')
  assert.deepEqual([...shippedSeenMap({ c123456: 'd', rfb_x_1: 't', bad: 'd', c999999: 'x', 'c<@1>': 'd' })], [['c123456', 'd'], ['rfb_x_1', 't']])
  assert.equal(shippedSeenMap(null).size, 0)
  assert.equal(shippedSeenMap([1, 2]).size, 0)
})

// ── Le bot entier ───────────────────────────────────────────────────────────
/** Fausse passerelle : HELLO à l'ouverture, READY après IDENTIFY. */
class FakeGateway {
  static last = null
  constructor() {
    this.listeners = {}
    this.readyState = 1
    FakeGateway.last = this
    setTimeout(() => this.emit({ op: 10, d: { heartbeat_interval: 45000 } }), 0)
  }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn) }
  send(data) {
    const p = JSON.parse(data)
    if (p.op === 2) setTimeout(() => this.emit({ op: 0, t: 'READY', s: 1, d: { session_id: 's', resume_gateway_url: 'wss://gw.example', user: { id: 'BOT', username: 'bot' }, application: { id: 'APP' }, guilds: [{ id: GUILD }] } }), 0)
    if (p.op === 1) setTimeout(() => this.emit({ op: 11 }), 0)
  }
  close(code = 1000) { for (const fn of this.listeners.close || []) fn({ code }) }
  emit(p) { for (const fn of this.listeners.message || []) fn({ data: JSON.stringify(p) }) }
}

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const WORKER = 'https://worker.example'
const API = 'https://discord.example/api'
const TODO = '600000000000000001'
const SHIP = '630000000000000001'
const CONV_CHANNEL = '610000000000000001'
const at = (n) => `2026-1${n < 10 ? '1' : '2'}-${String((n % 9) + 10)}T10:00:00.000Z`

/** Carte du salon à faire au format actuel, postée par le bot. */
function card(id, { status = 'open', title = `Card ${id.slice(-2)}`, reporter = null, embed = null, edited = null } = {}) {
  return {
    id, channel_id: TODO, author: { id: 'BOT' }, timestamp: at(Number(id.slice(-2))), edited_timestamp: edited,
    embeds: [embed || todoEmbed({ status, title, ...(reporter ? { reporter } : {}) })],
    components: [],
  }
}

test('Bot : historique, cartes, retours, 🔕 et /shipped-mentions', async () => {
  const kv = new Map([['settings', { todo: TODO }]])
  const states = new Map()
  const messages = new Map()      // « salon/message » → message (GET)
  const channelMessages = new Map()
  const posts = []
  const callbacks = []
  const edits = []
  const commandPuts = []
  // Le faux Worker refuse comme le vrai une valeur de plus de 20 000 caractères.
  function workerAnswer(body) {
    switch (body.action) {
      case 'config': return json({ forum: 'FORUM', guild: GUILD, labels: {} })
      case 'get': return json({ value: kv.has(body.key) ? structuredClone(kv.get(body.key)) : null })
      case 'set': {
        const text = JSON.stringify(body.value ?? null)
        if (text.length > (body.key === 'todo_mirror' ? 400_000 : 20_000)) return json({ error: 'Bad key or value too big' }, 400)
        if (body.value == null) kv.delete(body.key)
        else kv.set(body.key, structuredClone(body.value))
        return json({ ok: true })
      }
      case 'state': return states.has(body.thread) ? json(states.get(body.thread)) : json({ error: 'Unknown post' }, 404)
      case 'deliver': return json({ du: null, items: [] })
      case 'todo-actions-done': kv.delete('todo_actions'); return json({ ok: true, left: 0 })
      default: return json({})
    }
  }
  const realFetch = globalThis.fetch
  const realWs = globalThis.WebSocket
  globalThis.WebSocket = FakeGateway
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input instanceof Request ? input.url : input)
    const method = init.method || 'GET'
    if (url === `${WORKER}/api/feedback/discord`) return workerAnswer(JSON.parse(init.body))
    if (!url.startsWith(`${API}/`)) return json({})
    const [path, query = ''] = url.slice(API.length).split('?')
    const body = init.body ? JSON.parse(init.body) : null
    let m
    if ((m = /^\/interactions\/(\w+)\/(\w+)\/callback$/.exec(path))) { callbacks.push({ id: m[1], ...body }); return new Response(null, { status: 204 }) }
    if ((m = /^\/webhooks\/APP\/(\w+)\/messages\/@original$/.exec(path))) { edits.push({ token: m[1], ...body }); return json({}) }
    if (method === 'PUT' && path.startsWith('/applications/')) { commandPuts.push(body); return json([]) }
    if (method === 'POST' && (m = /^\/channels\/(\w+)\/messages$/.exec(path))) {
      const id = `9${String(posts.length + 1).padStart(17, '0')}`
      posts.push({ channel: m[1], id, ...body })
      return json({ id })
    }
    if (method === 'GET' && (m = /^\/channels\/(\w+)\/messages\/(\w+)$/.exec(path))) {
      const x = messages.get(`${m[1]}/${m[2]}`)
      return x ? json(x) : json({ message: 'Unknown Message', code: 10008 }, 404)
    }
    if (method === 'GET' && (m = /^\/channels\/(\w+)\/messages$/.exec(path))) {
      // Du plus récent au plus ancien, 100 au plus, comme Discord ; « before » : rien de plus.
      if (new URLSearchParams(query).get('before')) return json([])
      return json([...(channelMessages.get(m[1]) || [])].sort((a, b) => (BigInt(b.id) > BigInt(a.id) ? 1 : -1)))
    }
    if (method === 'GET' && (m = /^\/channels\/(\w+)$/.exec(path))) return json({ id: m[1], type: 11, parent_id: m[1].startsWith('TH') ? 'FORUM' : 'CAT', name: 'x' })
    // Noms (historique) : U1 membre du serveur, U2 parti (compte seul, nom avec « _ »).
    if (method === 'GET' && (m = /^\/guilds\/\w+\/members\/(\w+)$/.exec(path)) && m[1] === U1) return json({ nick: null, user: { id: U1, username: 'user1', global_name: null } })
    if (method === 'GET' && (m = /^\/guilds\/\w+\/members\/(\w+)$/.exec(path)) && m[1] === U2) return json({ message: 'Unknown Member', code: 10007 }, 404)
    if (method === 'GET' && (m = /^\/users\/(\w+)$/.exec(path)) && m[1] === U2) return json({ id: U2, username: 'user_2', global_name: null })
    return method === 'GET' ? json([]) : json({})
  }
  const logs = []
  const log = { log: (x) => logs.push(String(x)), info() {}, warn: (x) => logs.push(String(x)), error: (x) => logs.push(String(x)) }
  let bridge = null
  const start = () => bot.startDiscordBridge({
    token: 'bot-token', secret: 'secret-0123456789', worker: WORKER, admins: [ADMIN], timers: false, log, fallbacks: [],
    api: API, gateway: 'wss://gateway.example', github: 'https://github.example', rawBase: 'https://raw.example',
    shippedGap: 0, shippedPace: 5,
  })
  let seq = 1
  let n = 0
  const emit = (t, d) => FakeGateway.last.emit({ op: 0, t, s: ++seq, d })
  /** Une interaction ; rend son identifiant (les réponses portent le même). */
  function interact(d) {
    const id = `I${++n}`
    emit('INTERACTION_CREATE', { id, token: `tok${n}`, guild_id: GUILD, application_id: 'APP', locale: 'en-US', ...d })
    return { id, token: `tok${n}` }
  }
  async function until(cond, what, ms = 3000) {
    for (let i = 0; i < ms / 10; i++) { if (cond()) return; await sleep(10) }
    assert.fail(`${what} — journal :\n${logs.join('\n')}`)
  }
  const shipPosts = (channel = SHIP) => posts.filter((p) => p.channel === channel)
  const settle = () => sleep(120)
  const button = (who, customId, message, channel = TODO) => interact({ type: 3, channel_id: channel, member: { user: { id: who } }, data: { custom_id: customId, component_type: 2 }, message })
  /** La carte telle que le bouton l'a laissée (réponse de type 7). */
  const afterButton = (ref, m) => ({ ...m, embeds: callbacks.find((c) => c.id === ref.id).data.embeds })

  // Cartes déjà là : deux Done (dont une conversation), une ouverte, une
  // « Won't do », une Done d'avant le 22/11.
  const convList = [
    { id: '800000000000000001', channel_id: CONV_CHANNEL, author: { id: U1, username: 'user1' }, content: 'Could the chat be bigger?', type: 0 },
    { id: '800000000000000002', channel_id: CONV_CHANNEL, author: { id: ADMIN, username: 'dev' }, content: 'Maybe', type: 0 },
    { id: '800000000000000003', channel_id: CONV_CHANNEL, author: { id: 'BOTX', username: 'otherbot', bot: true }, content: 'beep', type: 0 },
    { id: '800000000000000004', channel_id: CONV_CHANNEL, author: { id: U2, username: 'user2' }, content: 'Yes please', type: 0 },
    { id: '800000000000000009', channel_id: CONV_CHANNEL, author: { id: U3, username: 'user3' }, content: 'after the conversation', type: 0 },
  ]
  channelMessages.set(CONV_CHANNEL, convList)
  const A = card('700000000000000011', { status: 'done', title: 'Old done idea', reporter: `<@${U1}> (user1)`, edited: '2026-12-01T09:00:00.000Z' })
  const B = card('700000000000000012', { status: 'open', title: 'Open idea', reporter: `<@${U1}> (user1)` })
  const C = card('700000000000000013', { status: 'wontdo', title: 'Declined idea', reporter: `<@${U2}> (user2)` })
  const D = card('700000000000000014', { embed: { title: '✅ Suggestion', description: 'Older format card\n\n[Original message](https://discord.com/channels/1/2/3)', author: { name: 'user3', icon_url: `https://cdn.discordapp.com/avatars/${U3}/a.png` } } })
  const E = card('700000000000000015', { embed: { ...conversationEmbed(convList.slice(0, 4), { guild: GUILD, by: 'Added by dev', where: '#general' }), fields: conversationEmbed(convList.slice(0, 4), { guild: GUILD, by: 'Added by dev', where: '#general' }).fields.map((f) => (f.name === 'Status' ? { ...f, value: '✅ Done' } : f)) } })
  channelMessages.set(TODO, [A, B, C, D, E])

  try {
    bridge = start()
    await until(() => logs.some((l) => l.includes('connected')), 'connexion')
    await until(() => commandPuts.length >= 2, 'commandes enregistrées')

    // Commandes enregistrées : /shipped-mentions, choix de /setup dans les limites de Discord.
    const all = commandPuts.flat()
    const sm = all.find((c) => c.name === 'shipped-mentions')
    assert.deepEqual(sm.options.map((o) => o.name), ['off', 'on'])
    assert.equal(sm.default_member_permissions, undefined, 'pour tous')
    const choices = all.find((c) => c.name === 'setup').options[0].choices
    assert.ok(choices.length <= 25, `${choices.length} choix`)
    assert.ok(choices.some((c) => c.value === 'shipped') && choices.some((c) => c.value === 'shipped-off'))
    for (const c of all) {
      assert.ok(!c.description || c.description.length <= 100, c.name)
      for (const o of c.options || []) assert.ok(o.description.length <= 100, `${c.name} ${o.name}`)
    }
    for (const c of choices) assert.ok(c.name.length <= 100, c.name)

    // 1. Premier /setup use: Shipped : l'historique (A, D, E — les Done), de la
    //    plus ancienne à la plus récente, sans notifier personne.
    const setup = interact({ type: 2, channel_id: SHIP, member: { user: { id: ADMIN } }, data: { name: 'setup', options: [{ name: 'use', value: 'shipped' }] } })
    await until(() => edits.some((e) => e.token === setup.token), 'réponse de /setup')
    assert.match(edits.find((e) => e.token === setup.token).content, /I’m also posting the to-do cards already done, oldest first/)
    await until(() => kv.get('settings')?.shippedHistory === 'done', 'historique fini')
    const hist = shipPosts()
    assert.deepEqual(hist.map((p) => p.embeds[0].title), ['Old done idea', 'Older format card', 'Could the chat be bigger?'])
    for (const p of hist) {
      assert.deepEqual(p.allowed_mentions, { parse: [], users: [] }, 'historique : personne notifié')
      assert.equal(p.components, undefined)
      assert.equal(p.embeds[0].footer.text, '📜 From the history')
      assert.equal(p.embeds[0].color, GREEN)
    }
    for (const p of hist) assert.doesNotMatch(JSON.stringify(p), /<@/, 'historique : noms sans mention')
    assert.equal(hist[0].content, 'Thanks user1!')
    assert.deepEqual(hist[0].embeds[0].fields, [{ name: 'From', value: 'user1', inline: true }])
    assert.equal(hist[0].embeds[0].timestamp, '2026-12-01T09:00:00.000Z')
    assert.equal(hist[0].embeds[0].url, `https://discord.com/channels/${GUILD}/${TODO}/${A.id}`)
    assert.equal(hist[1].content, 'Thanks user3!', 'format d’avant : le nom sous l’avatar')
    assert.equal(hist[2].content, 'Thanks user1 and user\\_2!', 'conversation : qui y a écrit, sans le développeur ni les bots ; noms demandés à Discord')
    assert.deepEqual(Object.values(kv.get('shipped_seen')), ['d', 'd', 'd'])

    // 2. Déjà annoncée Done : rouverte puis refaite, pas de nouvelle annonce.
    let r = button(ADMIN, 'todo:open', A)
    await until(() => callbacks.some((c) => c.id === r.id), 'Reopen')
    const reopened = afterButton(r, A)
    r = button(ADMIN, 'todo:done', reopened)
    await until(() => callbacks.some((c) => c.id === r.id), 'Done')
    await settle()
    assert.equal(shipPosts().length, 3, 'jamais deux fois la même annonce')

    // 3. Bouton In test build : annonce jaune, U1 mentionnée et notifiée, bouton 🔕.
    r = button(ADMIN, 'todo:test', B)
    await until(() => shipPosts().length === 4, 'annonce In test build')
    let p = shipPosts().at(-1)
    assert.equal(p.content, `Thanks <@${U1}>!`)
    assert.deepEqual(p.allowed_mentions, { parse: [], users: [U1] })
    assert.equal(p.embeds[0].color, YELLOW)
    assert.equal(p.embeds[0].title, 'Open idea')
    assert.equal(p.components[0].components[0].custom_id, 'shm:off')
    const bTest = afterButton(r, B)
    r = button(ADMIN, 'todo:test', bTest)
    await until(() => callbacks.some((c) => c.id === r.id), 'In test build bis')
    await settle()
    assert.equal(shipPosts().length, 4, 'In test build deux fois : une annonce')
    // Won't do : rien.
    r = button(ADMIN, 'todo:wontdo', C)
    await until(() => callbacks.some((c) => c.id === r.id), 'Won’t do')
    await settle()
    assert.equal(shipPosts().length, 4, 'Won’t do : rien')

    // 4. Outil du PC (todo_actions) : B passe à Done → annonce verte.
    messages.set(`${TODO}/${B.id}`, bTest)
    kv.set('todo_actions', [{ id: B.id, state: 'done', at: Date.now() }])
    await bridge.run.watchTodoActions()
    await until(() => shipPosts().length === 5, 'annonce Done (outil du PC)')
    p = shipPosts().at(-1)
    assert.equal(p.embeds[0].color, GREEN)
    assert.equal(p.embeds[0].description, `It’s out now, available for everyone.\n[See the to-do card](https://discord.com/channels/${GUILD}/${TODO}/${B.id})`)
    assert.deepEqual(p.allowed_mentions.users, [U1])
    const announcement = { id: p.id, channel_id: SHIP, content: p.content, flags: 0, components: p.components }

    // 5. 🔕 par la personne mentionnée : coupé, réponse pour elle seule avec 🔔.
    r = button(U1, 'shm:off', announcement, SHIP)
    await until(() => edits.some((e) => e.token === r.token), 'réponse au 🔕')
    assert.deepEqual(callbacks.find((c) => c.id === r.id), { id: r.id, type: 5, data: { flags: 64 } }, 'éphémère')
    let ed = edits.find((e) => e.token === r.token)
    assert.equal(ed.content, `🔕 Done: my announcements in <#${SHIP}> won’t notify you anymore (your name still shows).`)
    assert.equal(ed.components[0].components[0].custom_id, 'shm:on')
    assert.equal(ed.components[0].components[0].label, 'Mention me again')
    assert.deepEqual(kv.get('shipped_mute'), [U1])
    // Une autre personne : la commande, en éphémère.
    r = button(U2, 'shm:off', announcement, SHIP)
    await until(() => callbacks.some((c) => c.id === r.id), 'clic d’une autre personne')
    let cb = callbacks.find((c) => c.id === r.id)
    assert.equal(cb.type, 4)
    assert.equal(cb.data.flags, 64)
    assert.equal(cb.data.content, 'This button is for the people thanked in this announcement. To choose whether my shipped announcements notify you, use /shipped-mentions.')
    assert.deepEqual(kv.get('shipped_mute'), [U1], 'rien changé pour l’autre')
    // Déjà coupé : dit tel quel.
    r = button(U1, 'shm:off', announcement, SHIP)
    await until(() => edits.some((e) => e.token === r.token), '🔕 bis')
    assert.equal(edits.find((e) => e.token === r.token).content, `🔕 My announcements in <#${SHIP}> already don’t notify you.`)

    // 6. Coupée : toujours nommée, plus notifiée.
    const F = card('700000000000000016', { title: 'Another idea', reporter: `<@${U1}> (user1)` })
    r = button(ADMIN, 'todo:test', F)
    await until(() => shipPosts().length === 6, 'annonce pour une personne qui a coupé')
    p = shipPosts().at(-1)
    assert.equal(p.content, `Thanks <@${U1}>!`)
    assert.deepEqual(p.allowed_mentions, { parse: [], users: [] })
    assert.ok(p.components, 'le bouton reste (pour remettre)')

    // 7. 🔔 dans sa réponse éphémère : remis, et le bouton bascule.
    r = button(U1, 'shm:on', { id: 'EPH', flags: 64, content: ed.content }, SHIP)
    await until(() => edits.some((e) => e.token === r.token), 'réponse au 🔔')
    assert.equal(callbacks.find((c) => c.id === r.id).type, 6)
    ed = edits.find((e) => e.token === r.token)
    assert.equal(ed.content, `🔔 Done: my announcements in <#${SHIP}> will notify you again when something you asked for ships.`)
    assert.equal(ed.components[0].components[0].custom_id, 'shm:off')
    assert.deepEqual(kv.get('shipped_mute'), [])

    // 8. Carte du développeur lui-même : ni mention, ni bouton.
    const G = card('700000000000000017', { title: 'My own idea', reporter: `<@${ADMIN}> (dev)` })
    button(ADMIN, 'todo:done', G)
    await until(() => shipPosts().length === 7, 'carte du développeur')
    p = shipPosts().at(-1)
    assert.equal(p.content, undefined)
    assert.equal(p.components, undefined)
    assert.equal(p.embeds[0].fields, undefined)
    assert.deepEqual(p.allowed_mentions, { parse: [], users: [] })

    // 9. Conversation : qui y a écrit (pas le développeur, pas les bots), mentionné.
    const H = card('700000000000000018', { embed: conversationEmbed(convList.slice(0, 4), { guild: GUILD, by: 'Added by dev', where: '#general' }) })
    button(ADMIN, 'todo:test', H)
    await until(() => shipPosts().length === 8, 'conversation')
    p = shipPosts().at(-1)
    assert.equal(p.content, `Thanks <@${U1}> and <@${U2}>!`)
    assert.deepEqual(p.allowed_mentions.users, [U1, U2])
    assert.equal(p.embeds[0].fields[0].value, `<@${U1}>, <@${U2}>`)

    // 10. Retour des apps passé à In test build depuis /stats (« 📌 Status: ») :
    //     titre court seul, « Sent from: The app », personne de mentionné.
    states.set('TH1', { key: 'fb_mx1_aaaaaaaa', status: 'test', kind: 'bug', discord: false, du: null })
    messages.set('TH1/TH1', { id: 'TH1', content: 'Chat freezes when I scroll <https://example.com/x>\nmy secret details', embeds: [{ fields: [{ name: 'Platform', value: 'iOS app · 1.7.4' }, { name: 'Name', value: 'Secret Name (Twitch)' }] }] })
    emit('MESSAGE_CREATE', { id: 'W1', channel_id: 'TH1', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: '📌 Status: **In test build** (from the developer’s tool)', embeds: [], attachments: [] })
    await until(() => shipPosts().length === 9, 'retour des apps')
    p = shipPosts().at(-1)
    assert.equal(p.content, undefined)
    assert.equal(p.embeds[0].title, 'Chat freezes when I scroll')
    assert.deepEqual(p.embeds[0].fields, [{ name: 'Sent from', value: 'The app', inline: true }])
    assert.deepEqual(p.allowed_mentions, { parse: [], users: [] })
    assert.doesNotMatch(JSON.stringify(p), /Secret|secret details|example\.com|fb_/)
    // Même état redit : rien.
    emit('MESSAGE_CREATE', { id: 'W2', channel_id: 'TH1', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: '📌 Status: **In test build** (from /stats or the app)', embeds: [], attachments: [] })
    await settle()
    assert.equal(shipPosts().length, 9)

    // 11. /shipped-mentions off (en français) puis un retour /bug de cette personne passé à Done.
    const cmd = interact({ type: 2, channel_id: 'C9', locale: 'fr', member: { user: { id: U2 } }, data: { name: 'shipped-mentions', options: [{ type: 1, name: 'off' }] } })
    await until(() => edits.some((e) => e.token === cmd.token), '/shipped-mentions')
    assert.equal(edits.find((e) => e.token === cmd.token).content, `🔕 C’est fait : mes annonces dans <#${SHIP}> ne te notifieront plus (ton nom reste affiché).`)
    assert.deepEqual(callbacks.find((c) => c.id === cmd.id), { id: cmd.id, type: 5, data: { flags: 64 } })
    states.set('TH2', { key: 'fb_mx2_bbbbbbbb', status: 'done', kind: 'bug', discord: true, du: U2 })
    messages.set('TH2/TH2', { id: 'TH2', content: 'Crash on start', embeds: [{ fields: [{ name: 'Platform', value: 'Discord · iOS app 1.7.4' }] }] })
    emit('MESSAGE_CREATE', { id: 'W3', channel_id: 'TH2', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: '📌 Status: **Done** (from /stats or the app)', embeds: [], attachments: [] })
    await until(() => shipPosts().length === 10, 'retour Discord')
    p = shipPosts().at(-1)
    assert.equal(p.content, `Thanks <@${U2}> for the report!`)
    assert.deepEqual(p.allowed_mentions, { parse: [], users: [] }, 'coupé : nommé, pas notifié')
    assert.equal(p.embeds[0].description, 'The fix is out now, available for everyone.')
    const back = interact({ type: 2, channel_id: 'C9', locale: 'es-ES', member: { user: { id: U2 } }, data: { name: 'shipped-mentions', options: [{ type: 1, name: 'on' }] } })
    await until(() => edits.some((e) => e.token === back.token), '/shipped-mentions on')
    assert.equal(edits.find((e) => e.token === back.token).content, `🔔 Hecho: mis anuncios en <#${SHIP}> volverán a notificarte cuando salga algo que pediste.`)

    // 12. Réponse de la personne dans un vieux retour déjà fait (état d'avant
    //     inconnu, pas de « 📌 Status: ») et doublon fusionné : rien.
    states.set('TH3', { key: 'fb_old_cccccccc', status: 'done', kind: 'bug', discord: false })
    emit('MESSAGE_CREATE', { id: 'W4', channel_id: 'TH3', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: 'Thanks, it works now!', embeds: [{ title: '↩️ Reply · 🐞 Bug' }], attachments: [] })
    states.set('TH4', { key: 'fb_dup_dddddddd', status: 'done', kind: 'bug', discord: true, du: U3, mergedInto: 'fb_mx2_bbbbbbbb' })
    emit('MESSAGE_CREATE', { id: 'W5', channel_id: 'TH4', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: '📌 Status: **Done** (from /stats or the app)', embeds: [], attachments: [] })
    // Declined : rien non plus.
    states.set('TH5', { key: 'fb_no_eeeeeeee', status: 'refused', kind: 'idea', discord: true, du: U3 })
    emit('MESSAGE_CREATE', { id: 'W6', channel_id: 'TH5', guild_id: GUILD, webhook_id: 'WH', author: { id: 'WH', bot: true }, content: '📌 Status: **Declined** (from /stats or the app)', embeds: [], attachments: [] })
    await sleep(300)
    assert.equal(shipPosts().length, 10, 'ni vieux retour, ni doublon, ni Declined')

    // 13. /help : la commande listée, dans la langue de la personne, rien de coupé.
    for (const locale of ['en-US', 'fr', 'es-ES', 'ru']) {
      const h = interact({ type: 2, channel_id: 'C9', locale, member: { user: { id: U3 } }, data: { name: 'help' } })
      await until(() => callbacks.some((c) => c.id === h.id), `/help ${locale}`)
      const content = callbacks.find((c) => c.id === h.id).data.content
      assert.match(content, /`\/shipped-mentions` — /, locale)
      assert.match(content, /\n-# .+$/, `${locale} : la dernière ligne n’est pas coupée`)
      assert.ok(content.length < 1900, `${locale} : ${content.length}`)
    }

    // 14. Redémarrage pendant l'historique (« pending ») : repris sans
    //     reposter ce qui l'a déjà été.
    bridge.stop()
    await sleep(50)
    const J = card('700000000000000019', { status: 'done', title: 'Done while away', reporter: `<@${U3}> (user3)` })
    channelMessages.set(TODO, [A, B, C, D, E, J])
    kv.set('settings', { ...kv.get('settings'), shippedHistory: 'pending' })
    const before = posts.length
    bridge = start()
    await until(() => kv.get('settings')?.shippedHistory === 'done', 'historique repris')
    await settle()
    const resumed = posts.slice(before).filter((x) => x.channel === SHIP)
    assert.deepEqual(resumed.map((x) => x.embeds[0].title), ['Done while away'], 'seulement la carte pas encore annoncée')
    assert.deepEqual(resumed[0].allowed_mentions, { parse: [], users: [] })

    // 15. Salon choisi de nouveau : pas d'historique refait.
    const again = interact({ type: 2, channel_id: SHIP, member: { user: { id: ADMIN } }, data: { name: 'setup', options: [{ name: 'use', value: 'shipped' }] } })
    await until(() => edits.some((e) => e.token === again.token), 'réponse de /setup bis')
    assert.doesNotMatch(edits.find((e) => e.token === again.token).content, /already done/)
    // Arrêté : plus rien ne part.
    const off = interact({ type: 2, channel_id: SHIP, member: { user: { id: ADMIN } }, data: { name: 'setup', options: [{ name: 'use', value: 'shipped-off' }] } })
    await until(() => edits.some((e) => e.token === off.token), 'réponse de /setup off')
    const K = card('700000000000000020', { title: 'After stop', reporter: `<@${U1}> (user1)` })
    r = button(ADMIN, 'todo:test', K)
    await until(() => callbacks.some((c) => c.id === r.id), 'carte après arrêt')
    await settle()
    assert.equal(posts.filter((x) => x.channel === SHIP).length, 11, 'salon retiré : rien')
    assert.ok(!logs.some((l) => /shipped announcement not posted|shipped history stopped/.test(l)), logs.join('\n'))
  } finally {
    bridge?.stop()
    globalThis.fetch = realFetch
    globalThis.WebSocket = realWs
  }
})
