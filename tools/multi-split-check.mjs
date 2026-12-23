// Vérifications des corrections du 23/12 autour de « Un chat sous chaque
// vidéo » (multi-live), sans réseau ni navigateur :
//  - le ✕ d'un des deux chats ne ferme que celui-là (main.js, hideMultiChat) :
//    le mode s'arrête et l'autre chat reste seul, sur sa vidéo ;
//  - téléphone tenu en largeur : vidéo à 40 % de la hauteur, en-tête et
//    champ resserrés, modes du salon et carte des drops effacés (styles.css) ;
//  - pas de requête en double : les infos d'une VOD demandées en même temps
//    par sa tuile et son chat partent une fois (api.getVodMeta) ; emotes et
//    badges d'une chaîne gardés par chaîne, et ceux des dernières chaînes
//    qu'aucun chat n'affiche plus (un chat rouvert ne les relit pas) ;
//  - SITE_VERSION et nouveautés dans les 7 langues.
// api.js, emotes.js et badges.js sont importés avec un faux navigateur et un
// faux fetch : aucune requête ne part.
// Lancer : node tools/multi-split-check.mjs (Node 22 ou plus).
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ROOT = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replace(/\r\n/g, '\n')

// ── Faux navigateur, avant d'importer les modules ────────────────────────
const storage = new Map()
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => { storage.set(k, String(v)) },
  removeItem: (k) => { storage.delete(k) },
  key: (i) => [...storage.keys()][i] ?? null,
  get length() { return storage.size },
}
globalThis.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true } }
const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

/** Requêtes vues : URL, et pour GQL la requête et ses variables. */
let calls = []
/** Réponses GQL retardées jusqu'à `release()` (requêtes « en cours »). */
let held = null
const release = () => { const h = held; held = null; h?.forEach((go) => go()) }
globalThis.fetch = async (input, init = {}) => {
  const url = String(input)
  if (url === 'https://gql.twitch.tv/gql') {
    const { query, variables } = JSON.parse(init.body)
    calls.push({ url, query: query.replace(/\s+/g, ' '), variables })
    if (held) await new Promise((go) => held.push(go))
    if (query.includes('video(id: $id)')) return json({ data: { video: { id: variables.id, title: 'VOD', owner: { id: '1', login: 'chaine' } } } })
    if (query.includes('broadcastBadges')) return json({ data: { user: { broadcastBadges: [{ setID: 'subscriber', version: '0', title: 'Abonné', imageURL: `https://example.test/${variables.l}.png` }] } } })
    if (query.includes('badges {')) return json({ data: { badges: [] } })
    return json({ data: null })
  }
  calls.push({ url })
  // BTTV, FFZ et 7TV : une emote par chaîne, du nom de son id.
  const id = /\/(?:twitch|room)\/([\w]+)$/.exec(url)?.[1]
  if (url.includes('betterttv.net') && id) return json({ channelEmotes: [{ id: `b${id}`, code: `Emote${id}` }], sharedEmotes: [] })
  if (url.includes('betterttv.net')) return json([])
  if (url.includes('frankerfacez.com')) return json({ sets: {} })
  if (url.includes('7tv.io')) return json({ emotes: [], emote_set: { emotes: [] } })
  return json({})
}

const api = await import('../public/assets/js/api.js')
const emotes = await import('../public/assets/js/chat/emotes.js')
const badges = await import('../public/assets/js/chat/badges.js')
const main = read('public/assets/js/main.js')

beforeEach(() => { calls = []; held = null })

const gqlCalls = (part) => calls.filter((c) => c.query?.includes(part))
const urlCalls = (part) => calls.filter((c) => c.url.includes(part))

// ── 1. ✕ d'un des deux chats ─────────────────────────────────────────────
test('✕ d’un chat : chaque chat a le sien, qui ne ferme que lui avec deux chats', () => {
  assert.match(main, /onHide: \(\) => hideMultiChat\(slot\),/)
  assert.doesNotMatch(main, /onHide: \(\) => setMultiChat\(false\)/, 'plus de ✕ qui coupe tout le chat du multi-live')
  const fn = /function hideMultiChat\(slot\) \{\n([\s\S]*?)\n\}\n/.exec(main)?.[1]
  assert.ok(fn, 'hideMultiChat')
  // Un seul chat : comme avant, le chat du multi-live se coupe.
  assert.match(fn, /if \(!\$\('#multi'\)\.classList\.contains\('split'\)\) return setMultiChat\(false\)/)
  // Deux chats : l'autre reste (l'onglet de sa vidéo), le mode s'arrête.
  assert.match(fn, /const kept = multiChats\.find\(\(s\) => s !== slot\)\?\.key \?\? null/)
  assert.match(fn, /multiChatPick = kept && kept !== \(audible \? multi\.keyOf\(audible\) : null\) \? kept : null/)
  assert.match(fn, /setMultiSplitChat\(false\)\s*$/)
})

// ── 2. Téléphone tenu en largeur ─────────────────────────────────────────
test('écran bas : vidéo à 40 %, chat resserré, ce qui n’est pas indispensable effacé', () => {
  const css = read('public/assets/styles.css')
  const block = /@container multi-split \(max-height: 420px\) \{\n([\s\S]*?)\n {2}\}/.exec(css)?.[1]
  assert.ok(block, 'requête de conteneur de l’écran bas')
  assert.match(block, /\.multi\.split \.mtile \{ height: min\(calc\(\(100cqw - 4px\) \* 9 \/ 32\), 40cqh\); \}/)
  assert.match(block, /\.multi\.split \.chat-head \{ height: 32px;/)
  assert.match(block, /\.multi\.split \.chat-modes, \.multi\.split \.chat-drops \{ display: none; \}/)
  assert.match(block, /\.multi\.split \.chat-composer \{ padding: 5px 6px; \}/)
  assert.match(block, /\.multi\.split \.chat-login \{ height: 32px;/)
  assert.match(css, /@media \(max-height: 460px\) \{\n\s*\.multi\.split \.multi-head \{ height: 44px; \}/)
})

// ── 3. Pas de requête en double ──────────────────────────────────────────
test('infos d’une VOD demandées en même temps (tuile et chat) : une seule requête', async () => {
  held = []
  const a = api.getVodMeta('2966548500')
  const b = api.getVodMeta('2966548500')
  const other = api.getVodMeta('111')
  await new Promise((go) => setTimeout(go, 0))
  release()
  const [ma, mb, mo] = await Promise.all([a, b, other])
  assert.equal(gqlCalls('video(id: $id)').length, 2, 'une par VOD')
  assert.equal(ma, mb, 'la même réponse')
  assert.equal(ma.id, '2966548500')
  assert.equal(mo.id, '111')
  // Réponse arrivée : rien n'est gardé, la suivante relit (durée d'une VOD en cours).
  await api.getVodMeta('2966548500')
  assert.equal(gqlCalls('video(id: $id)').length, 3)
})

test('le chat d’une VOD garde ses infos et l’id de la chaîne d’un direct (réouverture sans relecture)', () => {
  assert.match(main, /if \(meta\) multiVodMeta\.set\(entry\.vod, meta\)/)
  assert.match(main, /let channelId = multiChannelIds\.get\(channel\) \?\? null/)
  assert.match(main, /if \(channelId\) multiChannelIds\.set\(channel, channelId\)/)
})

test('emotes : une lecture par chaîne, gardée pour un chat rouvert', async () => {
  const chatA = {}
  const chatB = {}
  await Promise.all([emotes.loadChannelEmotes('10', 'chaine10', chatA), emotes.loadChannelEmotes('20', 'chaine20', chatB)])
  assert.equal(urlCalls('betterttv.net/3/cached/users/twitch/').length, 2)
  // Chacun lit celles de sa chaîne.
  assert.equal(emotes.resolveEmote('Emote10', null, '10')?.id, 'b10')
  assert.equal(emotes.resolveEmote('Emote10', null, '20'), null)
  // Le même chat ouvert deux fois de suite sur la même chaîne : rien de relu.
  await emotes.loadChannelEmotes('20', 'chaine20', {})
  assert.equal(urlCalls('betterttv.net/3/cached/users/twitch/').length, 2)
  // ✕ du chat A, puis un chat rouvert sur sa chaîne : gardée, pas relue.
  emotes.releaseChannelEmotes(chatA)
  await emotes.loadChannelEmotes('20', 'chaine20', chatB)
  await emotes.loadChannelEmotes('10', 'chaine10', chatA)
  assert.equal(urlCalls('betterttv.net/3/cached/users/twitch/').length, 2)
  assert.equal(emotes.resolveEmote('Emote10', null, '10')?.id, 'b10')
})

test('emotes : au plus 4 chaînes gardées sans chat, les plus anciennes oubliées', async () => {
  const chat = {}
  for (const id of ['31', '32', '33', '34', '35', '36']) await emotes.loadChannelEmotes(id, `c${id}`, chat)
  calls = []
  // 36 affichée, 35 à 32 gardées : relues sans requête…
  for (const id of ['35', '34', '33', '32']) {
    await emotes.loadChannelEmotes(id, `c${id}`, chat)
  }
  assert.equal(urlCalls('betterttv.net/3/cached/users/twitch/').length, 0)
  // … 31, la plus ancienne, a été oubliée.
  await emotes.loadChannelEmotes('31', 'c31', chat)
  assert.equal(urlCalls('betterttv.net/3/cached/users/twitch/').length, 1)
  // Sans id (infos de la chaîne indisponibles) : aucune emote de chaîne,
  // pas celles de la précédente.
  await emotes.loadChannelEmotes(null, 'inconnue', chat)
  assert.equal(emotes.resolveEmote('Emote31'), null)
})

test('badges : une lecture par chaîne, gardée pour un chat rouvert', async () => {
  const chatA = {}
  const chatB = {}
  await Promise.all([badges.loadGlobalBadges(), badges.loadGlobalBadges()])
  assert.equal(gqlCalls('query { badges {').length, 1, 'globaux : une requête pour deux chats')
  await Promise.all([badges.loadChannelBadges('chaine10', chatA), badges.loadChannelBadges('chaine20', chatB)])
  assert.equal(gqlCalls('broadcastBadges').length, 2)
  assert.equal(badges.resolveBadge('subscriber', '0', 'chaine10'), 'https://example.test/chaine10.png')
  assert.equal(badges.resolveBadge('subscriber', '0', 'chaine20'), 'https://example.test/chaine20.png')
  badges.releaseChannelBadges(chatA)
  await badges.loadChannelBadges('chaine20', chatB)
  await badges.loadChannelBadges('chaine10', chatA)
  assert.equal(gqlCalls('broadcastBadges').length, 2, 'rouvert sans relecture')
  // Sans login : pas les badges de la chaîne précédente.
  await badges.loadChannelBadges(null, chatA)
  assert.equal(badges.resolveBadge('subscriber', '0'), '')
})

// ── Version et nouveautés ────────────────────────────────────────────────
test('SITE_VERSION 2026.12.23a ou après, nouveautés dans les 7 langues', async () => {
  const version = /export const SITE_VERSION = '([^']+)'/.exec(read('public/assets/js/usage.js'))?.[1]
  assert.ok(version >= '2026.12.23a', `SITE_VERSION ${version}`)
  const { CHANGELOG } = await import('../public/assets/js/changelog.js')
  assert.equal(CHANGELOG[0].version, version)
  const entry = CHANGELOG.find((e) => e.version === '2026.12.23a')
  assert.ok(entry, 'entrée 2026.12.23a')
  for (const l of ['it', 'fr', 'en', 'es', 'ru', 'zh-Hant', 'ar']) assert.equal(entry.items[l]?.length, 2, l)
})
