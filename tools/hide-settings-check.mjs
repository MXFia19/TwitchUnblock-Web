// Vérifications des trois réglages « masquer » du 22/12 (rien ne change par
// défaut), sans réseau ni navigateur :
//  - chat (chat/message.js, chat/view.js) : une série de visionnage partagée
//    (USERNOTICE viewermilestone) marquée « streak », sa ligne et son
//    message, filtrée et masquée quand hideWatchStreaks est allumé, y compris
//    les lignes déjà affichées ; un message « Mettre mon message en
//    évidence » (msg-id=highlighted-message) reconnu, sans fond ni trait
//    quand plainHighlights est allumé, les abonnements et les mentions
//    gardant leur couleur ;
//  - synchro des réglages (main.js) : les deux clés communes en fin de
//    PREFS_COMMON et de PREFS_COMMON_ADDED, une empreinte d'avant leur
//    arrivée n'est pas un changement fait ici (commonOnlyGrew, la vraie
//    fonction relue dans main.js), sauvegarde et réglages par défaut ;
//  - boutons de la barre du haut (Discord, Ko-fi, signalements) : réglage
//    propre à l'appareil (hiddenHeader), classes posées par le script en
//    ligne d'index.html avant le premier affichage, feuille de style, et
//    chaque bouton toujours dans Réglages → À propos ; « Bug ou idée »
//    masqué, la pastille d'une nouvelle réponse sur la roue des Réglages ;
//  - textes dans les 7 langues du site, SITE_VERSION et nouveautés.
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

test('feuille de style : séries masquées, couleur des messages mis en évidence inchangée', () => {
  const css = read('public/assets/styles.css')
  assert.match(css, /\.chat\.hide-streaks \.msg\.streak \{ display: none; \}/)
  assert.match(css, /\.msg\.hl \{ background: [^}]+box-shadow: inset 3px 0 var\(--purple\); \}/, 'le style de .hl lui-même ne change pas')
  assert.doesNotMatch(css, /\.hl-msg/, 'aucun style propre : le réglage retire seulement « hl »')
})

// ── Synchro, sauvegarde, réglages par défaut ─────────────────────────────
const main = read('public/assets/js/main.js')
const list = (name) => JSON.parse(new RegExp(`const ${name} = (\\[[^\\]]*\\])`).exec(main)[1].replace(/'/g, '"'))

test('réglages communs : en fin de liste, ajoutés après coup', () => {
  const common = list('PREFS_COMMON')
  const added = list('PREFS_COMMON_ADDED')
  assert.deepEqual(common.slice(-2), ['hideWatchStreaks', 'plainHighlights'], 'à la fin, dans l’ordre de l’app iPhone')
  assert.deepEqual(added.slice(-2), ['hideWatchStreaks', 'plainHighlights'])
  assert.ok(!common.includes('hiddenHeader'), 'les boutons de la barre du haut restent sur l’appareil')
  assert.equal(DEFAULT_PREFS.hideWatchStreaks, false)
  assert.equal(DEFAULT_PREFS.plainHighlights, false)
  assert.deepEqual(DEFAULT_PREFS.hiddenHeader, [])
})

test('empreinte d’avant les nouvelles clés : pas un changement fait ici', () => {
  const grab = (name) => {
    const m = new RegExp(`\\nfunction ${name}\\([^)]*\\) \\{\\n[\\s\\S]*?\\n\\}\\n`).exec(main)
    assert.ok(m, `${name} introuvable dans main.js`)
    return m[0]
  }
  const prefs = { ...DEFAULT_PREFS, hideBots: true, mutedWords: ['spoiler'], chatAltBg: 'blue' }
  const store = { prefs }
  const fns = new Function('store', 'DEFAULT_PREFS', 'PREFS_COMMON', 'PREFS_COMMON_ADDED',
    `${grab('prefsSection')}${grab('prefsSum')}${grab('commonOnlyGrew')}return { prefsSection, prefsSum, commonOnlyGrew }`)(
    store, DEFAULT_PREFS, list('PREFS_COMMON'), list('PREFS_COMMON_ADDED'))
  const before = fns.prefsSection('common')
  delete before.hideWatchStreaks
  delete before.plainHighlights
  const oldSum = fns.prefsSum(before)
  assert.equal(fns.commonOnlyGrew(oldSum), true, 'valeurs par défaut : seule la forme a grandi')
  // Empreinte d'encore avant (sans chatAltBg) : pareil, une fois chatAltBg remis à sa valeur par défaut.
  prefs.chatAltBg = null
  const older = fns.prefsSection('common')
  for (const k of ['chatAltBg', 'hideWatchStreaks', 'plainHighlights']) delete older[k]
  assert.equal(fns.commonOnlyGrew(fns.prefsSum(older)), true)
  prefs.chatAltBg = 'blue'
  prefs.hideWatchStreaks = true
  assert.equal(fns.commonOnlyGrew(oldSum), false, 'allumé ici : un vrai changement')
  prefs.hideWatchStreaks = false
  prefs.plainHighlights = true
  assert.equal(fns.commonOnlyGrew(oldSum), false)
})

test('sauvegarde : les trois réglages, valeurs contrôlées', () => {
  const backup = main.slice(main.indexOf('const BACKUP_SETTINGS = {'))
  assert.match(backup, /^\s*hideWatchStreaks: okBool,$/m)
  assert.match(backup, /^\s*plainHighlights: okBool,$/m)
  const line = /^\s*hiddenHeader: (\(v\) => .*),$/m.exec(backup)
  assert.ok(line, 'hiddenHeader dans la sauvegarde')
  const HEADER_BUTTONS = list('HEADER_BUTTONS')
  assert.deepEqual(HEADER_BUTTONS, ['discord', 'kofi', 'feedback'])
  const valid = new Function('HEADER_BUTTONS', `return ${line[1]}`)(HEADER_BUTTONS)
  assert.deepEqual(valid(['feedback', 'discord', 'discord', 'xss', 3]), ['discord', 'feedback'], 'ceux du site, dans son ordre')
  assert.deepEqual(valid([]), [])
  assert.equal(valid('discord'), undefined)
  assert.equal(valid({ discord: true }), undefined)
})

test('réglages : à côté des subs offerts, et la section En-tête', () => {
  assert.match(main, /\$\{toggle\('set-gifts', [^\n]+\n\s*\$\{toggle\('set-streaks', t\('hide_watch_streaks'\), Boolean\(p\.hideWatchStreaks\), t\('hide_watch_streaks_sub'\)\)\}\n\s*\$\{toggle\('set-plainhl', t\('plain_highlights'\), Boolean\(p\.plainHighlights\), t\('plain_highlights_sub'\)\)\}/)
  assert.match(main, /if \(id === 'set-streaks'\) p\.hideWatchStreaks = e\.target\.checked/)
  assert.match(main, /if \(id === 'set-plainhl'\) p\.plainHighlights = e\.target\.checked/)
  // Page Apparence : un interrupteur par bouton, coché = affiché.
  const appearance = main.slice(main.indexOf('<div class="sheet-section" data-cat="appearance">'), main.indexOf('<div class="sheet-section" data-cat="player">'))
  for (const [k, label] of [['discord', 'discord_join'], ['kofi', 'kofi_support'], ['feedback', 'feedback']]) {
    assert.ok(appearance.includes(`toggle('set-hd-${k}', t('${label}'), !headerHidden('${k}'))`), k)
  }
  assert.match(main, /const headerBtn = \/\^set-hd-\(discord\|kofi\|feedback\)\$\/\.exec\(id\)/)
  // Appliqué au démarrage, après un import et quand un autre onglet change les réglages.
  assert.ok((main.match(/^\s*applyHeaderButtons\(\)$/gm) || []).length >= 4)
})

test('chaque bouton masquable reste dans Réglages → À propos', () => {
  const about = main.slice(main.indexOf('<div class="sheet-section" data-cat="about">'))
  assert.match(about, /href="\$\{api\.DISCORD_URL\}"/)
  assert.match(about, /href="\$\{api\.KOFI_URL\}"/)
  assert.match(about, /data-action="feedback"/)
  // Et la carte de signalement en tête du menu des réglages.
  assert.match(main, /<div class="sheet-section" data-cat="menu">\n\s*<button class="feedback-card" type="button" data-action="feedback">/)
})

test('barre du haut : classes posées avant le premier affichage, et la feuille de style', () => {
  const html = read('public/index.html')
  const topbar = html.slice(html.indexOf('<div class="topbar-actions">'), html.indexOf('</header>'))
  assert.match(topbar, /class="icon-btn discord-btn"/)
  assert.match(topbar, /class="icon-btn kofi-btn"/)
  assert.match(topbar, /class="feedback-btn"/)
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('hiddenHeader'))
  assert.ok(script, 'script en ligne du thème')
  const run = (prefs) => {
    const root = new FakeEl()
    root.dataset = {}
    const doc = { documentElement: root, querySelector: () => null }
    const ls = { getItem: (k) => (k === 'tu_prefs' ? JSON.stringify(prefs) : null) }
    new Function('document', 'localStorage', 'matchMedia', script)(doc, ls, () => ({ matches: false }))
    return [...root.cls].filter((c) => c.startsWith('hd-no-')).sort()
  }
  assert.deepEqual(run({}), [], 'par défaut : tout affiché')
  assert.deepEqual(run({ hiddenHeader: ['kofi', 'feedback', 'x" onload="'] }), ['hd-no-feedback', 'hd-no-kofi'])
  assert.deepEqual(run({ hiddenHeader: 'discord' }), [])
  const css = read('public/assets/styles.css')
  assert.match(css, /html\.hd-no-discord \.topbar \.discord-btn,\nhtml\.hd-no-kofi \.topbar \.kofi-btn,\nhtml\.hd-no-feedback \.topbar \.feedback-btn \{ display: none; \}/)
  assert.match(main, /classList\.toggle\(`hd-no-\$\{k\}`, headerHidden\(k\)\)/)
})

test('« Bug ou idée » masqué : la pastille des réponses passe sur la roue des Réglages', () => {
  const html = read('public/index.html')
  const topbar = html.slice(html.indexOf('<div class="topbar-actions">'), html.indexOf('</header>'))
  assert.match(topbar, /<button class="icon-btn settings-btn" type="button" data-action="settings"/)
  // Posée sur la roue comme sur les boutons de retour…
  assert.match(main, /for \(const b of \$\$\('\[data-action="feedback"\], \[data-fb-mine\], \.topbar \.settings-btn'\)\)/)
  // … mais visible là seulement quand le bouton de la barre est masqué.
  const css = read('public/assets/styles.css')
  assert.match(css, /\.topbar \.settings-btn \.fb-dot \{ display: none;[^}\n]*\}/)
  assert.match(css, /html\.hd-no-feedback \.topbar \.settings-btn \.fb-dot \{ display: inline-grid; \}/)
  assert.ok(css.indexOf('.topbar .settings-btn .fb-dot {') > css.indexOf('.fb-dot { display: inline-grid;'), 'après la règle générale de la pastille')
})

// ── Textes, version, nouveautés ──────────────────────────────────────────
test('textes : les 7 langues du site', () => {
  const keys = ['hide_watch_streaks', 'hide_watch_streaks_sub', 'plain_highlights', 'plain_highlights_sub', 'header_buttons', 'header_buttons_sub']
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
  assert.equal(t('plain_highlights_sub'), 'Les messages envoyés avec « Mettre mon message en évidence » (points de chaîne) s’affichent comme les autres.')
  setLang('en')
  assert.equal(t('plain_highlights'), 'Plain highlighted messages')
  assert.equal(t('header_buttons'), 'Header')
})

test('version du site et nouveautés', () => {
  const v = /export const SITE_VERSION = '([^']+)'/.exec(read('public/assets/js/usage.js'))?.[1]
  assert.ok(v && v >= '2026.12.22e', `SITE_VERSION ${v}`)
  const log = read('public/assets/js/changelog.js')
  const entry = log.slice(log.indexOf("version: '2026.12.22e'"), log.indexOf("version: '2026.12.22d'"))
  assert.ok(entry.length > 20, 'entrée 2026.12.22e')
  for (const l of ['it', 'fr', 'en', 'es', 'ru', "'zh-Hant'", 'ar']) assert.match(entry, new RegExp(`\\n\\s*${l}: \\['`), l)
})
