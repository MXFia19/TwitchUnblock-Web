// Vérifications des réglages « masquer » du chat, coupés par défaut, sans
// réseau ni navigateur (chat/message.js, chat/view.js) :
//  - une série de visionnage partagée (USERNOTICE viewermilestone) marquée
//    « streak », sa ligne et son message, filtrée quand hideWatchStreaks est
//    allumé, y compris les lignes déjà affichées ;
//  - un message « Mettre mon message en évidence » (highlighted-message)
//    reconnu, sans couleur quand plainHighlights est allumé, les abonnements
//    et les mentions gardant la leur ;
//  - textes dans les 7 langues du site.
// Lancer : node tools/hide-settings-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const ROOT = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8').replace(/\r\n/g, '\n')

// ── Faux navigateur (les modules du site lisent window et localStorage) ──
const storage = new Map()
globalThis.localStorage = {
  getItem: (k) => (storage.has(k) ? storage.get(k) : null),
  setItem: (k, v) => { storage.set(k, String(v)) },
  removeItem: (k) => { storage.delete(k) },
  key: (i) => [...storage.keys()][i] ?? null,
  get length() { return storage.size },
}
globalThis.sessionStorage = globalThis.localStorage
globalThis.window = globalThis
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.location = { origin: 'https://example.test', hostname: 'example.test', href: 'https://example.test/', pathname: '/', search: '', hash: '' }

/** Élément minimal : className et classList liés, dataset, style. */
class FakeEl {
  constructor() { this.cls = new Set(); this.dataset = {}; this.innerHTML = ''; this.textContent = ''; this.props = {} }
  get className() { return [...this.cls].join(' ') }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)) }
  get classList() {
    const c = this.cls
    return {
      add: (...n) => n.forEach((x) => c.add(x)),
      remove: (...n) => n.forEach((x) => c.delete(x)),
      contains: (n) => c.has(n),
      toggle: (n, force) => { const on = force === undefined ? !c.has(n) : Boolean(force); if (on) c.add(n); else c.delete(n); return on },
    }
  }
  get style() { return { setProperty: (k, v) => { this.props[k] = v } } }
}
globalThis.document = { documentElement: new FakeEl(), createElement: () => new FakeEl() }

const { parseIRC } = await import(new URL('public/assets/js/chat/irc.js', ROOT).href)
const { fromIRC, noticeMessages } = await import(new URL('public/assets/js/chat/message.js', ROOT).href)
const { ChatView } = await import(new URL('public/assets/js/chat/view.js', ROOT).href)
const { DEFAULT_PREFS } = await import(new URL('public/assets/js/store.js', ROOT).href)
const { setLang, t } = await import(new URL('public/assets/js/i18n.js', ROOT).href)

// Lignes IRC comme Twitch les envoie (pseudos inventés).
const STREAK = '@badge-info=;badges=;color=#1E90FF;display-name=Viewer_One;emotes=;flags=;id=st-1;login=viewer_one;mod=0;msg-id=viewermilestone;msg-param-category=watch-streak;msg-param-copoReward=450;msg-param-id=ms-1;msg-param-value=5;room-id=1001;subscriber=0;system-msg=Viewer_One\\swatched\\s5\\sconsecutive\\sstreams\\sthis\\smonth\\sand\\ssparked\\sa\\swatch\\sstreak!;tmi-sent-ts=1766400000000;user-id=111;user-type= :tmi.twitch.tv USERNOTICE #somechannel :five in a row'
const STREAK_BARE = STREAK.replace(' :five in a row', '').replace('id=st-1;', 'id=st-2;')
const HIGHLIGHTED = '@badges=;color=#00FF7F;display-name=Fan_Two;emotes=;first-msg=0;id=hl-1;mod=0;msg-id=highlighted-message;room-id=1001;subscriber=0;tmi-sent-ts=1766400000000;user-id=222;user-type= :fan_two!fan_two@fan_two.tmi.twitch.tv PRIVMSG #somechannel :look at me'
const PLAIN = '@badges=;color=#FF4500;display-name=Someone;emotes=;id=pl-1;mod=0;room-id=1001;subscriber=0;tmi-sent-ts=1766400000000;user-id=333;user-type= :someone!someone@someone.tmi.twitch.tv PRIVMSG #somechannel :hello viewer'
const RESUB = '@badges=;display-name=Sub_Three;emotes=;id=rs-1;login=sub_three;msg-id=resub;msg-param-cumulative-months=3;room-id=1001;system-msg=Sub_Three\\ssubscribed\\sat\\sTier\\s1.;tmi-sent-ts=1766400000000;user-id=444 :tmi.twitch.tv USERNOTICE #somechannel :three months'
const GIFT = '@display-name=Gifter;emotes=;id=gf-1;login=gifter;msg-id=subgift;room-id=1001;system-msg=Gifter\\sgifted\\sa\\sTier\\s1\\ssub\\sto\\sSomeone!;tmi-sent-ts=1766400000000;user-id=555 :tmi.twitch.tv USERNOTICE #somechannel'

/** Vue de chat faite à la main : seules les méthodes essayées servent. */
function fakeView(prefs) {
  const v = Object.create(ChatView.prototype)
  v.o = { prefs: { ...DEFAULT_PREFS, ...prefs }, session: () => ({ login: 'viewer' }) }
  v.mode = 'live'
  v.root = new FakeEl()
  v.shown = []
  v.el = { list: { querySelectorAll: (sel) => (sel === '.msg.hl-msg' ? v.shown.filter((n) => n.classList.contains('msg') && n.classList.contains('hl-msg')) : []) } }
  v.syncDelay = () => {}
  v.applyHiddenEmotes = () => {}
  return v
}

// ── Chat ──────────────────────────────────────────────────────────────────
test('série de visionnage : la ligne et son message marqués, rien d’autre', () => {
  const out = noticeMessages(parseIRC(STREAK))
  assert.equal(out.length, 2, 'la ligne de Twitch et le message partagé')
  assert.ok(out[0].systemMsg.includes('watched 5 consecutive streams'))
  assert.equal(out[0].streak, true)
  assert.equal(out[1].streak, true, 'le message qui l’accompagne aussi')
  assert.equal(out[1].isHighlight, true)
  assert.equal(out[1].isHighlightedMsg, false, 'pas un « Mettre mon message en évidence »')
  const bare = noticeMessages(parseIRC(STREAK_BARE))
  assert.equal(bare.length, 1)
  assert.equal(bare[0].streak, true)
  // Historique : même marque.
  assert.equal(noticeMessages(parseIRC(STREAK), true)[0].streak, true)
  for (const line of [RESUB, GIFT]) for (const m of noticeMessages(parseIRC(line))) assert.equal(m.streak, false, line.slice(0, 40))
  assert.equal(noticeMessages(parseIRC(GIFT))[0].gift, true)
  assert.equal(fromIRC(parseIRC(PLAIN)).streak, false)
})

test('message mis en évidence : reconnu, et seulement lui', () => {
  const hl = fromIRC(parseIRC(HIGHLIGHTED))
  assert.equal(hl.isHighlight, true)
  assert.equal(hl.isHighlightedMsg, true)
  assert.equal(fromIRC(parseIRC(PLAIN)).isHighlightedMsg, false)
  const resub = noticeMessages(parseIRC(RESUB)).find((m) => !m.systemMsg)
  assert.equal(resub.isHighlight, true, 'un abonnement reste mis en avant')
  assert.equal(resub.isHighlightedMsg, false)
})

test('filtre : séries masquées seulement si le réglage est allumé', () => {
  const [line, msg] = noticeMessages(parseIRC(STREAK))
  const off = fakeView({})
  assert.equal(off.isFiltered(line), false, 'coupé par défaut : tout s’affiche')
  assert.equal(off.isFiltered(msg), false)
  const on = fakeView({ hideWatchStreaks: true })
  assert.equal(on.isFiltered(line), true)
  assert.equal(on.isFiltered(msg), true)
  assert.equal(on.isFiltered(noticeMessages(parseIRC(GIFT))[0]), false, 'les subs offerts gardent leur propre réglage')
  assert.equal(on.isFiltered(fromIRC(parseIRC(PLAIN))), false)
  assert.equal(fakeView({ hideGiftSubs: true }).isFiltered(line), false)
})

test('affichage : classes des lignes, puis réglages appliqués aux lignes déjà là', () => {
  const v = fakeView({})
  const [line, withMsg] = noticeMessages(parseIRC(STREAK))
  const lineEl = v.renderMessage(line)
  assert.ok(lineEl.classList.contains('sys') && lineEl.classList.contains('streak'))
  assert.ok(v.renderMessage(withMsg).classList.contains('streak'))
  assert.equal(v.renderMessage(fromIRC(parseIRC(PLAIN))).classList.contains('streak'), false)

  const hlEl = v.renderMessage(fromIRC(parseIRC(HIGHLIGHTED)))
  assert.ok(hlEl.classList.contains('hl'), 'coupé par défaut : la couleur reste')
  assert.ok(hlEl.classList.contains('hl-msg'))
  const resubEl = v.renderMessage(noticeMessages(parseIRC(RESUB)).find((m) => !m.systemMsg))
  assert.ok(resubEl.classList.contains('hl') && !resubEl.classList.contains('hl-msg'))
  v.shown.push(hlEl, resubEl)

  // Réglages allumés : les lignes déjà affichées suivent.
  v.o.prefs.plainHighlights = true
  v.o.prefs.hideWatchStreaks = true
  v.applyPrefs()
  assert.ok(v.root.classList.contains('hide-streaks'))
  assert.equal(hlEl.classList.contains('hl'), false, 'plus de fond ni de trait')
  assert.ok(resubEl.classList.contains('hl'), 'un abonnement garde sa couleur')
  // Nouveau message mis en évidence, réglage allumé : sans couleur d'emblée.
  const fresh = v.renderMessage(fromIRC(parseIRC(HIGHLIGHTED)))
  assert.equal(fresh.classList.contains('hl'), false)
  assert.ok(fresh.classList.contains('hl-msg'))
  // Mention : la sienne reste, même sur un message mis en évidence.
  const mention = v.renderMessage(fromIRC(parseIRC(HIGHLIGHTED.replace(':look at me', ':hey viewer'))))
  assert.ok(mention.classList.contains('me'))
  // Coupés de nouveau : comme avant.
  v.o.prefs.plainHighlights = false
  v.o.prefs.hideWatchStreaks = false
  v.applyPrefs()
  assert.equal(v.root.classList.contains('hide-streaks'), false)
  assert.ok(hlEl.classList.contains('hl'))
})

// ── Réglages du site ────────────────────────────────────────────────────
test('réglages : au menu, masqués par la feuille de style, partagés avec l’app iPhone', () => {
  const menu = read('client/src/components/Settings.tsx')
  const sync = read('client/src/settings-sync.ts')
  for (const k of ['hideWatchStreaks', 'plainHighlights']) {
    assert.equal(DEFAULT_PREFS[k], false)
    assert.ok(menu.includes(`{ key: '${k}', label: '`), k)
  }
  assert.match(read('client/src/chat/chat-base.css'), /\.chat\.hide-streaks \.msg\.streak \{ display: none; \}/)
  // À la fin, dans l'ordre de l'app : l'empreinte des réglages en dépend.
  assert.match(sync, /  hideWatchStreaks: bool,\n  plainHighlights: bool,\n\}\nconst KEYS/)
  assert.match(sync, /ADDED_LATER = \[.*'chatAltBg', 'hideWatchStreaks', 'plainHighlights'\]/)
})

test('barre du haut : chaque lien se masque, et le choix suit la sauvegarde', () => {
  assert.deepEqual(DEFAULT_PREFS.hiddenHeader, [])
  const ids = [...read('client/src/project-links.ts').matchAll(/\{ id: '(\w+)'/g)].map((m) => m[1])
  assert.deepEqual(ids, ['discord', 'github', 'kofi'])
  assert.match(read('client/src/backup.ts'), /hiddenHeader: list\(LINKS\.length/)
  // Propre à l'appareil : jamais envoyé avec les réglages du compte.
  assert.ok(!read('client/src/settings-sync.ts').includes('hiddenHeader'))
})

// ── Textes ──────────────────────────────────────────────────────────────
test('textes : les 7 langues du site', () => {
  const keys = ['hide_watch_streaks', 'plain_highlights', 'header_buttons']
  const seen = new Map()
  for (const l of ['fr', 'en', 'es', 'it', 'ru', 'zh-Hant', 'ar']) {
    setLang(l)
    for (const k of keys) {
      const v = t(k)
      assert.notEqual(v, k, `${k} en ${l}`)
      const where = `${k}:${v}`
      assert.ok(l === 'en' || !seen.has(where), `${k} en ${l} : pas l’anglais par défaut`)
      if (l === 'en') seen.set(where, l)
    }
  }
  setLang('fr')
  assert.equal(t('hide_watch_streaks'), 'Masquer les séries de visionnage')
  setLang('en')
  assert.equal(t('plain_highlights'), 'Plain highlighted messages')
  assert.equal(t('header_buttons'), 'Header')
})
