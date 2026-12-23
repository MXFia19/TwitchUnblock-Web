// ═══════════════════════════════════════════════════════════════════════════
//  Point d'entrée : navigation, accueil, page streamer, lecteur, réglages.
// ═══════════════════════════════════════════════════════════════════════════

import * as api from './api.js'
import { startChannelPreview, stopChannelPreview, update as updateChannelPreview } from './chanpreview.js'
import { DEFAULT_PREFS, qualityPrefOf, store } from './store.js'
import { LANGS, applyStatic, deviceLang, initLang, setLang, sourceName, t, lang } from './i18n.js'
import { Player, QUALITY_PREFS, blockHintKey, isArchiveLiveUrl, loadHls, pickQuality, qualityText, segmentProxyOn, validQualityPref, validSpeed } from './player.js'
import { HqLive, browserCodecs, buildHq, codecLabel, hqAvailable, hqCanAsk, hqMissing, noExtensionBrowser, videoFamily } from './hq.js'
import { AdBackup, fetchPlaylist } from './adbackup.js'
import { CHAT_ALT_COLORS, ChatView, FAVORITE_EMOTES_MAX, HIDDEN_EMOTES_MAX, timeLabel, validEmoteCode } from './chat/view.js'
import { linkifyHtml } from './chat/message.js'
import { copyBotCommand, showBotCommands } from './chat/botcmds.js'
import { Hermes } from './chat/hermes.js'
import * as usage from './usage.js'
import * as multi from './multi.js'
import * as dl from './download.js'
import { initTv } from './tv.js'
import { CHANGELOG } from './changelog.js'
import { ACCOUNT_MIN_VERSION, EVENTS_KEEP_EVERY, PROXY_MIN_VERSION, canAccount, canIdentity, canProxy, canRecap, compareVersions, connect, extBrowser, installUrlFor, proxySlots } from './connect.js'
import { errorText as connectErrorText, freshDrop } from './chat/connect-live.js'
import { captureGlobalErrors, clearErrors, errorCount, errorLines, logError } from './errlog.js'
import * as journal from './journal.js'
import { initConnectUpdate } from './connect-update.js'
import { slowRelayLine } from './slowrelay.js'
import { createRecs } from './recs.js'
import * as move from './move.js'
import {
  $, $$, debounce, esc, formatClock, formatDuration, formatViewers, icon, isIOS, isMobile,
  thumb, toast, twitchTime, uptimeSince,
} from './util.js'

// ── État ───────────────────────────────────────────────────────────────────
const session = {
  token: null, userId: null, login: null, avatar: null, scopes: [],
  /** Jeton pas encore vérifié par Twitch (injoignable) : compte gardé de la
   *  dernière validation, voir adoptToken. */
  unverified: false,
  get canChat() { return Boolean(this.token && this.login && this.scopes.includes('chat:edit') && this.scopes.includes('chat:read')) },
  get needRescope() { return Boolean(this.token && !this.canChat) },
}

const state = {
  tab: 'discover',
  topLang: 'local',       // 'local' (langue choisie) ou 'all'
  topTags: [],            // tags exigés dans le top (carte du 09/12), le temps de la visite
  loaded: { followed: 0, top: 0 },
  channel: null,          // { login, info, videos, vodsAfter, vodsMore, vodsRefused }
  top: null,              // { code, items, cursor, locked, pages } : top affiché
  watch: null,            // { kind, login?, id?, info, links }
  vodMeta: new Map(),     // id → { title, thumb, streamer }
}

let player = null
let chat = null
let infoTimer = null
let uptimeTimer = null
/** Titre du lecteur déplié sur petit écran (fitWatchTitle), pour la vidéo en cours. */
let watchTitleOpen = false
let channelTimer = null
/** Événements temps réel de la chaîne regardée (raid, fin du live…). */
let hermes = null
let lastSave = 0

// ── Thème (Réglages → Apparence) ───────────────────────────────────────────
// Fond et couleur d'accent, comme dans l'app, plus un fond clair et un mode
// qui suit l'appareil. Posés sur <html> (data-bg, data-accent) ; index.html
// les applique dès le chargement, avant le premier affichage.
const THEME_BGS = ['auto', 'dark', 'oled', 'slate', 'light']
const THEME_ACCENTS = [['twitch', '9146ff'], ['blue', '2f7cf6'], ['green', '10b981'], ['pink', 'ec4899'], ['orange', 'f97316'], ['red', 'e5484d'], ['teal', '06b6d4']]
const BG_COLORS = { dark: '#0e0e10', oled: '#000000', slate: '#0f141c', light: '#f3f3f6' }   // copie dans index.html
const lightScheme = matchMedia('(prefers-color-scheme: light)')

const themeBg = () => (THEME_BGS.includes(store.prefs.themeBg) ? store.prefs.themeBg : 'dark')
const themeAccent = () => (THEME_ACCENTS.some(([id]) => id === store.prefs.themeAccent) ? store.prefs.themeAccent : 'twitch')

/** Chat posé sur l'image en plein écran : côté et hauteur, comme dans les
 *  apps iPhone et TV (demande d'Alarez). Lu par la feuille de style.
 *  « -side » : à côté de l'image, la vidéo lui laisse sa largeur, rien
 *  n'est posé dessus (fb_mw9wku8q, téléphone en paysage). */
const FS_CHAT = ['right-full', 'right-side', 'right-top', 'right-bottom', 'left-full', 'left-side', 'left-top', 'left-bottom']
function applyFsChat() {
  document.documentElement.dataset.fschat = FS_CHAT.includes(store.prefs.fsChat) ? store.prefs.fsChat : 'right-full'
  applyFsChatWidth()
  applyFsChatHeight()
}

/** Largeur de ce chat (demande de wishimiri) : la poignée posée sur son bord
 *  intérieur se glisse en plein écran, entre 180 px et 60 % de l'écran ;
 *  double-clic : largeur par défaut. Gardée en % de l'écran. */
function applyFsChatWidth() {
  const w = Number(store.prefs.fsChatWidth) || 0
  if (w > 0) document.documentElement.style.setProperty('--fs-chat-w', `${w}vw`)
  else document.documentElement.style.removeProperty('--fs-chat-w')
}

/** Hauteur de ce chat quand il est dans un coin (en haut ou en bas ; sur
 *  toute la hauteur, il n'en a pas) : la poignée posée sur son bord
 *  intérieur (bas ou haut) se glisse en plein écran, de 120 px à l'écran
 *  moins la place des commandes (FS_CHAT_ROOM, la même que dans la feuille
 *  de style : --fs-chat-h-fit) ; double-clic : la moitié de l'écran. Gardée
 *  en % de l'écran, comme la largeur. */
const FS_CHAT_MIN_H = 120
const FS_CHAT_ROOM = 80
function applyFsChatHeight() {
  const h = Number(store.prefs.fsChatHeight) || 0
  if (h > 0) document.documentElement.style.setProperty('--fs-chat-h', `${h}%`)
  else document.documentElement.style.removeProperty('--fs-chat-h')
}

/** Poignée du chat en plein écran : `move` reçoit le pointeur, le cadre du
 *  plein écran et la position du chat (prefs.fsChat) ; `reset` au
 *  double-clic. Le réglage est enregistré au lâcher. */
function setupFsChatGrip(id, move, reset) {
  const grip = document.getElementById(id)
  if (!grip) return
  let drag = null
  grip.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, rect: grip.parentElement.getBoundingClientRect(), pos: document.documentElement.dataset.fschat || '' }
    grip.setPointerCapture(e.pointerId)
    grip.classList.add('dragging')
    e.preventDefault()
    e.stopPropagation()
  })
  grip.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return
    move(e, drag)
  })
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    drag = null
    grip.classList.remove('dragging')
    store.savePrefs()
  }
  grip.addEventListener('pointerup', end)
  grip.addEventListener('pointercancel', end)
  for (const ev of ['click', 'dblclick']) grip.addEventListener(ev, (e) => e.stopPropagation())
  grip.addEventListener('dblclick', () => {
    reset()
    store.savePrefs()
  })
}
setupFsChatGrip('fs-chat-grip', (e, { rect, pos }) => {
  const px = pos.startsWith('left') ? e.clientX - rect.left : rect.right - e.clientX
  const w = Math.min(rect.width * 0.6, Math.max(180, px))
  store.prefs.fsChatWidth = Math.round((w / rect.width) * 1000) / 10
  applyFsChatWidth()
}, () => { store.prefs.fsChatWidth = 0; applyFsChatWidth() })
setupFsChatGrip('fs-chat-vgrip', (e, { rect, pos }) => {
  const px = pos.endsWith('-bottom') ? rect.bottom - e.clientY : e.clientY - rect.top
  const h = Math.max(FS_CHAT_MIN_H, Math.min(rect.height - FS_CHAT_ROOM, px))
  store.prefs.fsChatHeight = Math.round((h / rect.height) * 1000) / 10
  applyFsChatHeight()
}, () => { store.prefs.fsChatHeight = 0; applyFsChatHeight() })

/** « Masquer le chat en plein écran » (prefs.fsChatHide, cartes de
 *  dereforestationalizings) : le chat se cache à l'entrée du plein écran du
 *  lecteur sans toucher à prefs.chatOpen, et revient à la sortie. C ou le
 *  bouton du chat le rouvrent (toggleChat). */
let fsChatAutoHidden = false
// « Couper le chat » (prefs.chatOff, carte du 17/12) : jamais affiché, même
// par C ou une mention, tant que le réglage est actif.
const chatShown = () => !store.prefs.chatOff && Boolean(store.prefs.chatOpen) && !fsChatAutoHidden
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(ev, () => {
    const fs = document.fullscreenElement || document.webkitFullscreenElement
    if (fs && fs === $('#watch-body')) {
      if (store.prefs.fsChatHide && store.prefs.chatOpen && !fsChatAutoHidden) { fsChatAutoHidden = true; applyChatOpen() }
    } else if (!fs && fsChatAutoHidden) {
      fsChatAutoHidden = false
      applyChatOpen()
    }
  })
}

function applyTheme() {
  const root = document.documentElement
  const bg = themeBg() === 'auto' ? (lightScheme.matches ? 'light' : 'dark') : themeBg()
  root.dataset.bg = bg
  if (themeAccent() === 'twitch') delete root.dataset.accent
  else root.dataset.accent = themeAccent()
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BG_COLORS[bg])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', bg === 'light' ? 'light' : 'dark')
}
lightScheme.addEventListener?.('change', () => { if (themeBg() === 'auto') applyTheme() })

// ── Démarrage ──────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', boot)

async function boot() {
  // Avant tout rendu : la langue et le thème en dépendent.
  applySiteDefaults()
  // Coupés avant cette version : ce qui restait de l'historique s'efface.
  if (store.hiddenTypes().size) store.forgetHidden()
  applyTheme()
  applyHeaderButtons()
  applyFsChat()
  initLang(store.prefs.lang)
  loadHls()   // prêt avant le premier clic
  applyStatic()
  renderTopLocal()
  applyLayout()
  applyHomeTab()
  setupCategories()
  // Annonce et sondage : la réponse gardée si elle a moins de 30 min.
  loadNotices()
  api.refreshSources()
  renderIcons()
  bindGlobal()
  initTv()   // mode TV (télécommande), voir tv.js
  // Extension TwitchUnblock Connect : détectée tout de suite (messages à la
  // page elle-même, rien vers le Worker) ; les réglages suivent son état.
  connect.onChange(refreshConnectUi)
  // Mon proxy (0.6.0) : les proxys qu'elle annonce deviennent des sources.
  connect.onChange(syncProxySources)
  // Rétrospective Twitch sortie : carte de l'accueil dès que l'extension la trouve.
  connect.onChange(() => { checkRecapReady() })
  connect.start()
  // Points, coffres, paris et drops du compte en direct (extension 0.3.0).
  startAccountEvents()
  setupPlayer()
  setupCardPreviews()
  bindRailTip()
  bindRailPeek()
  applyRail()
  setupTopbarFit()
  // Erreurs non rattrapées du site : dans le journal des erreurs.
  captureGlobalErrors()
  // Journal détaillé (réglage, coupé par défaut), requêtes de la page, et
  // « Page bloquée » (journal.js).
  journal.setDetailed(store.prefs.detailedLog)
  journal.installFetchTrace()
  // Ce qui se lit, noté avec la page (« Page arrêtée à l'écran », journal.js).
  journal.setWatchContext(() => {
    const w = state.watch
    const box = $('#watch')
    if (!w || !player || !box || box.hidden) return null
    return `${w.kind || '?'} ${w.login || w.id || ''}${box.classList.contains('minimized') ? ' réduit' : ''} · ${player.debugInfo?.() || '?'}`
  })
  journal.startWatch()
  setupMulti()
  dl.init({ openSheet, closeSheet })
  renderContinue()
  renderRecentChannels()
  startLiveTicker()
  // Extension plus ancienne que la dernière publiée : bandeau de mise à jour.
  initConnectUpdate()
  usage.ping(() => store.prefs.shareUsage)
  setInterval(() => usage.ping(() => store.prefs.shareUsage), 15 * 60 * 1000)
  // Installable comme une app (et la coque s'ouvre hors ligne).
  if (shellInstallable()) {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
    // Notification de live touchée, site déjà ouvert : on y ouvre le direct.
    // L'entrée ajoutée est celle d'un lecteur (son direct s'ouvre), sans
    // passer pour un premier chargement : le même direct déjà ouvert repasse
    // en grand au lieu de redémarrer, et un autre lecteur se réduit — si la
    // chaîne n'est plus en live, sa page se voit au lieu de rester dessous.
    // « Ouvrir dans l'app iPhone » : la page de la chaîne, sans son direct
    // (pas de double son), puis l'app.
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type !== 'open') return
      const u = new URL(e.data.url, location.origin)
      const appLogin = notifAppLogin(u)
      go(u.pathname + u.search, { watch: !appLogin })
      applyRoute(routeFromLocation())
      if (appLogin) openInApp(appLogin)
    })
  }

  // Jeton déjà là (session précédente, ou retour de connexion sans popup).
  if (store.token) await adoptToken(store.token, { silent: true })
  else renderAccount()
  // Autorisation refusée sur Twitch, sans popup : noté par le script de tête.
  try {
    if (sessionStorage.getItem('tu_login_cancelled')) {
      sessionStorage.removeItem('tu_login_cancelled')
      toast(t('login_cancelled'))
    }
  } catch {}

  // L'adresse ouvre la page voulue (/xqc, /videos/123, /directory…), et les
  // boutons précédent / suivant du navigateur passent d'une page à l'autre.
  window.addEventListener('popstate', () => applyRoute(routeFromLocation()))
  // Site ouvert par une notification (« notif », mis par sw.js) : la marque
  // sort de l'adresse, et « Ouvrir dans l'app iPhone » vaut comme plus haut.
  const opened = new URL(location.href)
  let appLogin = null
  if (opened.searchParams.has('notif')) {
    opened.searchParams.delete('notif')
    try { history.replaceState(history.state, '', opened.pathname + opened.search + opened.hash) } catch {}
    appLogin = notifAppLogin(opened)
  }
  const first = routeFromLocation()
  if (appLogin) first.live = false
  // Visite guidée ou nouveautés une fois la page de l'adresse ouverte : à
  // heure fixe, elles passaient avant le direct, la VOD ou la mosaïque d'un
  // lien et s'affichaient par-dessus.
  applyRoute(first, { initial: true }).finally(() => setTimeout(welcomeOrWhatsNew, 900))
  if (appLogin) openInApp(appLogin)
}

// ── Adresses comme sur Twitch ──────────────────────────────────────────────
// Remplacer « twitch.tv » par l'adresse du site suffit : /xqc (la chaîne, et
// son direct s'il est en ligne), /xqc/videos, /xqc/clips, /xqc/about,
// /videos/123, /xqc/clip/<clip>, /directory, /directory/category/just-chatting.
// Les anciennes adresses (?channel=, ?id=, ?clip=) marchent toujours.

/** Pendant qu'une adresse est appliquée (chargement, précédent / suivant),
 *  les pages ouvertes remplacent l'entrée d'historique au lieu d'en ajouter. */
let routing = false
/** Numéro de l'adresse en cours d'application. Une autre adresse (précédent,
 *  suivant) ou un geste de l'utilisateur le change : la suite de la
 *  précédente (son direct, sa catégorie) n'a plus lieu. */
let navSeq = 0

/** Un clic sur ce qui ouvre une autre page (lien, carte, onglet, lecteur,
 *  mosaïque), ou un formulaire envoyé, pendant qu'une adresse s'applique :
 *  l'utilisateur a pris la main. Ce qu'il ouvre s'ajoute à l'historique (il
 *  remplaçait l'entrée), et le direct de l'adresse ne s'ouvre plus par-dessus
 *  son choix. Les autres boutons (fermer l'annonce, ouvrir les réglages)
 *  comptaient aussi : le direct d'un lien partagé ne s'ouvrait plus. */
const NAVIGATES = 'a[href], [data-live], [data-vod], [data-clip], [data-channel], [data-category], [data-cat], [data-tab], [data-ctab], [data-play-all], [data-recover], [data-pick], '
  + '[data-action="multi-open"], [data-action="multi-close"], [data-action="watch-minimize"], [data-action="watch-expand"], [data-action="watch-close"], [data-action="watch-retry"], [data-action="see-vods"], [data-action="cat-back"], [data-action="retry-channel"]'
function userNavigates(e) {
  if (!routing || !e.isTrusted) return
  if (e.type === 'click' && !e.target.closest?.(NAVIGATES)) return
  routing = false
  navSeq++
}
document.addEventListener('click', userNavigates, true)
document.addEventListener('submit', userNavigates, true)

/** `watch` marque l'entrée d'un lecteur : « /xqc » est la page de la chaîne,
 *  ou son direct quand on l'a lancé (précédent / suivant le rouvrent). */
function go(path, { replace = false, watch = false } = {}) {
  if (!path) return
  if (location.pathname + location.search === path && Boolean(history.state?.watch) === watch) return
  const entry = watch ? { watch: true } : null
  try {
    if (routing || replace) history.replaceState(entry, '', path)
    else history.pushState(entry, '', path)
  } catch {}
}

/** Adresse de ce que joue le lecteur (une VOD reconstruite n'en a pas). */
function watchPath() {
  const w = state.watch
  if (w?.kind === 'live') return `/${w.login}`
  // Un id de VOD n'a que des chiffres : rien d'autre dans l'adresse ni le lien partagé.
  if (w?.kind === 'vod' && !w.recovered) return /^\d+$/.test(w.id) ? `/videos/${w.id}` : null
  if (w?.kind === 'clip') return w.login ? `/${w.login}/clip/${encodeURIComponent(w.id)}` : `/clip/${encodeURIComponent(w.id)}`
  return null
}

const CHANNEL_SECTIONS = { vods: '', highlights: '/videos?filter=highlights', playlists: '/videos?filter=collections', clips: '/clips', schedule: '/schedule', about: '/about' }
const channelPath = (login, tab = state.channelTab ?? 'vods') => `/${login}${CHANNEL_SECTIONS[tab] ?? ''}`
const categoryPath = (c) => `/directory/category/${encodeURIComponent(c.slug || c.id)}`

/** Adresse de la page affichée (sous le lecteur s'il est ouvert). */
function pagePath(tab = state.tab) {
  if (tab === 'categories') return cat.current ? categoryPath(cat.current) : '/directory'
  if (tab === 'channel' && state.channel) return channelPath(state.channel.login)
  return '/'
}

/** L'adresse courante, lue comme une page à ouvrir. */
const routeFromLocation = () => routeFrom(location.pathname, location.search)

/** Une adresse (d'ici ou de twitch.tv) lue comme une page à ouvrir. */
function routeFrom(pathname, search = '') {
  const q = new URLSearchParams(search)
  // « ?update=ios » : mettre à jour l'app iPhone (bouton de l'app sans
  // Feather, SideStore ni AltStore ; annonce aux versions pas à jour).
  if (q.has('update')) return { update: true }
  // « ?install=notifications » : les notifications de live du site installé
  // (bouton de l'app iPhone, qui a laissé ntfy).
  if (q.has('install')) return { install: true }
  const clip = q.get('clip')
  const vod = q.get('id') ?? q.get('vod')
  const channel = api.cleanLogin(q.get('channel'))
  // « ?t=1h2m3s » : la VOD démarre à cet instant, comme sur Twitch.
  const at = twitchTime(q.get('t'))
  // « ?multi=a,v:123~456 » : une mosaïque partagée (directs, et VODs avec
  // leur instant éventuel), lue par multi.openWith.
  const multiParam = q.get('multi')
  if (multiParam) return { multi: multiParam.split(',') }
  if (clip) return { clip }
  if (vod) return { vod, at }
  if (channel) return { channel, live: true }
  const parts = pathname.split('/').filter(Boolean).map((p) => { try { return decodeURIComponent(p) } catch { return p } })
  const [a = '', b = '', c = ''] = parts
  const first = a.toLowerCase()
  if (!first) return { tab: 'discover' }
  if (first === 'videos') return /^\d{6,}$/.test(b) ? { vod: b, at } : { tab: 'discover' }
  if (first === 'clip' && b) return { clip: b }
  if (first === 'directory') {
    if ((b === 'category' || b === 'game') && c) return { category: c }
    return { tab: b === 'following' ? 'discover' : 'categories' }
  }
  if (['discover', 'discovery', 'following'].includes(first)) return { tab: 'discover' }
  const login = api.cleanLogin(a)
  if (!login) return { tab: 'discover' }
  const section = b.toLowerCase()
  if (section === 'clip' && c) return { clip: c }
  if (section === 'videos' && /^\d{6,}$/.test(c)) return { vod: c, at }
  const filter = q.get('filter')
  const tab = section === 'clips' ? 'clips'
    : section === 'about' ? 'about'
    : section === 'schedule' ? 'schedule'
    : section === 'videos' ? (filter === 'highlights' ? 'highlights' : filter === 'collections' ? 'playlists' : 'vods')
    : null
  return { channel: login, tab, live: !section }
}

/** Ouvre la page d'une adresse. `initial` : premier chargement (le direct
 *  d'une chaîne en ligne se lance, comme sur Twitch). */
async function applyRoute(r, { initial = false } = {}) {
  const seq = ++navSeq
  routing = true
  try {
    // Mosaïque de directs : ouverte par son adresse, fermée par toute autre.
    if (r.multi) { multi.openWith(r.multi); return }
    multi.close({ url: false })
    if (r.update) { openAppUpdate(); return }
    if (r.install) { openNotifInstall(); return }
    // « /xqc » : son direct au premier chargement (comme sur Twitch), ensuite
    // seulement si cette entrée d'historique était celle du lecteur.
    const live = r.channel && r.live && (initial || Boolean(history.state?.watch))
    // L'entrée du lecteur déjà ouvert (suivant, ou précédent depuis une page
    // ouverte à partir du lecteur) : il repasse en grand.
    const w = state.watch
    if (!initial && w && ((r.vod && w.kind === 'vod' && w.id === r.vod)
      || (r.clip && w.kind === 'clip' && w.id === r.clip)
      || (live && w.kind === 'live' && w.login === r.channel))) {
      expandWatch({ url: false })
      return
    }
    if (r.clip) {
      if (/^[A-Za-z0-9_-]{3,100}$/.test(r.clip)) openClip(r.clip)
      return
    }
    if (r.vod) {
      if (/^\d{6,}$/.test(r.vod)) openVod(r.vod, undefined, { at: r.at })
      return
    }
    // Retour à une page : le lecteur passe en mini-lecteur et continue,
    // comme avec la flèche retour de l'app (la croix le ferme).
    if (!initial) minimizeWatch({ url: false })
    if (r.channel) {
      setTab('channel', { url: false })
      $('#channel-input').value = r.channel
      // Page déjà chargée : reprise telle quelle, sauf quand l'adresse veut
      // le direct et que la page, lue il y a un moment, dit la chaîne hors
      // ligne (une notification de live arrive justement à ce moment-là).
      if (state.channel?.login === r.channel && !(live && !state.channel.info?.stream)) setChannelTab(r.tab ?? 'vods')
      else await searchChannel(r.channel, { tab: r.tab ?? 'vods' })
      // L'utilisateur a navigué pendant le chargement : pas de direct
      // ouvert par-dessus son choix.
      if (seq !== navSeq) return
      if (live && state.channel?.login === r.channel && state.channel.info?.stream) openLive(r.channel)
      return
    }
    if (r.category) {
      await openCategoryBySlug(r.category, { stale: () => seq !== navSeq })
      return
    }
    if (r.tab === 'categories' && cat.current) closeCategory()
    setTab(r.tab ?? 'discover', { url: false })
  } finally {
    // Une adresse plus récente, ou l'utilisateur, a pris la main : rien à rendre.
    if (seq === navSeq) routing = false
  }
}

/** Remplit les emplacements d'icônes déclarés dans le HTML. */
function renderIcons(root = document) {
  for (const el of root.querySelectorAll('[data-icon]')) {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, Number(el.dataset.size) || 20))
    el.removeAttribute('data-icon')
  }
}

// ── Session Twitch ─────────────────────────────────────────────────────────
// Dernier compte validé pour le jeton, sur cet appareil : quand Twitch ne
// répond pas à l'ouverture (réseau filtré, hors ligne, id.twitch.tv lent),
// le site reste connecté avec lui au lieu de paraître déconnecté avec un
// accueil vide pour toujours, et le jeton est revalidé dès que le réseau ou
// l'onglet revient.
const ACCOUNT_KEY = 'tu_account'
/** Empreinte du jeton : le compte gardé ne vaut que pour celui-là. */
function tokenTag(token) {
  let h = 0
  for (let i = 0; i < token.length; i++) h = (h * 31 + token.charCodeAt(i)) >>> 0
  return h.toString(36)
}
function rememberAccount(token, v) {
  try { localStorage.setItem(ACCOUNT_KEY, JSON.stringify({ tag: tokenTag(token), userId: v.userId, login: v.login, scopes: v.scopes })) } catch {}
  // Outils de modération accordés (bouton du chat) : redemandés aux
  // connexions suivantes, jusqu'à la déconnexion.
  if (api.hasModScopes(v.scopes)) try { localStorage.setItem(api.MOD_TOOLS_KEY, '1') } catch {}
}
function rememberedAccount(token) {
  try {
    const a = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || 'null')
    return a?.tag === tokenTag(token) && typeof a.userId === 'string' && typeof a.login === 'string' ? a : null
  } catch { return null }
}
function forgetAccount() { try { localStorage.removeItem(ACCOUNT_KEY) } catch {} }

async function adoptToken(token, { silent = false } = {}) {
  const v = await api.validateToken(token)
  if (!v) return dropToken({ silent })
  const before = `${session.token}|${session.login}|${session.canChat}`
  // Nouveau jeton : il a droit à sa nouvelle tentative après un refus de Helix.
  if (token !== session.token) followedRetried = false
  store.token = token
  session.token = token
  if (v.offline) {
    // Twitch injoignable : le compte déjà validé avec ce jeton, s'il y en a
    // un ; sinon l'accueil le dit, avec de quoi réessayer (loadFollowed).
    const known = rememberedAccount(token)
    session.unverified = true
    Object.assign(session, { userId: known?.userId ?? null, login: known?.login ?? null, scopes: Array.isArray(known?.scopes) ? known.scopes : [] })
  } else {
    session.unverified = false
    Object.assign(session, { userId: v.userId, login: v.login, scopes: v.scopes })
    rememberAccount(token, v)
  }
  renderAccount()

  if (session.login) {
    api.getAvatars([session.login]).then((a) => { session.avatar = a[session.login] ?? null; renderAccount() })
  }
  if (session.userId) {
    // Relus il y a moins de 10 min dans ce navigateur (page rechargée,
    // rouverte) : ce qui est ici est à jour, pas de relecture à l'ouverture
    // (voir recentlyPulled). Un envoi relit toujours d'abord (flushSync).
    if (!recentlyPulled(SYNC_PULLED_KEY, session.userId)) await pullSync()
    // Réglages du compte : relus au même moment, sans retenir l'ouverture.
    // Ceux changés ici et pas encore partis partent quand même.
    syncPrefs({ pull: !recentlyPulled(PREFS_PULLED_KEY, session.userId) })
    // Retours signés avec ce compte (autre appareil, navigateur vidé).
    recoverFeedback()
  }
  if (!silent) usage.pingNow(() => store.prefs.shareUsage)
  state.loaded.followed = 0
  // Revalidation du même compte : les suivis sont relus sans repasser par le
  // squelette (ni par l'erreur, Twitch toujours injoignable) à chaque retour
  // sur l'onglet, et le chat ne se reconnecte pas pour rien.
  const changed = `${session.token}|${session.login}|${session.canChat}` !== before
  if (state.tab === 'discover' || railShown()) loadFollowed({ silent: !changed })
  if (changed) chat?.sessionChanged()
}

/** Jeton refusé par Twitch (expiré, révoqué) : la session s'arrête là. */
function dropToken({ silent = false } = {}) {
  store.token = null
  forgetAccount()
  stashAccountHistory()
  Object.assign(session, { token: null, userId: null, login: null, avatar: null, scopes: [], unverified: false })
  toast(t('session_expired'), silent ? 'info' : 'error')
  renderAccount()
  // Comme logout() : les suivis du compte perdu ne protègent plus du
  // masquage, et ne reçoivent plus de notifications.
  if (state.accountFollows?.length) { state.accountFollows = []; refreshHidden(); syncPush() }
  state.followedView = null
  paintRail()
  state.loaded.followed = 0
  if (state.tab === 'discover' || railShown()) loadFollowed()
  chat?.sessionChanged()
}

/** Compte gardé sans validation (Twitch injoignable) : revalidé au retour
 *  du réseau ou de l'onglet, ou depuis l'accueil. Au retour sur l'onglet
 *  (`spaced`), au plus une fois par minute : chaque essai attend Twitch
 *  jusqu'à 8 s, puis relit la sauvegarde et les suivis. */
let revalidating = false
let revalidatedAt = 0
function revalidateSession({ spaced = false } = {}) {
  if (!session.token || !session.unverified || revalidating) return
  if (spaced && Date.now() - revalidatedAt < 60_000) return
  revalidating = true
  revalidatedAt = Date.now()
  adoptToken(session.token, { silent: true }).finally(() => { revalidating = false })
}
window.addEventListener('online', () => revalidateSession())

function login(opts) {
  const url = api.loginUrl(opts)
  const w = 500
  const h = 720
  const left = (screen.width - w) / 2
  const top = (screen.height - h) / 2
  const popup = isMobile ? null : window.open(url, 'TwitchLogin', `width=${w},height=${h},left=${left},top=${top}`)
  // Mobile, ou popup bloquée : redirection pleine page. Le script de tête
  // récupère le jeton au retour et rouvre cette page-ci (le direct ou la
  // VOD en cours) : on revenait toujours sur l'accueil.
  if (!popup) {
    try { sessionStorage.setItem('tu_login_back', location.pathname + location.search) } catch {}
    location.href = url
  }
}

function logout() {
  // Dernier envoi de la sauvegarde d'abord, avec le jeton : le Worker le
  // fait confirmer par Twitch, et l'envoi partait sans lui (refusé, 401).
  // Le jeton n'est révoqué chez Twitch (pas seulement oublié ici) qu'une
  // fois l'envoi fini, ou au bout de 5 s : révoqué avant, il ne passait plus.
  const token = session.token
  const sent = stashAccountHistory()
  // La révocation attend aussi les réglages (changés puis déconnexion dans
  // les 4 s, ils n'atteignaient pas le compte).
  const pushed = flushPrefs()   // réglages changés à l'instant : partent aussi, avec le jeton
  if (token) {
    const revoke = () => fetch('https://id.twitch.tv/oauth2/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: api.HELIX_CLIENT_ID, token }),
    }).catch(() => {})
    Promise.race([Promise.allSettled([sent, pushed]), new Promise((r) => setTimeout(r, 5000))]).finally(revoke)
  }
  store.token = null
  forgetAccount()
  Object.assign(session, { token: null, userId: null, login: null, avatar: null, scopes: [], unverified: false })
  // La prochaine connexion passera par la page d'autorisation de Twitch :
  // sans elle, il reconnectait aussitôt le compte dont il se souvient.
  try { localStorage.setItem(api.FORCE_VERIFY_KEY, '1') } catch {}
  // Le compte suivant (appareil partagé) n'a pas à se voir demander les
  // droits de modération : il les active lui-même depuis le chat.
  try { localStorage.removeItem(api.MOD_TOOLS_KEY) } catch {}
  renderAccount()
  // Les suivis de l'ancien compte ne protègent plus rien du masquage, et
  // leurs notifications de live s'arrêtent (l'appareil peut être partagé) :
  // la liste repart tout de suite au Worker, sans eux — même sans chaîne
  // suivie sur l'appareil, où rien ne la renvoyait.
  state.accountFollows = []
  state.followedView = null
  paintRail()
  refreshHidden()
  syncPush()
  state.loaded.followed = 0
  loadFollowed()
  chat?.sessionChanged()
  closeSheet()
}

window.addEventListener('message', (e) => {
  if (e.origin !== location.origin) return
  const raw = typeof e.data === 'string' ? e.data : ''
  // Autorisation refusée sur Twitch : la popup s'est refermée (index.html).
  if (raw === 'tu-login-cancelled') return toast(t('login_cancelled'))
  if (!raw.includes('access_token=')) return
  const params = new URLSearchParams(raw.replace(/^#/, ''))
  const token = params.get('access_token')
  let expected = null
  try { expected = localStorage.getItem('tu_oauth_state') } catch {}
  if (!token || !expected || params.get('state') !== expected) return
  try { localStorage.removeItem('tu_oauth_state') } catch {}
  adoptToken(token)
})

/** « Sans compte Twitch » (Réglages → Général, comme dans l'app) : plus
 *  d'invitation à se connecter tant qu'aucun compte ne l'est (carte de
 *  suggestion du 02/11). */
const noAccountMode = () => Boolean(store.prefs.hideAccount) && !session.login && !store.token

function renderAccount() {
  // Dépenses et suivis par l'extension : seulement au compte du site.
  connect.setSiteLogin(session.login)
  const btn = $('#account-btn')
  if (session.login) {
    btn.innerHTML = session.avatar
      ? `<img src="${esc(session.avatar)}" alt="">`
      : `<span class="initial">${esc(session.login[0].toUpperCase())}</span>`
    btn.title = t('connected_as', { u: session.login })
    btn.classList.add('logged')
  } else {
    btn.innerHTML = `${icon('twitch', 18)}<span>${esc(t('login'))}</span>`
    btn.title = t('login')
    btn.classList.remove('logged')
  }
  btn.hidden = noAccountMode()
  renderSettingsAccount()
  fitTopbar()
}

// ── Sauvegarde distante ────────────────────────────────────────────────────
// Historique propre à chaque compte : rangé à la déconnexion, repris à la
// connexion du même compte. Sinon le compte suivant héritait de l'historique
// du précédent et le publiait dans sa propre sauvegarde (appareil partagé).
const HISTORY_OWNER_KEY = 'tu_history_owner'
const historyStashKey = (id) => `tu_history_acct_${id}`

// Dernière relecture réussie de la sauvegarde et des réglages du compte, par
// navigateur : { userId, at }. Chaque ouverture de page connectée relisait
// les deux (deux GET, chacun précédé d'un préflight OPTIONS à cause du
// jeton) : ~6 000 requêtes par jour sur le Worker en décembre 2026, souvent
// pour une page rechargée quelques minutes après. Rien ne part sans une
// relecture faite dans la page même (pulledFor, prefsExchange).
const SYNC_PULLED_KEY = 'tu_sync_pulled'
const PREFS_PULLED_KEY = 'tu_prefs_pulled'
const PULL_FRESH = 10 * 60_000
function notePulled(key, userId) {
  try { localStorage.setItem(key, JSON.stringify({ userId: String(userId), at: Date.now() })) } catch {}
}
/** Relu pour ce compte il y a moins de 10 min (et pas dans le futur) ? La
 *  sauvegarde, seulement si l'historique d'ici est bien le sien. */
function recentlyPulled(key, userId) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    const age = Date.now() - Number(v?.at)
    if (!v || v.userId !== String(userId) || !(age >= 0 && age < PULL_FRESH)) return false
    return key !== SYNC_PULLED_KEY || localStorage.getItem(HISTORY_OWNER_KEY) === String(userId)
  } catch { return false }
}

/** Renvoie le dernier envoi en cours, s'il y en a un (voir logout). */
function stashAccountHistory() {
  const id = session.userId
  if (!id) return
  const sent = flushSync({ force: true })   // dernier envoi, encore au nom de ce compte
  try {
    localStorage.setItem(historyStashKey(id), JSON.stringify(store.history))
    localStorage.removeItem(HISTORY_OWNER_KEY)
  } catch {}
  store.history = []
  store.saveHistory()
  syncDirty = false
  lastSyncBody = ''
  pulledFor = null
  try { localStorage.removeItem(SYNC_PULLED_KEY); localStorage.removeItem(PREFS_PULLED_KEY) } catch {}
  renderContinue()
  renderRecentChannels()
  return sent
}

/** Fusion élément par élément : le plus récent d'abord (`addedAt`), sans
 *  doublon, 30 au plus. Ce qui venait d'un autre appareil passait après tout
 *  l'historique d'ici, était coupé à 30, puis effacé du serveur à l'envoi. */
function mergeHistory(a, b) {
  const byTerm = new Map()
  for (const h of [...a, ...b]) {
    const k = String(h.term).toLowerCase()
    const prev = byTerm.get(k)
    if (!prev || (h.addedAt || 0) > (prev.addedAt || 0)) byTerm.set(k, h)
  }
  return [...byTerm.values()].sort((x, y) => (y.addedAt || 0) - (x.addedAt || 0)).slice(0, 30)
}

async function pullSync() {
  const userId = session.userId
  if (!userId) return
  // Historique d'un autre compte resté ici : rangé à son nom, pas fusionné.
  let owner = null
  try { owner = localStorage.getItem(HISTORY_OWNER_KEY) } catch {}
  if (owner && owner !== String(userId)) {
    try { localStorage.setItem(historyStashKey(owner), JSON.stringify(store.history)) } catch {}
    store.history = []
  }
  // Celui de ce compte, rangé à sa dernière déconnexion : repris.
  let stashed = null
  try { stashed = JSON.parse(localStorage.getItem(historyStashKey(userId)) || 'null') } catch {}
  if (Array.isArray(stashed)) {
    store.history = mergeHistory(store.history, stashed)
    try { localStorage.removeItem(historyStashKey(userId)) } catch {}
  }
  // L'historique d'ici est désormais celui de ce compte, avant la relecture :
  // noté seulement après une relecture réussie, il repassait pour celui de
  // l'ancien compte après un échec (ou deux relectures qui se chevauchent),
  // et le passage suivant le rangeait à sa place, par-dessus le sien.
  store.saveHistory()
  try { localStorage.setItem(HISTORY_OWNER_KEY, String(userId)) } catch {}
  const data = await api.syncPull(userId)
  if (session.userId !== userId) return
  if (data) {
    // « Reprendre les VODs » ou « Chaînes récentes » coupé : ces entrées du
    // compte (relues, ou rangées ici à sa dernière déconnexion) ne restent
    // pas dans ce navigateur ; gardées en mémoire pour ses envois.
    const hidden = store.hiddenTypes()
    const isHidden = (h) => hidden.has(h?.type)
    const server = Array.isArray(data.history) ? data.history : []
    accountHidden = hidden.size
      ? { userId, items: mergeHistory(store.history.filter(isHidden), server.filter(isHidden)) }
      : null
    store.history = mergeHistory(store.history.filter((h) => !isHidden(h)), server.filter((h) => !isHidden(h)))
  }
  store.saveHistory()
  if (data) {
    // Relecture réussie : les envois peuvent partir (voir flushSync).
    pulledFor = userId
    notePulled(SYNC_PULLED_KEY, userId)
    // Effacée sur un autre appareil (génération plus haute que celle connue
    // ici) : la position d'ici date d'avant, celle du compte la remplace —
    // même plus basse, ou aucune. Sauf un effacement d'ici pas encore parti.
    const gens = syncGens(userId)
    const mine = new Set(pendingResets(userId))
    let gensChanged = false
    for (const [id, g] of Object.entries(data.gens && typeof data.gens === 'object' ? data.gens : {})) {
      const n = Number(g) || 0
      if (n <= (Number(gens[id]) || 0)) continue
      gens[id] = n
      gensChanged = true
      if (mine.has(id)) continue
      const t = Number(data.progress?.[id])
      if (Number.isFinite(t) && t > 0) store.setProgress(id, t)
      else store.forgetProgress(id)
    }
    if (gensChanged) saveSyncGens(userId, gens)
    for (const [id, time] of Object.entries(data.progress ?? {})) {
      if (mine.has(id)) continue
      if (time > store.getProgress(id)) store.setProgress(id, time)
    }
  }
  renderContinue()
  renderRecentChannels()
}

// Envoi économe. Avant, chaque sauvegarde de progression (toutes les 5 s de
// lecture) partait au serveur : ~700 écritures par heure de VOD et par
// personne, pour un KV gratuit plafonné à 1 000 écritures par jour au total.
// Désormais un changement ne fait que marquer la sauvegarde « à envoyer » ;
// l'envoi a lieu à la fermeture du lecteur, quand la page passe en arrière-
// plan, ou au plus toutes les 10 minutes — et jamais si rien n'a changé.
const SYNC_EVERY = 10 * 60_000
let syncDirty = false
let lastSyncBody = ''
let lastSyncAt = 0
/** Compte dont la sauvegarde a été relue : pas d'envoi avant (une relecture
 *  ratée laissait l'envoi suivant écraser toute la sauvegarde du serveur). */
let pulledFor = null
let pulling = false

// ── Effacements de la progression (WEB-2) ─────────────────────────────────
// Le Worker garde la position la plus avancée de chaque VOD : une position
// plus basse venue d'un appareil ne la fait jamais reculer (un appareil en
// retard ne doit pas effacer l'avancée d'un autre). Un geste explicite (×
// de « Reprendre », « Retirer de la liste » des apps) l'efface et monte sa
// génération : les positions d'avant, qu'un autre appareil a encore, ne la
// ramènent plus. Ici, au nom du compte : les générations connues (jointes à
// chaque envoi) et les effacements pas encore partis.
const SYNC_GENS_KEY = 'tu_sync_gens'
const SYNC_RESETS_KEY = 'tu_sync_resets'
function syncGens(userId) {
  try {
    const o = JSON.parse(localStorage.getItem(SYNC_GENS_KEY) || 'null')
    return o && o.userId === String(userId) && o.gens && typeof o.gens === 'object' ? o.gens : {}
  } catch { return {} }
}
function saveSyncGens(userId, gens) {
  try { localStorage.setItem(SYNC_GENS_KEY, JSON.stringify({ userId: String(userId), gens })) } catch {}
}
function pendingResets(userId) {
  try {
    const o = JSON.parse(localStorage.getItem(SYNC_RESETS_KEY) || 'null')
    return o && o.userId === String(userId) && Array.isArray(o.ids) ? o.ids.map(String) : []
  } catch { return [] }
}
function savePendingResets(userId, ids) {
  try {
    if (ids.length) localStorage.setItem(SYNC_RESETS_KEY, JSON.stringify({ userId: String(userId), ids }))
    else localStorage.removeItem(SYNC_RESETS_KEY)
  } catch {}
}
/** Position de cette VOD effacée ici et, au prochain envoi (tout de
 *  suite), sur le compte. */
function resetVodProgress(vodId) {
  const id = String(vodId)
  store.forgetProgress(id)
  const userId = session.userId
  if (!userId) return
  const ids = pendingResets(userId)
  if (!ids.includes(id)) savePendingResets(userId, [...ids, id].slice(-50))
  pushSync()
  flushSync({ force: true })
}
/** Entrées de l'historique du compte que ce navigateur ne garde pas
 *  (« Reprendre les VODs » ou « Chaînes récentes » coupé) : en mémoire
 *  seulement, et renvoyées avec chaque envoi — le serveur prend l'historique
 *  envoyé tel quel, l'iPhone les aurait perdues. { userId, items } */
let accountHidden = null

/** Réglage de l'historique coupé (ou déjà coupé au démarrage) : ses entrées
 *  quittent ce navigateur (demande de 4 : la clé twitch_vod_history en
 *  gardait). Celles du compte relu restent en mémoire pour ses envois, et
 *  reviennent ici quand on réactive (relecture). */
function forgetHidden() {
  const removed = store.forgetHidden()
  if (removed.length && session.userId && pulledFor === session.userId) {
    const kept = accountHidden?.userId === session.userId ? accountHidden.items : []
    accountHidden = { userId: session.userId, items: mergeHistory(kept, removed) }
  }
}

/** Un changement à sauvegarder. Aucun envoi immédiat. */
function pushSync() { syncDirty = true }

function flushSync({ force = false } = {}) {
  if (!syncDirty || !session.userId) return
  if (pulledFor !== session.userId) {
    // Relecture d'abord (une fois à la fois) ; l'envoi suivra au prochain passage.
    if (!pulling) { pulling = true; pullSync().finally(() => { pulling = false }) }
    return
  }
  if (!force && Date.now() - lastSyncAt < SYNC_EVERY) return
  // Seule la progression des VODs de l'historique part : le Worker garde
  // déjà les autres (il fusionne), inutile d'alourdir chaque envoi.
  const vods = new Set(store.history.filter((h) => h.type === 'vod').map((h) => String(h.term)))
  const progress = Object.fromEntries(Object.entries(store.allProgress())
    .filter(([id]) => vods.has(id)).map(([id, t]) => [id, Math.round(t)]))
  // Entrées du compte gardées hors de ce navigateur : renvoyées telles quelles.
  const kept = accountHidden?.userId === session.userId ? accountHidden.items : []
  const userId = session.userId
  // Générations connues (même aucune : le Worker sait alors que ce site les
  // suit) et effacements pas encore partis (resetVodProgress).
  const resetIds = pendingResets(userId)
  const data = { history: kept.length ? mergeHistory(store.history, kept) : store.history, progress, gens: syncGens(userId) }
  if (resetIds.length) data.reset = resetIds
  const body = JSON.stringify(data)
  syncDirty = false
  if (body === lastSyncBody) return
  lastSyncBody = body
  lastSyncAt = Date.now()
  // Raté (401, 413, 429, 500, coupure) : refait au passage suivant — il était
  // compté comme parti et jamais renvoyé.
  return api.syncPush(userId, data).then((res) => {
    if (res) {
      // Génération des VODs effacées par cet envoi : celles-là seulement.
      // Celle d'une VOD effacée ailleurs attend la relecture, qui remplace
      // d'abord la position d'ici (sinon elle repartirait comme neuve).
      if (resetIds.length) {
        const gens = syncGens(userId)
        const got = res.gens && typeof res.gens === 'object' ? res.gens : {}
        for (const id of resetIds) if (Number(got[id]) > (Number(gens[id]) || 0)) gens[id] = Number(got[id])
        saveSyncGens(userId, gens)
        savePendingResets(userId, pendingResets(userId).filter((id) => !resetIds.includes(id)))
      }
      return
    }
    if (lastSyncBody !== body) return
    lastSyncBody = ''
    syncDirty = true
  })
}

setInterval(() => flushSync(), 60_000)
// Fermeture d'onglet, changement d'appli sur mobile : dernier envoi.
document.addEventListener('visibilitychange', () => {
  // Onglet masqué : l'envoi part, sauf s'il en est parti un il y a moins de
  // 2 min (allers-retours entre onglets). La fermeture (pagehide) envoie
  // toujours.
  if (document.hidden) { flushSync({ force: Date.now() - lastSyncAt >= 2 * 60_000 }); flushPrefs() }
  else { loadNotices(); api.refreshSources(); checkRecapReady(); refreshFeedbackInbox(); revalidateSession({ spaced: true }) }
})
// Réponses aux retours envoyés d'ici : pastille sur les boutons de retour.
// Après l'évaluation du module : ces fonctions lisent des constantes
// déclarées plus bas.
setTimeout(() => updateFeedbackBadges(), 0)
setTimeout(() => refreshFeedbackInbox(), 4000)
// Page laissée ouverte : la pastille suit sans recharger (au plus toutes
// les 3 min, et seulement onglet visible).
setInterval(() => { if (!document.hidden) refreshFeedbackInbox() }, 3 * 60 * 1000)
window.addEventListener('pagehide', () => { flushSync({ force: true }); flushPrefs() })

// ── Synchro des réglages ───────────────────────────────────────────────────
// Un document « préférences » par compte, gardé par le Worker à côté de la
// sauvegarde (/api/sync/prefs, même jeton Twitch) et partagé avec l'app
// iPhone. Chaque section a sa date de modification (`at`, en ms) ; la plus
// récente gagne, section par section :
//   common : réglages communs avec l'app, mêmes noms que dans la sauvegarde
//            (PREFS_COMMON) ;
//   pinned : chaînes épinglées ;
//   hidden : chaînes et catégories masquées ;
//   ios    : propres à l'app, gardés par le Worker : jamais lus ni envoyés
//            d'ici (un envoi ne touche qu'aux sections qu'il apporte).
// Ne sont PAS synchronisés, parce qu'ils dépendent de l'appareil :
//   lang         langue du site (par défaut, celle de chaque appareil) ;
//   qualityPref  qualité préférée (écran, connexion) ;
//   higherQualities  1440p et plus (l'extension de ce navigateur, ses codecs) ;
//   shareUsage   comptage anonyme : consentement donné sur chaque appareil ;
//   homeList     accueil en liste ou en grille (taille de l'écran) ;
//   followRail, followRailMini  colonne des chaînes suivies, ouverte ou
//                fermée, et réduite aux photos (grand écran) ;
//   hiddenHeader boutons masqués de la barre du haut (Discord, Ko-fi,
//                signalements) ;
//   et ce que l'app n'a pas sous le même nom : notifications, thème,
//   volume, taille du chat, sources du direct, Worker personnel, chat du
//   multi-live, mode théâtre, tri des épinglées par spectateurs…
// Un changement se voit à l'empreinte de chaque section, recalculée après
// chaque enregistrement des réglages : la section prend la date du moment et
// part quelques secondes après le dernier changement, après une relecture.
// Ce qui vient du serveur prend sa date et devient l'empreinte : rien ne
// repart, pas de boucle. Une section jamais changée ici pour ce compte
// (date 0) adopte celle du serveur, en y ajoutant les listes d'ici
// (épinglées, masqués, mots et personnes masqués du chat) ; aux valeurs par
// défaut, elle ne part jamais d'elle-même. Si les deux côtés ont changé
// depuis le dernier échange : fusion pour les masqués et les épinglés (avec
// la liste du dernier échange, un retrait fait d'un côté tient), la date la
// plus récente pour les réglages.
const PREFS_COMMON = ['topLang', 'showRecent', 'timestamps', 'timeFormat', 'keepDeleted', 'loadHistory', 'hideBots', 'hideCommands', 'mutedWords', 'blockedUsers', 'highlightWords', 'vodSpeed', 'hiddenEmotes', 'favoriteEmotes', 'hideGiftSubs', 'hiddenTags', 'chatAltBg', 'hideWatchStreaks', 'plainHighlights']
// Clés ajoutées à `common` après coup (toujours en fin de liste) : une
// empreinte gardée d'avant leur arrivée, calculée sans elles, n'est pas un
// changement fait ici (notePrefsChanges). Sinon, au premier passage de la
// nouvelle version, la section d'ici, datée du moment, écrasait celle du
// serveur — jusqu'aux emotes masquées venues de l'app iPhone.
const PREFS_COMMON_ADDED = ['hiddenEmotes', 'favoriteEmotes', 'hideGiftSubs', 'hiddenTags', 'chatAltBg', 'hideWatchStreaks', 'plainHighlights']
const PREFS_SECTIONS = ['common', 'pinned', 'hidden']
const PREFS_STATE_KEY = 'tu_prefs_sync'
const PREFS_DELAY = 4000
const PREFS_MAX_SEND = 60_000   // le Worker en garde 64 Ko
let prefsTimer = 0
let prefsRun = null      // échange en cours
let prefsQueued = null   // demande arrivée pendant un échange

/** Après chaque enregistrement des réglages : un échange groupé, quelques
 *  secondes après le dernier changement (rien ne part s'il n'y a rien de
 *  neuf dans les sections). */
store.onPrefsSaved = () => {
  clearTimeout(prefsTimer)
  prefsTimer = setTimeout(() => { prefsTimer = 0; syncPrefs() }, PREFS_DELAY)
}

const prefsOn = () => Boolean(session.userId && store.token && store.prefs.syncSettings !== false)

/** Contenu d'une section, au format du document (celui de la sauvegarde). */
function prefsSection(name, p = store.prefs) {
  if (name === 'common') return Object.fromEntries(PREFS_COMMON.map((k) => [k, p[k] ?? DEFAULT_PREFS[k] ?? null]))
  if (name === 'pinned') return Array.isArray(p.pinned) ? [...p.pinned] : []
  return {
    channels: Array.isArray(p.hiddenChannels) ? p.hiddenChannels : [],
    categories: Array.isArray(p.hiddenCategories) ? p.hiddenCategories : [],
  }
}

/** Empreinte d'une section (FNV-1a) : de quoi voir qu'elle a changé. */
function prefsSum(v) {
  const s = JSON.stringify(v) ?? ''
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193)
  return `${(h >>> 0).toString(36)}.${s.length}`
}

/** Section valide d'une réponse du Worker ({ at, data }), ou null. */
const validPrefs = (s) => (s && typeof s === 'object' && Number.isFinite(s.at) && s.at > 0 && s.data !== undefined ? s : null)

/** Par section : `at` (version d'ici ; 0 = jamais changée pour ce compte),
 *  `srv` (date du serveur au dernier échange), `sum` (empreinte), `base`
 *  (liste du serveur au dernier échange, pour la fusion). Relu à chaque
 *  fois : un autre onglet a pu l'écrire. */
function prefsState() {
  let s = null
  try { s = JSON.parse(localStorage.getItem(PREFS_STATE_KEY) || 'null') } catch {}
  const st = { owner: typeof s?.owner === 'string' ? s.owner : null, sec: {} }
  for (const n of PREFS_SECTIONS) {
    const x = s?.sec?.[n] ?? {}
    st.sec[n] = { at: Number(x.at) || 0, srv: Number(x.srv) || 0, sum: typeof x.sum === 'string' ? x.sum : null, base: x.base ?? null }
  }
  return st
}
function savePrefsState(st) { try { localStorage.setItem(PREFS_STATE_KEY, JSON.stringify(st)) } catch {} }

/** Sections changées ici depuis leur empreinte : datées de maintenant. La
 *  toute première empreinte n'est qu'un point de départ. */
function notePrefsChanges(st) {
  for (const n of PREFS_SECTIONS) {
    const x = st.sec[n]
    const sum = prefsSum(prefsSection(n))
    if (x.sum === sum) continue
    if (x.sum !== null && !(n === 'common' && commonOnlyGrew(x.sum))) x.at = Math.max(Date.now(), x.srv + 1)
    x.sum = sum
  }
}

/** L'empreinte gardée `sum` est-elle celle de la section commune d'avant
 *  les clés ajoutées (PREFS_COMMON_ADDED), restées à leur valeur par
 *  défaut ? Alors rien n'a changé ici : seule la forme de la section a
 *  grandi. Une emote déjà masquée ici, elle, est un vrai changement. Les
 *  clés partent une à une, de la dernière ajoutée à la première :
 *  l'empreinte a pu être prise entre deux ajouts. */
function commonOnlyGrew(sum) {
  const c = prefsSection('common')
  for (const k of [...PREFS_COMMON_ADDED].reverse()) {
    if (prefsSum(c[k]) !== prefsSum(DEFAULT_PREFS[k] ?? null)) return false
    delete c[k]
    if (prefsSum(c) === sum) return true
  }
  return false
}

/** Dates gardées pour un autre compte, ou d'avant toute connexion : elles ne
 *  valent rien pour celui-ci, qui repart de ce qu'il a sur le serveur
 *  (première rencontre). Gardées pour la première connexion, un réglage
 *  changé avant elle faisait passer la section d'ici, presque toute aux
 *  valeurs par défaut, devant celle du compte (mots masqués, personnes
 *  masquées… effacés partout).
 *  Un autre compte s'est déjà connecté ici : ses réglages synchronisés sont
 *  rangés à son nom (swapAccountPrefs). Réunis à ceux du nouveau compte, ils
 *  partaient à son compte et à son iPhone. Seul un navigateur jamais
 *  connecté réunit ce qui a été réglé sans compte. */
function adoptPrefsOwner(st, userId) {
  if (st.owner !== userId) {
    if (st.owner) swapAccountPrefs(st.owner, userId)
    for (const n of PREFS_SECTIONS) {
      // Listes changées par l'échange de comptes : pas un changement fait ici.
      Object.assign(st.sec[n], { at: 0, srv: 0, base: null, sum: prefsSum(prefsSection(n)) })
    }
  }
  st.owner = userId
}

/** Réglages des sections synchronisées (common, pinned, hidden). */
const PREFS_SYNCED_KEYS = [...PREFS_COMMON, 'pinned', 'hiddenChannels', 'hiddenCategories']
const prefsStashKey = (id) => `tu_prefs_acct_${id}`

/** Changement de compte sur ce navigateur : les réglages synchronisés du
 *  compte précédent sont rangés à son nom, et ceux du nouveau reviennent
 *  (rangés à sa dernière visite), ou les valeurs par défaut. La première
 *  rencontre avec le serveur (prefsFirstMerge) y ajoute ensuite les siens. */
function swapAccountPrefs(from, to) {
  const p = store.prefs
  try {
    localStorage.setItem(prefsStashKey(from), JSON.stringify(Object.fromEntries(PREFS_SYNCED_KEYS.map((k) => [k, p[k]]))))
  } catch {}
  let saved = null
  try { saved = JSON.parse(localStorage.getItem(prefsStashKey(to)) || 'null') } catch {}
  const has = (k) => saved && typeof saved === 'object' && Object.hasOwn(saved, k)
  for (const k of PREFS_SYNCED_KEYS) {
    let v
    if (k === 'hiddenChannels') v = has(k) ? mergeHidden([], saved[k], cleanHiddenChannel, (x) => x.login, HIDDEN_MAX_CHANNELS) : undefined
    else if (k === 'hiddenCategories') v = has(k) ? mergeHidden([], saved[k], cleanHiddenCat, (x) => x.id, HIDDEN_MAX_CATS) : undefined
    else v = has(k) ? BACKUP_SETTINGS[k](saved[k]) : undefined
    p[k] = v !== undefined ? v : structuredClone(DEFAULT_PREFS[k] ?? null)
  }
  try { localStorage.removeItem(prefsStashKey(to)) } catch {}
  store.savePrefs()
  repaintPrefs()
}

/** Réglages changés d'un coup (autre onglet, autre compte) : ce qui en
 *  dépend est repeint. */
function repaintPrefs() {
  // Thème et grille/liste aussi : changés dans un autre onglet, ils
  // n'étaient pas réappliqués ici.
  applyTheme()
  applyHeaderButtons()
  applyLayout()
  applyFsChat()
  chat?.applyPrefs()
  applyMultiChatPrefs()
  renderRecentChannels()
  renderContinue()
  paintFollowed()
  refreshHidden()
}

// Autre onglet du site : réglages et historique relus en place
// (store.reloadFrom), puis repeints une fois les écritures passées.
let storageRepaint = 0
let storagePrefs = false
let storageHistory = false
window.addEventListener('storage', (e) => {
  if (e.storageArea !== localStorage || !store.reloadFrom(e.key)) return
  if (e.key === 'tu_prefs') storagePrefs = true
  else storageHistory = true
  clearTimeout(storageRepaint)
  storageRepaint = setTimeout(() => {
    if (storagePrefs) repaintPrefs()
    else if (storageHistory) { renderContinue(); renderRecentChannels() }
    storagePrefs = storageHistory = false
  }, 300)
})

/** De la liste du serveur, ce que la fusion doit retenir : les pseudos
 *  épinglés, ou la date de chaque masqué (paires [clé, at]). */
function prefsBase(name, data) {
  if (name === 'pinned') return BACKUP_SETTINGS.pinned(data) ?? []
  if (name !== 'hidden') return null
  const stamps = (list, clean, keyOf) => (Array.isArray(list) ? list : []).map(clean).filter(Boolean).map((x) => [keyOf(x), x.at])
  return { c: stamps(data?.channels, cleanHiddenChannel, (x) => x.login), g: stamps(data?.categories, cleanHiddenCat, (x) => x.id) }
}

/** Épinglées des deux côtés : fusion à trois avec la liste du dernier
 *  échange (`base`) ; sans elle, réunion. L'ordre du serveur, puis ce qui a
 *  été épinglé ici. */
function mergePins(mine, theirs, base) {
  const a = BACKUP_SETTINGS.pinned(mine) ?? []
  const b = BACKUP_SETTINGS.pinned(theirs) ?? []
  const was = new Set(Array.isArray(base) ? base : [])
  const here = new Set(a)
  const there = new Set(b)
  // Désépinglée ici depuis le dernier échange : pas reprise.
  const out = b.filter((l) => here.has(l) || !was.has(l))
  // Désépinglée là-bas depuis : retirée ici aussi.
  for (const l of a) if (!there.has(l) && !was.has(l)) out.push(l)
  return out.slice(0, 300)
}

/** Masqués des deux côtés : la fusion de la sauvegarde (mergeHidden, le
 *  masquage le plus récent l'emporte), sauf ce que la liste du dernier
 *  échange (`base`) dit retiré d'un côté depuis — un élément qu'elle avait,
 *  absent d'un côté et pas remasqué de l'autre depuis. Sans base : réunion. */
function mergeHiddenSync(mine, theirs, base) {
  const merge = (here, there, clean, keyOf, stamps, max) => {
    const a = (Array.isArray(here) ? here : []).map(clean).filter(Boolean)
    const b = (Array.isArray(there) ? there : []).map(clean).filter(Boolean)
    const was = new Map(Array.isArray(stamps) ? stamps : [])
    const inA = new Set(a.map(keyOf))
    const inB = new Set(b.map(keyOf))
    const keep = (x, other) => !was.has(keyOf(x)) || other.has(keyOf(x)) || x.at > was.get(keyOf(x))
    return mergeHidden(a.filter((x) => keep(x, inB)), b.filter((x) => keep(x, inA)), clean, keyOf, max)
  }
  return {
    channels: merge(mine?.channels, theirs?.channels, cleanHiddenChannel, (x) => x.login, base?.c, HIDDEN_MAX_CHANNELS),
    categories: merge(mine?.categories, theirs?.categories, cleanHiddenCat, (x) => x.id, base?.g, HIDDEN_MAX_CATS),
  }
}

/** Première rencontre (rien de changé ici pour ce compte) : ce qu'a le
 *  serveur, plus les listes d'ici — rien de ce qui est ici ne se perd. */
function prefsFirstMerge(name, mine, theirs) {
  if (name === 'pinned') return mergePins(mine, theirs, null)
  if (name === 'hidden') return mergeHiddenSync(mine, theirs, null)
  const out = theirs && typeof theirs === 'object' && !Array.isArray(theirs) ? { ...theirs } : {}
  for (const [k, max] of [['mutedWords', 50], ['highlightWords', 30], ['blockedUsers', 500], ['hiddenEmotes', HIDDEN_EMOTES_MAX], ['favoriteEmotes', FAVORITE_EMOTES_MAX], ['hiddenTags', HIDDEN_MAX_TAGS]]) {
    const all = [...new Set([...(Array.isArray(out[k]) ? out[k] : []), ...(mine[k] ?? [])])]
    // Emotes masquées et favorites : les plus récentes sont en fin de liste.
    out[k] = k.endsWith('Emotes') ? all.slice(-max) : all.slice(0, max)
  }
  return out
}

/** Section reçue appliquée ici, chaque valeur validée comme à l'import
 *  d'une sauvegarde (une valeur que le site ne connaît pas est ignorée). */
function applyPrefsSection(name, data) {
  const p = store.prefs
  if (name === 'common') {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return
    for (const k of PREFS_COMMON) {
      if (!Object.hasOwn(data, k)) continue
      const v = BACKUP_SETTINGS[k](data[k])
      if (v !== undefined) p[k] = v
    }
  } else if (name === 'pinned') {
    p.pinned = BACKUP_SETTINGS.pinned(data) ?? p.pinned
  } else {
    const h = data && typeof data === 'object' ? data : {}
    p.hiddenChannels = mergeHidden([], h.channels, cleanHiddenChannel, (x) => x.login, HIDDEN_MAX_CHANNELS)
    p.hiddenCategories = mergeHidden([], h.categories, cleanHiddenCat, (x) => x.id, HIDDEN_MAX_CATS)
  }
}

/** Après des sections reçues : enregistrées, et ce qui en dépend repeint. */
function prefsApplied(names, topBefore) {
  store.savePrefs()
  if (names.includes('common')) {
    chat?.applyPrefs()
    applyMultiChatPrefs()
    // Emotes masquées venues d'un autre appareil : la liste des réglages
    // ouverts suit.
    const emotesBox = $('#set-emotes')
    if (emotesBox) emotesBox.innerHTML = hiddenEmotesInner()
    // « Chaînes récentes » coupé depuis un autre appareil : comme ici.
    if (store.prefs.showRecent === false) forgetHidden()
    renderRecentChannels()
    if (store.prefs.topLang !== topBefore) {
      renderTopLocal()
      state.loaded.top = 0
      if (state.tab === 'discover' && state.topLang === 'local') loadTop('local')
    }
  }
  if (names.includes('pinned')) paintFollowed()
  refreshHidden()
}

/** Envoi borné (le Worker garde 64 Ko) : au-delà, les masqués les plus
 *  anciens restent sur cet appareil seulement. */
function fitPrefs(send) {
  const h = send.hidden?.data
  if (!h) return send
  let { channels, categories } = h
  while (JSON.stringify(send).length > PREFS_MAX_SEND && (channels.length || categories.length)) {
    channels = channels.slice(0, Math.floor(channels.length * 0.9))
    categories = categories.slice(0, Math.floor(categories.length * 0.9))
    send.hidden = { ...send.hidden, data: { channels, categories } }
  }
  return send
}

/** Un échange à la fois ; une demande faite pendant un échange le suit.
 *  `pull` : relire même sans rien à envoyer (ouverture, connexion, réglage
 *  réactivé). */
function syncPrefs(opts = {}) {
  if (prefsRun) {
    prefsQueued = { pull: Boolean(prefsQueued?.pull || opts.pull), retry: Boolean(prefsQueued?.retry && opts.retry) }
    return prefsRun
  }
  prefsRun = prefsExchange(opts).catch(() => {}).finally(() => {
    prefsRun = null
    const next = prefsQueued
    prefsQueued = null
    if (next) syncPrefs(next)
  })
  return prefsRun
}

async function prefsExchange({ pull = false, retry = false } = {}) {
  const userId = session.userId
  let st = prefsState()
  notePrefsChanges(st)
  if (!prefsOn()) return savePrefsState(st)
  adoptPrefsOwner(st, userId)
  savePrefsState(st)
  if (!pull && !PREFS_SECTIONS.some((n) => st.sec[n].at > st.sec[n].srv)) return
  // Rien ne part sans une relecture réussie juste avant.
  const doc = await api.prefsPull(userId)
  if (!doc || session.userId !== userId || !prefsOn()) return
  notePulled(PREFS_PULLED_KEY, userId)
  const remote = doc.sections && typeof doc.sections === 'object' ? doc.sections : {}
  // Relu : changé ici (ou dans un autre onglet) pendant la relecture.
  st = prefsState()
  notePrefsChanges(st)
  adoptPrefsOwner(st, userId)
  const topBefore = store.prefs.topLang
  const send = {}
  const sentFrom = {}   // `at` d'ici au moment de l'envoi
  const applied = []
  for (const n of PREFS_SECTIONS) {
    const x = st.sec[n]
    const r = validPrefs(remote[n])
    const mine = prefsSection(n)
    if (!r) {
      // Rien au serveur : ce qui a une date part. Une section jamais
      // changée part aussi, sauf aux valeurs par défaut, avec la date 1 :
      // la moindre modification faite ailleurs l'emportera.
      if (x.at > 0) send[n] = { at: x.at, data: mine }
      else if (prefsSum(mine) !== prefsSum(prefsSection(n, DEFAULT_PREFS))) send[n] = { at: 1, data: mine }
      sentFrom[n] = x.at
      continue
    }
    const here = x.at > x.srv      // changée ici depuis le dernier échange
    const there = r.at !== x.srv   // changée sur le serveur depuis
    let next
    if (x.at === 0) next = prefsFirstMerge(n, mine, r.data)
    else if (!here && there) next = r.data
    else if (here && !there) { send[n] = { at: x.at, data: mine }; sentFrom[n] = x.at; continue }
    else if (!here) continue
    else if (r.at === x.at) {   // la même version (envoyée à la fermeture d'un onglet)
      x.srv = r.at
      x.base = prefsBase(n, r.data)
      continue
    } else if (n === 'common') {
      if (r.at < x.at) { send[n] = { at: x.at, data: mine }; sentFrom[n] = x.at; continue }
      next = r.data
    } else next = n === 'pinned' ? mergePins(mine, r.data, x.base) : mergeHiddenSync(mine, r.data, x.base)
    applyPrefsSection(n, next)
    applied.push(n)
    x.sum = prefsSum(prefsSection(n))
    x.srv = r.at
    x.base = prefsBase(n, r.data)
    if (prefsSum(next) === prefsSum(r.data)) { x.at = r.at; continue }
    // Ce qui vient d'ici s'y est ajouté (première rencontre, fusion) : la
    // section repart, plus récente que celle du serveur.
    x.at = Math.max(Date.now(), r.at + 1)
    send[n] = { at: x.at, data: prefsSection(n) }
    sentFrom[n] = x.at
  }
  savePrefsState(st)
  if (applied.length) prefsApplied(applied, topBefore)
  if (!Object.keys(send).length) return
  const res = await api.prefsPush(userId, fitPrefs(send))
  // Raté : toujours à envoyer, le prochain échange réessaie.
  if (prefsAccepted(userId, send, sentFrom, res) && !retry) prefsQueued = { pull: true, retry: true }
}

/** Réponse d'un envoi : les sections prises deviennent la version du
 *  serveur (date, liste de la prochaine fusion). true si une section a été
 *  refusée, plus récente au serveur entre-temps (envoi croisé) : à relire. */
function prefsAccepted(userId, send, sentFrom, res) {
  if (!res || session.userId !== userId) return false
  const st = prefsState()
  if (st.owner !== userId) return false
  const accepted = Array.isArray(res.accepted) ? res.accepted : []
  let refused = false
  for (const n of Object.keys(send)) {
    const r = validPrefs(res.sections?.[n])
    if (!accepted.includes(n) || !r) { refused = true; continue }
    const x = st.sec[n]
    // Rechangée ici pendant l'envoi : elle repartira.
    if (x.at === sentFrom[n]) x.at = r.at
    x.srv = r.at
    x.base = prefsBase(n, r.data)
  }
  savePrefsState(st)
  return refused
}

/** Masquage ou fermeture de l'onglet, déconnexion : la section commune qui
 *  attendait part tout de suite, sans relecture (pas le temps) ; le Worker
 *  ne la garde que si elle est plus récente que la sienne, la règle d'un
 *  échange. Les épinglées et masquées, elles, se fusionnent avec celles du
 *  serveur : envoyées telles quelles, elles effaçaient ce qu'un autre
 *  appareil y avait changé depuis la dernière relecture. Elles passent par
 *  un échange normal (relecture d'abord) ; s'il n'a pas le temps de finir,
 *  elles partent au prochain. */
function flushPrefs() {
  if (!prefsTimer) return Promise.resolve()
  clearTimeout(prefsTimer)
  prefsTimer = 0
  const userId = session.userId
  const st = prefsState()
  notePrefsChanges(st)
  savePrefsState(st)
  if (!prefsOn() || st.owner !== userId) return Promise.resolve()
  // Envois en cours, attendus par la déconnexion avant de révoquer le jeton.
  const jobs = []
  const x = st.sec.common
  if (x.at > x.srv) {
    const send = { common: { at: x.at, data: prefsSection('common') } }
    // Onglet seulement masqué : la réponse arrive, et compte comme un échange.
    jobs.push(api.prefsPush(userId, send).then((res) => prefsAccepted(userId, send, { common: x.at }, res)).catch(() => {}))
  }
  if (PREFS_SECTIONS.some((n) => n !== 'common' && st.sec[n].at > st.sec[n].srv)) jobs.push(syncPrefs())
  return Promise.all(jobs)
}

// ── Navigation ─────────────────────────────────────────────────────────────
/** `smooth` : onglet déjà ouvert cliqué de nouveau — la page remonte en
 *  douceur (d'un coup si l'appareil demande moins d'animations). */
function setTab(tab, { url = true, smooth = false } = {}) {
  state.tab = tab
  if (url) go(pagePath(tab))
  for (const b of $$('[data-tab]')) b.classList.toggle('active', b.dataset.tab === tab)
  for (const v of $$('.view')) v.hidden = v.id !== `view-${tab}`
  if (tab === 'discover') {
    const stale = (k) => Date.now() - state.loaded[k] > 90_000
    if (stale('followed')) loadFollowed()
    if (stale('top') && !topExtended()) loadTop(state.topLang)
    renderContinue()
  }
  if (tab === 'channel') renderRecentChannels()
  // « Regardent aussi » suit la page de chaîne ; « pour toi », l'accueil.
  paintRail()
  paintHomeRecs()
  if (tab === 'categories' && !cat.current && (cat.tab === 'followed' || Date.now() - cat.loaded > 120_000)) loadCategories()
  const soft = smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: 0, behavior: soft ? 'smooth' : 'auto' })
}

function bindGlobal() {
  document.addEventListener('click', (e) => {
    // Cartes et chaînes sont de vrais liens (/xqc, /videos/…) : Ctrl, Cmd ou
    // Maj + clic ouvrent un nouvel onglet ou une fenêtre, comme partout — le
    // clic molette aussi, sans passer par ici. Un clic simple reste dans la
    // page, sans la recharger.
    const link = e.target.closest('a[href]')
    if (link && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)) return
    // Le logo aussi (data-tab) : il rechargeait toute la page, et coupait
    // la lecture, le multi-live et le chat en cours.
    if (link?.matches('[data-live], [data-vod], [data-clip], [data-cat], [data-channel], [data-tab]')) e.preventDefault()

    const tab = e.target.closest('[data-tab]')
    // Onglet déjà actif (ou le logo sur Découvrir) : retour en haut, en douceur.
    if (tab) return setTab(tab.dataset.tab, { smooth: tab.dataset.tab === state.tab })

    const del = e.target.closest('[data-del]')
    if (del) {
      e.stopPropagation()
      // VOD de « Reprendre » : sa position est oubliée aussi, ici et sur le
      // compte (comme « Retirer de la liste » dans les apps) — elle restait,
      // et la VOD rouverte repartait de là.
      const vod = store.history.find((h) => h.term === del.dataset.del)?.type === 'vod'
      store.removeHistory(del.dataset.del)
      if (vod) resetVodProgress(del.dataset.del)
      pushSync()
      renderContinue()
      renderRecentChannels()
      return
    }
    // « + » d'une carte de live (ou de la page d'une chaîne) : multi-live.
    const madd = e.target.closest('[data-multi-add]')
    if (madd) {
      e.stopPropagation()
      return multi.toggle(madd.dataset.multiAdd, madd.dataset.multiName)
    }
    // « + » d'une carte de VOD : la VOD dans la mosaïque.
    const mvod = e.target.closest('[data-multi-vod]')
    if (mvod) {
      e.stopPropagation()
      return multi.toggleVod(mvod.dataset.multiVod, { name: mvod.dataset.multiName, title: mvod.dataset.multiTitle })
    }
    // Épingle d'une chaîne suivie : en tête des suivies.
    const pin = e.target.closest('[data-pin]')
    if (pin) {
      e.preventDefault()
      e.stopPropagation()
      return togglePin(pin.dataset.pin)
    }
    // Œil barré d'une carte du top ou d'une catégorie, et « Réafficher »
    // (réglages, page d'une chaîne, en-tête d'une catégorie) : avant la
    // carte elle-même.
    const hide = e.target.closest('[data-hide-channel], [data-hide-cat], [data-unhide-channel], [data-unhide-cat]')
    if (hide) {
      e.preventDefault()
      e.stopPropagation()
      const d = hide.dataset
      if (d.hideChannel) return askHide(d)
      if (d.hideCat) return hideCategory(d.hideCat, d.hideCatName, d.hideCatBox)
      if (d.unhideChannel) return unhideChannel(d.unhideChannel)
      return unhideCategory(d.unhideCat)
    }
    // Pseudo et catégorie d'une carte : avant la carte elle-même (le direct).
    const catLink = e.target.closest('[data-category]')
    if (catLink) {
      if (catLink.closest('#watch')) minimizeWatch({ url: false })
      return openCategoryById(catLink.dataset.category, catLink.dataset.categoryName)
    }
    const chanLink = e.target.closest('[data-channel]')
    if (chanLink) {
      // Depuis le lecteur (pseudo) : réduit en mini-lecteur pour voir la page.
      if (chanLink.closest('#watch')) minimizeWatch({ url: false })
      // Depuis le chat du multi-live (fiche d'une emote) : la mosaïque, fixe
      // au-dessus de tout, cacherait la page.
      if (chanLink.closest('#multi')) multi.close({ url: false })
      // L'adresse de la chaîne vient avec elle (searchChannel).
      setTab('channel', { url: false })
      $('#channel-input').value = chanLink.dataset.channel
      return searchChannel(chanLink.dataset.channel)
    }
    const live = e.target.closest('[data-live]')
    if (live) return openLive(live.dataset.live)
    const vod = e.target.closest('[data-vod]')
    if (vod) return openVod(vod.dataset.vod)
    const all = e.target.closest('[data-play-all]')
    if (all) return playPlaylist(all.dataset.playAll)
    const clip = e.target.closest('[data-clip]')
    if (clip) return openClip(clip.dataset.clip)
    const ctab = e.target.closest('[data-ctab]')
    if (ctab) return setChannelTab(ctab.dataset.ctab)
    const period = e.target.closest('[data-clip-period]')
    if (period) return loadChannelClips(period.dataset.clipPeriod)
    const rec = e.target.closest('[data-recover]')
    if (rec) return recoverAndPlay(rec)
    const act = e.target.closest('[data-action]')?.dataset.action
    if (act) actions[act]?.(e)
  })
  // Carte « VOD non listée » (pas un lien) : Entrée ou Espace la lance, comme
  // un clic — elle prenait le focus sans rien faire. Pas quand le lecteur
  // est affiché en grand par-dessus (la carte, dessous, garde le focus).
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat || (e.key !== 'Enter' && e.key !== ' ') || !e.target.matches?.('[data-recover]')) return
    if (!$('#watch').hidden && !$('#watch').classList.contains('minimized')) return
    e.preventDefault()
    recoverAndPlay(e.target)
  })

  // Accueil
  $('#top-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]')
    if (b) loadTop(b.dataset.lang)
  })

  // Streamer, et la même recherche sur l'accueil (sans passer par l'onglet).
  const debouncedSuggest = debounce(suggestChannels, 250)
  for (const ui of [
    { form: '#channel-form', input: '#channel-input', box: '#channel-suggest' },
    { form: '#home-form', input: '#home-input', box: '#home-suggest', home: true },
    { form: '#watch-search-form', input: '#watch-search-input', box: '#watch-search-suggest', watch: true },
  ]) {
    $(ui.form).addEventListener('submit', (e) => {
      e.preventDefault()
      useSuggest(ui)
      hideSuggest()
      searchFrom(ui, $(ui.input).value)
    })
    $(ui.input).addEventListener('input', () => { useSuggest(ui); debouncedSuggest(++suggestSeq) })
    $(ui.input).addEventListener('keydown', (e) => { useSuggest(ui); onSuggestKey(e) })
    $(ui.input).addEventListener('blur', () => setTimeout(hideSuggest, 150))
    $(ui.box).addEventListener('mousedown', (e) => {
      const c = e.target.closest('[data-pick-cat]')
      if (c) {
        e.preventDefault()
        useSuggest(ui)
        const s = suggestions[Number(c.dataset.pickCat)]
        if (s?.kind === 'cat') pickCategory(s)
        return
      }
      const b = e.target.closest('[data-pick]')
      if (!b) return
      e.preventDefault()
      useSuggest(ui)
      pickSuggestion(b.dataset.pick)
    })
  }
  // Recherche du lecteur : Échap la referme (la liste d'abord, si elle est
  // ouverte : lu en capture, avant que onSuggestKey la ferme) ; sur petit
  // écran, le champ quitté vide se replie.
  $('#watch-search-form').addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !$('#watch-search-suggest').hidden) return
    $('#watch-search-input').value = ''
    $('#watch-search-input').blur()
  }, true)
  $('#watch-search-input').addEventListener('blur', () => setTimeout(() => { if (!$('#watch-search-input').value) closeWatchSearch() }, 160))
  setupSearchClear()

  // Lien / ID
  $('#link-form').addEventListener('submit', (e) => {
    e.preventDefault()
    const raw = $('#link-input').value.trim()
    const slug = api.clipSlugFrom(raw)
    if (slug) return openClip(slug)
    const id = (raw.match(/videos\/(\d+)/) ?? raw.match(/\b(\d{6,})\b/) ?? [])[1]
    if (!id) return toast(t('invalid_id'), 'error')
    openVod(id, undefined, { at: twitchTime(/[?&]t=([^&#\s]+)/.exec(raw)?.[1]) })
  })

  // Feuilles (réglages, ouvrir dans…)
  $('#sheet-backdrop').addEventListener('click', closeSheet)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('#sheet-backdrop').hidden) closeSheet()
  })
}

const actions = {
  login: () => (session.login ? openSettings() : login()),
  'push-test': () => testPush(),
  'multi-open': () => multi.open(),
  'multi-clear': () => multi.clear(),
  'multi-close': () => multi.close(),
  'multi-chat': () => setMultiChat(store.prefs.multiChat === false),
  'multi-split': () => setMultiSplitChat(store.prefs.multiSplitChat !== true),
  'multi-share': () => {
    // Avec l'instant de chaque VOD (« v:<id>~<s> »).
    const url = multi.shareUrl()
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(url).then(() => toast(t('copied'), 'success'), () => toast(url))
    // Sans presse-papiers (page non sécurisée, WebView de Discord ou
    // d'Instagram) : la feuille de partage, sinon le lien affiché — le bouton
    // ne faisait rien.
    if (navigator.share) return navigator.share({ url }).catch((e) => { if (e?.name !== 'AbortError') toast(url) })
    toast(url)
  },
  'vod-download': () => {
    const w = state.watch
    if (w?.kind !== 'vod' || !w.links) return
    dl.open({
      id: w.id,
      title: w.info?.title || $('#mini-title').textContent || `VOD ${w.id}`,
      streamer: w.info?.owner?.displayName || w.login || '',
      links: w.links,
      position: player.video?.currentTime || 0,
      chapters: player.chapters ?? [],
    })
  },
  'multi-add-current': () => {
    const w = state.watch
    if (w?.kind === 'live') return multi.add(w.login, w.info?.displayName || w.login)
    // VOD (pas une rediffusion retrouvée) : la tuile reprendra où on en est —
    // la fermeture du lecteur n'enregistre pas la dernière position.
    if (w?.kind !== 'vod' || w.recovered || !/^\d{6,20}$/.test(w.id)) return
    const cur = player.video?.currentTime || 0
    if (cur > 0) { store.setProgress(w.id, cur); pushSync() }
    // L'instant passe aussi directement : « Reprendre les VODs » coupé,
    // setProgress ne retient rien et la tuile repartait de 0:00.
    multi.addVod(w.id, { name: w.info?.owner?.displayName || '', title: w.info?.title || '', channel: w.login || '', at: cur })
  },
  logout,
  settings: () => openSettings(),
  // Colonne des chaînes suivies (grand écran) : fermée, rouverte.
  // Par-dessus le mode théâtre, la croix ne referme que cette vue : la
  // colonne garde son réglage.
  'rail-close': () => (railPeek ? setRailPeek(false) : setRail(false)),
  'rail-mini': () => setRailMini(true),
  'rail-full': () => setRailMini(false),
  'rail-open': () => (theatreShown() ? setRailPeek(!railPeek) : setRail(true)),
  'refresh-discover': () => { revalidateSession(); loadFollowed(); loadTop(state.topLang) },
  revalidate: () => revalidateSession(),
  // Page d'une chaîne ou ses temps forts en échec (réseau) : on relance.
  'retry-channel': (e) => {
    const b = e.target.closest('[data-raw]')
    if (b) searchChannel(b.dataset.raw, { tab: b.dataset.retryTab || undefined })
  },
  'retry-highlights': () => loadChannelHighlights(),
  'retry-clips': () => loadChannelClips(),
  'retry-playlists': () => loadChannelPlaylists(),
  // Page d'une chaîne hors ligne : son chat (Twitch le garde ouvert hors
  // direct), pour discuter avant le live (fb_mx9tm8le). Le lecteur s'ouvre
  // sur la chaîne, dit « Hors ligne » et rejoint son chat (ChatView.openOffline),
  // affiché même s'il était replié. Comme le bouton Chat de l'app.
  'offline-chat': (e) => {
    const login = e.target.closest('[data-login]')?.dataset.login
    if (!login) return
    if (!chatShown()) toggleChat(true)
    openLive(login)
  },
  // … et ses commandes de bots.
  'bot-commands': (e) => {
    const login = e.target.closest('[data-login]')?.dataset.login
    if (login) openBotCommandsSheet(login)
  },
  'cat-more': () => loadCategories({ more: true }),
  'cat-streams-more': () => cat.current && openCategory(cat.current, { more: true }),
  'cat-back': () => closeCategory(),
  'clips-more': () => loadChannelClips(state.clipPeriod, { more: true }),
  'top-more': () => loadTopMore(),
  'vods-more': () => loadMoreVods(),
  'cat-follow': (e) => {
    const c = cat.current
    if (!c) return
    const list = followedCats()
    store.prefs.followedCategories = isCatFollowed(c.id) ? list.filter((x) => x.id !== c.id) : [{ id: c.id, name: c.name, box: c.box }, ...list].slice(0, 200)
    // Suivre une catégorie la retire des masquées.
    if (isCatFollowed(c.id)) store.prefs.hiddenCategories = hiddenCats().filter((x) => x.id !== c.id)
    store.savePrefs()
    const b = e.target.closest('[data-action="cat-follow"]')
    const on = isCatFollowed(c.id)
    b.classList.toggle('on', on)
    b.innerHTML = `${icon('heart', 15)}<span>${esc(t(on ? 'following' : 'follow'))}</span>`
    // Ses lives repassent dans le top, le bouton « Masquer » s'en va.
    refreshHidden()
  },
  'manage-hidden': () => {
    openSettings('general')
    requestAnimationFrame(() => $('#set-hidden')?.scrollIntoView({ block: 'start' }))
  },
  'unhide-all': () => unhideAll(),
  'whats-new': () => showWhatsNew(CHANGELOG, 'changelog'),
  feedback: () => openFeedback(),
  errlog: () => openErrorLog(),
  'feedback-bug': () => openFeedback('bug'),
  'replay-tutorial': () => startTour(),
  'home-offline': () => setHomeTab('offline'),
  'toggle-layout': () => { store.prefs.homeList = !store.prefs.homeList; store.savePrefs(); applyLayout() },
  'follow-local': (e) => {
    const b = e.target.closest('[data-follow]')
    if (!b) return
    toggleLocalFollow(b.dataset.follow)
    const on = isLocallyFollowed(b.dataset.follow)
    b.classList.toggle('on', on)
    b.innerHTML = followLocalInner(on)
  },
  'export-data': () => exportData(),
  'import-data': () => $('#import-file')?.click(),
  // Autre adresse du site (move.js) : récupérer ses données, ou y emporter
  // les nôtres. La fenêtre s'ouvre pendant le clic, sinon elle est bloquée.
  'move-pull': async () => {
    try {
      const n = await move.pull()
      toast(t('move_done', { n }), 'success')
      setTimeout(() => location.reload(), 900)
    } catch (e) {
      toast(t(e?.message === 'blocked' ? 'move_blocked' : 'move_failed'), 'error')
    }
  },
  'move-push': async () => {
    try {
      const r = await move.push()
      location.href = r.url
    } catch (e) {
      toast(t(e?.message === 'blocked' ? 'move_blocked' : 'move_failed'), 'error')
    }
  },
  'clear-blocked': () => {
    store.prefs.blockedUsers = []
    store.savePrefs()
    toast(t('hidden_cleared'))
    openSettings('chat')
  },
  'clear-channels': () => { store.clearHistory('channel'); pushSync(); renderRecentChannels() },
  'watch-minimize': () => minimizeWatch(),
  'title-toggle': () => toggleWatchTitle(),
  'watch-search': () => openWatchSearch(),
  'watch-expand': () => expandWatch(),
  'watch-close': () => closeWatch(),
  'watch-toggle-play': () => player.togglePlay(),
  'open-in': () => openInSheet(),
  share: () => openShareSheet(),
  'see-vods': () => {
    const login = state.watch?.login ?? state.watch?.info?.owner?.login
    if (!login) return
    minimizeWatch({ url: false })
    setTab('channel', { url: false })
    $('#channel-input').value = login
    searchChannel(login)
  },
  'watch-retry': () => {
    const w = state.watch
    if (!w) return
    // Chaîne hors ligne : son chat reste ouvert (messages gardés), en
    // direct ou pas au nouvel essai.
    if (w.kind === 'live') openLive(w.login, { keepChat: chat.isOffline(w.login) })
    // VOD reconstruite : son id n'en est pas un (openVod était refusé).
    else if (w.recovered) retryRecovered(w)
    else if (w.kind === 'clip') openClip(w.id)
    else openVod(w.id)
  },
}

/** Chaîne du compte connecté : pas de bouton Suivre (Twitch refuse qu'un
 *  compte se suive lui-même ; vu dans le journal de fb_mxjlla9z). */
const isOwnChannel = (login) => Boolean(session.login && login) && String(login).toLowerCase() === session.login.toLowerCase()

// Bouton « Suivre » sans compte (page d'une chaîne).
function followLocalInner(on) {
  return `${icon('heart', 15)}<span>${esc(t(on ? 'following' : 'follow'))}</span><small class="muted">· ${esc(t('on_this_device'))}</small>`
}

// ── Cartes ─────────────────────────────────────────────────────────────────
/** Nom de catégorie cliquable (ouvre ses lives), comme sur Twitch ; texte
 *  simple si son identifiant est inconnu. */
function gameLink(id, name) {
  return id ? `<span class="card-link" data-category="${esc(id)}" data-category-name="${esc(name)}">${esc(name)}</span>` : esc(name)
}

/** Tags d'un live, comme sous les cartes de Twitch (langue comprise) : une
 *  seule ligne, ceux qui ne tiennent pas restent masqués. */
function tagsHtml(tags) {
  return tags?.length ? `<div class="tags">${tags.slice(0, 10).map((x) => `<span class="tag">${esc(x)}</span>`).join('')}</div>` : ''
}

/** Épingle d'une chaîne suivie (carte ou ligne hors ligne). */
function pinButton(login, cls) {
  const on = isPinned(login)
  const label = esc(t(on ? 'unpin_streamer' : 'pin_streamer'))
  return `<button class="${cls}${on ? ' on' : ''}" type="button" data-pin="${esc(login)}" title="${label}" aria-label="${label}">${icon('pin', 15)}</button>`
}

/** Œil barré d'une carte de découverte (top, lives d'une catégorie), à la
 *  place de l'épingle : jamais sur une chaîne suivie ou épinglée. La
 *  catégorie n'est proposée que si `hideCat` et qu'elle n'est pas suivie. */
function hideButton(s, hideCat) {
  if (followedOrPinned(s.login)) return ''
  const label = esc(t('hide_menu'))
  const game = hideCat && s.gameId && !catFollowedAnywhere(s.gameId)
  // Ses tags (5 au plus) : chacun peut être masqué depuis la même feuille.
  const tags = (s.tags ?? []).map(cleanTag).filter(Boolean).slice(0, 5)
  return `<button class="mhide" type="button" data-hide-channel="${esc(s.login)}" data-hide-name="${esc(s.name)}"${game
    ? ` data-hide-game="${esc(s.gameId)}" data-hide-game-name="${esc(s.game)}"` : ''}${tags.length
    ? ` data-hide-tags="${esc(tags.join(','))}"` : ''} title="${label}" aria-label="${label}">${icon('eyeOff', 15)}</button>`
}

/** `pinnable` : chaîne suivie, qu'on peut épingler en tête des suivies.
 *  `hideable` : carte de découverte, qu'on peut masquer (voir hideButton).
 *  `showGame` coupé : lives d'une catégorie ouverte, qui ont tous la même
 *  (retour fb_mvzfampl). */
function streamCard(s, { pinnable = false, hideable = false, hideCat = true, showGame = true } = {}) {
  const inMulti = multi.has(s.login)
  return `
    <a class="card stream-card" href="/${esc(s.login)}" data-live="${esc(s.login)}">
      <div class="thumb">
        <img src="${esc(thumb(s.thumb, 440, 248))}" alt="" loading="lazy" decoding="async">
        <span class="pill live">${esc(t('live_now'))}</span>
        <span class="pill viewers">${icon('eye', 12)}${esc(formatViewers(s.viewers))}</span>
        ${s.startedAt ? `<span class="pill uptime" data-started="${esc(s.startedAt)}">${esc(uptimeSince(s.startedAt))}</span>` : ''}
        ${pinnable ? pinButton(s.login, 'mpin') : hideable ? hideButton(s, hideCat) : ''}
        <button class="madd${inMulti ? ' on' : ''}" type="button" data-multi-add="${esc(s.login)}" data-multi-name="${esc(s.name)}" title="${esc(t(inMulti ? 'multi_remove' : 'multi_add'))}">${icon(inMulti ? 'check' : 'plus', 16)}</button>
      </div>
      <div class="card-body">
        ${s.avatar ? `<img class="avatar sm" src="${esc(s.avatar)}" alt="" loading="lazy">` : `<span class="avatar sm placeholder">${esc((s.name || '?')[0])}</span>`}
        <div class="card-text">
          <h3 title="${esc(s.title)}">${esc(s.title)}</h3>
          <p class="name"><span class="card-link" data-channel="${esc(s.login)}">${esc(s.name)}</span></p>
          ${s.game && showGame ? `<p class="meta">${gameLink(s.gameId, s.game)}</p>` : ''}
          ${tagsHtml(s.tags)}
        </div>
      </div>
    </a>`
}

// ── Aperçu au survol des cartes ─────────────────────────────────────────────
// À la souris seulement (au doigt, un survol « colle » au dernier toucher), après
// un court délai pour ne rien déclencher quand le pointeur ne fait que passer.
// - Carte de direct : sa miniature est remplacée par l'image du moment
//   (Twitch la renouvelle toutes les quelques minutes). Pas de vidéo : chaque
//   aperçu en direct ferait des dizaines de requêtes au Worker.
// - Carte de VOD : la position de la souris sur la miniature fait défiler les
//   vignettes de la VOD (storyboard, api.getVodStoryboard), avec un repère.
const CARD_PREVIEW_DELAY = 350
function setupCardPreviews() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
  let cur = null
  const stop = () => {
    if (!cur) return
    clearTimeout(cur.timer)
    cur.layer?.remove()
    cur = null
  }
  const paint = () => {
    if (!cur?.sb || !cur.layer) return
    const rect = cur.thumb.getBoundingClientRect()
    if (!rect.width) return
    const frac = Math.max(0, Math.min(1, (cur.x - rect.left) / rect.width))
    const meta = state.vodMeta.get(cur.id)
    const total = meta?.length || store.getLength(cur.id) || cur.sb.count * cur.sb.interval
    api.paintStoryboard(cur.img, cur.sb, frac * total, rect.width)
    cur.bar.style.width = `${(frac * 100).toFixed(2)}%`
  }
  const start = (c) => {
    if (c.card.matches('.stream-card')) {
      const img = c.thumb.querySelector(':scope > img')
      if (!img?.src) return
      const base = img.dataset.base || img.src
      img.dataset.base = base
      const fresh = `${base}${base.includes('?') ? '&' : '?'}tu=${Math.floor(Date.now() / 60_000)}`
      if (img.src === fresh) return
      const pre = new Image()
      pre.onload = () => { img.src = fresh }
      pre.src = fresh
      return
    }
    api.getVodStoryboard(c.id).then((sb) => {
      if (cur !== c || !sb) return
      c.sb = sb
      c.layer = document.createElement('div')
      c.layer.className = 'card-scrub'
      c.layer.innerHTML = '<div class="card-scrub-img"></div><div class="card-scrub-bar"><span></span></div>'
      c.img = c.layer.firstChild
      c.bar = c.layer.querySelector('.card-scrub-bar > span')
      c.thumb.appendChild(c.layer)
      paint()
    })
  }
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const card = e.target.closest?.('.stream-card[data-live], .vod-card[data-vod], .rail-card[data-vod]')
    if (card === cur?.card) return
    stop()
    const thumbEl = card?.querySelector(':scope > .thumb')
    if (!thumbEl) return
    const c = { card, thumb: thumbEl, id: card.dataset.vod ?? null, x: e.clientX, sb: null, layer: null }
    cur = c
    c.timer = setTimeout(() => { if (cur === c) start(c) }, CARD_PREVIEW_DELAY)
  })
  document.addEventListener('pointermove', (e) => {
    if (!cur) return
    cur.x = e.clientX
    paint()
  }, { passive: true })
  // Page changée sous la souris (clic sur la carte), fenêtre quittée.
  document.documentElement.addEventListener('mouseleave', stop)
  window.addEventListener('blur', stop)
  window.addEventListener('popstate', stop)
  document.addEventListener('click', (e) => { if (e.target.closest?.('a.card')) stop() }, true)
}

function vodCard(v, streamer) {
  state.vodMeta.set(String(v.id), { title: v.title, thumb: v.previewThumbnailURL, streamer, length: v.lengthSeconds })
  const progress = store.getProgress(v.id)
  const ratio = v.lengthSeconds ? Math.min(1, progress / v.lengthSeconds) : 0
  const date = new Date(v.publishedAt ?? v.createdAt)
  const dateStr = Number.isFinite(date.getTime())
    ? date.toLocaleDateString(lang(), { day: 'numeric', month: 'short', year: 'numeric' })
    : ''
  const inMulti = multi.hasVod(v.id)
  // Vignette en échec : celle de Twitch « en cours de traitement », puis le
  // fond de la carte. Hors ligne, la même image en échec était réassignée
  // sans fin (une requête après l'autre).
  return `
    <a class="card vod-card" href="/videos/${esc(v.id)}" data-vod="${esc(v.id)}">
      <div class="thumb">
        <img src="${esc(thumb(v.previewThumbnailURL, 320, 180))}" alt="" loading="lazy" decoding="async"
             onerror="this.onerror=()=>this.remove();this.src='https://vod-secure.twitch.tv/_404/404_processing_320x180.png'">
        <span class="pill duration">${esc(formatDuration(v.lengthSeconds))}</span>
        <button class="madd${inMulti ? ' on' : ''}" type="button" data-multi-vod="${esc(v.id)}" data-multi-name="${esc(streamer || '')}" data-multi-title="${esc(v.title || '')}" title="${esc(t(inMulti ? 'multi_remove' : 'multi_add'))}">${icon(inMulti ? 'check' : 'plus', 16)}</button>
        ${ratio > 0.01 ? `<span class="progress"><span style="width:${(ratio * 100).toFixed(1)}%"></span></span>` : ''}
      </div>
      <div class="card-body">
        <div class="card-text">
          <h3 title="${esc(v.title)}">${esc(v.title)}</h3>
          <p class="meta">${esc(dateStr)}</p>
        </div>
      </div>
    </a>`
}

function skeleton(n, kind = 'stream') {
  return Array.from({ length: n }, () => `<div class="card skeleton ${kind}"><div class="thumb"></div><div class="card-body"><span></span><span></span></div></div>`).join('')
}

function emptyState(text, iconName = 'radio') {
  return `<div class="empty">${icon(iconName, 28)}<p>${esc(text)}</p></div>`
}

/** État d'erreur avec un bouton « Actualiser » ; `attrs` : ce qu'il relance
 *  (data-action…), déjà échappé. */
function retryState(text, attrs) {
  return `<div class="empty">${icon('refresh', 28)}<p>${esc(text)}</p><button class="btn ghost sm" type="button" ${attrs}>${icon('refresh', 15)}<span>${esc(t('refresh'))}</span></button></div>`
}

// ── Accueil ────────────────────────────────────────────────────────────────
function renderContinue() {
  // « Reprendre les VODs » coupé (Réglages) : pas de rangée, même si
  // l'historique du compte en apporte d'un autre appareil.
  const vods = store.prefs.vodProgress === false ? []
    : store.history.filter((h) => h.type === 'vod').slice(0, 12)
  const block = $('#continue-block')
  block.hidden = vods.length === 0
  if (!vods.length) return
  $('#continue-rail').innerHTML = vods.map((h) => {
    state.vodMeta.set(String(h.term), { title: h.display, thumb: h.thumb, streamer: h.streamer })
    const p = store.getProgress(h.term)
    const len = store.getLength(h.term)
    const ratio = len ? Math.min(1, p / len) : 0
    return `
      <a class="card rail-card" href="/videos/${esc(h.term)}" data-vod="${esc(h.term)}">
        <div class="thumb">
          <img src="${esc(h.thumb || 'https://vod-secure.twitch.tv/_404/404_processing_320x180.png')}" alt="" loading="lazy">
          ${p > 5 ? `<span class="pill duration">${esc(formatClock(p))}</span>` : ''}
          ${ratio > 0.01 ? `<span class="progress"><span style="width:${(ratio * 100).toFixed(1)}%"></span></span>` : ''}
          <button class="del" type="button" data-del="${esc(h.term)}" aria-label="${esc(t('close'))}">${icon('x', 14)}</button>
        </div>
        <div class="card-body"><div class="card-text">
          <h3 title="${esc(h.display)}">${esc(h.display)}</h3>
          <p class="name">${esc(h.streamer || 'VOD')}</p>
        </div></div>
      </a>`
  }).join('')
}

// ── Suivis sans compte et affichage de l'accueil ─────────────────────────
const localFollows = () => store.prefs.localFollows ?? []
function isLocallyFollowed(login) { return localFollows().includes(String(login).toLowerCase()) }
function toggleLocalFollow(login) {
  const l = String(login).toLowerCase()
  const list = localFollows()
  store.prefs.localFollows = list.includes(l) ? list.filter((x) => x !== l) : [l, ...list].slice(0, 300)
  // Suivre une chaîne la retire des masquées.
  if (!list.includes(l)) store.prefs.hiddenChannels = hiddenChannels().filter((x) => x.login !== l)
  store.savePrefs()
  state.loaded.followed = 0
  // Liste des notifications renvoyée tout de suite, compte compris : avec un
  // compte, syncPushNow attend que ses suivis soient lus (pushListReady).
  syncPush()
  refreshHidden()
}

// ── Notifications de live (site installé, Web Push) ────────────────────────
// Le navigateur s'abonne à son service de push ; le Worker garde l'abonnement
// et les chaînes suivies, et envoie une notification quand l'une d'elles
// passe en live — même site fermé. Sur iPhone et iPad : seulement pour le
// site ajouté à l'écran d'accueil (iOS 16.4 et plus).
const PUSH_STATE = 'tu_push'
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
const isStandalone = () => Boolean(window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone)
// iPad : Safari s'y présente comme un Mac, l'écran tactile le trahit.
const isIOSLike = isIOS || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

// « Ouvrir dans l'app iPhone » (web app sur iPhone et iPad, prefs.notifApp) :
// une notification de live touchée ouvre la page de la chaîne, puis l'app par
// son lien, comme le bouton « Ouvrir dans l'app » du bot Discord. iOS demande
// en général de confirmer ; refusé, ou sans l'app, on reste sur la page.
const NOTIF_APP_SCHEMES = { app: 'twitchunblock', test: 'twitchunblock-test' }

/** Chaîne d'une notification de live (adresse « /login ») à ouvrir dans
 *  l'app, ou null : réglage coupé, hors iPhone et iPad, autre notification. */
function notifAppLogin(u) {
  if (!isIOSLike || !NOTIF_APP_SCHEMES[store.prefs.notifApp]) return null
  const parts = u.pathname.split('/').filter(Boolean)
  return parts.length === 1 ? api.cleanLogin(parts[0]) : null
}

function openInApp(login) {
  location.href = `${NOTIF_APP_SCHEMES[store.prefs.notifApp]}://live/${login}`
}

function pushState() { try { return JSON.parse(localStorage.getItem(PUSH_STATE) || '{}') } catch { return {} } }
function savePushState(s) { try { localStorage.setItem(PUSH_STATE, JSON.stringify(s)) } catch {} }
const pushOn = () => pushSupported() && Notification.permission === 'granted' && pushState().on === true
/** Plafond de chaînes par abonnement (PUSH_MAX_CHANNELS du Worker). */
const PUSH_MAX = 500
/** Chaînes des notifications : les épinglées (suivies), puis celles suivies
 *  sur cet appareil, puis celles du compte. Au-delà du plafond, ce sont les
 *  dernières du compte qui restent sans notification : celles de l'appareil
 *  passaient après le compte, et étaient coupées les premières. */
function pushFollowed() {
  const account = state.accountFollows ?? []
  const local = localFollows()
  const followed = new Set([...account, ...local])
  return [...new Set([...pinnedLogins().filter((l) => followed.has(l)), ...local, ...account])]
}
/** Moins celles coupées dans « Chaînes notifiées » (sur cet appareil). */
function pushChannelsAll() {
  const muted = pushMuted()
  return pushFollowed().filter((l) => !muted.has(l))
}
/** Chaînes suivies sans notification (choix de cet appareil) : elles ne
 *  partent pas au Worker. Une chaîne suivie plus tard est notifiée d'office. */
const PUSH_MUTED = 'tu_push_muted'
function pushMuted() { try { return new Set(JSON.parse(localStorage.getItem(PUSH_MUTED) || '[]')) } catch { return new Set() } }
function savePushMuted(set) { try { localStorage.setItem(PUSH_MUTED, JSON.stringify([...set])) } catch {} }
const pushChannels = () => pushChannelsAll().slice(0, PUSH_MAX)
// La langue en fait partie : la changer change celle des notifications.
const pushHash = (list) => `${lang()}:${list.slice().sort().join(',')}`

function b64uBytes(s) {
  const t = s.replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(atob(t + '==='.slice((t.length + 3) % 4)), (c) => c.charCodeAt(0))
}

async function pushSubscription() {
  if (!pushSupported()) return null
  const reg = await navigator.serviceWorker.getRegistration()
  return reg ? reg.pushManager.getSubscription() : null
}

/** Abonnement du navigateur à son service de push : l'actuel, sinon un neuf
 *  (la permission doit déjà être accordée). */
async function subscribePush() {
  const reg = await Promise.race([navigator.serviceWorker.ready,
    new Promise((_, reject) => setTimeout(() => reject(new Error('service worker')), 10000))])
  const sub = await reg.pushManager.getSubscription()
  if (sub) return sub
  const key = await api.pushKey()
  try {
    return await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(key) })
  } catch (e) {
    // Refus du service de push du navigateur lui-même (pas du Worker) :
    // enablePush en tire le message de Brave.
    throw Object.assign(new Error('push service'), { cause: e, pushService: true })
  }
}

/** Abonnement et chaînes envoyés au Worker. Il renvoie le nombre de chaînes
 *  qu'il retient vraiment (noms valides, plafond) : c'est celui qu'on montre. */
async function sendPush(sub, channels) {
  // Abonnement renouvelé depuis le dernier envoi : l'ancien est effacé.
  const before = pushState().ep
  const r = await api.pushSubscribe(sub.toJSON(), channels, lang(), before && before !== sub.endpoint ? before : '')
  // Pour le service worker : où renvoyer un abonnement que le navigateur
  // renouvelle hors de toute visite (pushsubscriptionchange, voir sw.js).
  // Dans le cache à part (sw.js, PUSH_CACHE), et dans celui du site pour un
  // service worker d'avant la mise à jour.
  for (const name of ['tu-push', 'tu-shell-v1']) globalThis.caches?.open(name).then((c) => c.put('/__push-api', new Response(api.API_URL))).catch(() => {})
  savePushState({
    on: true, hash: pushHash(channels), at: Date.now(), ep: sub.endpoint,
    n: Number.isFinite(r?.channels) ? r.channels : channels.length,
  })
}

async function enablePush() {
  if (!pushSupported()) {
    // iPad compris (Safari s'y présente comme un Mac) : les étapes
    // d'installation, et non « non pris en charge ».
    const ios = isIOSLike && !isStandalone()
    toast(t(ios ? 'push_ios_install' : 'push_unsupported'), 'error')
    // L'interrupteur est dans la même feuille que les étapes d'installation.
    if (ios) actions['install-how']()
    return false
  }
  try {
    if (await Notification.requestPermission() !== 'granted') { toast(t('push_denied'), 'error'); return false }
    await sendPush(await subscribePush(), pushChannels())
    pushLost = false
    toast(t('push_on'), 'success')
    return true
  } catch (e) {
    console.warn('[TwitchUnblock] Notifications :', e, e?.cause)
    // Brave coupe d'office le service de push de Google (fb_mxdnsvyd) : le
    // navigateur refuse alors tout abonnement. On dit quel réglage ouvrir.
    const brave = Boolean(navigator.brave && e?.pushService)
    // Assez longtemps pour lire l'adresse et le nom du réglage.
    toast(t(brave ? 'push_failed_brave' : 'push_failed'), 'error', brave ? 15000 : undefined)
    return false
  }
}

// Synchros et désactivation passent l'une après l'autre (file de promesses).
let pushSyncing = Promise.resolve()
// Abonnement perdu et pas repris : la ligne d'état le dit, et le nouvel
// essai attend une heure (sinon un essai par minute, rafraîchissement de
// l'accueil compris, chacun avec une requête au Worker).
let pushLost = false
let pushResubFailed = 0
/** Jeton dont les suivis du compte ont été lus (loadFollowed). Avant, ou
 *  après une lecture ratée, la liste ne part pas : le Worker l'aurait
 *  remplacée par les seuls suivis de l'appareil (« Chaînes notifiées »). */
let followsReadFor = null
const pushListReady = () => !store.token || followsReadFor === store.token

async function disablePush() {
  savePushState({ on: false })
  pushLost = false
  // Après une synchro en cours : elle a pu reprendre un abonnement et
  // réécrire on: true pendant qu'on coupait.
  pushSyncing = pushSyncing.then(disablePushNow, disablePushNow)
  return pushSyncing
}

async function disablePushNow() {
  savePushState({ on: false })
  const sub = await pushSubscription().catch(() => null)
  if (!sub) return
  await api.pushUnsubscribe(sub.toJSON()).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

/** Chaînes suivies ou langue changées, abonnement perdu ou remplacé (ou au
 *  plus tard chaque jour) : renvoyés au Worker. L'abonnement est relu AVANT
 *  le filtre du jour : sinon un abonnement perdu laissait l'interrupteur
 *  allumé sans plus rien recevoir. Les appels passent l'un après l'autre.
 *  Avec un compte, seulement une fois ses suivis lus : le Worker remplace
 *  toute la liste. */
function syncPush() {
  pushSyncing = pushSyncing.then(syncPushNow, syncPushNow)
  return pushSyncing
}

async function syncPushNow() {
  if (!pushOn() || !pushListReady()) return
  const channels = pushChannels()
  const s = pushState()
  let sub = await pushSubscription().catch(() => null)
  // Perdu : on en reprend un, sans redemander la permission (déjà accordée).
  // Safari peut l'exiger d'un geste : l'essai échoue alors sans dégât.
  if (!sub && pushOn() && Date.now() - pushResubFailed > 3600000) {
    sub = await subscribePush().catch(() => null)
    pushResubFailed = sub ? 0 : Date.now()
  }
  // Coupées entre-temps : disablePush passe après nous et désabonne.
  if (!pushOn()) return
  if (!sub) { pushLost = true; refreshPushUi(); return }
  if (pushHash(channels) === s.hash && sub.endpoint === s.ep && Date.now() - (s.at || 0) < 86400000) return
  try {
    await sendPush(sub, channels)
    pushLost = false
    refreshPushUi()
  } catch {}
}

/** Ligne d'état des notifications : actives sur cet appareil, et pour
 *  combien de chaînes (le nombre retenu par le Worker ; un abonnement
 *  d'avant ce nombre retombe sur le calcul local). */
function pushStatusText() {
  if (!pushOn()) return ''
  if (pushLost) return t('push_lost')
  const n = pushState().n ?? pushChannels().length
  // Plus de chaînes suivies que le plafond : on le dit, et lesquelles passent.
  if (pushChannelsAll().length > PUSH_MAX) return t('push_capped', { n })
  return t(n ? 'push_active' : 'push_no_channels', { n })
}

function refreshPushUi() {
  const on = pushOn()
  const test = $('#push-test')
  if (test) test.hidden = !on
  const pick = $('#push-channels')
  if (pick) pick.hidden = !on
  const status = $('#push-status')
  if (status) {
    status.hidden = !on
    status.textContent = pushStatusText()
  }
}

/** « Chaînes notifiées » : une case par chaîne suivie (épinglées, appareil,
 *  compte), cochée par défaut. La liste part au Worker un instant après le
 *  dernier changement (il limite les envois par minute). */
let pushChannelsTimer = 0
function openPushChannels() {
  const info = new Map()
  for (const s of state.followedView?.live ?? []) info.set(String(s.login).toLowerCase(), { name: s.name, avatar: s.avatar })
  for (const c of state.followedView?.offline ?? []) info.set(String(c.login).toLowerCase(), { name: c.name, avatar: c.avatar })
  const all = pushFollowed()
  const nameOf = (l) => info.get(l)?.name || l
  const sorted = all.slice().sort((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' }))
  const muted = pushMuted()
  const row = (l) => {
    const avatar = info.get(l)?.avatar
    return `<label class="setting push-ch" data-name="${esc(`${l} ${nameOf(l)}`.toLowerCase())}">
      <span class="push-ch-who">${avatar ? `<img src="${esc(avatar)}" alt="" loading="lazy">` : ''}<span>${esc(nameOf(l))}</span></span>
      <input type="checkbox" class="switch" data-push-ch="${esc(l)}" ${muted.has(l) ? '' : 'checked'}>
    </label>`
  }
  openSheet(`
    <div class="sheet-head"><button class="icon-btn" type="button" data-push-back>${icon('chevronLeft', 20)}</button>
      <h2>${esc(t('push_channels'))}</h2>
      <button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="sheet-section">
      <p class="muted small">${esc(t('push_channels_sub'))}</p>
      ${all.length ? `
      <div class="push-ch-tools">
        <input class="text-input" type="search" id="push-ch-search" placeholder="${esc(t('search'))}" autocomplete="off">
        <button class="btn ghost sm" type="button" data-push-all="on">${esc(t('push_channels_all_on'))}</button>
        <button class="btn ghost sm" type="button" data-push-all="off">${esc(t('push_channels_all_off'))}</button>
      </div>
      <p class="muted small" id="push-ch-count"></p>
      <div class="push-ch-list" id="push-ch-list">${sorted.map(row).join('')}</div>` : `<p class="muted">${esc(t('push_channels_none'))}</p>`}
    </div>`)
  const count = () => {
    const el = $('#push-ch-count')
    if (el) el.textContent = t('push_channels_count', { n: pushChannelsAll().length, total: all.length })
  }
  const changed = (set) => {
    savePushMuted(set)
    count()
    clearTimeout(pushChannelsTimer)
    pushChannelsTimer = setTimeout(syncPush, 1500)
  }
  count()
  const sheet = $('#sheet')
  sheet.onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-push-back]')) return openSettings('push')
    const allBtn = e.target.closest('[data-push-all]')
    if (!allBtn) return
    const on = allBtn.dataset.pushAll === 'on'
    for (const box of sheet.querySelectorAll('[data-push-ch]')) box.checked = on
    changed(on ? new Set() : new Set(all))
  }
  sheet.onchange = (e) => {
    const l = e.target.dataset?.pushCh
    if (!l) return
    const set = pushMuted()
    if (e.target.checked) set.delete(l)
    else set.add(l)
    changed(set)
  }
  sheet.oninput = (e) => {
    if (e.target.id !== 'push-ch-search') return
    const q = e.target.value.trim().toLowerCase()
    for (const r of sheet.querySelectorAll('.push-ch')) r.hidden = Boolean(q) && !r.dataset.name.includes(q)
  }
}
actions['push-channels'] = () => openPushChannels()

async function togglePush(input) {
  input.disabled = true
  const on = input.checked ? await enablePush() : (await disablePush(), false)
  input.checked = on
  input.disabled = false
  refreshPushUi()
}

async function testPush() {
  const sub = await pushSubscription().catch(() => null)
  if (!sub) return toast(t('push_failed'), 'error')
  try {
    await api.pushTest(sub.toJSON(), lang())
    toast(t('push_test_sent'), 'success')
  } catch {
    toast(t('push_failed'), 'error')
  }
}

// ── Installer l'app (PWA) ──────────────────────────────────────────────────
// Le site s'installe déjà (manifeste + service worker), mais rien ne le
// disait. Réglages → « Installer l'app » donne les étapes selon l'appareil,
// et un bouton quand le navigateur propose son invite (Chrome, Edge : après
// un peu d'usage seulement, d'où les étapes écrites dans tous les cas).
const PWA_INSTALLED = 'tu_pwa_installed'   // hors de tu_prefs : la sauvegarde ne l'emporte pas ailleurs
let installEvt = null
function pwaInstalledFlag() { try { return localStorage.getItem(PWA_INSTALLED) === '1' } catch { return false } }
function setPwaInstalledFlag(on) { try { on ? localStorage.setItem(PWA_INSTALLED, '1') : localStorage.removeItem(PWA_INSTALLED) } catch {} }
// Même condition que l'enregistrement du service worker (boot) : sans lui
// (Docker en HTTP sur le réseau local), ni installation ni notifications.
function shellInstallable() {
  return 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')
}

window.addEventListener('beforeinstallprompt', (e) => {
  // Hors d'Android seulement : là-bas, la mini-barre d'installation de
  // Chrome reste (notre bouton est rangé dans les Réglages).
  if (!/Android/i.test(navigator.userAgent)) e.preventDefault()
  installEvt = e
  // Chrome ne le propose plus une fois l'app installée : désinstallée depuis.
  setPwaInstalledFlag(false)
  refreshInstallUi()
})
window.addEventListener('appinstalled', () => {
  installEvt = null
  setPwaInstalledFlag(true)
  toast(t('install_done'), 'success')
  refreshInstallUi()
})

/** Ce que la carte doit montrer, ou null pour rien. L'onglet d'où l'on a
 *  installé n'est pas en standalone : le drapeau évite d'y remontrer les étapes. */
function installKind() {
  if (isStandalone()) return 'installed'
  if (!shellInstallable()) return null
  if (installEvt) return 'prompt'
  if (pwaInstalledFlag()) return 'already'
  // iPad : étapes de l'iPhone (Partager → Sur l'écran d'accueil), pas celles
  // de Safari sur Mac (« Ajouter au Dock »).
  if (isIOSLike) return 'ios'
  const ua = navigator.userAgent
  // Chrome, Firefox, Samsung Internet… : chacun depuis son menu, d'où des étapes neutres.
  if (/Android/i.test(ua)) return 'android'
  if (/Firefox\//.test(ua)) return 'firefox'
  if (/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg\/|OPR\//.test(ua)) return 'safari'
  return 'desktop'
}

const INSTALL_STEPS = {
  ios: ['install_ios_1', 'install_ios_2', 'install_ios_3', 'install_ios_4'],
  android: ['install_android_1', 'install_android_2'],
  desktop: ['install_desktop'],
  safari: ['install_safari_mac'],
  firefox: ['install_firefox'],
}

function installStepsHtml(keys) {
  return keys.length > 1
    ? `<ol class="install-steps">${keys.map((k) => `<li>${esc(t(k))}</li>`).join('')}</ol>`
    : `<p class="muted small">${esc(t(keys[0]))}</p>`
}

function installCardHtml() {
  const kind = installKind()
  if (!kind || kind === 'installed') return ''
  let body
  if (kind === 'prompt') {
    // Les étapes restent en dessous : si l'invite échoue, on sait quoi faire.
    body = `<button class="btn primary sm" type="button" data-action="install-app">${icon('download', 15)}<span>${esc(t('install_btn'))}</span></button>
      ${installStepsHtml(/Android/i.test(navigator.userAgent) ? INSTALL_STEPS.android : INSTALL_STEPS.desktop)}`
  } else if (kind === 'already') {
    body = `<p class="muted small">${esc(t('install_already'))}</p>`
  } else {
    body = installStepsHtml(INSTALL_STEPS[kind])
  }
  return `<div class="sheet-section" id="install-card">
      <div class="install-card">
        <div class="install-card-head">
          <span class="install-card-ic">${icon('download', 18)}</span>
          <span class="install-card-text"><b>${esc(t('install_title'))}</b><small>${esc(t('install_sub'))}</small></span>
        </div>
        ${body}
      </div>
    </div>`
}

function refreshInstallUi() {
  const el = $('#install-card')
  if (!el) return
  const html = installCardHtml()
  if (html) el.outerHTML = html
  else el.remove()
}

actions['install-app'] = () => {
  const e = installEvt
  if (!e) return
  installEvt = null
  // Appelé tout de suite dans le clic : le navigateur exige ce geste.
  let shown
  try { shown = e.prompt() } catch { refreshInstallUi(); return }
  Promise.resolve(shown).then(() => e.userChoice).catch(() => {}).finally(refreshInstallUi)
}
actions['install-how'] = () => $('#install-card')?.scrollIntoView({ block: 'center', behavior: 'smooth' })

// ── Mettre à jour l'app iPhone (?update=ios) ───────────────────────────────
// Ouverte par « Mettre à jour » dans l'app quand elle ne trouve ni Feather,
// ni SideStore, ni AltStore, et par l'annonce visant les versions pas à jour
// (/stats) : quoi faire selon l'outil qui a installé l'app.
const APP_SOURCE_URL = 'https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/master/apps.json'
const APP_IPA_URL = 'https://github.com/TwitchUnblock/TwitchUnblock/releases/latest/download/TwitchUnblock.ipa'

function openAppUpdate() {
  const step = (tools, text, buttons) => `
    <div class="update-step">
      <b>${esc(tools)}</b>
      <p class="muted small">${esc(text)}</p>
      <div class="update-actions">${buttons}</div>
    </div>`
  const sourceBtn = `<a class="btn primary sm" href="https://altdirect.app/?url=${encodeURIComponent(APP_SOURCE_URL)}" target="_blank" rel="noopener">${icon('plus', 15)}<span>${esc(t('upd_add_source'))}</span></a>`
  const copyBtn = `<button class="btn sm" type="button" data-action="copy-app-source">${icon('copy', 15)}<span>${esc(t('upd_copy_source'))}</span></button>`
  const ipaBtn = `<a class="btn sm" href="${APP_IPA_URL}" rel="noopener">${icon('download', 15)}<span>${esc(t('upd_ipa'))}</span></a>`
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('upd_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('upd_sub'))}</p>
    <div class="sheet-section">
      ${step('AltStore, SideStore, Feather, LiveContainer, StikStore, TrollApps', t('upd_altstore'), sourceBtn)}
      ${step('ESign, GBox, Scarlet, KSign', t('upd_esign'), copyBtn + ipaBtn)}
      ${step('TrollStore, Sideloadly', t('upd_ipa_tools'), ipaBtn)}
      <p class="muted small">${esc(t('upd_source_label'))}<code class="update-source">${esc(APP_SOURCE_URL)}</code></p>
    </div>`)
}
actions['copy-app-source'] = () => {
  if (!navigator.clipboard?.writeText) return toast(APP_SOURCE_URL)
  navigator.clipboard.writeText(APP_SOURCE_URL).then(() => toast(t('copied'), 'success'), () => toast(APP_SOURCE_URL))
}

// ── Notifications de live (?install=notifications) ─────────────────────────
// Ouverte par l'app iPhone (Réglages → Fonctionnalités en test), qui a laissé
// ntfy pour les notifications du site : l'ajouter à l'écran d'accueil, puis
// les activer depuis l'icône. La web app elle-même, et un navigateur qui
// notifie sans installation (ordinateur, Android), vont droit à l'interrupteur.
function openNotifInstall() {
  if (isStandalone() || (!isIOSLike && pushSupported())) { openPushSettings(); return }
  const body = !isIOSLike ? `<p class="muted small">${esc(t('push_unsupported'))}</p>`
    : installKind() === 'already' ? `<p class="muted small">${esc(t('install_already'))}</p>`
    : installStepsHtml(INSTALL_STEPS.ios)
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('notif_install_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('notif_install_sub'))}</p>
    <div class="sheet-section">${body}</div>`)
}

/** Réglages ouverts sur les notifications de live. */
function openPushSettings() {
  openSettings('push')
  requestAnimationFrame(() => $('#set-push')?.closest('.sheet-section')?.scrollIntoView({ block: 'start' }))
}

/** Grille de cartes ou liste façon Twitch, au choix (bouton + réglage). */
function applyLayout() {
  const list = Boolean(store.prefs.homeList)
  for (const id of ['#followed-grid', '#recs-grid', '#top-grid', '#cat-streams']) $(id)?.classList.toggle('as-list', list)
  const b = $('#layout-toggle')
  if (b) {
    b.innerHTML = icon(list ? 'grid' : 'list', 18)
    b.title = t(list ? 'layout_grid' : 'layout_list')
    b.setAttribute('aria-label', b.title)
  }
}

// ── Boutons masquables de la barre du haut ──────────────────────────────
// Demande d'un utilisateur : Discord, Ko-fi et « Bug ou idée » se masquent
// un par un (Réglages → Apparence → En-tête), tous affichés par défaut. Ils
// restent dans Réglages → À propos (et la carte de signalement en tête des
// Réglages). Propre à cet appareil (hiddenHeader), comme dans l'app iPhone.
// Le script en ligne d'index.html pose les mêmes classes avant le premier
// affichage : pas d'éclair des boutons au chargement.
const HEADER_BUTTONS = ['discord', 'kofi', 'feedback']
const headerHidden = (k) => Array.isArray(store.prefs.hiddenHeader) && store.prefs.hiddenHeader.includes(k)
function applyHeaderButtons() {
  for (const k of HEADER_BUTTONS) document.documentElement.classList.toggle(`hd-no-${k}`, headerHidden(k))
  // La barre a changé de contenu : le texte retiré par manque de place peut
  // revenir (ou partir).
  fitTopbar()
}

// ── Barre du haut qui tient sur sa largeur ───────────────────────────────
// Discord, Ko-fi, « Bug ou idée », Réglages, le compte, les onglets et,
// colonne des suivies fermée, le bouton pour la rouvrir : selon la langue et
// le compte (« Se connecter avec Twitch » est long), elle débordait à
// certaines largeurs. Tant qu'elle déborde, du texte part par étapes (CSS) :
// celui de « Bug ou idée », puis celui des onglets, puis celui de « Se
// connecter ». Relancé quand sa largeur change (ResizeObserver : sa taille ne
// dépend pas de son contenu, pas de boucle) et quand son contenu change
// (compte, langue, colonne).
function fitTopbar() {
  const tb = $('.topbar')
  const acts = tb?.querySelector('.topbar-actions')
  if (!acts) return
  const steps = ['tb-tight', 'tb-tighter', 'tb-tightest']
  const root = document.documentElement
  root.classList.remove(...steps)
  const over = () => acts.getBoundingClientRect().right >
    tb.getBoundingClientRect().right - (parseFloat(getComputedStyle(tb).paddingRight) || 0) + 0.5
  for (const step of steps) {
    if (!over()) break
    root.classList.add(step)
  }
}

function setupTopbarFit() {
  const tb = $('.topbar')
  if (!tb) return
  if ('ResizeObserver' in window) new ResizeObserver(() => fitTopbar()).observe(tb)
  else addEventListener('resize', debounce(fitTopbar, 100))
  // Police chargée après coup : les textes changent de largeur.
  document.fonts?.ready?.then(fitTopbar)
  fitTopbar()
}

// ── Colonne des chaînes suivies (grand écran) ─────────────────────────────
// Demandé sur la to-do (carte du 04/12) : les chaînes suivies en direct dans
// une colonne à gauche, comme sur Twitch — avatar, nom, catégorie et
// spectateurs —, sur l'accueil et pendant un live. Écran de 1200 px ou plus
// (CSS) ; fermée d'un bouton, rouverte depuis la barre du haut ou celle du
// lecteur (followRail, sur cet appareil). Même liste et même ordre que les
// suivies de l'accueil (followedLiveSorted), relue chaque minute tant
// qu'elle est affichée, même hors de l'accueil (startLiveTicker). Réduite
// aux photos de profil (followRailMini, fb_mxqh0wkd) : le nom, le titre, la
// catégorie et les spectateurs s'affichent à côté de la photo, au survol ou
// au clavier (showRailTip).
const railWide = matchMedia('(min-width: 1200px)')
const railOn = () => store.prefs.followRail !== false
/** Mode théâtre : le lecteur recouvre la colonne ; le bouton du haut à
 *  gauche l'ouvre par-dessus la vidéo, le temps de choisir une chaîne
 *  (html.rail-peek ; carte de la to-do du 20/12). Un clic à côté, Échap,
 *  une chaîne choisie ou la fin du mode théâtre la referment. */
let railPeek = false
/** Colonne à l'écran en ce moment : grand écran, pas fermée, ou ouverte
 *  par-dessus le mode théâtre. */
const railShown = () => (railOn() && railWide.matches) || railPeek
/** Mode théâtre à l'écran (lecteur ouvert en grand, écran large, pas la TV). */
const theatreShown = () => Boolean(store.prefs.theatre) && !$('#watch').hidden && !$('#watch').classList.contains('minimized')
  && !document.documentElement.classList.contains('tv') && matchMedia('(min-width: 901px)').matches

function setRailPeek(open) {
  railPeek = Boolean(open)
  document.documentElement.classList.toggle('rail-peek', railPeek)
  $('#watch .rail-open')?.setAttribute('aria-expanded', String(railPeek))
  if (!railPeek) { $('#rail-tip').hidden = true; return }
  paintRail()
  // Liste vieille d'une minute (colonne fermée, hors de l'accueil) : relue.
  if (Date.now() - state.loaded.followed > 60_000) loadFollowed({ silent: true })
}

function bindRailPeek() {
  // Clic hors de la colonne (le lecteur, la barre…) : elle se referme ;
  // son propre bouton fait l'aller-retour (action rail-open).
  document.addEventListener('pointerdown', (e) => {
    if (railPeek && !e.target.closest?.('#follow-rail, #rail-tip, .rail-open')) setRailPeek(false)
  }, true)
  // Échap la referme d'abord, sans rien faire d'autre.
  document.addEventListener('keydown', (e) => {
    if (railPeek && e.key === 'Escape') { e.stopPropagation(); setRailPeek(false) }
  }, true)
  // Une chaîne choisie (pas l'épingle) : elle s'ouvre, la colonne s'efface.
  $('#follow-rail-list').addEventListener('click', (e) => {
    if (railPeek && e.target.closest('.rail-row') && !e.target.closest('.rpin')) setRailPeek(false)
  })
}

function applyRail() {
  const root = document.documentElement
  root.classList.toggle('rail-on', railOn())
  root.classList.toggle('rail-off', !railOn())
  root.classList.toggle('rail-mini', Boolean(store.prefs.followRailMini))
  paintRail()
  // Colonne fermée : le bouton pour la rouvrir prend place dans la barre du haut.
  fitTopbar()
}

function setRail(on) {
  store.prefs.followRail = on
  store.savePrefs()
  applyRail()
  // Rouverte hors de l'accueil : sa liste a pu vieillir.
  if (on && railShown() && Date.now() - state.loaded.followed > 60_000) loadFollowed({ silent: true })
}

/** Colonne réduite aux photos de profil, ou entière. */
function setRailMini(mini) {
  store.prefs.followRailMini = mini
  store.savePrefs()
  applyRail()
  // Le bouton cliqué a disparu : le focus passe à celui qui fait l'inverse.
  $(mini ? '.rail-grow' : '.rail-shrink')?.focus({ preventScroll: true })
}

/** Colonne réduite : le live de la photo survolée, dans une bulle à sa
 *  droite (hors de la liste, qui défile et la couperait). */
function showRailTip(row) {
  const tip = $('#rail-tip')
  if (!store.prefs.followRailMini || !row) { tip.hidden = true; return }
  const s = railStreams.get(row.dataset.live)
  if (!s) { tip.hidden = true; return }
  tip.innerHTML = `<span class="rail-tip-name">${esc(s.name)}<span class="rail-viewers">${esc(formatViewers(s.viewers))}</span></span>
    ${s.title ? `<span class="rail-tip-title">${esc(s.title)}</span>` : ''}${s.game ? `<span class="rail-game">${esc(s.game)}</span>` : ''}`
  tip.hidden = false
  const r = row.getBoundingClientRect()
  tip.style.left = `${Math.round(r.right + 10)}px`
  tip.style.top = `${Math.round(Math.max(8, Math.min(r.top + r.height / 2 - tip.offsetHeight / 2, innerHeight - tip.offsetHeight - 8)))}px`
}

function bindRailTip() {
  const list = $('#follow-rail-list')
  const at = (e) => e.target.closest?.('.rail-row')
  const hide = () => { $('#rail-tip').hidden = true }
  list.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') showRailTip(at(e)) })
  list.addEventListener('pointerleave', hide)
  list.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) showRailTip(at(e)) })
  list.addEventListener('focusout', hide)
  list.addEventListener('scroll', hide, { passive: true })
  list.addEventListener('click', hide)
  // Écran élargi au-delà de 1200 px : la colonne apparaît, ses
  // recommandations sont demandées à ce moment-là.
  railWide.addEventListener?.('change', () => paintRail())
}

// ── Recommandations (recs.js) ─────────────────────────────────────────────
// « Chaînes live pour toi » sous les chaînes suivies (colonne, et onglet
// Suivies de l'accueil) et « Les spectateurs de X regardent aussi » dans la
// colonne, pendant un direct ou sur la page d'une chaîne, comme sur
// twitch.tv. Avec l'extension TwitchUnblock Connect 0.7.3 et une session
// twitch.tv, la liste du compte ; sinon celle de Twitch sans compte, dans la
// langue du site. Demandées seulement quand elles sont à l'écran ; vides ou
// en échec, rien ne s'affiche. Réglages → Général → Recommandations (sur
// cet appareil, allumé d'office).
const recsOn = () => store.prefs.showRecommendations !== false
const recs = createRecs({
  storage: (() => { try { return localStorage } catch { return null } })(),
  connect,
  lang,
  onUpdate: () => { paintRail(); paintHomeRecs() },
})
/** Chaîne des « regardent aussi » : le direct ouvert en grand, sinon la page
 *  de chaîne affichée ; null ailleurs (accueil, VOD, clip, lecteur réduit). */
function similarContext() {
  const watch = $('#watch')
  if (watch && !watch.hidden && !watch.classList.contains('minimized')) {
    const w = state.watch
    return w?.kind === 'live' && w.login ? { login: String(w.login).toLowerCase(), name: w.info?.displayName || w.login } : null
  }
  const c = state.channel
  return state.tab === 'channel' && c?.login ? { login: c.login.toLowerCase(), name: c.info?.displayName || c.login } : null
}
/** Suivis connus (ou rien à suivre) : « pour toi » peut les écarter. Avec un
 *  compte, pas avant la première lecture de ses suivis. */
const followsKnown = () => Boolean(state.followedView) || (!session.token && !store.token && !localFollows().length)
/** Chaînes suivies (compte, appareil), épinglées ou en direct dans les suivies. */
function followedLogins() {
  const set = new Set([...(state.accountFollows ?? []), ...localFollows(), ...pinnedLogins()].map((x) => String(x).toLowerCase()))
  for (const s of state.followedView?.live ?? []) set.add(String(s.login).toLowerCase())
  return set
}
/** « Pour toi » sans les chaînes suivies, ni celles de `skip`, ni les masquées. */
function forYouList(skip = new Set()) {
  if (!followsKnown()) return []
  const follows = followedLogins()
  return (recs.forYou() ?? []).filter((s) => !follows.has(s.login) && !skip.has(s.login) && showsStream(s))
}
const homeRecsShown = () => recsOn() && state.tab === 'discover' && !$('#followed-block').hidden

/** Onglet Suivies de l'accueil : « Chaînes live pour toi » sous la grille. */
let homeRecsHtml = ''
function paintHomeRecs() {
  const box = $('#recs-home')
  if (!box) return
  const list = homeRecsShown() ? forYouList() : []
  box.hidden = !list.length
  const html = list.map((s) => streamCard(s, { hideable: true })).join('')
  // Rien de changé : les cartes (et leurs images) restent en place.
  if (html !== homeRecsHtml) { homeRecsHtml = html; $('#recs-grid').innerHTML = html }
}

/** Chaque minute (startLiveTicker) : les listes affichées qui ont vieilli
 *  sont relues (recs.js garde 5 min et 10 min), puis repeintes. */
let recsTickAt = 0
function recsTick(now) {
  if (now - recsTickAt < 60_000 || !recsOn()) return
  recsTickAt = now
  const rail = railShown()
  const ctx = rail ? similarContext() : null
  if (ctx) recs.similar(ctx.login)
  if ((rail || homeRecsShown()) && followsKnown()) recs.forYou()
}

/** Une ligne de la colonne. `pin` : chaîne suivie, épinglable. */
function railRow(s, { current, mini, pin }) {
  return `
    <a class="rail-row${s.login.toLowerCase() === current ? ' on' : ''}" href="/${esc(s.login)}" data-live="${esc(s.login)}" ${mini ? `aria-label="${esc([s.name, s.title, s.game, formatViewers(s.viewers)].filter(Boolean).join(', '))}"` : `title="${esc(s.title || s.name)}"`}>
      <span class="rail-ava">${s.avatar ? `<img class="avatar" src="${esc(s.avatar)}" alt="" loading="lazy">` : `<span class="avatar placeholder">${esc((s.name || '?')[0])}</span>`}${pin && isPinned(s.login) ? `<span class="rail-pinned" aria-hidden="true">${icon('pin', 10)}</span>` : ''}</span>
      <span class="rail-text"><span class="rail-name">${esc(s.name)}</span>${s.game ? `<span class="rail-game">${esc(s.game)}</span>` : ''}</span>
      <span class="rail-viewers">${esc(formatViewers(s.viewers))}</span>
      ${pin ? pinButton(s.login, 'rpin') : ''}
    </a>`
}

/** Sections de recommandations de la colonne, sous les suivies : « regardent
 *  aussi » (sans la chaîne elle-même), puis « pour toi » (sans les suivies,
 *  ni la chaîne de la page, ni ce qui est déjà au-dessus). Colonne cachée :
 *  rien n'est demandé. */
function railRecsHtml(o) {
  if (!recsOn() || !railShown()) return ''
  const shown = new Set([...railStreams.keys()].map((l) => l.toLowerCase()))
  const section = (title, list) => {
    for (const s of list) { shown.add(s.login); if (!railStreams.has(s.login)) railStreams.set(s.login, s) }
    return `<h3 class="rail-sec">${esc(title)}</h3>${list.map((s) => railRow(s, { ...o, pin: false })).join('')}`
  }
  let html = ''
  const ctx = similarContext()
  // La chaîne de la page ou du direct ne se recommande pas à côté d'elle-même.
  if (ctx) shown.add(ctx.login)
  const similar = ctx ? (recs.similar(ctx.login) ?? []).filter((s) => s.login !== ctx.login && showsStream(s)) : []
  if (similar.length) html += section(t('recs_similar', { c: ctx.name }), similar)
  const mine = forYouList(shown)
  if (mine.length) html += section(t('recs_for_you'), mine)
  return html
}

/** Directs peints dans la colonne (suivies et recommandations), pour la
 *  bulle de la colonne réduite (showRailTip). */
let railStreams = new Map()

/** Lignes de la colonne : chaîne regardée en surbrillance, titre du live
 *  au survol. Sans liste : rien de suivi (sans compte), ou chargement.
 *  Épingle (demandée dans les retours) : au survol, à la place des
 *  spectateurs ; une chaîne épinglée garde un repère sur son avatar.
 *  Dessous, les recommandations (railRecsHtml). */
function paintRail() {
  const box = $('#follow-rail-list')
  if (!box) return
  if (!railOn() && !railPeek) { $('#rail-tip').hidden = true; return }
  const mini = Boolean(store.prefs.followRailMini)
  const hovered = mini && !$('#rail-tip').hidden ? box.querySelector('.rail-row:hover')?.dataset.live : null
  const v = state.followedView
  const current = state.watch?.kind === 'live' ? String(state.watch.login || '').toLowerCase() : ''
  railStreams = new Map()
  let html
  if (!v) {
    const none = !session.token && !store.token && !localFollows().length
    html = `<p class="rail-empty">${esc(t(none ? 'offline_none' : 'loading'))}</p>`
  } else {
    const live = followedLiveSorted(v)
    for (const s of live) railStreams.set(s.login, s)
    html = live.length ? live.map((s) => railRow(s, { current, mini, pin: true })).join('')
      : `<p class="rail-empty">${esc(t('no_live_followed'))}</p>`
  }
  box.innerHTML = html + railRecsHtml({ current, mini })
  // Liste relue (chaque minute) sous la souris : la bulle suit sa chaîne, ou
  // se ferme avec elle.
  if (mini) showRailTip(hovered ? [...box.querySelectorAll('.rail-row')].find((r) => r.dataset.live === hovered) : null)
}

async function loadFollowed({ silent = false } = {}) {
  const grid = $('#followed-grid')
  const head = $('#followed-block')
  state.loaded.followed = Date.now()
  const local = localFollows()
  if (!session.token) {
    // Jeton rangé pas encore validé (ouverture de la page, ou connexion
    // faite dans un autre onglet) : ni vue « déconnecté », ni liste des
    // notifications sans les suivis du compte — le Worker la remplacerait.
    // adoptToken relance l'accueil une fois le jeton validé ou refusé.
    if (store.token) return
    head.classList.add('logged-out')
    const loginCard = (compact) => `
      <div class="login-card${compact ? ' compact' : ''}">
        ${compact ? '' : `<div class="login-card-icon">${icon('heart', 26)}</div>`}
        <p>${esc(t(compact ? 'login_optional' : 'login_prompt_local'))}</p>
        <button class="btn primary${compact ? ' sm' : ''}" type="button" data-action="login">${icon('twitch', 18)}<span>${esc(t('login'))}</span></button>
      </div>`
    if (!local.length) { state.followedView = null; paintRail(); paintHomeRecs(); grid.innerHTML = noAccountMode() ? emptyState(t('offline_none'), 'heart') : loginCard(false); renderOffline([]); return }
    // Sans compte : les chaînes suivies sur cet appareil, par la requête publique.
    if (!silent) { grid.innerHTML = skeleton(Math.min(4, local.length)); offlinePending() }
    try {
      const channels = await api.getChannelsByLogins(local)
      if (session.token || store.token) return
      state.followedView = {
        live: channels.filter((c) => c.stream).map((c) => c.stream),
        offline: channels.filter((c) => !c.stream),
        after: noAccountMode() ? '' : loginCard(true),
      }
      paintFollowed()
      syncPush()
    } catch {
      if (!silent) { grid.innerHTML = emptyState(t('err_loading'), 'refresh'); offlineFailed() }
    }
    return
  }
  head.classList.remove('logged-out')
  if (!session.userId) {
    // Jeton que Twitch n'a pas pu vérifier, sans compte déjà validé avec lui
    // sur cet appareil : l'accueil restait vide sans rien dire.
    if (session.unverified) {
      grid.innerHTML = retryState(t('session_unverified'), 'data-action="revalidate"')
      offlineFailed()
    }
    return
  }
  if (!silent) { grid.innerHTML = skeleton(4); offlinePending() }
  const token = session.token
  try {
    // Lives du compte (Helix), plus toutes les chaînes suivies (compte +
    // appareil) pour les lives de l'appareil et la liste hors ligne.
    const [streams, logins] = await Promise.all([
      api.getFollowedStreams(session.userId),
      api.getFollowedLogins(session.userId).catch(() => null),
    ])
    if (session.token !== token) return   // déconnecté entre-temps : logout() a vidé la liste
    const before = (state.accountFollows ?? []).join(',')
    state.accountFollows = logins ?? []
    // Notifications : la liste attend des suivis lus (voir pushListReady).
    followsReadFor = logins ? token : null
    // Une chaîne suivie sur Twitch n'est jamais masquée du top, ni masquable
    // (pas d'œil barré) : le top, souvent peint avant cette liste, est repeint
    // dès qu'elle change, qu'il y ait des masqués ou non.
    if (state.accountFollows.join(',') !== before) paintTop()
    const all = [...new Set([...(logins ?? []), ...local])]
    const channels = await api.getChannelsByLogins(all).catch(() => null)
    if (session.token !== token) return   // déconnecté entre-temps
    followedRetried = false
    const known = new Set(streams.map((s) => s.login.toLowerCase()))
    const extra = (channels ?? []).filter((c) => c.stream && !known.has(c.login.toLowerCase())).map((c) => c.stream)
    // Mêlés et triés par audience, comme sur Twitch (pas relégués en bas).
    const offline = channels ? channels.filter((c) => !c.stream) : null
    state.followedView = { live: [...streams, ...extra], offline }
    paintFollowed()
    if (!offline && !silent) offlineFailed()
    // Notifications de live : la liste complète, seulement si elle a pu être lue.
    if (logins) syncPush()
  } catch (err) {
    if (session.token !== token) return
    // Une seule nouvelle tentative par jeton : un jeton valide mais refusé
    // par Helix (autre application, droit manquant) relançait la boucle sans
    // fin. Seul le jeton est revalidé : relancer toute la connexion (synchro,
    // reconnexion du chat) ne servait à rien.
    if (err.status === 401 && !followedRetried) {
      followedRetried = true
      const v = await api.validateToken(token)
      if (session.token !== token) return
      if (!v) return dropToken()
      if (!v.offline) {
        session.unverified = false
        Object.assign(session, { userId: v.userId, login: v.login, scopes: v.scopes })
        rememberAccount(token, v)
      }
      return loadFollowed({ silent })
    }
    // En rafraîchissement silencieux, une panne passagère garde l'existant.
    if (!silent) { grid.innerHTML = emptyState(t('err_loading'), 'refresh'); offlineFailed() }
  }
}

/** Onglet « Hors ligne » pendant le chargement, ou s'il a échoué : une
 *  liste déjà affichée reste en place. */
function offlinePending() {
  const box = $('#followed-offline')
  if (box && !box.querySelector('.offline-list')) box.innerHTML = `<p class="muted small">${esc(t('loading'))}</p>`
}
function offlineFailed() {
  const box = $('#followed-offline')
  if (box && !box.querySelector('.offline-list')) box.innerHTML = emptyState(t('err_loading'), 'refresh')
}

/** Aucune chaîne suivie en live : et, s'il y en a hors ligne, un pas vers
 *  leur onglet. */
function noLiveFollowed(offlineCount) {
  return `<div class="empty">${icon('heart', 28)}<p>${esc(t('no_live_followed'))}</p>${offlineCount
    ? `<button class="btn ghost sm" type="button" data-action="home-offline">${icon('clock', 16)}<span>${esc(t('see_offline', { n: offlineCount }))}</span></button>`
    : ''}</div>`
}

/** Onglet « Hors ligne » : les chaînes suivies hors ligne, pour ouvrir leur
 *  page (VODs, clips, diffusions supprimées) sans chercher. */
// ── Streamers épinglés ─────────────────────────────────────────────────
// En tête des suivies, en live comme hors ligne, dans l'ordre où on les a
// épinglés. Sur cet appareil (préférences).
const pinnedLogins = () => store.prefs.pinned ?? []
const isPinned = (login) => pinnedLogins().includes(String(login).toLowerCase())

/** Ordre imposé par l'épinglage ; null si aucun des deux n'est épinglé. */
function pinOrder(a, b) {
  const pins = pinnedLogins()
  const pa = pins.indexOf(String(a).toLowerCase())
  const pb = pins.indexOf(String(b).toLowerCase())
  if (pa < 0 && pb < 0) return null
  if (pa < 0) return 1
  if (pb < 0) return -1
  return pa - pb
}

function togglePin(login) {
  const l = String(login).toLowerCase()
  const pins = pinnedLogins()
  store.prefs.pinned = pins.includes(l) ? pins.filter((x) => x !== l) : [...pins, l]
  store.savePrefs()
  paintFollowed()
}

/** Suivies (lives et hors ligne) depuis les listes gardées par loadFollowed :
 *  épinglées d'abord, puis par audience. Les directs épinglés sont triés
 *  entre eux par spectateurs aussi (réglage « Épinglées triées par
 *  spectateurs », sur cet appareil) ; coupé, dans l'ordre d'épinglage. */
/** Ordre des chaînes suivies (Réglages → Général, carte de minicolt21) :
 *  par spectateurs, ou les plus regardées sur cet appareil d'abord. */
const FOLLOW_SORTS = ['viewers', 'watched']
/** Scores de temps regardé (store.watchScores) quand le tri « Les plus
 *  regardées » est choisi ; sinon null. */
const watchedScores = () => (store.prefs.followSort === 'watched' ? store.watchScores() : null)
const watchedOrder = (scores, a, b) => (scores ? (scores[String(b).toLowerCase()] ?? 0) - (scores[String(a).toLowerCase()] ?? 0) : 0)

// Temps regardé : chaque minute de lecture d'un direct ou d'une VOD compte
// pour sa chaîne, lecteur réduit compris (pas les clips ni le multi-live).
// Compté même quand le tri par spectateurs est choisi : passé à « Les plus
// regardées », l'ordre a déjà un sens.
setInterval(() => {
  const w = state.watch
  if (!w?.login || (w.kind !== 'live' && w.kind !== 'vod') || $('#watch').hidden) return
  if (!player?.video || player.video.paused) return
  store.addWatchTime(w.login, 60)
}, 60_000)

/** Lives des chaînes suivies dans l'ordre de l'accueil : épinglées d'abord,
 *  puis par spectateurs ou les plus regardées (colonne des suivies comprise). */
function followedLiveSorted(v) {
  const byViewers = store.prefs.pinnedByViewers !== false
  const scores = watchedScores()
  return v.live.slice().sort((a, b) => {
    const pin = pinOrder(a.login, b.login)
    if (pin === null) return watchedOrder(scores, a.login, b.login) || b.viewers - a.viewers
    // Deux épinglées : à égalité de spectateurs, l'ordre d'épinglage.
    if (byViewers && isPinned(a.login) && isPinned(b.login)) return (b.viewers - a.viewers) || pin
    return pin
  })
}

function paintFollowed() {
  const v = state.followedView
  const grid = $('#followed-grid')
  paintRail()
  if (!v || !grid) return
  const live = followedLiveSorted(v)
  grid.innerHTML = (live.length ? live.map((s) => streamCard(s, { pinnable: true })).join('') : noLiveFollowed(v.offline?.length ?? 0)) + (v.after ?? '')
  paintHomeRecs()
  if (v.offline) renderOffline(v.offline, live.length > 0)
}

function renderOffline(list, anyLive = false) {
  const box = $('#followed-offline')
  if (!box) return
  // Épinglées, puis les plus regardées si ce tri est choisi, puis par nom.
  const scores = watchedScores()
  list = list.slice().sort((a, b) => pinOrder(a.login, b.login) ?? (watchedOrder(scores, a.login, b.login) || a.name.localeCompare(b.name, lang())))
  $('#offline-count').textContent = list.length ? String(list.length) : ''
  box.innerHTML = list.length ? `
    <div class="offline-list">${list.map((c) => `
      <a class="offline-row" href="/${esc(c.login)}" data-channel="${esc(c.login)}">
        ${c.avatar ? `<img class="avatar sm" src="${esc(c.avatar)}" alt="" loading="lazy">` : `<span class="avatar sm placeholder">${esc((c.name || '?')[0])}</span>`}
        <span class="offline-text"><span>${esc(c.name)}</span>${c.lastEnd ? `<small class="muted">${esc(offlineFor(null, 0, c.lastEnd))} · ${esc(offlineDate(null, 0, c.lastEnd))}</small>` : ''}</span>
        ${pinButton(c.login, 'opin')}
      </a>`).join('')}</div>`
    : emptyState(t(anyLive ? 'offline_all_live' : 'offline_none'), anyLive ? 'radio' : 'heart')
}

// ── Chaînes et catégories masquées ─────────────────────────────────────
// Elles sortent des listes de découverte : le top, la grille « Toutes »
// des catégories et les lives d'une catégorie. Ce qu'on suit (compte ou
// appareil), ce qu'on épingle et les catégories suivies ne sont jamais
// masqués ; la recherche, la page d'une chaîne et une catégorie ouverte
// directement montrent tout. Sur cet appareil (préférences) ; l'export les
// emporte, au même format que l'app iOS (clé racine `hidden`).
const HIDDEN_MAX_CHANNELS = 500
const HIDDEN_MAX_CATS = 200
const hiddenChannels = () => (Array.isArray(store.prefs.hiddenChannels) ? store.prefs.hiddenChannels : [])
const hiddenCats = () => (Array.isArray(store.prefs.hiddenCategories) ? store.prefs.hiddenCategories : [])
const isChannelHidden = (login) => hiddenChannels().some((x) => x.login === String(login).toLowerCase())
const isCatHidden = (id) => Boolean(id) && hiddenCats().some((x) => x.id === String(id))
/** Suivie (compte ou appareil) ou épinglée : jamais masquée. */
const followedOrPinned = (login) => isLocallyFollowed(login) || isPinned(login) || (state.accountFollows ?? []).includes(String(login).toLowerCase())
// Tags masqués (Réglages → Masqués, ou l'œil barré d'une carte ; demande
// fb_mwpac0z4, « vtuber ») : un live qui en porte un sort des mêmes listes.
// Twitch compare ses tags sans la casse : gardés en minuscules.
const HIDDEN_MAX_TAGS = 100
/** Tag nettoyé : minuscules, sans « # » ; lettres et chiffres seulement
 *  (25 au plus, comme chez Twitch), sinon null. */
const cleanTag = (x) => {
  if (typeof x !== 'string') return null
  const v = x.trim().replace(/^#+/, '').toLowerCase()
  return /^[\p{L}\p{N}]{1,25}$/u.test(v) ? v : null
}
const cleanTags = (list) => [...new Set(list.map(cleanTag).filter(Boolean))].slice(0, HIDDEN_MAX_TAGS)
const hiddenTags = () => (Array.isArray(store.prefs.hiddenTags) ? store.prefs.hiddenTags : [])
/** Le live porte-t-il un tag masqué ? */
const hasHiddenTag = (s) => {
  const hid = hiddenTags()
  return hid.length > 0 && (s?.tags ?? []).some((x) => hid.includes(String(x).toLowerCase()))
}
/** Lives d'une catégorie ouverte : la chaîne et ses tags comptent (la
 *  catégorie elle-même, masquée ou non, reste consultable). */
const showsCatStream = (s) => followedOrPinned(s.login) || (!isChannelHidden(s.login) && !hasHiddenTag(s))
/** Top : ni la chaîne, ni un tag, ni la catégorie masqués — une catégorie
 *  suivie l'emporte sur son masquage, comme dans la grille. */
const showsStream = (s) => followedOrPinned(s.login) || (!isChannelHidden(s.login) && !hasHiddenTag(s) && (catFollowedAnywhere(s.gameId) || !isCatHidden(s.gameId)))
const showsCat = (c) => catFollowedAnywhere(c.id) || !isCatHidden(c.id)

const cleanHiddenChannel = (x) => {
  const login = typeof x?.login === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(x.login) ? x.login.toLowerCase() : null
  if (!login || typeof x.at !== 'number' || !Number.isFinite(x.at) || x.at < 0) return null
  return { login, name: typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 100) : login, at: Math.round(x.at) }
}
const cleanHiddenCat = (x) => {
  const id = (typeof x?.id === 'string' || typeof x?.id === 'number') && /^\d+$/.test(String(x.id)) ? String(x.id) : null
  if (!id || typeof x.at !== 'number' || !Number.isFinite(x.at) || x.at < 0) return null
  return {
    id,
    name: typeof x.name === 'string' && x.name.trim() ? x.name.trim().slice(0, 100) : id,
    box: typeof x.box === 'string' && x.box.startsWith('https://') ? x.box : '',
    at: Math.round(x.at),
  }
}

/** Réunit deux listes de masqués (sauvegarde, annulation) : par clé, le
 *  `at` le plus récent l'emporte ; plus récents d'abord, `max` au plus.
 *  `incoming` est validé par `clean`. */
function mergeHidden(mine, incoming, clean, keyOf, max) {
  const byKey = new Map(mine.map((x) => [keyOf(x), x]))
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const x = clean(raw)
    if (!x) continue
    const cur = byKey.get(keyOf(x))
    if (!cur || x.at > (cur.at ?? 0)) byKey.set(keyOf(x), x)
  }
  return [...byKey.values()].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, max)
}

/** Œil barré d'une carte de live : la chaîne, ou sa catégorie (petite
 *  feuille) quand elle est connue et proposée. */
function askHide(d) {
  const login = d.hideChannel
  const name = d.hideName || login
  const gameId = d.hideGame
  const gameName = d.hideGameName || gameId
  const tags = String(d.hideTags || '').split(',').map(cleanTag).filter((x) => x && !hiddenTags().includes(x))
  if (!gameId && !tags.length) return hideChannel(login, name)
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('hide_menu'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="sheet-group">
      <button class="sheet-row" type="button" data-hide-pick="channel">${icon('user', 18)}<span>${esc(t('hide_channel'))}</span><small class="muted">${esc(name)}</small></button>
      ${gameId ? `<button class="sheet-row" type="button" data-hide-pick="category">${icon('gamepad', 18)}<span>${esc(t('hide_category', { c: gameName }))}</span></button>` : ''}
      ${tags.map((x) => `<button class="sheet-row" type="button" data-hide-pick="tag" data-tag="${esc(x)}">${icon('eyeOff', 18)}<span>${esc(t('hide_tag', { t: x }))}</span></button>`).join('')}
      <button class="sheet-row" type="button" data-sheet-close>${icon('x', 18)}<span>${esc(t('cancel'))}</span></button>
    </div>`)
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    const row = e.target.closest('[data-hide-pick]')
    const pick = row?.dataset.hidePick
    if (!pick) return
    closeSheet()
    if (pick === 'channel') hideChannel(login, name)
    else if (pick === 'tag') hideTag(row.dataset.tag)
    else hideCategory(gameId, gameName)
  }
}

/** Masque les lives qui portent ce tag (avec « Annuler »). */
function hideTag(tag) {
  const x = cleanTag(tag)
  if (!x || hiddenTags().includes(x)) return
  store.prefs.hiddenTags = cleanTags([x, ...hiddenTags()])
  store.savePrefs()
  refreshHidden()
  showNotice({
    title: t('hidden_tag_done', { t: x }),
    action: t('undo'),
    icon: 'eyeOff',
    onAction: () => {
      store.prefs.hiddenTags = hiddenTags().filter((y) => y !== x)
      store.savePrefs()
      refreshHidden()
    },
  })
}

function hideChannel(login, name) {
  const l = String(login).toLowerCase()
  if (!/^[a-z0-9_]{1,25}$/.test(l) || followedOrPinned(l)) return
  const label = String(name || l).slice(0, 100)
  store.prefs.hiddenChannels = [{ login: l, name: label, at: Date.now() }, ...hiddenChannels().filter((x) => x.login !== l)].slice(0, HIDDEN_MAX_CHANNELS)
  store.savePrefs()
  refreshHidden()
  showNotice({ title: t('hidden_channel_done', { u: label }), action: t('undo'), icon: 'eyeOff', onAction: () => unhideChannel(l) })
}

function hideCategory(id, name, box = '') {
  id = String(id)
  if (!/^\d+$/.test(id) || catFollowedAnywhere(id)) return
  const label = String(name || id).slice(0, 100)
  store.prefs.hiddenCategories = [{ id, name: label, box: String(box || '').startsWith('https://') ? box : '', at: Date.now() },
    ...hiddenCats().filter((x) => x.id !== id)].slice(0, HIDDEN_MAX_CATS)
  store.savePrefs()
  refreshHidden()
  showNotice({ title: t('hidden_category_done', { c: label }), action: t('undo'), icon: 'eyeOff', onAction: () => unhideCategory(id) })
}

function unhideChannel(login) {
  const l = String(login).toLowerCase()
  store.prefs.hiddenChannels = hiddenChannels().filter((x) => x.login !== l)
  store.savePrefs()
  refreshHidden()
}

function unhideCategory(id) {
  store.prefs.hiddenCategories = hiddenCats().filter((x) => x.id !== String(id))
  store.savePrefs()
  refreshHidden()
}

/** « Tout réafficher » : sans confirmation, comme les autres actions du
 *  site, mais avec « Annuler » pendant 10 s. */
function unhideAll() {
  const channels = hiddenChannels()
  const cats = hiddenCats()
  if (!channels.length && !cats.length) return
  store.prefs.hiddenChannels = []
  store.prefs.hiddenCategories = []
  store.savePrefs()
  refreshHidden()
  showNotice({
    title: t('unhide_all_done'),
    action: t('undo'),
    icon: 'eyeOff',
    onAction: () => {
      // Réunies à ce qui aurait été masqué entre-temps.
      store.prefs.hiddenChannels = mergeHidden(hiddenChannels(), channels, cleanHiddenChannel, (x) => x.login, HIDDEN_MAX_CHANNELS)
      store.prefs.hiddenCategories = mergeHidden(hiddenCats(), cats, cleanHiddenCat, (x) => x.id, HIDDEN_MAX_CATS)
      store.savePrefs()
      refreshHidden()
    },
  })
}

/** Ligne « N masqués ici · Gérer » sous une liste (rien si aucun). */
function hiddenFoot(sel, n) {
  const el = $(sel)
  if (el) el.innerHTML = n > 0 ? `<button class="btn ghost sm" type="button" data-action="manage-hidden">${icon('eyeOff', 15)}<span>${esc(t('hidden_footer', { n }))}</span></button>` : ''
}

/** « Masquée · Réafficher » d'une chaîne (page de la chaîne). */
function channelHiddenBadge(login) {
  return isChannelHidden(login) && !followedOrPinned(login)
    ? `<button class="btn ghost sm" type="button" data-unhide-channel="${esc(login)}">${icon('eyeOff', 15)}<span>${esc(t('hidden_badge'))} · ${esc(t('unhide'))}</span></button>`
    : ''
}

/** En-tête d'une catégorie ouverte : l'œil barré, ou « Masquée ·
 *  Réafficher » ; rien si elle est suivie. */
function catHideButton(c) {
  if (catFollowedAnywhere(c.id)) return ''
  if (isCatHidden(c.id)) return `<button class="btn ghost sm" type="button" data-unhide-cat="${esc(c.id)}">${icon('eyeOff', 15)}<span>${esc(t('hidden_badge'))} · ${esc(t('unhide'))}</span></button>`
  const label = esc(t('hide_this_category'))
  return `<button class="icon-btn sm" type="button" data-hide-cat="${esc(c.id)}" data-hide-cat-name="${esc(c.name)}" data-hide-cat-box="${esc(c.box ?? '')}" title="${label}" aria-label="${label}">${icon('eyeOff', 18)}</button>`
}

/** Section des réglages : les masqués, chacun avec son ✕. */
function hiddenSectionInner() {
  const channels = hiddenChannels()
  const cats = hiddenCats()
  const chip = (attr, key, name) => `<span class="chip"><span>${esc(name)}</span><button type="button" ${attr}="${esc(key)}" title="${esc(t('unhide'))}" aria-label="${esc(t('unhide'))} · ${esc(name)}">${icon('x', 14)}</button></span>`
  // Tags : écrits à la main, séparés par des virgules (comme les mots
  // masqués du chat), ou ajoutés par l'œil barré d'une carte.
  return `
    <h3>${esc(t('hidden_title'))}</h3>
    <p class="muted small">${esc(t('hidden_sub'))}</p>
    <label class="setting setting-col">
      <span class="setting-text"><span>${esc(t('hidden_tags'))}</span><small>${esc(t('hidden_tags_sub'))}</small></span>
      <input class="text-input" type="text" id="set-hidden-tags" autocomplete="off" spellcheck="false" maxlength="600" placeholder="vtuber, asmr" value="${esc(hiddenTags().join(', '))}">
    </label>
    ${!channels.length && !cats.length ? (hiddenTags().length ? '' : `<p class="muted small hidden-empty">${esc(t('hidden_empty'))}</p>`) : `
      ${channels.length ? `<p class="hidden-list-title">${esc(t('hidden_channels_n', { n: channels.length }))}</p>
        <div class="chips hidden-chips">${channels.map((x) => chip('data-unhide-channel', x.login, x.name || x.login)).join('')}</div>` : ''}
      ${cats.length ? `<p class="hidden-list-title">${esc(t('hidden_categories_n', { n: cats.length }))}</p>
        <div class="chips hidden-chips">${cats.map((x) => chip('data-unhide-cat', x.id, x.name || x.id)).join('')}</div>` : ''}
      <button class="btn ghost sm" type="button" data-action="unhide-all">${icon('eye', 15)}<span>${esc(t('unhide_all'))}</span></button>`}`
}

/** Réglages → Chat : les emotes masquées (fiche d'une emote → « Masquer
 *  cette emote »), les plus récentes d'abord, chacune avec son ✕. */
function hiddenEmotesInner() {
  const list = [...(store.prefs.hiddenEmotes ?? [])].reverse()
  const chip = (name) => `<span class="chip"><span>${esc(name)}</span><button type="button" data-unhide-emote="${esc(name)}" title="${esc(t('unhide'))}" aria-label="${esc(t('unhide'))} · ${esc(name)}">${icon('x', 14)}</button></span>`
  return `<span class="setting-text"><span>${esc(t('hidden_emotes'))}${list.length ? ` (${list.length})` : ''}</span><small>${esc(t(list.length ? 'hidden_emotes_sub' : 'hidden_emotes_empty'))}</small></span>
    ${list.length ? `<div class="chips hidden-chips">${list.map(chip).join('')}</div>` : ''}
    ${list.length > 1 ? `<button class="btn ghost sm" type="button" data-unhide-emotes>${icon('eye', 15)}<span>${esc(t('unhide_all'))}</span></button>` : ''}`
}

/** Après un masquage ou un réaffichage (ou un suivi) : tout ce qui en
 *  dépend est repeint, sans recharger les listes. */
function refreshHidden() {
  paintTop()
  fillTop()
  paintCats()
  // Recommandations : une chaîne, un tag ou une catégorie masqués en sortent.
  paintRail()
  paintHomeRecs()
  if (cat.current) {
    paintCatStreams()
    const slot = $('#cat-hide-slot')
    if (slot) slot.innerHTML = catHideButton(cat.current)
  }
  const ch = $('#channel-hidden-slot')
  if (ch) ch.innerHTML = channelHiddenBadge(ch.dataset.login)
  const set = $('#set-hidden')
  if (set) set.innerHTML = hiddenSectionInner()
}

// ── Sous-onglets de l'accueil : Suivies | Top | Hors ligne ───────────────
const HOME_TABS = ['followed', 'top', 'offline']
function applyHomeTab() {
  const tab = HOME_TABS.includes(store.prefs.homeTab) ? store.prefs.homeTab : 'followed'
  for (const b of $$('#home-seg [data-home]')) b.classList.toggle('active', b.dataset.home === tab)
  $('#followed-block').hidden = tab !== 'followed'
  $('#top-block').hidden = tab !== 'top'
  $('#offline-block').hidden = tab !== 'offline'
  paintHomeRecs()
}

function setHomeTab(tab) {
  store.prefs.homeTab = tab
  store.savePrefs()
  applyHomeTab()
}

// ── Catégories ─────────────────────────────────────────────────────────
// `seq` / `streamsSeq` : numéro du dernier chargement de la grille et des
// lives de la catégorie ouverte ; une réponse plus ancienne est ignorée.
const cat = { tab: 'all', items: [], cursor: null, q: '', loaded: 0, ready: false, current: null, streams: null, streamsCursor: null, locked: false, seq: 0, streamsSeq: 0, tags: [], tagsFor: null }
const followedCats = () => store.prefs.followedCategories ?? []
/** Jaquette en 285×380 quelle que soit la taille enregistrée (les catégories
 *  suivies gardent l'adresse en 188×250 des versions précédentes). */
const boxArt = (u) => String(u || '').replace(/-\d+x\d+(\.(?:jpe?g|png|webp))$/i, '-285x380$1')
const isCatFollowed = (id) => followedCats().some((c) => c.id === id)
/** Catégories suivies par le compte connecté, sur Twitch (carte de hippxrr,
 *  10/11 : l'onglet « Suivies » restait vide alors que l'app les montrait).
 *  Lues par pseudo, sans session (api.getUserFollowedCategories), gardées
 *  5 min par compte. Montrées avec celles suivies ici ; le bouton « Suivre »
 *  ne touche, lui, qu'à celles d'ici. */
const accountCats = { login: null, list: [], at: 0 }
async function loadAccountCats() {
  const login = session.login
  if (!login) return []
  if (accountCats.login === login && Date.now() - accountCats.at < 5 * 60_000) return accountCats.list
  try {
    const list = await api.getUserFollowedCategories(login)
    Object.assign(accountCats, { login, list, at: Date.now() })
  } catch { /* gardées telles quelles : réessayé au prochain affichage */ }
  return accountCats.login === login ? accountCats.list : []
}
const accountFollowedCats = () => (session.login && accountCats.login === session.login ? accountCats.list : [])
/** Suivie ici ou sur le compte : jamais masquée, comme dans l'app. */
const catFollowedAnywhere = (id) => isCatFollowed(id) || accountFollowedCats().some((c) => c.id === id)

/** `hideable` : grille « Toutes » — œil barré pour la masquer, ou, si elle
 *  l'est déjà (résultats d'une recherche), carte atténuée et œil pour la
 *  réafficher. Rien sur une catégorie suivie. */
function catCard(c, { hideable = false } = {}) {
  const can = hideable && !catFollowedAnywhere(c.id)
  const hidden = can && isCatHidden(c.id)
  const btn = !can ? ''
    : hidden ? `<button class="chide on" type="button" data-unhide-cat="${esc(c.id)}" title="${esc(t('unhide'))}" aria-label="${esc(t('unhide'))}">${icon('eyeOff', 15)}</button>`
    : `<button class="chide" type="button" data-hide-cat="${esc(c.id)}" data-hide-cat-name="${esc(c.name)}" data-hide-cat-box="${esc(c.box ?? '')}" title="${esc(t('hide_this_category'))}" aria-label="${esc(t('hide_this_category'))}">${icon('eyeOff', 15)}</button>`
  return `<a class="cat-card${hidden ? ' is-hidden' : ''}" href="/directory/category/${esc(encodeURIComponent(c.slug || c.id))}" data-cat="${esc(c.id)}" data-cat-name="${esc(c.name)}" data-cat-slug="${esc(c.slug ?? '')}" data-cat-box="${esc(c.box)}">
    <div class="cat-box"><img src="${esc(boxArt(c.box))}" alt="" loading="lazy" decoding="async">${btn}</div>
    <h3 title="${esc(c.name)}">${esc(c.name)}</h3>
    ${c.viewers != null ? `<p class="meta">${icon('eye', 12)} ${esc(formatViewers(c.viewers))}</p>` : ''}
  </a>`
}

async function loadCategories({ more = false } = {}) {
  // Onglet ou recherche changés pendant le chargement : la réponse d'avant
  // écrasait la grille (et un « Charger plus » s'affichait sous les suivies).
  const seq = ++cat.seq
  const grid = $('#cat-grid')
  for (const b of $$('#cat-seg [data-cat-tab]')) b.classList.toggle('active', b.dataset.catTab === cat.tab)
  $('#cat-search-wrap').hidden = cat.tab !== 'all'
  $('#cat-more').innerHTML = ''
  $('#cat-hidden').innerHTML = ''
  if (cat.tab === 'followed') {
    // Celles suivies ici d'abord, puis celles du compte Twitch (lues sans
    // session), sans doublon.
    const merged = () => {
      const local = followedCats()
      const seen = new Set(local.map((c) => c.id))
      return [...local, ...accountFollowedCats().filter((c) => !seen.has(c.id))]
    }
    let list = merged()
    grid.innerHTML = list.length ? list.map((c) => catCard(c)).join('')
      : session.login ? skeleton(8, 'cat') : emptyState(t('cat_followed_empty_web'), 'heart')
    if (session.login) {
      await loadAccountCats()
      if (seq !== cat.seq) return
      list = merged()
    }
    if (!list.length) { grid.innerHTML = emptyState(t('cat_followed_empty_web'), 'heart'); return }
    grid.innerHTML = list.map((c) => catCard(c)).join('')
    // Audience à jour, triées de la plus regardée à la moins regardée.
    try {
      const fresh = await api.getCategoriesByIds(list.map((c) => c.id))
      if (seq !== cat.seq) return
      const byId = Object.fromEntries(fresh.map((c) => [c.id, c]))
      grid.innerHTML = list.map((c) => byId[c.id] ?? c).sort((a, b) => (b.viewers ?? 0) - (a.viewers ?? 0)).map((c) => catCard(c)).join('')
    } catch {}
    return
  }
  if (!more) grid.innerHTML = skeleton(12, 'cat')
  // Pas de repeinte (masquage) pendant le chargement ni après un échec.
  cat.ready = false
  try {
    if (cat.q) {
      const items = await api.searchCategories(cat.q)
      if (seq !== cat.seq) return
      cat.items = items
      cat.cursor = null
    } else {
      const page = await api.getTopCategories(more ? cat.cursor : null)
      if (seq !== cat.seq) return
      cat.items = more ? [...cat.items, ...page.items.filter((x) => !cat.items.some((y) => y.id === x.id))] : page.items
      cat.cursor = page.cursor
      cat.locked = page.locked
    }
    cat.loaded = Date.now()
    cat.ready = true
    paintCats()
    if (!cat.q) setMore('#cat-more', moreHtml({ cursor: cat.cursor, locked: cat.locked }, 'cat-more'))
  } catch {
    if (seq !== cat.seq) return
    grid.innerHTML = emptyState(t('err_loading'), 'refresh')
  }
}

/** Grille « Toutes » : sans les catégories masquées (les suivies restent).
 *  Pendant une recherche, tout est montré, les masquées atténuées. Les
 *  pages de 40 tirées de 100 restent pleines à quelques cartes près. */
function paintCats() {
  if (cat.tab !== 'all' || !cat.ready) return
  const list = cat.q ? cat.items : cat.items.filter(showsCat)
  $('#cat-grid').innerHTML = list.length ? list.map((c) => catCard(c, { hideable: true })).join('') : emptyState(t('no_result'), 'search')
  hiddenFoot('#cat-hidden', cat.items.length - list.length)
}

/** « Charger plus », ou l'invitation à se connecter quand Twitch refuse la
 *  suite sans compte et que seul Helix peut la donner (voir api.servePage). */
function moreHtml(page, action) {
  if (page?.cursor) return `<button class="btn ghost" type="button" data-action="${action}">${esc(t('load_more'))}</button>`
  return page?.locked ? `<p class="muted small">${esc(t(noAccountMode() ? 'more_unavailable' : 'more_needs_login'))}</p>` : ''
}

// Chargement continu (demande de 4) : un « Charger plus » arrivé à moins de
// 800 px sous le bas de l'écran se clique tout seul, la liste se poursuit en
// défilant. Le bouton reste (clavier, lecteur d'écran, liste trop courte
// pour défiler) ; chacun ne part qu'une fois — désactivé pendant le
// chargement, puis remplacé par le suivant, sans relance après un échec.
const moreWatch = typeof IntersectionObserver === 'function'
  ? new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      moreWatch.unobserve(e.target)
      if (e.target.isConnected && !e.target.disabled) e.target.click()
    }
  }, { rootMargin: '0px 0px 800px 0px' })
  : null

/** Pose le pied d'une liste (moreHtml, vodsMoreHtml) et surveille son
 *  « Charger plus ». */
function setMore(box, html) {
  const el = typeof box === 'string' ? $(box) : box
  if (!el) return
  el.innerHTML = html
  const b = el.querySelector('button[data-action]')
  if (b) moreWatch?.observe(b)
}

async function openCategory(c, { more = false } = {}) {
  // « Charger plus » cliqué deux fois, ou langue changée pendant le
  // chargement (même catégorie) : la réponse d'avant s'ajoutait à la liste —
  // lives en double, ou d'une autre langue.
  const seq = ++cat.streamsSeq
  cat.current = c
  $('#cat-browser').hidden = true
  const box = $('#cat-detail')
  box.hidden = false
  // Filtre par tag : gardé tant qu'on reste dans la catégorie (langue
  // changée, liste rechargée), oublié dans une autre.
  if (!more && cat.tagsFor !== c.id) { cat.tags = []; cat.tagsFor = c.id }
  if (!more) {
    go(categoryPath(c))
    const on = isCatFollowed(c.id)
    box.innerHTML = `
      <div class="cat-head">
        <button class="btn ghost sm" type="button" data-action="cat-back">${icon('chevronLeft', 16)}<span>${esc(t('nav_categories'))}</span></button>
        ${c.box ? `<img class="cat-head-box" src="${esc(boxArt(c.box))}" alt="">` : ''}
        <h2>${esc(c.name)}</h2>
        <label class="cat-lang" title="${esc(t('cat_lang'))}">${icon('globe', 15)}
          <select id="cat-lang" aria-label="${esc(t('cat_lang'))}">${catLangOptions(store.prefs.catLang)}</select>
        </label>
        <form class="cat-lang cat-tag${cat.tags.length ? ' on' : ''}" id="cat-tag-form" role="search" title="${esc(t('cat_tag_sub'))}">${icon('tag', 15)}
          <input id="cat-tag" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80"
            list="cat-tag-list" placeholder="${esc(t('cat_tag_ph'))}" aria-label="${esc(t('cat_tag'))}" value="${esc(cat.tags.join(' '))}">
          <datalist id="cat-tag-list"></datalist>
        </form>
        <button class="btn ghost sm follow-local${on ? ' on' : ''}" type="button" data-action="cat-follow">${icon('heart', 15)}<span>${esc(t(on ? 'following' : 'follow'))}</span></button>
        <span class="hide-slot" id="cat-hide-slot">${catHideButton(c)}</span>
      </div>
      <div class="grid${store.prefs.homeList ? ' as-list' : ''}" id="cat-streams">${skeleton(8)}</div>
      <div class="load-more" id="cat-streams-more"></div>`
    // Langue des lives : la même pour toutes les catégories ; la liste repart.
    $('#cat-lang').addEventListener('change', (e) => {
      store.prefs.catLang = e.target.value || null
      store.savePrefs()
      openCategory(c)
    })
    // Tags (un ou plusieurs, séparés par des espaces) : validés par Entrée,
    // en quittant le champ ou en choisissant une suggestion ; vidé, tous les
    // lives reviennent. La liste repart avec ce filtre.
    const applyTags = () => {
      const next = catTagsFrom($('#cat-tag').value)
      if (next.join(' ') === cat.tags.join(' ')) return
      cat.tags = next
      openCategory(c)
    }
    $('#cat-tag-form').addEventListener('submit', (e) => { e.preventDefault(); $('#cat-tag').blur(); applyTags() })
    $('#cat-tag').addEventListener('change', applyTags)
    $('#cat-tag').addEventListener('search', () => { if (!$('#cat-tag').value) applyTags() })
    window.scrollTo({ top: 0 })
    cat.streams = null
  }
  const moreBtn = more ? $('#cat-streams-more button') : null
  if (moreBtn) moreBtn.disabled = true
  try {
    const page = await api.getCategoryStreams(c.id, more ? cat.streamsCursor : null, catLangCode(), cat.tags)
    if (cat.current !== c || seq !== cat.streamsSeq) return
    cat.streamsCursor = page.cursor
    // Lives bruts gardés : un masquage repeint la grille sans recharger.
    cat.streams = more ? [...(cat.streams ?? []), ...page.items] : page.items
    paintCatStreams()
    setMore('#cat-streams-more', moreHtml(page, 'cat-streams-more'))
  } catch {
    if (seq !== cat.streamsSeq) return
    if (!more) $('#cat-streams').innerHTML = emptyState(t('err_loading'), 'refresh')
    else { if (moreBtn) moreBtn.disabled = false; toast(t('err_loading'), 'error') }
  }
}

/** Lives d'une catégorie ouverte, sans les chaînes masquées (la catégorie
 *  elle-même reste consultable, même masquée). */
function paintCatStreams() {
  const grid = $('#cat-streams')
  if (!grid || !cat.streams) return
  const list = cat.streams.filter(showsCatStream)
  grid.innerHTML = list.length ? list.map((s) => streamCard(s, { hideable: true, hideCat: false, showGame: false })).join('')
    : emptyState(cat.tags.length ? t('cat_tag_none') : t('no_live'), cat.tags.length ? 'tag' : undefined)
  fillTagSuggestions()
}

/** Tags tapés dans le filtre d'une catégorie : sans « # », lettres et
 *  chiffres seulement (comme cleanTag, mais la casse tapée est gardée :
 *  Twitch l'ignore), sans doublon, 5 au plus. */
const catTagsFrom = (raw) => {
  const out = []
  for (const w of String(raw || '').split(/[\s,]+/)) {
    const v = w.replace(/^#+/, '')
    if (/^[\p{L}\p{N}]{1,25}$/u.test(v) && !out.some((x) => x.toLowerCase() === v.toLowerCase())) out.push(v)
  }
  return out.slice(0, 5)
}

/** Suggestions du filtre : les tags les plus portés par les lives chargés
 *  (30 au plus), hors ceux déjà choisis. */
function fillTagSuggestions() {
  const box = $('#cat-tag-list')
  if (!box) return
  const count = new Map()
  for (const s of cat.streams ?? []) {
    for (const tag of s.tags ?? []) {
      const k = String(tag).toLowerCase()
      if (cat.tags.some((x) => x.toLowerCase() === k)) continue
      const e = count.get(k)
      if (e) e.n++
      else count.set(k, { name: String(tag), n: 1 })
    }
  }
  box.innerHTML = [...count.values()].sort((a, b) => b.n - a.n).slice(0, 30).map((e) => `<option value="${esc(e.name)}"></option>`).join('')
}

function closeCategory() {
  cat.current = null
  $('#cat-detail').hidden = true
  $('#cat-browser').hidden = false
  go('/directory')
  if (cat.tab === 'followed') loadCategories()
}

/** Une catégorie par son adresse : « just-chatting » (comme sur Twitch) ou
 *  un identifiant numérique. `stale()` : l'utilisateur est allé ailleurs
 *  pendant la recherche (applyRoute). */
async function openCategoryBySlug(slug, { stale = () => false } = {}) {
  setTab('categories', { url: false })
  let failed = false
  const c = /^\d+$/.test(slug)
    ? (await api.getCategoriesByIds([slug]).catch(() => { failed = true; return [] }))[0]
    : await api.getCategoryBySlug(slug).catch(() => { failed = true; return null })
  if (stale()) return
  if (c) return openCategory(c)
  // Inconnue (ou Twitch injoignable) : la liste des catégories, et un mot
  // pour le dire. La page restait vide, ou sur la catégorie ouverte avant.
  if (cat.current) closeCategory()
  else go('/directory')
  toast(t(failed ? 'err_network' : 'cat_not_found'), 'error')
}

/** Une catégorie ouverte d'ailleurs (carte de live, lecteur) : on complète
 *  jaquette et nom d'adresse avant d'afficher ses lives. */
async function openCategoryById(id, name = '') {
  setTab('categories', { url: false })
  const [full] = await api.getCategoriesByIds([String(id)]).catch(() => [])
  openCategory(full ?? { id: String(id), name, slug: '', box: '' })
}

function setupCategories() {
  $('#cat-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-cat-tab]')
    if (b && b.dataset.catTab !== cat.tab) { cat.tab = b.dataset.catTab; loadCategories() }
  })
  $('#cat-grid').addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
    // L'œil d'une carte : géré par bindGlobal (cet écouteur passe avant).
    if (e.target.closest('[data-hide-cat], [data-unhide-cat]')) return
    const c = e.target.closest('[data-cat]')
    if (c) openCategory({ id: c.dataset.cat, name: c.dataset.catName, slug: c.dataset.catSlug, box: c.dataset.catBox })
  })
  $('#cat-search').addEventListener('input', debounce((e) => { cat.q = e.target.value.trim(); loadCategories() }, 350))
  $('#home-seg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-home]')
    if (b) setHomeTab(b.dataset.home)
  })
  // Langue du top choisie sur place, comme dans une catégorie : le top
  // repasse sur elle (même réglage que Réglages → Top des lives).
  $('#top-lang')?.addEventListener('change', (e) => {
    store.prefs.topLang = e.target.value === 'auto' ? null : e.target.value
    store.savePrefs()
    renderTopLocal()
    loadTop('local')
  })
  // Tags du top, comme dans une catégorie : validés par Entrée, en quittant
  // le champ ou en choisissant une suggestion ; vidé, tout le top revient.
  // Le top repart avec ce filtre (Twitch le fait pour tout le top, aussi
  // page après page avec « Charger plus »).
  const applyTopTags = () => {
    const next = catTagsFrom($('#top-tag').value)
    $('#top-tag').value = next.join(' ')
    $('#top-tag-form').classList.toggle('on', next.length > 0)
    if (next.join(' ') === state.topTags.join(' ')) return
    state.topTags = next
    loadTop(state.topLang)
  }
  $('#top-tag-form')?.addEventListener('submit', (e) => { e.preventDefault(); $('#top-tag').blur(); applyTopTags() })
  $('#top-tag')?.addEventListener('change', applyTopTags)
  $('#top-tag')?.addEventListener('search', () => { if (!$('#top-tag').value) applyTopTags() })
}

async function loadTop(language, { silent = false } = {}) {
  state.topLang = language
  state.loaded.top = Date.now()
  for (const b of $$('#top-seg [data-lang]')) b.classList.toggle('active', b.dataset.lang === language)
  const grid = $('#top-grid')
  // Un « Charger plus » en cours n'ajoute rien à la liste qui repart.
  if (!silent) { grid.innerHTML = skeleton(8); $('#top-more').innerHTML = ''; $('#top-hidden').innerHTML = ''; state.top = null }
  try {
    const code = language === 'all' ? null : topLangCode()
    const tags = state.topTags
    const page = await api.getTopStreams(code, null, tags)
    // Langue ou tags changés pendant la lecture : la lecture suivante conclut.
    if (state.topLang !== language || state.topTags !== tags) return
    // « Charger plus » cliqué pendant la relecture silencieuse : elle ne
    // remplace pas le top qu'il agrandit.
    if (silent && topExtended()) return
    const top = { code, tags, items: page.items, cursor: page.cursor, locked: page.locked, pages: 1, extra: [] }
    // Des lives masqués : le complément d'abord, pour ne peindre qu'une fois.
    if (topNeedsExtra(top)) {
      top.extra = await topExtraFor(top)
      if (state.topLang !== language || state.topTags !== tags || (silent && topExtended())) return
    }
    state.top = top
    paintTop()
    setMore('#top-more', moreHtml(page, 'top-more'))
  } catch {
    if (!silent) grid.innerHTML = emptyState(t('err_loading'), 'refresh')
  }
}

// ── Top et lives masqués ────────────────────────────────────────────────
// Le top est la seule liste courte (24 lives, puis 30 par « Charger plus ») :
// quand des lives y sont masqués, la suite du top le complète.
const TOP_SHOWN = 24
const topExtra = new Map()   // langue (code, ou 'all') → { at, items, pending }

/** Lives du top à afficher : ceux de Twitch, dans son ordre, sans les
 *  masqués ; s'il en manque pour faire 24, ceux du complément, sans doublon
 *  et seulement sous l'audience du dernier live du top. */
function topShown(top) {
  const out = top.items.filter(showsStream)
  if (out.length >= TOP_SHOWN || !top.extra?.length) return out
  const seen = new Set(top.items.map((s) => s.login))
  const floor = top.items.at(-1)?.viewers ?? Infinity
  const add = top.extra.filter((s) => s.login && !seen.has(s.login) && seen.add(s.login) && s.viewers <= floor && showsStream(s))
  return [...out, ...add.sort((a, b) => b.viewers - a.viewers).slice(0, TOP_SHOWN - out.length)]
}

/** Complément utile : des lives du top sont masqués et il en reste moins
 *  de 24. Hors de ce cas, rien ne change (aucune requête de plus). */
const topNeedsExtra = (top) => top.items.some((s) => !showsStream(s)) && top.items.filter(showsStream).length < TOP_SHOWN

/** Complément du top : sa page suivante (api.getTopStreamsAfter, Client-ID
 *  Android), gardée 5 min par langue — le top est relu chaque minute. Un
 *  refus de Twitch vaut une liste vide pour 5 min ; une panne n'est pas
 *  retenue. Ne lève jamais. */
function topExtraFor(top) {
  const key = `${top.code ?? 'all'}|${(top.tags ?? []).join(',').toLowerCase()}`
  const c = topExtra.get(key)
  if (c?.pending) return c.pending
  if (c && Date.now() - c.at < 5 * 60_000) return Promise.resolve(c.items)
  const after = top.cursor?.next
  if (!after || top.cursor.blocked) return Promise.resolve(c?.items ?? [])
  const old = c?.items ?? []
  const pending = api.getTopStreamsAfter(top.code, after, top.tags)
    .then((r) => {
      const items = r.refused ? [] : r.items
      topExtra.set(key, { at: Date.now(), items })
      return items
    })
    .catch(() => {
      topExtra.set(key, { at: 0, items: old })
      return old
    })
  topExtra.set(key, { at: c?.at ?? 0, items: old, pending })
  return pending
}

function paintTop() {
  const top = state.top
  const grid = $('#top-grid')
  if (!top || !grid) return
  const shown = topShown(top)
  const tagged = Boolean(top.tags?.length)
  grid.innerHTML = shown.length ? shown.map((s) => streamCard(s, { hideable: true })).join('')
    : emptyState(t(tagged ? 'top_tag_none' : 'no_live'), tagged ? 'tag' : undefined)
  hiddenFoot('#top-hidden', top.items.filter((s) => !showsStream(s)).length)
  fillTopTagSuggestions(top)
}

/** Suggestions du filtre du top : les tags les plus portés par ses lives
 *  chargés (30 au plus), hors ceux déjà choisis (fillTagSuggestions). */
function fillTopTagSuggestions(top) {
  const box = $('#top-tag-list')
  if (!box) return
  const count = new Map()
  for (const s of [...top.items, ...(top.extra ?? [])]) {
    for (const tag of s.tags ?? []) {
      const k = String(tag).toLowerCase()
      if ((top.tags ?? []).some((x) => x.toLowerCase() === k)) continue
      const e = count.get(k)
      if (e) e.n++
      else count.set(k, { name: String(tag), n: 1 })
    }
  }
  box.innerHTML = [...count.values()].sort((a, b) => b.n - a.n).slice(0, 30).map((e) => `<option value="${esc(e.name)}"></option>`).join('')
}

/** Après un masquage : le complément, s'il devient utile et manque encore. */
function fillTop() {
  const top = state.top
  if (!top || top.extra?.length || !topNeedsExtra(top)) return
  topExtraFor(top).then((items) => {
    if (state.top !== top || !items.length) return
    top.extra = items
    paintTop()
  })
}

/** « Charger plus » du top : 30 lives de plus, ajoutés sans doublon (les
 *  lives bougent d'une page à l'autre). */
async function loadTopMore() {
  const top = state.top
  if (!top?.cursor || top.loading) return
  top.loading = true
  const btn = $('#top-more button')
  if (btn) btn.disabled = true
  try {
    const page = await api.getTopStreams(top.code, top.cursor, top.tags)
    if (state.top !== top) return
    const known = new Set(top.items.map((s) => s.login))
    const added = page.items.filter((s) => !known.has(s.login))
    top.items.push(...added)
    top.cursor = page.cursor
    top.locked = page.locked
    // Rien d'ajouté (panne : le curseur reste) : le top n'est pas agrandi,
    // les relectures automatiques continuent.
    if (added.length) top.pages++
    else if (page.cursor) toast(t('err_loading'), 'error')
    // Repeint en entier : les lives du complément rejoignent leur place.
    paintTop()
    setMore('#top-more', moreHtml(top, 'top-more'))
  } catch {
    if (btn) btn.disabled = false
  } finally {
    top.loading = false
  }
}

/** Top agrandi par « Charger plus », ou en train de l'être : les relectures
 *  automatiques le remettraient à 24 lives et feraient disparaître les
 *  cartes ajoutées. Seuls « Actualiser » et le choix de la langue le
 *  remettent à zéro. */
function topExtended() {
  return (state.top?.pages ?? 1) > 1 || Boolean(state.top?.loading)
}

/**
 * Accueil vivant : les durées de live avancent chaque seconde, et les
 * listes (spectateurs, nouveaux lives) sont relues chaque minute sans
 * squelette, tant que l'onglet est affiché et la page visible.
 */
function startLiveTicker() {
  setInterval(() => {
    if (document.hidden) return
    const now = Date.now()
    recsTick(now)
    // Sans compte aussi, pour les chaînes suivies sur l'appareil : elles
    // n'étaient jamais relues (nouveaux lives, spectateurs). « Sans compte »
    // = aucun jeton rangé : pendant sa validation à l'ouverture (jusqu'à
    // 8 s), session.token est encore vide.
    const followedDue = (session.userId || (!store.token && localFollows().length)) && now - state.loaded.followed > 60_000
    // Lecteur ouvert en grand : il couvre la page, rien à mettre à jour
    // dessous — chaque seconde, toute la page était parcourue et ses cartes
    // réécrites pendant des heures de direct. Réduit ou fermé : ça reprend.
    // Seule la colonne des chaînes suivies, restée à l'écran, est relue.
    if (!$('#watch').hidden && !$('#watch').classList.contains('minimized')) {
      if (followedDue && railShown()) loadFollowed({ silent: true })
      return
    }
    for (const el of document.querySelectorAll('[data-started]')) {
      el.textContent = uptimeSince(el.dataset.started)
    }
    if (state.tab !== 'discover') {
      if (followedDue && railShown()) loadFollowed({ silent: true })
      return
    }
    if (now - state.loaded.top > 60_000 && !topExtended()) loadTop(state.topLang, { silent: true })
    if (followedDue) loadFollowed({ silent: true })
  }, 1000)
}

// ── Visite guidée du premier passage et nouveautés ─────────────────────
// Première visite : la visite guidée. Ensuite, à chaque nouvelle version du
// site (SITE_VERSION), les nouveautés pas encore vues.
const SEEN_VERSION = 'tu_seen_version'
// Lu au chargement, avant que le site n'écrive quoi que ce soit : une trace
// d'une visite précédente = pas de tutoriel, mais les nouveautés.
const RETURNING = (() => {
  try { return Boolean(localStorage.getItem('tu_prefs') || localStorage.getItem('twitch_token') || localStorage.getItem('twitch_vod_history')) } catch { return true }
})()
/** Visite guidée remise à plus tard : arrivé par un lien vers une page
 *  précise, elle attend la prochaine ouverture de l'accueil. */
const TOUR_PENDING = 'tu_tour_pending'
function welcomeOrWhatsNew() {
  if (!$('#sheet')?.hidden) return
  // Lien vers une page précise (/xqc/clips, /videos/…, lecture partagée,
  // mosaïque « /?multi=… ») : la visite guidée, qui passe par l'accueil,
  // l'aurait remplacée — c'est justement par un lien partagé qu'arrivent
  // les nouveaux visiteurs.
  const deepLink = Boolean(state.watch) || multi.isOpen() || location.pathname !== '/' || location.search !== ''
  let seen = null
  let pending = false
  try {
    seen = localStorage.getItem(SEEN_VERSION)
    pending = localStorage.getItem(TOUR_PENDING) === '1'
  } catch { return }
  if ((!seen && !RETURNING) || pending) {
    // Instance auto-hébergée qui coupe la visite guidée (SITE_DEFAULTS
    // {"tour": false}) : le nouveau visiteur arrive directement sur le site,
    // « Revoir le tutoriel » reste dans les réglages.
    const noTour = window.TU_CONFIG?.defaultPrefs?.tour === false
    try {
      localStorage.setItem(SEEN_VERSION, usage.SITE_VERSION)
      if (deepLink && !noTour) localStorage.setItem(TOUR_PENDING, '1')
      else localStorage.removeItem(TOUR_PENDING)
    } catch {}
    if (!deepLink && !noTour) startTour()
    return
  }
  // Une lecture partagée en cours (lecteur ou mosaïque) : on ne la couvre
  // pas, les nouveautés attendront la prochaine visite.
  if (state.watch || multi.isOpen()) return
  try { localStorage.setItem(SEEN_VERSION, usage.SITE_VERSION) } catch {}
  const unseen = seen ? CHANGELOG.filter((e) => e.version > seen) : CHANGELOG.slice(0, 1)
  if (unseen.length) showWhatsNew(unseen)
}

/** Nouveautés : celles pas encore vues (au chargement), ou tout le journal
 *  (Réglages → Journal des modifications). */
function showWhatsNew(entries, titleKey = 'whats_new') {
  const l = lang()
  openSheet(`
    <div class="sheet-head"><h2>${icon('sparkles', 20)} ${esc(t(titleKey))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    ${entries.map((e) => `<div class="sheet-section whats-new">
      <h3>${esc(versionDate(e.version))}<small>${esc(e.version)}</small></h3>
      <ul>${(e.items[l] ?? e.items.en).map((i) => `<li>${esc(i)}</li>`).join('')}</ul>
    </div>`).join('')}
    <div class="sheet-section whats-new-actions">
      <button class="btn primary" type="button" data-sheet-close>${esc(t('got_it'))}</button>
      <button class="btn ghost" type="button" data-action="feedback">${icon('bug', 16)}<span>${esc(t('feedback'))}</span></button>
    </div>`)
  $('#sheet').onclick = (e) => { if (e.target.closest('[data-sheet-close]')) closeSheet() }
}

/** « 2026.10.05c » → « 5 octobre 2026 », dans la langue du site. */
function versionDate(version) {
  const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(version)
  if (!m) return version
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
    .toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

// ── Visite guidée ────────────────────────────────────────────────────────
// Plutôt que des pages d'explication détachées du site, la visite se pose
// sur les vrais écrans : un voile sombre percé autour de l'élément montré,
// et une bulle qui l'explique. Elle ouvre les onglets d'elle-même et, aux
// étapes « appuie dessus », c'est le vrai bouton qui fait avancer.
const TOUR = [
  { card: 'welcome', tab: 'discover' },
  { sel: '#home-seg', tab: 'discover', icon: 'radio', title: 'tour_home_title', text: 'tour_home_text' },
  { sel: '[data-tab="channel"]', tab: 'discover', icon: 'user', title: 'nav_channel', text: 'tour_channel_tab_text', tap: true },
  { sel: '#channel-form', tab: 'channel', icon: 'search', title: 'tour_channel_title', text: 'tour_channel_text' },
  { sel: '[data-tab="link"]', tab: 'channel', icon: 'link', title: 'nav_link', text: 'tour_link_text', tap: true },
  { sel: '[data-tab="categories"]', tab: 'link', icon: 'layers', title: 'nav_categories', text: 'tour_cat_text', tap: true },
  { sel: '.topbar-actions', tab: 'categories', icon: 'settings', title: 'tour_settings_title', text: 'tour_settings_text' },
  { card: 'player', tab: 'discover' },
]
const TOUR_TIPS = [['play', 'tour_tip_keys'], ['clock', 'tour_tip_seek'], ['chevronDown', 'tour_tip_mini'], ['sparkles', 'tour_tip_app'], ['download', 'tour_tip_install']]
// L'astuce d'installation, seulement là où la carte des Réglages a des étapes à montrer.
const tourTips = () => TOUR_TIPS.filter(([, k]) => k !== 'tour_tip_install' || !['installed', 'already', null].includes(installKind()))
const tour = { step: -1, el: null }

function startTour() {
  closeSheet()
  if (!$('#watch').hidden) minimizeWatch({ url: false })
  // La mosaïque, fixe au-dessus de tout, cacherait les écrans de la visite.
  multi.close()
  let root = $('#tour')
  if (!root) {
    root = document.createElement('div')
    root.id = 'tour'
    root.className = 'tour'
    root.innerHTML = '<div class="tour-hole"></div><div class="tour-pop" role="dialog" aria-modal="true"></div>'
    root.addEventListener('click', onTourClick)
    document.body.append(root)
  }
  document.documentElement.classList.add('touring')
  window.addEventListener('resize', placeTour)
  document.addEventListener('keydown', onTourKey, true)
  goTour(0)
}

function endTour() {
  $('#tour')?.remove()
  document.documentElement.classList.remove('touring')
  window.removeEventListener('resize', placeTour)
  document.removeEventListener('keydown', onTourKey, true)
  tour.step = -1
  tour.el = null
  setTab('discover')
}

function goTour(i) {
  if (i < 0) return
  if (i >= TOUR.length) return endTour()
  tour.step = i
  if (state.tab !== TOUR[i].tab) setTab(TOUR[i].tab)
  renderTour()
}

/** Suivant : aux étapes « appuie dessus », c'est le vrai bouton qui agit. */
function nextTour() {
  const s = TOUR[tour.step]
  if (s?.tap && tour.el) tour.el.click()
  goTour(tour.step + 1)
}

/** L'exemplaire affiché d'un élément : les onglets existent en haut
 *  (ordinateur) et dans la barre du bas (téléphone). */
function visibleEl(sel) {
  return [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length > 0) ?? null
}

function renderTour() {
  const s = TOUR[tour.step]
  const pop = $('#tour .tour-pop')
  if (!pop) return
  if (s.card === 'welcome') {
    pop.innerHTML = `
      <div class="tour-badge">${icon('twitch', 34)}</div>
      <h2>${esc(t('tour_welcome_title'))}</h2>
      <p>${esc(t('tour_welcome_text'))}</p>
      <div class="segmented full langs tour-langs">
        <button type="button" data-tour-lang="auto" class="${store.prefs.lang ? '' : 'active'}">${esc(t('lang_auto'))}</button>
        ${LANGS.map((l) => `<button type="button" data-tour-lang="${l.id}" class="${store.prefs.lang === l.id ? 'active' : ''}">${esc(l.label)}</button>`).join('')}
      </div>
      <button class="btn primary full" type="button" data-tour="next">${esc(t('tour_start'))}</button>
      <button class="link-btn" type="button" data-tour="skip">${esc(t('tour_skip'))}</button>`
  } else if (s.card === 'player') {
    pop.innerHTML = `
      <div class="tour-badge">${icon('play', 34)}</div>
      <h2>${esc(t('tour_player_title'))}</h2>
      <ul class="tour-tips">${tourTips().map(([ic, k]) => `<li>${icon(ic, 18)}<span>${esc(t(k))}</span></li>`).join('')}</ul>
      <button class="btn primary full" type="button" data-tour="next">${esc(t('tour_done'))}</button>`
  } else {
    pop.innerHTML = `
      <div class="tour-head"><span class="tour-ic">${icon(s.icon, 16)}</span><strong>${esc(t(s.title))}</strong><small class="muted">${tour.step}/${TOUR.length - 2}</small></div>
      <p>${esc(t(s.text))}</p>
      ${s.tap ? `<p class="tour-tap">${icon('chevronRight', 14)}<span>${esc(t('tour_tap'))}</span></p>` : ''}
      <div class="tour-actions">
        <button class="link-btn" type="button" data-tour="skip">${esc(t('tour_skip'))}</button>
        <button class="icon-btn sm" type="button" data-tour="back" title="${esc(t('back'))}" aria-label="${esc(t('back'))}">${icon('chevronLeft', 18)}</button>
        <button class="btn primary sm" type="button" data-tour="next">${esc(t('next'))}</button>
      </div>`
  }
  pop.classList.toggle('card', Boolean(s.card))
  placeTour()
  pop.querySelector('[data-tour="next"]')?.focus({ preventScroll: true })
}

/** Perce le voile autour de l'élément montré et cale la bulle dessous (ou
 *  dessus, s'il est en bas de l'écran). Refait à chaque redimensionnement. */
function placeTour() {
  const root = $('#tour')
  if (!root || tour.step < 0) return
  const s = TOUR[tour.step]
  const hole = root.querySelector('.tour-hole')
  const pop = root.querySelector('.tour-pop')
  const el = s.sel ? visibleEl(s.sel) : null
  tour.el = el
  root.classList.toggle('tap', Boolean(el && s.tap))
  if (!el) {
    // Carte centrée (accueil, astuces), ou élément introuvable.
    root.classList.add('no-hole')
    Object.assign(hole.style, { top: '50%', left: '50%', width: '0px', height: '0px' })
    pop.style.transition = 'none'
    Object.assign(pop.style, { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' })
    void pop.offsetWidth
    pop.style.transition = ''
    return
  }
  // En quittant une carte centrée, la bulle apparaît à sa place au lieu de
  // glisser depuis le centre (seul le trou s'anime, depuis le centre).
  const fromCard = root.classList.contains('no-hole')
  root.classList.remove('no-hole')
  if (fromCard) pop.style.transition = 'none'
  el.scrollIntoView({ block: 'nearest' })
  const r = el.getBoundingClientRect()
  const pad = 6
  Object.assign(hole.style, { top: `${r.top - pad}px`, left: `${r.left - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px` })
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  const pw = pop.offsetWidth
  const ph = pop.offsetHeight
  const below = r.top + r.height / 2 < vh / 2
  const top = below ? r.bottom + pad + 12 : r.top - pad - 12 - ph
  const left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), vw - pw - 12)
  Object.assign(pop.style, { top: `${Math.max(12, Math.min(top, vh - ph - 12))}px`, left: `${left}px`, transform: 'none' })
  if (fromCard) { void pop.offsetWidth; pop.style.transition = '' }
}

function onTourClick(e) {
  // Les clics de la visite ne concernent pas le reste du site.
  e.stopPropagation()
  const l = e.target.closest('[data-tour-lang]')?.dataset.tourLang
  if (l) return setTourLang(l)
  const act = e.target.closest('[data-tour]')?.dataset.tour
  if (act === 'skip') return endTour()
  if (act === 'back') return goTour(tour.step - 1)
  if (act === 'next') return nextTour()
  // Clic dans le trou d'une étape « appuie dessus » : le vrai bouton.
  const s = TOUR[tour.step]
  if (!s?.tap || !tour.el || e.target.closest('.tour-pop')) return
  const r = tour.el.getBoundingClientRect()
  if (e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6) nextTour()
}

function onTourKey(e) {
  const go = { Escape: endTour, ArrowRight: nextTour, ArrowLeft: () => goTour(tour.step - 1) }[e.key]
  if (!go) return
  e.preventDefault()
  e.stopPropagation()
  go()
}

/** La langue d'abord : toute la visite, et le site derrière, la suivent. */
function setTourLang(l) {
  store.prefs.lang = l === 'auto' ? null : l
  setLang(l === 'auto' ? deviceLang() : l)
  store.savePrefs()
  applyStatic()
  renderAccount()
  refreshTexts()
  renderTour()
}

function creditsHtml() {
  const items = [
    ['Twitch', 'https://www.twitch.tv'],
    ['hls.js', 'https://github.com/video-dev/hls.js'],
    ['BetterTTV', 'https://betterttv.com'],
    ['FrankerFaceZ', 'https://www.frankerfacez.com'],
    ['7TV', 'https://7tv.app'],
    ['recent-messages', 'https://recent-messages.robotty.de'],
    ['Lucide', 'https://lucide.dev'],
    ['Inter', 'https://rsms.me/inter/'],
  ]
  return `
    <p class="credits-title">${esc(t('credits'))}</p>
    <p class="muted small credits">${esc(t('made_by'))} <a href="https://github.com/MXFia19" target="_blank" rel="noopener">MXFia19</a>.
      ${esc(t('thanks'))} ${items.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join(', ')}.
      ${esc(t('not_affiliated'))}</p>`
}

// ── Page streamer ──────────────────────────────────────────────────────────
function renderRecentChannels() {
  const chans = store.history.filter((h) => h.type === 'channel').slice(0, 10)
  const box = $('#recent-channels')
  // Masquables dans les réglages (« Chaînes récentes »).
  box.hidden = chans.length === 0 || store.prefs.showRecent === false
  $('#recent-list').innerHTML = chans.map((h) => `
    <a class="chip" href="/${esc(h.term)}" data-channel="${esc(h.term)}">
      ${h.avatar ? `<img src="${esc(h.avatar)}" alt="">` : icon('user', 14)}
      <span>${esc(h.display)}</span>
      <button type="button" data-del="${esc(h.term)}" aria-label="${esc(t('close'))}">${icon('x', 12)}</button>
    </a>`).join('')
}

let suggestions = []
let suggestIndex = -1
/** Numéro de la frappe en cours. Valider ou choisir l'incrémente : une
 *  suggestion différée arrivée après coup ne rouvre plus la liste par-dessus
 *  les résultats. */
let suggestSeq = 0
/** Champ qui suggère maintenant : celui de l'onglet Streamer, ou celui de
 *  l'accueil (même liste de suggestions, mêmes touches). */
let suggestUi = { input: '#channel-input', box: '#channel-suggest' }

/** Le champ tapé devient celui qui suggère ; la liste de l'autre se ferme. */
function useSuggest(ui) {
  if (ui.box !== suggestUi.box) hideSuggest()
  suggestUi = ui
}

/** Recherche lancée d'un champ. Celui de l'accueil ouvre l'onglet Streamer,
 *  son champ rempli, comme un lien vers une chaîne. `live` : la suggestion
 *  choisie est en direct (champ du lecteur). */
function searchFrom(ui, raw, { live = false } = {}) {
  if (ui.watch) return searchFromWatch(raw, live)
  if (!ui.home) return searchChannel(raw)
  const text = String(raw || '').trim()
  if (!text) return
  $('#home-input').value = ''
  setTab('channel', { url: false })
  $('#channel-input').value = text
  return searchChannel(text)
}

async function suggestChannels(seq) {
  if (seq !== suggestSeq) return
  const ui = suggestUi
  const raw = $(ui.input).value
  const text = raw.trim()
  const word = text.split(/\s+/)[0] ?? ''
  // Champ de l'accueil : les catégories aussi (suggestion du 20/12), sur
  // tout le texte (« just chatting » a une espace) ; les chaînes, comme
  // ailleurs, seulement pour un mot seul (« chaîne mot-clé » sinon).
  const chans = Boolean(word) && !text.includes(' ') && word.length >= 2
  const cats = Boolean(ui.home) && text.length >= 2
  if (!chans && !cats) return hideSuggest()
  const local = chans ? store.history
    .filter((h) => h.type === 'channel' && h.term.toLowerCase().includes(word.toLowerCase()))
    .map((h) => ({ login: h.term, displayName: h.display, profileImageURL: h.avatar, stream: null })) : []
  const [remote, found] = await Promise.all([
    chans ? api.searchChannels(word).catch(() => []) : [],
    cats ? api.searchCategories(text).catch(() => []) : [],
  ])
  if (seq !== suggestSeq) return
  const seen = new Set()
  const people = [...local, ...remote].filter((s) => s?.login && !seen.has(s.login) && seen.add(s.login))
  const games = found.filter((c) => c?.id && !isCatHidden(c.id)).slice(0, 4).map((c) => ({ kind: 'cat', ...c }))
  suggestions = [...people.slice(0, games.length ? 5 : 7), ...games]
  suggestIndex = -1
  renderSuggest()
}

function renderSuggest() {
  const box = $(suggestUi.box)
  if (!suggestions.length) return hideSuggest()
  box.innerHTML = suggestions.map((s, i) => s.kind === 'cat' ? `
    ${i === 0 || suggestions[i - 1].kind !== 'cat' ? `<p class="suggest-head">${esc(t('nav_categories'))}</p>` : ''}
    <button type="button" class="suggest-row cat${i === suggestIndex ? ' active' : ''}" data-pick-cat="${i}">
      ${s.box ? `<img class="suggest-box" src="${esc(boxArt(s.box))}" alt="">` : `<span class="suggest-box placeholder">${icon('layers', 14)}</span>`}
      <span class="suggest-name">${esc(s.name)}</span>
      ${s.viewers != null ? `<span class="muted small">${esc(formatViewers(s.viewers))}</span>` : ''}
    </button>` : `
    <button type="button" class="suggest-row${i === suggestIndex ? ' active' : ''}" data-pick="${esc(s.login)}">
      ${s.profileImageURL ? `<img class="avatar xs" src="${esc(s.profileImageURL)}" alt="">` : `<span class="avatar xs placeholder">${icon('user', 14)}</span>`}
      <span class="suggest-name">${esc(s.displayName || s.login)}</span>
      ${isChannelHidden(s.login) ? `<span class="suggest-hidden" title="${esc(t('hidden_badge'))}">${icon('eyeOff', 14)}</span>` : ''}
      ${s.stream ? `<span class="pill live sm">${esc(formatViewers(s.stream.viewersCount))}</span>` : ''}
    </button>`).join('')
  box.hidden = false
}

function hideSuggest() { suggestSeq++; $(suggestUi.box).hidden = true; suggestions = [] }

function onSuggestKey(e) {
  if ($(suggestUi.box).hidden || !suggestions.length) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const n = suggestions.length
    suggestIndex = (suggestIndex + (e.key === 'ArrowDown' ? 1 : n - 1) + n) % n
    renderSuggest()
  } else if (e.key === 'Enter' && suggestIndex >= 0) {
    e.preventDefault()
    const s = suggestions[suggestIndex]
    if (s.kind === 'cat') pickCategory(s)
    else pickSuggestion(s.login)
  } else if (e.key === 'Escape') hideSuggest()
}

/** Catégorie choisie dans les suggestions de l'accueil : sa page, le champ vidé. */
function pickCategory(c) {
  $(suggestUi.input).value = ''
  hideSuggest()
  $(suggestUi.input).blur()
  setTab('categories', { url: false })
  openCategory(c)
}

/** Bouton × des champs de recherche (suggestion du 20/12) : il vide le
 *  texte et ce que la recherche affichait, d'un geste. Le × natif de Chrome
 *  et Safari (masqué dans styles.css) ne vidait que le texte, et Firefox
 *  n'en a pas. Le bouton suit aussi les valeurs posées par le code (lien
 *  vers une chaîne, suggestion choisie). */
function setupSearchClear() {
  const fields = [
    ['#home-input'],
    // Onglet Streamer : la page de la chaîne affichée part aussi (retour à
    // l'onglet vide, avec les chaînes récentes).
    ['#channel-input', () => {
      searchSeq++
      // Plus rien de la chaîne : son minuteur, et l'adresse (pagePath la lit).
      clearInterval(channelTimer)
      state.channel = null
      $('#channel-result').innerHTML = ''
      if (!$('#view-channel').hidden) setTab('channel')
    }],
    ['#watch-search-input'],
    ['#cat-search'],
    ['#top-tag'],
  ]
  const valueProp = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')
  for (const [sel, reset] of fields) {
    const input = $(sel)
    if (!input || input.dataset.clear) continue
    input.dataset.clear = '1'
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'search-clear'
    b.innerHTML = icon('x', 15)
    b.setAttribute('aria-label', t('search_clear'))
    b.title = t('search_clear')
    const sync = () => { b.hidden = !valueProp.get.call(input) }
    Object.defineProperty(input, 'value', {
      configurable: true,
      get() { return valueProp.get.call(this) },
      set(v) { valueProp.set.call(this, v); sync() },
    })
    input.addEventListener('input', sync)
    input.after(b)
    sync()
    // Le champ garde la main (pas de blur qui replierait celui du lecteur).
    b.addEventListener('mousedown', (e) => e.preventDefault())
    b.addEventListener('click', (e) => {
      e.preventDefault()
      e.stopPropagation()
      input.value = ''
      // Mêmes suites qu'un champ vidé à la main : suggestions fermées,
      // liste des catégories rechargée, tag du top retiré.
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('search', { bubbles: true }))
      reset?.()
      input.focus()
    })
  }
}

function pickSuggestion(login) {
  const live = Boolean(suggestions.find((s) => s.login === login)?.stream)
  $(suggestUi.input).value = login
  hideSuggest()
  searchFrom(suggestUi, login, { live })
}

/** Recherche lancée du lecteur (fb_mxcj5431) : une chaîne en direct choisie
 *  dans les suggestions s'ouvre à la place de la vidéo ; sinon (hors ligne,
 *  ou texte validé) sa page dans l'onglet Streamer, le lecteur réduit en bas. */
function searchFromWatch(raw, live) {
  const text = String(raw || '').trim()
  const input = $('#watch-search-input')
  input.value = ''
  input.blur()
  closeWatchSearch()
  if (!text) return
  const login = api.cleanLogin(text)
  if (live && login) return openLive(login)
  minimizeWatch({ url: false })
  setTab('channel', { url: false })
  $('#channel-input').value = text
  return searchChannel(text)
}

/** Petit écran : la loupe de l'en-tête du lecteur ouvre le champ par-dessus le titre. */
function openWatchSearch() {
  $('#watch .watch-head').classList.add('searching')
  $('#watch-search-input').focus()
}
function closeWatchSearch() { $('#watch .watch-head')?.classList.remove('searching') }

let searchSeq = 0
let followedRetried = false
async function searchChannel(raw, { tab } = {}) {
  const parts = String(raw || '').trim().split(/\s+/)
  // Un lien Twitch collé (« twitch.tv/xqc », « https://www.twitch.tv/xqc/clips »,
  // une VOD, un clip, une catégorie) : on ouvre ce qu'il désigne.
  const slug = api.clipSlugFrom(parts[0] ?? '')
  if (slug) return openClip(slug)
  const link = /(?:^|\/\/|\.)twitch\.tv(\/[^\s#]*)/i.exec(parts[0] ?? '')
  let route = null
  if (link) {
    try { const u = new URL(link[1], 'https://www.twitch.tv'); route = routeFrom(u.pathname, u.search) } catch {}
    if (route?.vod) return openVod(route.vod, undefined, { at: route.at })
    if (route?.category) return openCategoryBySlug(route.category)
    if (!route?.channel) return route?.tab && setTab(route.tab)
    tab ??= route.tab ?? undefined
  }
  const login = api.cleanLogin(route?.channel ?? parts[0])
  const keyword = parts.slice(1).join(' ').toLowerCase()
  const out = $('#channel-result')
  if (!login) { out.innerHTML = ''; return }

  out.innerHTML = `<div class="channel-hero skeleton"></div><div class="grid vods">${skeleton(8, 'vod')}</div>`
  const seq = ++searchSeq
  // Une requête en échec (réseau, Twitch et Worker injoignables) n'est pas
  // une chaîne introuvable : la page le disait pourtant. Mais quand Twitch
  // est bloqué, c'est le Worker qui répond pour les VODs, et son 404 (ou
  // 400, nom impossible) dit justement que la chaîne n'existe pas.
  let failed = false
  let unknown = false
  const miss = () => { failed = true; return null }
  // Jeux des 100 premières VODs, chapitres compris (filtre par jeu) : à
  // côté, sans retarder la page.
  const vodGames = api.getChannelVideoGames(login).catch(() => null)
  const [info, videos] = await Promise.all([
    api.getChannelInfo(login).catch(miss),
    api.getChannelVideos(login).catch((e) => {
      if (e?.status === 404 || e?.status === 400) unknown = true
      else failed = true
      return null
    }),
  ])
  if (seq !== searchSeq) return   // une recherche plus récente a pris la main
  if (!info && (!videos || videos.error)) {
    // Plus rien de la chaîne précédente : son minuteur relisait son direct
    // et pouvait réécrire cette page avec elle (un changement de langue aussi).
    clearInterval(channelTimer)
    state.channel = null
    paintRail()
    out.innerHTML = failed && !unknown
      ? retryState(t('err_network'), `data-action="retry-channel" data-raw="${esc(raw)}" data-retry-tab="${esc(tab ?? '')}"`)
      : emptyState(t('not_found'), 'search')
    return
  }
  if (tab) state.channelTab = tab
  else if (state.channel?.login !== login) state.channelTab = 'vods'
  state.channel = { login, info, videos: videos?.videos ?? [], vodsAfter: videos?.after ?? null, vodsMore: Boolean(videos?.more), vodsRefused: false,
    vodGame: '', vodGames: 'loading' }
  const ch = state.channel
  vodGames.then((map) => applyVodGames(ch, map))
  store.addHistory(login, 'channel', info?.displayName || login, { avatar: info?.profileImageURL || videos?.avatar || '' })
  pushSync()
  renderRecentChannels()
  if (state.tab === 'channel') go(channelPath(login))
  renderChannel(keyword)
  // Colonne : « Les spectateurs de … regardent aussi » de cette chaîne.
  paintRail()
}

// Onglets de la page streamer, comme sur Twitch.
const CHANNEL_TABS = [['vods', 'vods'], ['highlights', 'highlights'], ['playlists', 'playlists'], ['clips', 'clips'], ['schedule', 'sched_tab'], ['about', 'about']]

/** Charge le contenu de l'onglet à sa première ouverture. */
function loadChannelTab(tab) {
  if (tab === 'highlights') loadChannelHighlights()
  if (tab === 'playlists') loadChannelPlaylists()
  if (tab === 'clips') loadChannelClips()
  if (tab === 'schedule') renderChannelSchedule()
  if (tab === 'about') loadChannelAbout()
}

// ── Onglet « Planning » ──────────────────────────────────────────────────
// Prochains lives de la chaîne au jour et à l'heure de l'appareil : durée,
// titre, catégorie, créneaux répétés ou annulés, vacances. Comme dans l'app,
// l'onglet n'apparaît que si la chaîne a un planning, et la page d'une
// chaîne hors ligne en reprend le prochain live.
const SCHEDULE_TTL = 10 * 60_000

/** Créneaux pas encore finis (une heure comptée sans fin connue). */
const upcomingSegments = (s, now = Date.now()) => (s?.segments ?? []).filter((g) => (g.end ?? g.start + 3_600_000) > now)
/** Vacances en cours ou à venir. */
const activeVacation = (s, now = Date.now()) => (s?.vacation?.end > now ? s.vacation : null)
/** Quelque chose à montrer : un créneau à venir, ou des vacances. */
const hasSchedule = (s) => Boolean(upcomingSegments(s).length || activeVacation(s))

/** Planning de la chaîne affichée, demandé une fois (gardé 10 min). Tant
 *  qu'il n'est pas là, `schedule` vaut undefined ; null si Twitch n'a pas
 *  répondu. */
async function loadChannelSchedule() {
  const ch = state.channel
  if (!ch || ch.schedule !== undefined || ch.scheduleLoading) return
  state.scheduleCache ??= new Map()
  const hit = state.scheduleCache.get(ch.login)
  if (hit && Date.now() - hit.at < SCHEDULE_TTL) {
    ch.schedule = hit.schedule
    return showChannelSchedule()
  }
  ch.scheduleLoading = true
  const schedule = await api.getChannelSchedule(ch.login, ch.info?.id).catch(() => null)
  ch.scheduleLoading = false
  if (schedule) state.scheduleCache.set(ch.login, { schedule, at: Date.now() })
  if (state.channel !== ch) return
  ch.schedule = schedule
  showChannelSchedule()
}

/** Ce que le planning donne à voir : l'onglet (affiché aussi quand c'est
 *  celui de l'adresse), la ligne « Prochain live » d'une chaîne hors ligne
 *  et le contenu de l'onglet. */
function showChannelSchedule() {
  const s = state.channel?.schedule
  const btn = $('#channel-tabs [data-ctab="schedule"]')
  if (btn) btn.hidden = !hasSchedule(s) && state.channelTab !== 'schedule'
  const next = $('#channel-next')
  if (next) {
    const line = scheduleHeadline(s)
    next.hidden = !line
    next.innerHTML = line ? `${icon(line.icon, 14)}<span>${esc(line.text)}</span>` : ''
  }
  renderChannelSchedule()
}

/** Contenu de l'onglet : les vacances en tête, puis vingt créneaux au plus
 *  (quatre semaines d'un planning chargé). */
function renderChannelSchedule() {
  const box = $('#channel-schedule')
  const s = state.channel?.schedule
  if (!box) return
  if (s === undefined) { box.innerHTML = `<p class="muted small">${esc(t('loading'))}</p>`; return }
  if (!s) { box.innerHTML = emptyState(t('err_loading'), 'refresh'); return }
  const now = Date.now()
  const list = upcomingSegments(s, now).slice(0, 20)
  const v = activeVacation(s, now)
  box.innerHTML = `
    ${v ? `<p class="sched-vacation">${icon('plane', 16)}<span>${esc(vacationText(v))}</span></p>` : ''}
    ${list.length ? `<ol class="sched-list">${list.map(scheduleRow).join('')}</ol>
      <p class="muted small sched-hint">${icon('clock', 14)}<span>${esc(t('sched_local_hint'))}</span></p>` : emptyState(t('sched_none'), 'calendar')}`
}

/** Un créneau : le jour façon calendrier, puis titre, heures et durée,
 *  catégorie, répétition ou annulation. */
function scheduleRow(g) {
  const date = new Date(g.start)
  const day = scheduleDay(g.start)
  let when = `${day.charAt(0).toUpperCase()}${day.slice(1)} · ${scheduleTime(g.start)}`
  if (g.end > g.start) when += ` – ${scheduleTime(g.end)} · ${segmentLength(g.end - g.start)}`
  // Sans titre : sa catégorie (alors pas répétée dessous), sinon « Live prévu ».
  const title = g.title || g.category || t('sched_untitled')
  const meta = [
    g.category && g.title ? `<span class="hero-game">${icon('gamepad', 13)} ${gameLink(g.categoryId, g.category)}</span>` : '',
    g.recurring ? `<span class="pill sm sched-weekly">${esc(t('sched_weekly'))}</span>` : '',
    g.canceled ? `<span class="pill sm sched-canceled">${esc(t('sched_canceled'))}</span>` : '',
  ].join('')
  return `<li class="sched-row${g.canceled ? ' canceled' : ''}">
    <div class="sched-date"><span>${esc(date.toLocaleDateString(lang(), { weekday: 'short' }))}</span><b>${esc(date.getDate())}</b></div>
    <div class="sched-body">
      <p class="sched-title">${esc(title)}</p>
      <p class="sched-when muted">${esc(when)}</p>
      ${meta ? `<p class="sched-meta">${meta}</p>` : ''}
    </div>
  </li>`
}

/** Jour d'un créneau dans la langue du site : « aujourd'hui », « demain »,
 *  « mardi » dans la semaine, « mardi 28 oct. » au-delà. */
function scheduleDay(ms) {
  const midnight = (x) => new Date(x).setHours(0, 0, 0, 0)
  const days = Math.round((midnight(ms) - midnight(Date.now())) / 86_400_000)
  if (days === 0) return t('sched_today')
  if (days === 1) return t('sched_tomorrow')
  return new Date(ms).toLocaleDateString(lang(), days > 1 && days < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'short' })
}

/** Heure d'un créneau, en 12 h ou 24 h comme celle du chat. */
const scheduleTime = (ms) => timeLabel(ms, store.prefs.timeFormat)

/** Durée d'un créneau dans la langue du site : « 3 h », « 3 h 30 min »,
 *  « 45 min » (« 3 hr 30 min » en anglais). Elle restait en français. */
function segmentLength(ms) {
  const min = Math.round(ms / 60_000)
  const h = Math.floor(min / 60)
  const m = min % 60
  const fmt = (n, unit) => {
    try { return new Intl.NumberFormat(lang(), { style: 'unit', unit, unitDisplay: 'short' }).format(n) } catch { return `${n} ${unit === 'hour' ? 'h' : 'min'}` }
  }
  if (!h) return fmt(m, 'minute')
  return m ? `${fmt(h, 'hour')} ${fmt(m, 'minute')}` : fmt(h, 'hour')
}

/** Ligne d'une chaîne hors ligne : ses vacances en cours, sinon « Prochain
 *  live : mardi · 20:00 ». null sans rien de prévu. */
function scheduleHeadline(s) {
  const now = Date.now()
  const v = activeVacation(s, now)
  if (v && v.start <= now) return { icon: 'plane', text: vacationText(v) }
  const next = upcomingSegments(s, now).find((g) => !g.canceled)
  return next ? { icon: 'calendar', text: t('sched_next', { d: `${scheduleDay(next.start)} · ${scheduleTime(next.start)}` }) } : null
}

/** « En vacances jusqu'au 28 oct. », ou « du 20 oct. au 28 oct. » à venir. */
function vacationText(v) {
  const day = (ms) => new Date(ms).toLocaleDateString(lang(), { day: 'numeric', month: 'short' })
  return v.start <= Date.now()
    ? t('sched_vacation_until', { d: day(v.end) })
    : t('sched_vacation_range', { a: day(v.start), b: day(v.end) })
}

// ── Onglet « À propos » ──────────────────────────────────────────────────
// Ce qu'on trouve sous le lecteur sur Twitch : description, followers,
// réseaux, et les panneaux du streamer (image, lien, texte).
async function loadChannelAbout() {
  const login = state.channel?.login
  if (!login || !$('#channel-about')) return
  state.aboutCache ??= new Map()
  let about = state.aboutCache.get(login)
  if (!about) {
    $('#channel-about').innerHTML = `<p class="muted small">${esc(t('loading'))}</p>`
    about = await api.getChannelAbout(login).catch(() => null)
    if (about) state.aboutCache.set(login, about)
  }
  const box = $('#channel-about')
  if (state.channel?.login !== login || !box) return
  if (!about) { box.innerHTML = emptyState(t('err_loading'), 'refresh'); return }
  const name = state.channel.info?.displayName || login
  box.innerHTML = `
    <div class="about-card">
      <h3>${esc(t('about_channel', { u: name }))}</h3>
      ${about.followers != null ? `<p class="about-followers"><b>${esc(formatViewers(about.followers))}</b> ${esc(t('followers'))}</p>` : ''}
      ${about.description ? `<p class="about-desc">${linkifyHtml(about.description)}</p>` : `<p class="muted small">${esc(t('about_empty'))}</p>`}
      ${about.socials.length ? `<div class="about-socials">${about.socials.map((s) => `
        <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${icon(socialIcon(s.name), 15)}<span>${esc(s.title || s.name)}</span></a>`).join('')}</div>` : ''}
    </div>
    ${about.panels.length ? `<div class="panels">${about.panels.map(panelCard).join('')}</div>` : ''}`
}

/** Icône d'un réseau (celles du site, sinon un lien générique). */
function socialIcon(name) {
  const n = String(name).toLowerCase()
  return n === 'discord' ? 'discord' : n === 'github' ? 'github' : n === 'twitch' ? 'twitch' : 'external'
}

function panelCard(p) {
  const img = p.imageURL ? `<img src="${esc(p.imageURL)}" alt="${esc(p.title || '')}" loading="lazy" decoding="async">` : ''
  const link = /^https?:\/\//i.test(p.linkURL ?? '') ? p.linkURL : ''
  return `<article class="panel">
    ${img ? (link ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${img}</a>` : img) : ''}
    ${p.title ? `<h4>${esc(p.title)}</h4>` : ''}
    ${p.description ? `<div class="panel-text">${panelMarkdown(p.description)}</div>` : ''}
  </article>`
}

/** Le texte des panneaux est du Markdown simple (liens, gras, titres,
 *  listes) : rendu après échappement, sans HTML étranger. */
function panelMarkdown(text) {
  // \u0000 sert de repère aux liens mis de côté (panelInline).
  return String(text).replace(/\u0000/g, '').split('\n').map((line) => {
    // Citation (« > ») : le chevron saute, le texte reste.
    const plain = line.replace(/^\s*>\s?/, '')
    const heading = /^#{1,6}\s+(.*)$/.exec(plain)
    const item = /^\s*[-*+]\s+(.*)$/.exec(plain)
    const html = panelInline(heading ? heading[1] : item ? item[1] : plain)
    if (heading) return `<b class="panel-h">${html}</b>`
    if (item) return `<span class="panel-li">• ${html}</span>`
    return html
  }).join('<br>')
}

/** Une ligne : liens [texte](https://…), liens nus et gras. Les liens sont mis
 *  de côté pendant le gras, qui ne touche ainsi jamais une adresse. */
function panelInline(body) {
  const links = []
  const keep = (a) => `\u0000${links.push(a) - 1}\u0000`
  const bold = (html) => html.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/__(.+?)__/g, '<b>$1</b>')
  const bare = (s) => linkifyHtml(s).replace(/<a [^>]*>.*?<\/a>/g, keep)
  let html = ''
  let last = 0
  // Une image (![…](…)) devient un simple lien.
  for (const m of body.matchAll(/!?\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/gi)) {
    html += bare(body.slice(last, m.index))
    html += keep(`<a href="${esc(m[2])}" target="_blank" rel="noopener noreferrer">${bold(esc(m[1] || m[2]))}</a>`)
    last = m.index + m[0].length
  }
  html += bare(body.slice(last))
  return bold(html).replace(/\u0000(\d+)\u0000/g, (_, i) => links[Number(i)])
}

function setChannelTab(tab) {
  state.channelTab = tab
  if (state.channel) go(channelPath(state.channel.login, tab), { replace: true })
  for (const b of $$('#channel-tabs [data-ctab]')) b.classList.toggle('active', b.dataset.ctab === tab)
  for (const p of $$('[data-cpanel]')) p.hidden = p.dataset.cpanel !== tab
  loadChannelTab(tab)
}

async function loadChannelHighlights() {
  const login = state.channel?.login
  const box = $('#channel-highlights')
  if (!login || !box) return
  state.highlightCache ??= new Map()
  let list = state.highlightCache.get(login)
  if (!list) {
    box.innerHTML = skeleton(4, 'vod')
    list = await api.getHighlights(login).catch(() => null)
    if (list) state.highlightCache.set(login, list)
  }
  if (state.channel?.login !== login || !$('#channel-highlights')) return
  const name = state.channel.info?.displayName || login
  // Chargement en échec : pas « aucun temps fort », et de quoi réessayer.
  $('#channel-highlights').innerHTML = !list ? retryState(t('err_loading'), 'data-action="retry-highlights"')
    : list.length ? list.map((v) => vodCard(v, name)).join('') : emptyState(t('no_highlights'), 'film')
}

// ── VODs non listées (supprimées ou masquées) ──────────────────────────────
// Une source externe connaît chaque diffusion récente : celles sans VOD dans
// la liste de Twitch ont une VOD supprimée ou masquée. Elles sont rangées à
// leur date parmi les VODs, marquées « VOD non listée », et reconstruites au
// clic. Leur liste arrive après les VODs : la grille ne l'attend pas.
const SAME_STREAM = 15 * 60_000

async function loadUnlisted(login) {
  state.recoverCache ??= new Map()
  state.recoverDown ??= new Set()
  if (!state.recoverCache.has(login)) {
    const data = await api.getRecoverableStreams(login).catch(() => null)
    // Source indisponible (ou Worker injoignable) : ce n'est pas « rien à
    // récupérer ». Pas gardé, pour réessayer à la prochaine ouverture de la
    // chaîne, et la page le dit.
    if (!data || data.unavailable) state.recoverDown.add(login)
    else {
      state.recoverDown.delete(login)
      state.recoverCache.set(login, data)
    }
  }
  if (state.channel?.login === login) renderVodGrid()
}

/** Diffusions sans VOD listée. Une VOD les couvre si sa vignette porte leur
 *  id de diffusion, ou si elle commence à la même heure (vignette « en cours
 *  de traitement »). Les VODs arrivent par pages de 100 : tant que Twitch
 *  en a d'autres, une diffusion plus ancienne que la dernière chargée reste
 *  de côté, sa VOD est peut-être dans la suite. */
function unlistedStreams() {
  const ch = state.channel
  const streams = state.recoverCache?.get(ch?.login)?.streams ?? []
  if (!streams.length) return []
  const dated = ch.videos.map((v) => ({ v, t: Date.parse(v.publishedAt) })).filter((x) => Number.isFinite(x.t))
  const oldest = ch.vodsMore && dated.length ? Math.min(...dated.map((x) => x.t)) : -Infinity
  // Le direct en cours a sa propre page : pas une VOD perdue.
  const liveStart = Date.parse(ch.info?.stream?.createdAt)
  return streams.filter((s) => {
    const start = s.epoch * 1000
    if (dated.some(({ v, t }) => String(v.previewThumbnailURL ?? '').includes(`_${s.streamID}_`) || Math.abs(t - start) < SAME_STREAM)) return false
    if (Number.isFinite(liveStart) && Math.abs(liveStart - start) < SAME_STREAM) return false
    return start >= oldest - SAME_STREAM
  })
}

function unlistedCard(s) {
  const id = `recovered-${s.streamID}`
  const length = store.getLength(id)
  const ratio = length ? Math.min(1, store.getProgress(id) / length) : 0
  const dateStr = new Date(s.epoch * 1000).toLocaleDateString(lang(), { day: 'numeric', month: 'short', year: 'numeric' })
  return `
    <article class="card vod-card unlisted" tabindex="0" role="button" data-recover data-login="${esc(s.login)}" data-stream="${esc(s.streamID)}" data-epoch="${esc(s.epoch)}" data-title="${esc(s.title || '')}">
      <div class="thumb">
        <span class="unlisted-ic">${icon('eyeOff', 26)}</span>
        <span class="pill unlisted-pill">${esc(t('unlisted_vod'))}</span>
        ${s.duration ? `<span class="pill duration">${esc(formatDuration(s.duration))}</span>` : ''}
        ${ratio > 0.01 ? `<span class="progress"><span style="width:${(ratio * 100).toFixed(1)}%"></span></span>` : ''}
      </div>
      <div class="card-body">
        <div class="card-text">
          <h3 title="${esc(s.title || '')}">${esc(s.title || s.login)}</h3>
          <p class="meta">${esc([dateStr, s.game].filter(Boolean).join(' · '))}</p>
        </div>
      </div>
    </article>`
}

/** Jeux des VODs chargées, chapitres compris (getChannelVideoGames), du
 *  plus présent au moins présent : [{ id, name, n }]. */
function vodGameList(ch) {
  const all = new Map()
  for (const v of ch.videos) {
    for (const g of Array.isArray(v.games) ? v.games : []) {
      const x = all.get(g.id)
      if (x) x.n++
      else all.set(g.id, { ...g, n: 1 })
    }
  }
  return [...all.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, lang()))
}

/** Menu « Tous les jeux » des VODs (demande n° 7) : affiché une fois les
 *  jeux des chapitres connus, s'il y en a au moins deux. Refait seulement
 *  quand sa liste change : la grille est refaite à chaque frappe du
 *  mot-clé. */
function paintVodGames(ch, games = vodGameList(ch)) {
  const box = $('#vod-game-box')
  const sel = $('#vod-game')
  if (!box || !sel) return
  box.hidden = ch.vodGames !== 'ok' || (games.length < 2 && !ch.vodGame)
  const sig = `${ch.vodGame}|${games.map((g) => `${g.id}:${g.n}`).join(',')}`
  if (sel.dataset.sig === sig) return
  sel.dataset.sig = sig
  sel.innerHTML = `<option value="">${esc(t('vod_games_all'))}</option>${games.map((g) => `<option value="${esc(g.id)}"${g.id === ch.vodGame ? ' selected' : ''}>${esc(g.name)} (${g.n})</option>`).join('')}`
}

/** Jeux des 100 premières VODs arrivés, à côté de la liste (searchChannel).
 *  Sans eux (Twitch injoignable depuis le navigateur, refus), le menu ne
 *  s'affiche pas : le champ `game` seul ne donne que la première catégorie
 *  de chaque VOD, un filtre faux. */
function applyVodGames(ch, map) {
  if (state.channel !== ch) return
  ch.vodGames = map ? 'ok' : 'off'
  if (map) {
    for (const v of ch.videos) {
      const g = map.get(String(v.id))
      if (g) v.games = g
    }
  }
  paintVodGames(ch)
}

/** Grille des VODs, non listées comprises, filtrée par le mot-clé (titre ou
 *  date) et par le jeu choisi. Refaite à la frappe, au choix d'un jeu et à
 *  l'arrivée des non listées. */
function renderVodGrid() {
  const ch = state.channel
  const grid = $('#channel-vods')
  if (!grid || !ch) return
  const keyword = ($('#vod-filter')?.value ?? '').trim().toLowerCase()
  const name = ch.info?.displayName || ch.login
  const unlisted = unlistedStreams()
  // Jeu choisi : les VODs où il passe, chapitres compris (comme le filtre de
  // Twitch) ; les non listées par le nom de leur jeu, seul connu de leur
  // source.
  const games = vodGameList(ch)
  const game = (ch.vodGames === 'ok' && games.find((g) => g.id === ch.vodGame)) || null
  if (!game) ch.vodGame = ''
  paintVodGames(ch, games)
  const gameName = game ? game.name.toLowerCase() : ''
  const inGame = (v) => !game || (Array.isArray(v.games) && v.games.some((g) => g.id === game.id))
  const unlistedInGame = (s) => !game || String(s.game ?? '').trim().toLowerCase() === gameName
  // Date : au format court des cartes (« 5 oct. 2026 ») comme au format
  // numérique (« 05/10/2026 »), sans le point des mois abrégés — taper
  // « oct » ou « 5 oct 2026 » ne trouvait rien.
  const plain = (s) => s.toLowerCase().replace(/\.(?=\s|$)/g, '')
  const wanted = plain(keyword)
  const dateText = (ms) => {
    const d = new Date(ms)
    return plain(`${d.toLocaleDateString(lang())} ${d.toLocaleDateString(lang(), { day: 'numeric', month: 'short', year: 'numeric' })}`)
  }
  const match = (title, ms) => !keyword || String(title ?? '').toLowerCase().includes(keyword)
    || dateText(ms).includes(wanted)
  const items = [
    ...ch.videos.filter(inGame).map((v) => ({ t: Date.parse(v.publishedAt) || 0, title: v.title, html: () => vodCard(v, name) })),
    ...unlisted.filter(unlistedInGame).map((s) => ({ t: s.epoch * 1000, title: s.title, html: () => unlistedCard(s) })),
  ].filter((x) => match(x.title, x.t)).sort((a, b) => b.t - a.t)
  grid.innerHTML = items.length ? items.map((x) => x.html()).join('') : (keyword || game ? '' : emptyState(t('no_vod'), 'film'))
  const count = $('#vod-filter-count')
  if (count) {
    let text = ''
    if (game) text = t(keyword ? 'vod_game_count_k' : 'vod_game_count', { n: items.length, g: game.name, k: keyword })
    else if (keyword) text = items.length ? t('filter_count', { n: items.length, k: keyword }) : t('filter_none', { k: keyword })
    // Jeu choisi : parmi les VODs chargées seulement, la suite peut en avoir.
    if (game && ch.vodsAfter && !ch.vodsRefused) text += ` · ${t('vod_game_partial')}`
    count.hidden = !text
    count.textContent = text
  }
  const hint = $('#unlisted-hint')
  if (hint) {
    const down = !unlisted.length && Boolean(state.recoverDown?.has(ch.login))
    hint.hidden = !unlisted.length && !down
    $('span', hint).textContent = t(down ? 'unlisted_unavailable' : 'unlisted_hint')
  }
  const more = $('#channel-vods-more')
  if (more) setMore(more, vodsMoreHtml(ch))
}

/** Sous les VODs : « Charger plus » tant que Twitch en a d'autres. S'il
 *  refuse la suite (ou si seul le Worker a répondu, qui ne sait pas la
 *  donner), un mot pour le dire : se connecter n'y changerait rien, il n'y
 *  a pas de secours Helix pour les VODs. */
function vodsMoreHtml(ch) {
  if (ch.vodsAfter && !ch.vodsRefused) return `<button class="btn ghost" type="button" data-action="vods-more"${ch.vodsLoading ? ' disabled' : ''}>${esc(t('load_more'))}</button>`
  return ch.vodsMore ? `<p class="muted small">${esc(t('more_unavailable'))}</p>` : ''
}

/** 100 VODs de plus (Client-ID Android, sans compte), fusionnées et triées
 *  avec les non listées par renderVodGrid. Leurs jeux (chapitres compris)
 *  sont demandés en même temps, au même curseur, sauf si ceux de la
 *  première page n'ont pas pu l'être (pas de filtre par jeu). */
async function loadMoreVods() {
  const ch = state.channel
  if (!ch?.vodsAfter || ch.vodsRefused || ch.vodsLoading) return
  ch.vodsLoading = true
  const btn = $('#channel-vods-more button')
  if (btn) btn.disabled = true
  const [page, games] = await Promise.all([
    api.getChannelVideosAfter(ch.login, ch.vodsAfter).catch(() => null),
    ch.vodGames !== 'off' ? api.getChannelVideoGames(ch.login, ch.vodsAfter).catch(() => null) : null,
  ])
  ch.vodsLoading = false
  // Une autre chaîne ouverte entre-temps : cette page n'est pas la sienne.
  if (state.channel !== ch) return
  if (!page) {
    toast(t('err_loading'), 'error')
  } else if (page.refused) {
    ch.vodsRefused = true
  } else {
    const known = new Set(ch.videos.map((v) => v.id))
    const fresh = page.videos.filter((v) => !known.has(v.id))
    for (const v of fresh) {
      const g = games?.get(String(v.id))
      if (g) v.games = g
    }
    ch.videos.push(...fresh)
    ch.vodsAfter = page.after
    ch.vodsMore = page.more
  }
  renderVodGrid()
}

/** Reconstruit une VOD non listée puis la lit. Si le CDN ne la sert plus,
 *  sa carte le dit ; un nouveau clic retente. */
async function recoverAndPlay(card) {
  if (card.classList.contains('busy')) return
  const { login, stream, epoch, title } = card.dataset
  const pill = card.querySelector('.unlisted-pill')
  card.classList.add('busy')
  card.classList.remove('gone')
  if (pill) pill.textContent = t('recover_resolving')
  try {
    const r = await api.resolveRecovery(login, stream, Number(epoch))
    if (!r?.links || !Object.keys(r.links).length) throw new Error('none')
    playRecovered({ login, stream, epoch: Number(epoch), title }, r.links)
  } catch (e) {
    card.classList.add('gone')
    toast(t('recover_failed'), 'error')
  } finally {
    card.classList.remove('busy')
    if (pill) pill.textContent = t(card.classList.contains('gone') ? 'unlisted_gone' : 'unlisted_vod')
  }
}

/** Titre d'un direct, d'une VOD ou d'un clip sous le lecteur : texte échappé,
 *  avec les @pseudo (« playing with @test ») en liens vers leur chaîne (carte
 *  de deputize7538, 22/11). Comme le pseudo du lecteur, un clic ouvre la
 *  chaîne et passe la vidéo en mini-lecteur (data-channel, bindGlobal). Pas
 *  d'adresse e-mail : il faut un blanc ou une ponctuation avant le @. */
function titleHtml(text) {
  // Après une apostrophe ou un guillemet (déjà échappés en &#39; / &quot;) :
  // lié aussi (« avec '@test' » restait du texte).
  return esc(text).replace(/(^|&#39;|&quot;|[^\w@&;])@([a-z0-9_]{3,25})\b/gi, (_, before, login) => {
    const l = login.toLowerCase()
    return `${before}<a class="title-mention" href="/${l}" data-channel="${l}">@${login}</a>`
  })
}

/** Où reprendre une VOD. Finie (ou presque), elle repart du début plutôt que
 *  de se terminer aussitôt. */
function resumePoint(vodId, length) {
  const at = store.getProgress(vodId)
  return at < 10 || (length && at > length - 30) ? 0 : at
}

/** Lit une VOD reconstruite. Son état garde la chaîne, la diffusion et son
 *  heure : sans elles, « Actualiser » redemandait « recovered-… » comme une
 *  VOD (refusé), le téléchargement n'avait pas de nom de chaîne et les
 *  signalements ne disaient pas laquelle. */
function playRecovered(rec, links) {
  const { login, stream, epoch, title } = rec
  stopPlayback()
  // Pas de « Tout lire » en cours : à la fin, la première vidéo d'une
  // playlist ouverte avant se lançait.
  state.playlist = null
  state.watch = { kind: 'vod', id: `recovered-${stream}`, info: null, links, recovered: true, login, stream, epoch, title }
  const tok = state.watch
  // Reprise comme une VOD (fb_mxpreyr3) : sa position était gardée, jamais relue.
  const startAt = resumePoint(tok.id, store.getLength(tok.id))
  // Pas d'adresse à partager : une VOD reconstruite garde celle de la page.
  showWatch('vod', title || login)
  if (state.watch !== tok) return
  $('#watch-loading').hidden = true
  player.load({ links, kind: 'vod', startAt })
  if (startAt) toast(t('resume_at', { t: formatClock(startAt) }))
  setWatchTitle(title || login)
  $('#mini-title').textContent = title || login
  setWatchChannel(login)
  setHeading({ name: login, title: title || '' })
  // À télécharger avant qu'elle ne quitte le CDN.
  $('#watch-info').innerHTML = `
    <div class="wi-text"><h1 title="${esc(title || login)}">${titleHtml(title || login)}</h1></div>
    <div class="wi-actions">
      <button class="btn ghost sm" type="button" data-action="vod-download">${icon('download', 16)}<span>${esc(t('dl_download'))}</span></button>
      <button class="btn ghost sm" type="button" data-action="open-in">${icon('external', 16)}<span>${esc(t('open_in'))}</span></button>
    </div>`
}

/** « Actualiser » sur une VOD reconstruite : reconstruite de nouveau. */
async function retryRecovered(w) {
  $('#watch').classList.remove('error')
  $('#watch-loading').hidden = false
  try {
    const r = await api.resolveRecovery(w.login, w.stream, w.epoch)
    if (state.watch !== w) return
    if (r?.links && Object.keys(r.links).length) return playRecovered(w, r.links)
    showWatchError(t('recover_failed'))
  } catch (e) {
    // 404 : le CDN ne la sert plus ; sans statut : aucun Worker joignable.
    if (state.watch === w) showWatchError(e?.status ? t('recover_failed') : t('err_network'))
  }
}

function renderChannel(keyword = '') {
  const { login, info, videos } = state.channel
  const tab = state.channelTab ?? 'vods'
  watchChannelLive()
  const name = info?.displayName || login
  const avatar = info?.profileImageURL || ''
  const live = info?.stream
  let status = ''
  if (live) {
    status = `
      <div class="hero-live">
        <div class="hero-badges">
          <span class="pill live">${esc(t('live_now'))}</span>
          <span class="muted">${icon('eye', 14)} <span id="channel-viewers">${esc(formatViewers(live.viewersCount))}</span></span>
          <span class="muted">${icon('clock', 14)} <span id="channel-uptime">${esc(uptimeSince(live.createdAt))}</span></span>
        </div>
        <p class="hero-title">${esc(live.title)}</p>
        ${live.game ? `<p class="hero-game">${icon('gamepad', 14)} ${gameLink(live.game.id, live.game.displayName)}</p>` : ''}
        <div class="hero-btns">
          <button class="btn primary" type="button" data-live="${esc(login)}">${icon('play', 16)}<span>${esc(t('watch_live'))}</span></button>
          <button class="btn ghost${multi.has(login) ? ' on' : ''}" type="button" data-multi-add="${esc(login)}" data-multi-name="${esc(name)}" title="${esc(t(multi.has(login) ? 'multi_remove' : 'multi_add'))}">${icon('grid', 16)}<span>${esc(t('multi_title'))}</span></button>
        </div>
      </div>
      <div class="hero-thumb hero-preview" id="channel-preview" data-live="${esc(login)}">
        <img src="${esc(live.previewImageURL)}" alt="">
        <video muted playsinline disablepictureinpicture aria-hidden="true"></video>
        <button class="hero-sound" type="button" hidden aria-pressed="false" aria-label="${esc(t('unmute'))}">${icon('mute', 16)}${icon('volume', 16)}</button>
      </div>`
  } else {
    const last = videos[0]
    const lastStart = info?.lastBroadcast?.startedAt
    const since = offlineFor(last?.publishedAt, last?.lengthSeconds, lastStart)
    const sinceDate = offlineDate(last?.publishedAt, last?.lengthSeconds, lastStart)
    status = `
      <div class="hero-live">
        <div class="hero-badges"><span class="pill off">${esc(t('offline'))}</span>
        ${since ? `<span class="muted">${esc(t('offline_since', { t: since }))} · ${esc(sinceDate)}</span>` : ''}</div>
        ${info?.broadcastSettings?.title ? `<p class="hero-title muted">${esc(info.broadcastSettings.title)}</p>` : ''}
        <button type="button" class="hero-next" id="channel-next" data-ctab="schedule" hidden></button>
        <div class="hero-btns">
          <button class="btn ghost sm" type="button" data-action="offline-chat" data-login="${esc(login)}" title="${esc(t('offline_chat_sub'))}">${icon('chat', 16)}<span>${esc(t('chat'))}</span></button>
          <button class="btn ghost sm" type="button" data-action="bot-commands" data-login="${esc(login)}">${icon('terminal', 16)}<span>${esc(t('bot_commands'))}</span></button>
        </div>
      </div>`
  }

  $('#channel-result').innerHTML = `
    <section class="channel-hero${live ? ' is-live' : ''}">
      <div class="hero-id">
        ${avatar ? `<img class="avatar lg${live ? ' ring' : ''}" src="${esc(avatar)}" alt="">` : ''}
        <div><h2>${esc(name)}</h2><p class="muted">@${esc(login)}</p></div>
        ${isOwnChannel(login) ? '' : `<button class="btn ghost sm follow-local${isLocallyFollowed(login) ? ' on' : ''}" type="button" data-action="follow-local" data-follow="${esc(login)}" title="${esc(t('follow_local_sub'))}">${followLocalInner(isLocallyFollowed(login))}</button>`}
        <span class="hide-slot" id="channel-hidden-slot" data-login="${esc(login)}">${channelHiddenBadge(login)}</span>
      </div>
      ${status}
    </section>
    <div class="segmented channel-tabs" id="channel-tabs">
      ${CHANNEL_TABS.map(([id, k]) => `<button type="button" data-ctab="${id}" class="${tab === id ? 'active' : ''}"${id === 'schedule' && tab !== id && !hasSchedule(state.channel.schedule) ? ' hidden' : ''}>${esc(t(k))}</button>`).join('')}
    </div>
    <section class="block" data-cpanel="vods" ${tab === 'vods' ? '' : 'hidden'}>
      <div class="block-head">
        <h2>${icon('film', 18)}<span>${esc(t('vods'))}</span></h2>
        <div class="vod-tools">
          <label class="cat-lang vod-game" id="vod-game-box" title="${esc(t('vod_game_filter'))}" hidden>${icon('gamepad', 15)}<select id="vod-game" aria-label="${esc(t('vod_game_filter'))}"></select></label>
          <label class="filter">${icon('search', 16)}<input id="vod-filter" type="search" value="${esc(keyword)}" placeholder="${esc(t('search'))}…"></label>
        </div>
      </div>
      <p class="muted filter-count" id="vod-filter-count" hidden></p>
      <p class="muted small unlisted-hint" id="unlisted-hint" hidden>${icon('eyeOff', 14)}<span>${esc(t('unlisted_hint'))}</span></p>
      <div class="grid vods" id="channel-vods"></div>
      <div class="load-more" id="channel-vods-more"></div>
    </section>
    <section class="block" data-cpanel="highlights" ${tab === 'highlights' ? '' : 'hidden'}>
      <div class="grid vods" id="channel-highlights"></div>
    </section>
    <section class="block" data-cpanel="playlists" id="channel-playlists" ${tab === 'playlists' ? '' : 'hidden'}></section>
    <section class="block" data-cpanel="clips" ${tab === 'clips' ? '' : 'hidden'}>
      <div class="block-head">
        <div class="segmented sm">
          ${[['LAST_DAY', 'period_day'], ['LAST_WEEK', 'period_week'], ['LAST_MONTH', 'period_month'], ['ALL_TIME', 'period_all']]
            .map(([p, k]) => `<button type="button" data-clip-period="${p}" class="${(state.clipPeriod ?? 'LAST_WEEK') === p ? 'active' : ''}">${esc(t(k))}</button>`).join('')}
        </div>
      </div>
      <div class="grid vods" id="channel-clips"></div>
      <div class="load-more" id="channel-clips-more"></div>
    </section>
    <section class="block" data-cpanel="schedule" ${tab === 'schedule' ? '' : 'hidden'}>
      <div id="channel-schedule"></div>
    </section>
    <section class="block" data-cpanel="about" ${tab === 'about' ? '' : 'hidden'}>
      <div id="channel-about"></div>
    </section>`
  // Direct : son aperçu muet par-dessus la miniature (chanpreview.js).
  if (live) startChannelPreview($('#channel-preview'), login)
  else stopChannelPreview()
  loadChannelTab(tab)
  // Planning : l'onglet et la ligne « Prochain live », s'il y en a un.
  showChannelSchedule()
  loadChannelSchedule()
  renderVodGrid()
  loadUnlisted(login)

  // Seule la grille est refaite à la frappe : le champ garde son focus.
  $('#vod-filter').addEventListener('input', debounce(renderVodGrid, 200))
  $('#vod-game').addEventListener('change', (e) => {
    if (!state.channel) return
    state.channel.vodGame = e.target.value
    renderVodGrid()
  })
}

/** Commandes des bots d'une chaîne hors ligne : la liste du chat
 *  (botcmds.js) dans une feuille. Sans champ de message, un clic copie la
 *  commande. Elle n'existait que dans le chat, donc pendant un direct. */
function openBotCommandsSheet(login) {
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('bot_commands'))}</h2><button class="icon-btn" type="button" data-sheet-close aria-label="${esc(t('close'))}">${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('bot_commands_copy_hint'))}</p>
    <div class="bot-cmds-sheet"></div>`)
  const sheet = $('#sheet')
  sheet.onclick = (e) => { if (e.target.closest('[data-sheet-close]')) closeSheet() }
  showBotCommands($('.bot-cmds-sheet', sheet), login, { onPick: copyBotCommand })
}

/**
 * Page streamer : le temps de live avance chaque seconde et les spectateurs
 * sont relus chaque minute. Rendue une seule fois, la page restait figée.
 * Hors ligne aussi : la page ouverte avant le début du live passe en direct
 * à la relecture suivante (elle restait hors ligne jusqu'au rechargement).
 */
function watchChannelLive() {
  clearInterval(channelTimer)
  const ch = state.channel
  if (!ch?.info) return
  let ticks = 0
  channelTimer = setInterval(async () => {
    if (state.channel !== ch) return clearInterval(channelTimer)
    if (document.hidden) return
    const s = ch.info?.stream
    const el = $('#channel-uptime')
    if (el && s?.createdAt) el.textContent = uptimeSince(s.createdAt)
    if (++ticks % 60 || state.tab !== 'channel') return
    const fresh = await api.getChannelInfo(ch.login).catch(() => null)
    if (!fresh || state.channel !== ch) return
    const wasLive = Boolean(ch.info?.stream)
    ch.info = fresh
    const v = $('#channel-viewers')
    if (wasLive !== Boolean(fresh.stream)) renderChannel($('#vod-filter')?.value?.trim().toLowerCase() ?? '')
    else if (v && fresh.stream) v.textContent = formatViewers(fresh.stream.viewersCount)
  }, 1000)
}

/** Fin du dernier live connu : la VOD la plus récente (début + durée) ou,
 *  si plus tard, le dernier live lancé (un live sans VOD n'en laisse pas). */
function lastLiveEnd(publishedAt, lengthSeconds, lastStart) {
  const fromVod = Date.parse(publishedAt) + (lengthSeconds || 0) * 1000
  const start = Date.parse(lastStart)
  const end = Math.max(Number.isFinite(fromVod) ? fromVod : 0, Number.isFinite(start) ? start : 0)
  return end || NaN
}

/** « 13 j » en français, « 13d » en anglais : unités de la langue choisie. */
function offlineFor(publishedAt, lengthSeconds, lastStart) {
  const end = lastLiveEnd(publishedAt, lengthSeconds, lastStart)
  const diff = Date.now() - end
  if (!Number.isFinite(diff) || diff < 0) return ''
  const d = Math.floor(diff / 86_400_000)
  const h = Math.floor(diff / 3_600_000)
  const m = Math.floor(diff / 60_000)
  const [n, unit] = d > 0 ? [d, 'day'] : h > 0 ? [h, 'hour'] : [m, 'minute']
  try {
    return new Intl.NumberFormat(lang(), { style: 'unit', unit, unitDisplay: 'narrow' }).format(n)
  } catch {
    return `${n} ${unit[0]}`
  }
}

/** Date du dernier live, courte (« 21 sept. »), avec l'année si ce n'est pas celle-ci. */
function offlineDate(publishedAt, lengthSeconds, lastStart) {
  const end = new Date(lastLiveEnd(publishedAt, lengthSeconds, lastStart))
  if (!Number.isFinite(end.getTime())) return ''
  const sameYear = end.getFullYear() === new Date().getFullYear()
  return end.toLocaleDateString(lang(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

// ── Lecteur ────────────────────────────────────────────────────────────────
function setupPlayer() {
  const watch = $('#watch')
  player = new Player($('#player'), {
    fullscreenTarget: $('#watch-body'),
    prefs: store.prefs,
    savePrefs: () => store.savePrefs(),
    onToggleChat: () => toggleChat(),
    onTheatre: () => toggleTheatre(),
    onHelp: () => toast(t('shortcuts_help'), 'info'),
    onSource: (id) => switchLiveSource(id),
    // Délai mis par la chaîne elle-même (Player.channelDelay) : dit une fois
    // par chaîne et par visite, pour qu'on ne le croie pas de notre fait.
    onChannelDelay: (s) => noteChannelDelay(s),
    // Raccourcis actifs : lecteur affiché en grand, aucune feuille ouverte.
    keysActive: () => !$('#watch').hidden && !$('#watch').classList.contains('minimized') && !$('#sheet')?.classList.contains('open'),
    isChatOpen: () => chatShown(),
    onTime: (cur, duration) => onPlaybackTime(cur, duration),
    // Une pause est un bon moment pour sauvegarder — sans dépasser un envoi
    // par minute si l'on enchaîne pause et lecture.
    onPause: () => { if (Date.now() - lastSyncAt > 60_000) flushSync({ force: true }) },
    // Direct qui n'avance plus : flux de secours d'une pause pub arrêté, la
    // source habituelle reprend.
    onHalted: () => Boolean(state.watch?.adBackup?.onFatal()),
    onError: () => {
      if (state.watch?.adBackup?.onFatal()) return
      // Lecture qui échoue après le chargement (proxy en panne, flux noir…).
      const kind = state.watch?.kind
      if (kind === 'live' || kind === 'vod') usage.count(`${kind}_play_fail`, store.prefs.shareUsage)
      logError('lecteur', `${kind || '?'} ${state.watch?.login || state.watch?.id || ''} : la lecture s'est arrêtée (${player?.debugInfo?.() || '?'})`)
      showWatchError(t(kind === 'live' ? 'err_live' : kind === 'clip' ? 'err_clip' : 'err_vod'))
    },
    onWorkerDown: (base) => switchWorker(base),
    // VOD : relais principal trop lent, la suite par le relais de Sofia.
    onSlowRelay: (m) => slowRelay(m),
    // Minuteur de veille écoulé (menu du lecteur) : le lecteur se ferme.
    onSleep: () => closeWatch(),
    // Pause pub de la chaîne affichée (une fois par pause) : comptée pour
    // /stats, comme la source qui sert le direct.
    onAdBreak: (info) => usage.countAdBreak(store.prefs.shareUsage, info),
    // « Signaler un problème » du menu du lecteur : hors plein écran, la
    // feuille n'y serait pas visible.
    onReport: () => {
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {})
      openFeedback('bug')
    },
    // Réglages depuis le menu du lecteur : la feuille s'ouvre par-dessus la
    // lecture, plein écran compris (openSheet la pose dans l'élément en
    // plein écran).
    onSettings: (page) => openSettings(['chat', 'player', 'connect'].includes(page) ? page : 'menu'),
    // « Réessayer sans le relais » (menu de qualité) : le direct relancé, ses
    // segments de nouveau demandés au CDN de Twitch.
    onReload: () => { if (state.watch?.kind === 'live') openLive(state.watch.login) },
    onArchiveLive: () => playArchiveLive(),
    // Qualités supérieures (hq.js) : playlists du flux du compte par
    // l'extension, pauses pub et erreur fatale de ce flux.
    hqText: (url) => state.watch?.hq?.text(url) ?? Promise.reject(new Error('hq: none')),
    // Sans elles, le flux autoplay de Twitch le temps de la pause (adbackup.js).
    onAdState: (left) => (state.watch?.hq ? state.watch.hq.onAdState(left) : state.watch?.adBackup?.onAdState(left)),
    onFatal: () => Boolean(state.watch?.hq?.onFatal()),
    // Qualité au codec illisible ici (HEVC, AV1) : la suivante a pris le relais.
    onUnplayable: (bad, next) => toast(t('quality_unplayable', { q: bad, n: next }), 'info'),
  })
  // Lecture reprise : un retour au flux du compte, ou une bascule pour une
  // pause pub arrivée pendant la pause, peut avoir attendu.
  player.video.addEventListener('play', () => (state.watch?.hq ? state.watch.hq.onPlay() : state.watch?.adBackup?.onPlay()))
  initMediaSession()
  initWatchTitle()
  // L'extension change d'état (installée, mise à jour, session) : le réglage
  // des qualités supérieures suit, si les réglages sont ouverts.
  connect.onChange(() => { refreshHqSetting(); paintFollowButton(); paintClipButton() })
  chat = new ChatView($('#chat'), {
    prefs: store.prefs,
    // Retard de l'image sur le direct, pour le chat synchronisé (le chat lit
    // lui-même le réglage : son indicateur le coupe ou le rallume).
    getDelay: () => player.chatDelay(),
    onOpenChannel: (login) => openLive(login),
    onOpenClip: (slug) => openClip(slug),
    onPrefsChange: () => store.savePrefs(),
    session: () => session,
    // `{ mod: true }` : « Activer les outils de modération » (chat).
    onLogin: (opts) => login(opts),
    onHide: () => toggleChat(false),
    // Points, mises, sondages et raids par l'extension TwitchUnblock
    // Connect : chat du lecteur principal seulement (pas le multi-live).
    connect,
    // Direct en lecture (pas en pause, pas fini) : les minutes regardées
    // comptent, onglet caché compris.
    isPlaying: () => state.watch?.kind === 'live' && !state.watch.ended && player.kind === 'live' && !player.video.paused,
  })
  applyChatOpen()
  applyStatic(watch)
  // Playlist lancée avec « Tout lire » : vidéo suivante à la fin.
  player.video.addEventListener('ended', () => playNextInPlaylist())
  // Clic sur la vidéo réduite : on rouvre.
  $('#player').addEventListener('click', (e) => {
    if (watch.classList.contains('minimized')) { e.stopPropagation(); expandWatch() }
  }, true)
}

// ── Multi-live ───────────────────────────────────────────────────────────
function setupMulti() {
  $('#multi-chat-tabs')?.addEventListener('click', pickMultiChat)
  // Écran tourné, fenêtre redimensionnée : « Un chat sous chaque vidéo »
  // s'applique ou non.
  multiWide.addEventListener?.('change', () => { if (multi.isOpen()) showMultiChat(multi.audibleEntry()) })
  multi.init({
    // Un seul son à la fois : le lecteur se ferme.
    onOpen: () => { if (!$('#watch').hidden) closeWatch({ url: false }) },
    // Ouvrir en grand : le direct, ou la VOD à l'instant de sa tuile.
    onWatch: (entry, at) => (entry.vod ? openVod(entry.vod, undefined, { at }) : openLive(entry.login)),
    onUrl: (path, replace = false) => (path ? go(path, { watch: true, replace }) : go(pagePath(), { replace: true })),
    // Autre vidéo touchée : le chat la suit de nouveau (onglets).
    onAudible: (entry) => { multiChatPick = null; showMultiChat(entry) },
    // Vidéo ajoutée, retirée ou déplacée, ou chaîne d'une VOD connue : les
    // onglets, et « Un chat sous chaque vidéo », qui ne vaut qu'à deux.
    onList: () => {
      if (multiChatPick && !multi.entries().some((e) => multi.keyOf(e) === multiChatPick)) multiChatPick = null
      showMultiChat(multi.isOpen() ? multi.audibleEntry() : null)
    },
    onClose: () => { flushSync({ force: true }); renderContinue() },
    resume: (id) => store.getProgress(id),
    onVodCount: (ok) => usage.count(ok ? 'vod' : 'vod_fail', store.prefs.shareUsage),
    // Au premier démarrage d'une tuile VOD : dans l'historique, comme depuis
    // le lecteur — sans cela sa progression ne part pas dans la sauvegarde.
    onVodStart: (entry, meta) => {
      const id = entry.vod
      if (meta) multiVodMeta.set(id, meta)
      const known = state.vodMeta.get(id) ?? {}
      store.addHistory(id, 'vod', meta?.title || entry.title || known.title || `VOD ${id}`, {
        thumb: meta?.previewThumbnailURL || known.thumb || '',
        streamer: meta?.owner?.displayName || entry.name || known.streamer || '',
      })
      if (meta?.lengthSeconds) store.setLength(id, meta.lengthSeconds)
      pushSync()
    },
    // Chat rejoué de la tuile (celui qui la montre) ; progression toutes les
    // 5 s de lecture, et à la pause, à la fin ou au retrait de la tuile.
    onVodTime: (entry, time, duration, { final = false, save = false } = {}) => {
      const key = multi.keyOf(entry)
      for (const slot of multiChats) if (slot.key === key) slot.view?.tick(time)
      const id = entry.vod
      if (!save || !(time > 0) || (!final && Math.abs(time - (multiSaved.get(id) ?? 0)) <= 5)) return
      multiSaved.set(id, time)
      store.setProgress(id, time)
      if (Number.isFinite(duration) && duration > 0) store.setLength(id, duration)
      pushSync()
    },
  })
}

// Chat de la vidéo qui a le son, à droite de la mosaïque (grand écran) :
// réglage « Chat dans le multi-live », et bouton dans la mosaïque. Celui
// d'une VOD est rejoué au rythme de sa tuile. Avec « Un chat sous chaque
// vidéo » (coupé par défaut ; deux vidéos, zone plus large que haute),
// chacune a le sien dessous, sans onglets : un second chat, avec sa propre
// connexion.
/** Les chats du multi-live : `view` (ChatView, créé à la première
 *  ouverture) et `key`, la vidéo qu'il montre (multi.keyOf), null s'il est
 *  fermé. Le second ne sert qu'à « Un chat sous chaque vidéo ». */
const multiChats = [{ sel: '#multi-chat', view: null, key: null }, { sel: '#multi-chat-b', view: null, key: null }]
/** Onglet choisi au-dessus du chat (clé d'une vidéo) ; null : la vidéo qui a le son. */
let multiChatPick = null
/** Infos des VODs des tuiles (chaîne du chat rejoué). */
const multiVodMeta = new Map()
/** Id Twitch des chaînes dont un chat du multi-live a été ouvert (login → id). */
const multiChannelIds = new Map()
/** Dernière position enregistrée de chaque VOD des tuiles. */
const multiSaved = new Map()
/** Plus large que haut (la mosaïque couvre l'écran) : « Un chat sous chaque
 *  vidéo » peut s'appliquer. */
const multiWide = matchMedia('(orientation: landscape)')

/** Les deux vidéos quand « Un chat sous chaque vidéo » peut s'appliquer
 *  (chat du multi-live allumé, exactement deux vidéos, zone plus large que
 *  haute), que le réglage soit allumé ou non ; sinon null. */
function multiSplitPair() {
  const list = multi.entries()
  return multi.isOpen() && store.prefs.multiChat !== false && list.length === 2 && multiWide.matches ? list : null
}

/** Réglages du chat changés : les chats du multi-live suivent. */
function applyMultiChatPrefs() {
  for (const slot of multiChats) slot.view?.applyPrefs()
}

async function showMultiChat(audibleEntry) {
  const box = $('#multi')
  const on = Boolean(audibleEntry) && store.prefs.multiChat !== false
  box.classList.toggle('with-chat', on)
  box.classList.toggle('chat-ready', Boolean(audibleEntry))
  $('.multi-chat-btn', box)?.classList.toggle('on', store.prefs.multiChat !== false)
  // « Un chat sous chaque vidéo » : son bouton là où il peut s'appliquer.
  const pair = on ? multiSplitPair() : null
  const split = Boolean(pair) && store.prefs.multiSplitChat === true
  const splitBtn = $('.multi-split-btn', box)
  if (splitBtn) {
    splitBtn.hidden = !pair
    splitBtn.classList.toggle('on', split)
    splitBtn.setAttribute('aria-pressed', String(split))
  }
  box.classList.toggle('split', split)
  $('.multi-chat-b', box).hidden = !split
  // Le second chat se ferme (sa connexion avec) hors de ce mode.
  if (!split && multiChats[1].key !== null) closeMultiChat(multiChats[1])
  if (!on) {
    closeMultiChat(multiChats[0])
    renderMultiChatTabs()
    return
  }
  if (split) {
    renderMultiChatTabs()
    showSplitChats(pair, audibleEntry)
    return
  }
  // L'onglet choisi, sinon la vidéo qui a le son.
  const entry = (multiChatPick && multi.entries().find((e) => multi.keyOf(e) === multiChatPick)) || audibleEntry
  renderMultiChatTabs(multi.keyOf(entry))
  openMultiChat(multiChats[0], entry)
}

/** Un chat sous chaque vidéo : un chat qui montre déjà l'une des deux la
 *  garde (pas de reconnexion), l'autre prend la seconde ; chacun va dans la
 *  colonne de sa vidéo (styles.css, data-col). */
function showSplitChats(pair, audibleEntry) {
  const [a, b] = multiChats
  const keys = pair.map((e) => multi.keyOf(e))
  let keyA
  if (keys.includes(a.key)) keyA = a.key
  else if (keys.includes(b.key)) keyA = keys.find((k) => k !== b.key)
  else keyA = audibleEntry && keys.includes(multi.keyOf(audibleEntry)) ? multi.keyOf(audibleEntry) : keys[0]
  const keyB = keys.find((k) => k !== keyA)
  const cols = [[a, keyA], [b, keyB]]
  for (const [slot, key] of cols) {
    $(slot.sel).closest('.multi-chat').dataset.col = String(keys.indexOf(key) + 1)
    openMultiChat(slot, pair[keys.indexOf(key)])
  }
}

function closeMultiChat(slot) {
  slot.view?.close()
  slot.key = null
}

/** Le chat `slot` sur la vidéo `entry` (rien s'il la montre déjà). Par
 *  entrée et non par chaîne : le direct et une VOD d'une même chaîne n'ont
 *  pas le même chat. */
async function openMultiChat(slot, entry) {
  const key = multi.keyOf(entry)
  if (key === slot.key) return
  slot.key = key
  slot.view ??= new ChatView($(slot.sel), {
    prefs: store.prefs,
    getDelay: () => 0,
    onOpenChannel: (target) => { multi.close({ url: false }); openLive(target) },
    onOpenClip: (slug) => { multi.close({ url: false }); openClip(slug) },
    onPrefsChange: () => store.savePrefs(),
    session: () => session,
    // `{ mod: true }` : « Activer les outils de modération » (chat).
    onLogin: (opts) => login(opts),
    onHide: () => hideMultiChat(slot),
  })
  applyStatic($(slot.sel))
  if (entry.vod) {
    // Lue en même temps par la tuile : une seule requête (api.getVodMeta),
    // gardée pour une réouverture du chat.
    const meta = multiVodMeta.get(entry.vod) ?? await api.getVodMeta(entry.vod).catch(() => null)
    if (meta) multiVodMeta.set(entry.vod, meta)
    if (slot.key !== key) return
    slot.view.openVod({
      videoId: entry.vod,
      channelId: meta?.owner?.id ?? null,
      channelLogin: meta?.owner?.login ?? (entry.channel || null),
      startAt: multi.positionOf(entry),
    })
    return
  }
  // Id de la chaîne déjà connu (onglet repris, mode à deux chats allumé ou
  // coupé, ✕) : pas de nouvelle lecture des infos de la chaîne.
  const channel = entry.login
  let channelId = multiChannelIds.get(channel) ?? null
  if (!channelId) {
    const info = await api.getChannelInfo(channel).catch(() => null)
    channelId = info?.id ?? null
    if (channelId) multiChannelIds.set(channel, channelId)
  }
  if (slot.key !== key) return
  slot.view.openLive({ channel, channelId })
}

/** Onglets au-dessus du chat de la mosaïque, dès deux vidéos : une par
 *  onglet, celle qui a le son marquée 🔊. Toucher un onglet montre son chat
 *  sans changer le son (fb_mwwd2snq, comme l'app) ; toucher une tuile y
 *  ramène le chat. Aucun avec « Un chat sous chaque vidéo » : chaque chat
 *  est déjà visible. */
function renderMultiChatTabs(shownKey = multiChats[0].key) {
  const bar = $('#multi-chat-tabs')
  if (!bar) return
  const list = multi.entries()
  bar.hidden = list.length < 2 || $('#multi').classList.contains('split')
  if (bar.hidden) { bar.replaceChildren(); return }
  const audible = multi.audibleEntry()
  const audibleKey = audible ? multi.keyOf(audible) : null
  bar.innerHTML = list.map((e) => {
    const key = multi.keyOf(e)
    const mark = key === audibleKey ? '🔊 ' : e.vod ? '\u25B6\uFE0E ' : ''
    const name = e.vod ? (e.name || e.channel || 'VOD') : (e.name || e.login)
    return `<button type="button" class="multi-chat-tab${key === shownKey ? ' on' : ''}" data-key="${esc(key)}">${mark}${esc(name)}</button>`
  }).join('')
}

function pickMultiChat(e) {
  const b = e.target.closest('.multi-chat-tab')
  if (!b) return
  const audible = multi.audibleEntry()
  multiChatPick = audible && multi.keyOf(audible) === b.dataset.key ? null : b.dataset.key
  showMultiChat(audible)
}

function setMultiChat(on) {
  store.prefs.multiChat = on
  store.savePrefs()
  const entry = multi.audibleEntry()
  multiChats[0].key = null
  showMultiChat(multi.isOpen() ? entry : null)
}

/** ✕ d'un chat du multi-live. Avec « Un chat sous chaque vidéo », il ne
 *  ferme que ce chat-là (il fermait les deux, tout le chat du multi-live) :
 *  le mode s'arrête, comme par son bouton, et l'autre chat reste seul à
 *  côté de la mosaïque, sur sa vidéo — une colonne sans chat laisserait un
 *  vide sous sa vidéo. Sinon, le chat du multi-live se coupe, comme avant. */
function hideMultiChat(slot) {
  if (!$('#multi').classList.contains('split')) return setMultiChat(false)
  const kept = multiChats.find((s) => s !== slot)?.key ?? null
  const audible = multi.audibleEntry()
  multiChatPick = kept && kept !== (audible ? multi.keyOf(audible) : null) ? kept : null
  setMultiSplitChat(false)
}

/** « Un chat sous chaque vidéo » : réglage, et bouton de la mosaïque. */
function setMultiSplitChat(on) {
  store.prefs.multiSplitChat = on
  store.savePrefs()
  showMultiChat(multi.isOpen() ? multi.audibleEntry() : null)
}

/**
 * Le relais ou le Worker qui servait la vidéo ne répond plus (quota du jour
 * atteint) : la lecture reprend au même endroit par un autre. Pour un
 * Worker, au plus une fois par minute, pour ne pas boucler si tous tombent :
 * le lecteur retente alors lui-même, quelques fois, avant l'erreur.
 * `false` = rien fait.
 */
// Relais revenu (api.js, watchRelayBack) : la vidéo qui passait par le
// relais de Sofia ou par un Worker depuis sa coupure y repasse, au même
// endroit — elle y restait jusqu'à la vidéo suivante et usait le quota du
// Worker de secours. Deux retours au plus par vidéo : un relais qui retombe
// aussitôt la laisse sur son secours plutôt que de la faire sauter de l'un
// à l'autre. Sauf une VOD partie par Sofia : elle revient à chaque fois, son
// forfait (3 To par mois, api.js) ne peut pas porter les VODs. Un direct de
// la source « bg » reste sur Sofia, qui est alors sa source.
window.addEventListener('tu-relay-back', () => {
  const w = state.watch
  if ((w?.kind !== 'live' && w?.kind !== 'vod') || !w.links) return
  const moved = api.backToRelay(w.links, { keepSofia: w.kind === 'live' && api.isRelaySource(w.source) })
  if (JSON.stringify(moved) === JSON.stringify(w.links)) return
  const vodOnSofia = w.kind === 'vod' && Boolean(api.SOFIA_BASE) && Object.values(w.links).some((u) => api.vpsRelayOf(u) === api.SOFIA_BASE)
  w.relayReturns = (w.relayReturns || 0) + 1
  if (w.relayReturns > 2 && !vodOnSofia) return
  console.info('[TwitchUnblock] La lecture repasse par le relais vidéo')
  w.links = moved
  if (w.hq) w.hq.updateAdFree({ links: w.links, variants: w.variants, source: w.source })
  else playLinks(w, w.links, w.variants)
})

/**
 * Relais principal trop lent pendant une VOD (player.js : deux segments de
 * suite plus lents que leur durée, mesure `m` de slowrelay.js) : noté une
 * fois au journal, la VOD reste sur le relais. Du 18 au 19/11, elle passait
 * par le relais de Sofia, mais il ne peut pas porter les VODs (forfait de
 * 3 To par mois, api.js, « Relais de Sofia ») : il ne sert plus qu'aux
 * pannes (switchWorker).
 */
function slowRelay(m) {
  const w = state.watch
  if (w?.kind !== 'vod' || w.slowNoted) return
  w.slowNoted = true
  logError('lecteur', slowRelayLine(m, 'la VOD reste sur le relais (Sofia seulement en cas de panne)'))
}

let lastWorkerSwitch = 0
function switchWorker(base) {
  const w = state.watch
  if (w?.kind !== 'live' && w?.kind !== 'vod') return false
  // Appareil hors ligne : ni le relais ni le Worker n'y sont pour rien (ils
  // étaient écartés 30 min à tort) ; le lecteur attend le retour du réseau.
  if (navigator.onLine === false) return false
  // Relais vidéo du VPS en panne : les mêmes liens par le relais de Sofia,
  // ou par le Worker s'il est en panne lui aussi — sans rien redemander.
  if (base === api.RELAY_BASE && w.links && api.markWorkerDown(base)) {
    const via = api.relayFallback() === api.SOFIA_BASE ? 'le relais de Sofia' : 'le Worker'
    console.info(`[TwitchUnblock] Relais vidéo injoignable, passage par ${via} :`, base)
    logError('lecteur', `relais injoignable : ${w.kind === 'vod' ? 'la VOD' : 'le direct'} passe par ${via}`)
    w.links = api.withoutRelay(w.links)
    if (w.hq) w.hq.updateAdFree({ links: w.links, variants: w.variants, source: w.source })
    else playLinks(w, w.links, w.variants)
    return true
  }
  // Relais de Sofia en panne pendant une lecture de secours (VOD, ou direct
  // venu là pendant une panne du relais principal) : par le Worker, le filet
  // habituel. Pas pour un direct de la source « bg » : il garde ses
  // relances, comme avant.
  if (base === api.SOFIA_BASE && (w.kind === 'vod' || !api.isRelaySource(w.source)) && w.links && api.markWorkerDown(base)) {
    console.info('[TwitchUnblock] Relais de Sofia injoignable, retour au Worker :', base)
    logError('lecteur', `relais de Sofia injoignable pendant ${w.kind === 'vod' ? 'une VOD' : 'un direct'} : retour au Worker`)
    w.links = api.withoutSofia(w.links)
    if (w.hq) w.hq.updateAdFree({ links: w.links, variants: w.variants, source: w.source })
    else playLinks(w, w.links, w.variants)
    return true
  }
  if (Date.now() - lastWorkerSwitch < 60_000 || !w.links || !api.hasOtherWorker(base)) return false
  lastWorkerSwitch = Date.now()
  // VOD reconstruite : rien à redemander (son id n'en est pas un, le Worker
  // répondait 400), ses liens passent par un autre Worker.
  if (w.recovered) {
    const moved = api.linksAvoiding(w.links, base)
    if (!moved || !api.markWorkerDown(base)) return false
    console.info('[TwitchUnblock] Worker injoignable, passage au secours :', base)
    w.links = moved
    player.swapLinks(moved, w.variants)
    return true
  }
  // Les liens sont redemandés aux autres Workers d'abord ; celui-ci n'est
  // écarté que si l'un d'eux répond. Échec (aucun ne répond, direct fini…) :
  // la lecture repart avec les mêmes liens, et le lecteur retente lui-même
  // avant d'afficher l'erreur — elle restait figée, sans erreur ni essai.
  console.info('[TwitchUnblock] Worker injoignable, liens redemandés aux autres :', base)
  const request = w.kind === 'live' ? api.getLive(w.login, { avoid: base }) : api.getVodLinks(w.id, { avoid: base })
  request
    .then((links) => {
      if (state.watch !== w) return
      if (!links?.links || !Object.keys(links.links).length) throw new Error('none')
      // Direct lu par la VOD en cours : elle reste (archiveLiveLinks).
      const use = w.kind === 'live' ? withArchive(w, links.links, links.variants ?? {}) : { links: links.links, variants: links.variants ?? {} }
      w.links = use.links
      w.variants = use.variants
      if (w.kind === 'live') w.source = links.source
      // Qualités supérieures : ce sont les liens de la source habituelle, que
      // le contrôleur ne lit que s'ils jouent déjà (pause pub).
      if (w.hq) w.hq.updateAdFree({ links: w.links, variants: w.variants, source: links.source })
      else {
        playLinks(w, w.links, w.variants)
        if (w.kind === 'live') player.setLiveSource(links.source)
      }
    })
    .catch(() => {
      if (state.watch !== w) return
      if (w.hq) w.hq.updateAdFree({ links: w.links, variants: w.variants, source: w.source })
      else playLinks(w, w.links, w.variants)
    })
  return true
}

/** Source choisie dans le menu ⚙ du lecteur : mise en tête de l'ordre, et
 *  le direct repart par elle si ce n'est pas elle qui le sert — même déjà en
 *  tête, quand un secours a pris le relais. */
function switchLiveSource(id) {
  setLiveSourceOrder([id, ...api.liveSourceOrder().filter((x) => x !== id)], { reload: id !== player.liveSource })
}

/** Une source montée ou descendue d'un cran (réglages). */
function moveLiveSource(id, delta) {
  const order = api.liveSourceOrder()
  const i = order.indexOf(id), j = i + delta
  if (i < 0 || j < 0 || j >= order.length) return
  ;[order[i], order[j]] = [order[j], order[i]]
  setLiveSourceOrder(order)
}

// Liste des sources changée par le Worker : les réglages ouverts suivent.
window.addEventListener('tu-sources', () => { const list = $('#src-order'); if (list) list.innerHTML = sourceOrderHtml() })

/** Ordre des sources enregistré ; si la première change, le direct en cours
 *  repart aussitôt par le nouvel ordre (`reload` en décide autrement). */
function setLiveSourceOrder(order, { reload } = {}) {
  const before = api.liveSourceOrder()[0]
  store.prefs.liveSourceOrder = api.sourceOrderToSave(order)
  store.prefs.liveSource = null
  store.savePrefs()
  const list = $('#src-order')
  if (list) list.innerHTML = sourceOrderHtml()
  if (reload ?? api.liveSourceOrder()[0] !== before) reloadLiveSource()
}

/** Lignes de l'ordre des sources (réglages) : rang, nom, monter, descendre. */
function sourceOrderHtml() {
  const order = api.liveSourceOrder()
  return order.map((id, i) => `<li data-src="${id}">
      <span class="src-rank">${i + 1}</span><span class="src-name">${esc(sourceName(id))}</span>
      <button class="icon-btn sm" type="button" data-action="src-up" title="${esc(t('src_up'))}" aria-label="${esc(t('src_up'))}" ${i === 0 ? 'disabled' : ''}>${icon('chevronUp', 18)}</button>
      <button class="icon-btn sm" type="button" data-action="src-down" title="${esc(t('src_down'))}" aria-label="${esc(t('src_down'))}" ${i === order.length - 1 ? 'disabled' : ''}>${icon('chevronDown', 18)}</button>
    </li>`).join('')
}

/** Les adresses des Workers sont lues au chargement : la page repart. */
function reloadForWorker() {
  toast(t('expert_reload'), 'success')
  setTimeout(() => location.reload(), 900)
}

actions['worker-check'] = async () => {
  const status = $('#worker-status')
  const base = api.normalizeWorker($('#set-worker')?.value)
  if (!base) { status.textContent = t('expert_bad'); return }
  status.textContent = t('expert_checking')
  if (!(await api.checkWorker(base))) { status.textContent = t('expert_bad'); return }
  store.prefs.customWorker = base
  store.savePrefs()
  reloadForWorker()
}
actions['worker-reset'] = () => {
  store.prefs.customWorker = null
  store.prefs.customWorkerAll = false
  store.savePrefs()
  reloadForWorker()
}

actions['src-up'] = (e) => moveLiveSource(e.target.closest('[data-src]')?.dataset.src, -1)
actions['src-down'] = (e) => moveLiveSource(e.target.closest('[data-src]')?.dataset.src, 1)
actions['src-reset'] = () => setLiveSourceOrder([...api.LIVE_SOURCES])

// Sources perso 1 à 5 (carte du 30/11) : les lignes jusqu'à la dernière
// réglée, une de plus avec « Ajouter une source ». Comme les apps.
let customRowsWanted = 1
function customSourcesHtml(p) {
  const values = api.CUSTOM_SOURCE_IDS.map((id) => api.customSourceFor(id, p) ?? '')
  const last = values.reduce((n, v, i) => (v ? i + 1 : n), 0)
  const shown = Math.min(values.length, Math.max(1, last, customRowsWanted))
  let html = ''
  for (let i = 0; i < shown; i++) {
    html += `<label class="setting setting-col">
        <span class="setting-text"><span>${esc(sourceName(api.CUSTOM_SOURCE_IDS[i]))}</span>${i === 0 ? `<small>${esc(t('src_custom_sub'))}</small>` : ''}</span>
        <input class="text-input" id="set-src-custom${i ? `-${i + 1}` : ''}" type="url" inputmode="url" placeholder="https://…" spellcheck="false" autocomplete="off" value="${esc(values[i])}">
      </label>`
  }
  if (shown < values.length && values[shown - 1]) {
    html += `<button class="btn ghost sm" type="button" data-action="src-custom-add">${icon('plus', 15)}<span>${esc(t('src_custom_add'))}</span></button>`
  }
  return html
}
/** Mon proxy (extension 0.6.0) : les proxys se règlent dans la fenêtre de
 *  l'extension, qui seule voit leurs adresses et identifiants ; ici, ce
 *  qu'elle en dit et le bouton qui l'ouvre (proxy.settings, vrai clic). */
function proxySourcesInner() {
  const st = connect.state()
  const on = st.availability === 'on'
  const ready = on && compareVersions(st.version, PROXY_MIN_VERSION) >= 0
  const count = proxySlots(st).length
  const status = ready ? (count ? t('src_proxy_count', { n: count }) : t('src_proxy_none'))
    : on ? t('src_proxy_old') : t('src_proxy_need_ext')
  const button = ready
    ? `<button class="btn ghost sm" type="button" data-action="src-proxy-setup">${icon('settings', 15)}<span>${esc(t('src_proxy_setup'))}</span></button>`
    : `<button class="btn ghost sm" type="button" data-action="src-proxy-ext">${icon('points', 15)}<span>${esc(t('hq_why_open_connect'))}</span></button>`
  return `<div class="setting setting-col">
      <span class="setting-text"><span>${esc(t('src_proxy'))}</span><small>${esc(t('src_proxy_sub'))}</small></span>
      <p class="muted small">${esc(status)}</p>
      ${button}
    </div>`
}
// Dans le clic même : l'extension exige un vrai clic pour ouvrir sa fenêtre.
actions['src-proxy-setup'] = () => {
  connect.request('proxy.settings', {}).catch((e) => toast(connectErrorText(e), 'error'))
}
actions['src-proxy-ext'] = () => openSettings('connect')

actions['src-custom-add'] = () => {
  const p = store.prefs
  const last = api.CUSTOM_SOURCE_IDS.reduce((n, id, i) => (api.customSourceFor(id, p) ? i + 1 : n), 0)
  customRowsWanted = Math.min(api.CUSTOM_SOURCE_IDS.length, Math.max(1, last, customRowsWanted) + 1)
  const box = $('#src-custom-list')
  if (box) box.innerHTML = customSourcesHtml(p)
  $(`#set-src-custom-${customRowsWanted}`)?.focus()
}

/** Le direct en cours repart par l'ordre des sources. Deux choix rapides
 *  dans le menu : seule la dernière demande compte — la réponse la plus
 *  lente revenait après l'autre et remettait l'ancienne source, le menu et
 *  la lecture n'étaient plus d'accord (fb_mwnrnn9o). */
let liveReloads = 0
async function reloadLiveSource() {
  const w = state.watch
  if (w?.kind !== 'live') return
  const seq = ++liveReloads
  journal.step('direct', 'Source relue', `${w.login} · essai ${seq}`)
  // Mon proxy en tête : par l'extension, la source habituelle relue pour ses
  // pauses pub.
  const ask = api.isProxySource(api.liveSourceOrder()[0]) ? askProxy(w.login) : null
  const links = await api.getLive(w.login).catch(() => null)
  if (state.watch !== w || seq !== liveReloads) return
  const workerOk = Boolean(links?.links && Object.keys(links.links).length)
  if (workerOk) {
    // Direct lu par la VOD en cours : elle reste (archiveLiveLinks).
    const use = withArchive(w, links.links, links.variants ?? {})
    w.links = use.links
    w.variants = use.variants
    w.source = links.source
  }
  const viaProxy = ask ? await startProxy(w, ask, { force: true }) : null
  if (state.watch !== w || seq !== liveReloads) { viaProxy?.destroy(); return }
  if (!viaProxy && !workerOk) return toast(t('err_live'), 'error')
  // Source choisie à la main : elle l'emporte sur le flux du compte
  // (qualités supérieures), pour toute cette lecture.
  if (w.hq) {
    w.hq.destroy()
    w.hq = null
    player.forgetAdBreaks()
  }
  // Pause pub passée sur le flux autoplay : plus de retour prévu, la source
  // choisie repart dans la qualité d'avant la pause.
  const quality = w.adBackup?.drop() ?? null
  if (viaProxy) {
    w.hq = viaProxy
    const play = viaProxy.current()
    player.swapLinks(play.links, play.variants, { quality })
    player.setLiveSource(viaProxy.sourceId())
    toast(t('src_now', { s: sourceName(viaProxy.hqSource) }), 'info')
    return
  }
  player.swapLinks(w.links, w.variants, { quality })
  player.setLiveSource(links.source)
  if (links.source) toast(t('src_now', { s: sourceName(links.source) }), 'info')
}

/** Mode théâtre : la vidéo prend toute la hauteur, sans le bandeau d'infos. */
function toggleTheatre(force) {
  store.prefs.theatre = typeof force === 'boolean' ? force : !store.prefs.theatre
  store.savePrefs()
  applyTheatre()
}

/** Mode théâtre, et sa barre du haut cachée avec les commandes (réglage). */
function applyTheatre() {
  $('#watch').classList.toggle('theatre', Boolean(store.prefs.theatre))
  $('#watch').classList.toggle('bar-auto', store.prefs.theatreBar !== true)
  if (railPeek && !theatreShown()) setRailPeek(false)
}

/** Chat ouvert ou fermé ; caché d'office en plein écran (fsChatAutoHidden),
 *  l'appui le rouvre. */
function toggleChat(force) {
  // Chat coupé dans les réglages : rien ne le rouvre (touche C comprise).
  if (store.prefs.chatOff) {
    if (force !== false) toast(t('chat_off_hint'), 'info')
    return
  }
  const open = typeof force === 'boolean' ? force : !chatShown()
  fsChatAutoHidden = false
  store.prefs.chatOpen = open
  store.savePrefs()
  applyChatOpen()
}

function applyChatOpen() {
  applyTheatre()
  $('#watch').classList.toggle('chat-hidden', !chatShown())
  $('#watch').classList.toggle('chat-off', Boolean(store.prefs.chatOff))
  player.setChatOpen(chatShown())
}

function showWatch(kind, title) {
  const watch = $('#watch')
  watch.hidden = false
  watch.classList.remove('minimized', 'error')
  watch.dataset.kind = kind
  document.documentElement.classList.add('watching')
  $('#watch-loading').hidden = false
  setWatchTitle(title || '')
  setWatchChannel(kind === 'live' ? state.watch?.login : null)
  paintRail()
  $('#watch-sub').innerHTML = ''
  $('#watch-avatar').hidden = true
  $('#mini-title').textContent = title || ''
  $('#watch-info').innerHTML = ''
  watchTitleOpen = false
  // Haut de l'image (plein écran, théâtre) : rien de la vidéo précédente.
  setHeading()
  requestAnimationFrame(() => watch.classList.add('open'))
}

/** `twitch` : chaîne à ouvrir sur twitch.tv (bouton « Ouvrir sur Twitch »),
 *  pour un direct réservé à certains pays : nos sources n'y ont pas accès,
 *  la connexion de la personne peut-être (primevideo depuis les États-Unis,
 *  fb_mxigciz4). */
function showWatchError(message, { twitch = null } = {}) {
  $('#watch').classList.add('error')
  $('#watch-loading').hidden = true
  $('#watch-error-text').textContent = message
  const out = $('#watch-error-twitch')
  out.hidden = !twitch
  if (twitch) out.href = twitchOut(`https://www.twitch.tv/${encodeURIComponent(twitch)}`)
}

// ── Pauses pub : autre source, ou flux autoplay de Twitch (adbackup.js) ────
/** Pauses pub d'un direct passées sur l'autre source, sinon sur le flux
 *  d'aperçu de Twitch (réglage « Pendant les pubs : autre source ou 360p »).
 *  Pas avec les qualités supérieures ni Mon proxy (token.hq) : ils ont leur
 *  propre bascule. */
function makeAdBackup(token) {
  return new AdBackup({
    player,
    main: () => ({ links: token.links ?? {}, variants: token.variants ?? {}, source: token.source }),
    fetchAlternate: () => api.alternateLive(token.login, token.source),
    fetchBackup: () => api.autoplayLive(token.login),
    // Bord des playlists lu avec un jeton du proxy valable (direct ouvert
    // depuis plus de 24 h).
    playlist: (url) => fetchPlaylist(api.withProxyToken(url)),
    // Pubs de /stats comptées à la source vraiment lue.
    onSource: (id) => player.setLiveSource(id),
    sourceText: sourceName,
    enabled: () => store.prefs.adBackup !== false && state.watch === token && !token.hq,
    // Mêmes avis que les qualités supérieures, une seule fois chacun.
    notify: (text, key) => (key ? noticeOnce(key, text) : toast(text, 'info')),
    t,
    qualityText,
    log: (m) => journal.step('direct', m),
  })
}

/** Liens de la source habituelle changés (relais, Worker) : le lecteur les
 *  prend, sauf pendant une pause pub passée sur le flux autoplay — le retour
 *  les lira (adbackup.js, main()). */
function playLinks(w, links, variants) {
  if (w.kind === 'live' && w.adBackup?.onBackup) return
  player.swapLinks(links, variants)
}

// ── Qualités supérieures (1440p et plus, extension 0.2.0 : hq.js) ─────────
// Lecteur principal seulement : le multi-live, le téléchargement et « Ouvrir
// dans… » gardent les liens de la source habituelle (state.watch.links).
/** Attente du flux du compte au lancement d'un direct, au plus (liste, puis
 *  sa playlist) : au-delà, la source habituelle (la demande continue sans
 *  nous, et le jeton d'intégrité que l'extension a pu obtenir sert au direct
 *  suivant). Comme l'app : quelques secondes de plus au pire. */
const HQ_WAIT_MS = 6000

/** Liste du compte demandée tout de suite, si le réglage est actif, que
 *  l'extension peut la donner (0.2.0, branchée, pas sans session), que hls.js
 *  est là et que les segments des directs ne passent pas par le relais sur
 *  cet appareil (ceux du compte n'y passent jamais). { deadline, result } :
 *  promesse de { variants, codecs } ou de null, rendue avant `deadline`. */
function askHq(login) {
  const wantsHq = store.prefs.higherQualities
  // Sans pub avec l'abonnement : l'extension 0.3.0 dit si le compte en a.
  const wantsAdFree = store.prefs.subAdFree !== false
  if ((!wantsHq && !wantsAdFree) || segmentProxyOn()) return null
  const deadline = Date.now() + HQ_WAIT_MS
  const work = (async () => {
    // Page ouverte sur la chaîne : l'extension est peut-être encore en cours
    // de détection (jusqu'à 4,5 s, connect.js).
    const st = await connectSettled(2500)
    if (!hqCanAsk(st)) return null
    // 0.2.0 ne dit rien du compte : seulement pour les qualités supérieures.
    if (!wantsHq && !(compareVersions(st.version, ACCOUNT_MIN_VERSION) >= 0)) return null
    const [Hls, codecs] = await Promise.all([loadHls(), browserCodecs()])
    if (!Hls?.isSupported()) return null
    const res = await connect.request('hq.master', { channel: login, codecs })
    return { variants: res.variants, codecs, account: res.account }
  })().catch((e) => {
    console.info('[TwitchUnblock] Qualités supérieures indisponibles :', e?.code || e?.message || 'erreur')
    // La raison reste pour le menu de qualité (showHqMissing).
    return { error: e?.code || 'error' }
  })
  return { deadline, result: Promise.race([work, new Promise((resolve) => setTimeout(() => resolve({ error: 'timeout' }), HQ_WAIT_MS))]) }
}

/** État de l'extension une fois sa détection finie, `ms` au plus. */
function connectSettled(ms) {
  const settled = (s) => s.availability !== 'idle' && s.availability !== 'detecting'
  if (settled(connect.state())) return Promise.resolve(connect.state())
  return new Promise((resolve) => {
    let timer = 0
    const off = connect.onChange((s) => { if (settled(s)) done() })
    function done() {
      off()
      clearTimeout(timer)
      resolve(connect.state())
    }
    timer = setTimeout(done, ms)
  })
}

/** Direct par le compte : seulement si sa liste dépasse 1080p dans des codecs
 *  que ce navigateur lit, et que son flux répond (pub cousue au bord : la
 *  source habituelle d'abord, hq.js). null : la source habituelle. */
async function startHq(token, ask, { adFreeOnly = false } = {}) {
  const got = await ask.result
  // Gardée pour dire, dans le menu de qualité, pourquoi rien ne dépasse 1080p.
  token.hqGot = got
  if (!got?.variants || state.watch !== token) return null
  // Compte sans pub (abonné, ou Turbo que la chaîne accepte) et réglage : tout
  // le direct par lui, comme l'app ; sinon seulement au-dessus de 1080p
  // (réglage « Qualités supérieures »), avec la source sans pub pendant les
  // pauses. Qualités supérieures coupées : rien au-dessus de 1080p.
  // `adFreeOnly` : seulement un compte sans pub (Mon proxy passe avant le reste).
  const adFree = store.prefs.subAdFree !== false && got.account?.adFree === true
  if (!adFree && (adFreeOnly || !store.prefs.higherQualities)) return null
  const opts = { any: adFree, maxHeight: store.prefs.higherQualities ? 0 : 1080 }
  const hq = buildHq(got.variants, got.codecs, opts)
  if (!hq) {
    console.info('[TwitchUnblock] Rien au-dessus de 1080p par le compte : source habituelle.')
    return null
  }
  const live = new HqLive({
    hq,
    adFree: { links: token.links, variants: token.variants, source: token.source },
    player,
    playlist: (id) => connect.request('hq.playlist', { id }).then((d) => d.playlist),
    // Avis des pauses pub : une seule fois chacun (on sait ensuite ce qu'ils disent).
    notify: (text, key) => (key ? noticeOnce(key, text) : toast(text, 'info')),
    renew: () => connect.request('hq.master', { channel: token.login, codecs: got.codecs })
      .then((r) => buildHq(r.variants, got.codecs, opts)),
    t,
    qualityText,
    // Liens de la source habituelle trop anciens, au moment d'une pause pub.
    refreshAdFree: () => api.getLive(token.login).then((l) => {
      if (!l?.links || !Object.keys(l.links).length || state.watch !== token) return null
      token.links = l.links
      token.variants = l.variants ?? {}
      token.source = l.source
      return { links: l.links, variants: token.variants, source: l.source }
    }),
    // Flux du compte abandonné (pubs répétées, injoignable, en échec) : la
    // source habituelle pour le reste de cette lecture.
    onSettle: () => { if (token.hq === live) token.hq = null },
    // Retour au flux du compte demandé dans le menu après un abandon.
    onResume: () => { if (state.watch === token && !token.hq) token.hq = live },
    // Raison d'un abandon du flux du compte : au journal, joint aux signalements.
    log: (m) => logError('lecteur', m),
  })
  if (!(await live.prepare({ timeoutMs: ask.deadline - Date.now() }))) {
    live.destroy()
    console.info('[TwitchUnblock] Flux du compte injoignable : source habituelle.')
    return null
  }
  if (adFree) noticeOnce('hq_account_adfree', t('hq_account_adfree'))
  console.info(adFree ? '[TwitchUnblock] Direct par le compte, sans pub.' : `[TwitchUnblock] Qualités supérieures par le compte : ${hq.top}p.`)
  return live
}

/** La chaîne diffuse au-dessus de 1080p mais le direct se lit sans : la
 *  raison (hq.js, hqMissing) dans le menu de qualité, avec la qualité grisée
 *  et, s'il y en a une, la page des réglages qui y remédie. */
async function showHqMissing(token) {
  const [format, codecs] = await Promise.all([api.getStreamFormat(token.login).catch(() => null), browserCodecs()])
  // Déjà par la VOD en cours (archiveLiveLinks) : son avis reste.
  if (state.watch !== token || token.archived) return
  const m = hqMissing({ format, hq: store.prefs.higherQualities, relay: segmentProxyOn(), conn: connect.state(), codecs, got: token.hqGot, safari: noExtensionBrowser() })
  if (!m) return
  // Relais : ce qui bloque d'habitude les serveurs de Twitch ici, et comment
  // les laisser passer (Firefox, Brave, bloqueur).
  const hint = m.reason === 'relay' ? ` ${t(blockHintKey())}` : ''
  // Le même original par la VOD en cours, avec du retard : proposé si la
  // chaîne garde ses VODs et que ce navigateur décode son codec (sinon le
  // menu le dit déjà : raison « codec »).
  const alt = token.archiveId && !token.archiveFailed && m.reason !== 'codec' ? t('q_archive_offer', { q: m.q }) : null
  player.setQualityNote({ label: `${m.q} (Source)`, text: t(`hq_why_${m.reason}`, { q: m.q, codec: m.codec, e: m.e }) + hint, action: m.action, alt })
}

/** Liens d'un direct sans autre qualité vidéo que la Source (le son à part). */
function sourceOnly(links) {
  const video = Object.keys(links ?? {}).filter((k) => !/^(auto|audio_only|audio)$/i.test(k))
  return video.length === 1
}

// ── Direct par la VOD en cours d'enregistrement ───────────────────────────
// Pendant un direct, Twitch écrit déjà sa VOD sur le CDN, dans la qualité
// d'origine, à 12-20 s du direct (mesuré le 23/12/2026). Le Worker la donne
// sans compte (get-m3u8 : liste d'usher, sinon le secours du CDN ; l'original
// au-dessus de 1080p : cdnOriginal). Deux usages :
//  - une chaîne qui n'envoie que sa Source, au-dessus de ce que Twitch donne
//    sans compte (1440p sans transcodage, maximum_resolution FULL_HD) : la
//    liste du direct n'a que le son, l'image restait noire (fb_mxzol1jo) ;
//  - le 1440p demandé dans le menu des qualités là où le flux du compte
//    manque (Safari, sans l'extension : fb_mxy3fhtp).
// Ses playlists et segments passent par le relais, comme une VOD (pas par le
// Worker : son quota) ; le lecteur se tient plus loin du bord
// (LIVE_ARCHIVE_EXTRA). Lecteur principal seulement.

/** Le son seul : aucune qualité vidéo dans les liens d'un direct. */
function audioOnlyLive(links) {
  const keys = Object.keys(links ?? {})
  return keys.some((k) => /^(audio_only|audio)$/i.test(k)) && keys.every((k) => /^(auto|audio_only|audio)$/i.test(k))
}

/** L'original de la VOD en cours `archiveId`, pour le lire comme un direct :
 *  { links: { Source }, variants }, ou null — chaîne qui ne garde pas ses
 *  VODs, original introuvable, ou en HEVC/AV1 que ce navigateur ne décode pas
 *  en matériel (comme withoutUndecodableSource pour les VODs). */
async function archiveLiveLinks(archiveId) {
  if (!archiveId) return null
  const got = await api.getVodLinks(archiveId).catch(() => null)
  const url = got?.links?.Source
  if (!url || !isArchiveLiveUrl(url)) return null
  const fam = videoFamily(got.variants?.Source?.codecs)
  if ((fam === 'h265' || fam === 'av1') && !(await browserCodecs()).includes(fam)) return null
  return { links: { Source: url }, variants: got.variants?.Source ? { Source: got.variants.Source } : {} }
}

/** Liens d'un direct relus (autre source, autre Worker) avec la VOD en cours
 *  qu'il lit déjà ; sans vidéo à côté, l'« Auto » du son seul est retiré —
 *  la préférence « Auto » le reprenait, et l'image redevenait noire. */
function withArchive(w, links, variants) {
  if (!w?.archived) return { links, variants }
  const live = audioOnlyLive(links) ? Object.fromEntries(Object.entries(links).filter(([k]) => !/^auto$/i.test(k))) : links
  return { links: { ...live, ...w.archived.links }, variants: { ...variants, ...w.archived.variants } }
}

/** Hauteur de la VOD en cours lue (« 1440p »), pour les phrases du menu. */
function archiveQ(w) {
  const v = w?.archived?.variants?.Source
  return v?.h > 0 ? `${v.h}p` : 'Source'
}

/** « Lire en 1440p avec du retard » (menu des qualités, showHqMissing) : la
 *  VOD en cours remplace le flux du direct pour cette lecture, ses qualités
 *  restent dans le menu pour revenir au temps réel. */
async function playArchiveLive(w = state.watch) {
  if (w?.kind !== 'live' || w.archiveBusy) return
  w.archiveBusy = true
  const got = await archiveLiveLinks(w.archiveId).finally(() => { w.archiveBusy = false })
  if (state.watch !== w) return
  if (!got) {
    // Plus proposé pour ce direct (showHqMissing).
    w.archiveFailed = true
    player.setQualityNote({ ...(player.qualityNote || {}), alt: null })
    return toast(t('q_archive_none'), 'error')
  }
  // Flux du compte ou proxy : la VOD en cours l'emporte, pour cette lecture.
  if (w.hq) {
    w.hq.destroy()
    w.hq = null
    player.forgetAdBreaks()
  }
  w.archived = got
  const use = withArchive(w, w.links ?? {}, w.variants ?? {})
  w.links = use.links
  w.variants = use.variants
  // Sa phrase tant qu'elle joue ; la raison d'avant revient avec le temps réel.
  player.setQualityNote({ ...(player.qualityNote || {}), archiveText: t('q_archive_live', { q: archiveQ(w) }) })
  player.swapLinks(w.links, w.variants, { quality: 'Source' })
  logError('lecteur', `${w.login} : direct par la VOD en cours (${got.variants?.Source?.h || '?'}p), demandé dans le menu`)
}

/** Délai ajouté par la chaîne (Player.channelDelay) : avis une fois par
 *  chaîne et par visite. Le menu de qualité et l'infobulle du retard le
 *  disent ensuite. */
const delayToldFor = new Set()
function noteChannelDelay(s) {
  const login = state.watch?.login
  if (!login || delayToldFor.has(login)) return
  delayToldFor.add(login)
  toast(t('channel_delay_toast', { s }), 'info', 10000)
}

/** Relais bloqués ici (api.js, relaysBlocked) : dit une fois par visite, à
 *  la première lecture (ou tout de suite si l'on regarde déjà), avec les
 *  adresses à laisser passer. */
let relaysBlockedTold = false
function tellRelaysBlocked() {
  if (relaysBlockedTold || !api.relaysBlocked() || !state.watch) return
  relaysBlockedTold = true
  logError('lecteur', `relais bloqués sur cet appareil (${api.relayHosts().join(', ')}) : lecture par les Workers`)
  toast(t('relays_blocked', { hosts: api.relayHosts().join(', ') }), 'info', 15000)
}
window.addEventListener('tu-relays-blocked', tellRelaysBlocked)

/** Avis montré une seule fois dans ce navigateur, comme dans l'app : on sait
 *  ensuite ce qu'il dit. `ms` : durée d'affichage (toast). */
function noticeOnce(key, text, ms) {
  let seen = []
  try { seen = JSON.parse(localStorage.getItem('tu_seen_notices') || '[]') } catch {}
  if (!Array.isArray(seen)) seen = []
  if (seen.includes(key)) return
  toast(text, 'info', ms)
  try { localStorage.setItem('tu_seen_notices', JSON.stringify([...seen, key].slice(-50))) } catch {}
}

// iPhone : une vidéo qui jouait quand la page est passée en arrière-plan,
// hors image dans l'image, s'y arrête (Safari). Au retour, une fois, comment
// la garder : l'image dans l'image avant de partir, ou le plein écran (le
// lecteur de Safari s'y met de lui-même en glissant vers l'accueil).
let playingWhenHidden = false
document.addEventListener('visibilitychange', () => {
  const v = player?.video
  if (!isIOS || !v) return
  if (document.hidden) playingWhenHidden = Boolean(state.watch) && !v.paused && v.webkitPresentationMode !== 'picture-in-picture'
  else if (playingWhenHidden && v.paused) noticeOnce('ios_pip_tip', t('ios_pip_tip'), 10000)
})

/** Dernier recours quand aucune source ne répond (ou pas de réponse du tout)
 *  alors que la chaîne peut être en direct : le flux du compte par
 *  l'extension (0.2.0 et plus), avec ses pubs — sans pub pour un abonné.
 *  null si l'extension ne peut pas le donner à temps. */
async function accountFallback(token) {
  if (!hqCanAsk(await connectSettled(1500))) return null
  try {
    const [Hls, codecs] = await Promise.all([loadHls(), browserCodecs()])
    if (!Hls?.isSupported() || state.watch !== token) return null
    const res = await Promise.race([
      connect.request('hq.master', { channel: token.login, codecs }),
      new Promise((resolve) => setTimeout(() => resolve(null), HQ_WAIT_MS + 4000)),
    ])
    if (!res || state.watch !== token) return null
    const opts = { any: true, maxHeight: store.prefs.higherQualities ? 0 : 1080 }
    const hq = buildHq(res.variants, codecs, opts)
    if (!hq) return null
    toast(t(res.account?.adFree ? 'hq_account_adfree' : 'live_account_fallback'), 'info')
    console.info('[TwitchUnblock] Aucune source : direct par le compte.')
    return new HqLive({
      hq,
      adFree: { links: {} },
      player,
      playlist: (id) => connect.request('hq.playlist', { id }).then((d) => d.playlist),
      notify: (text) => toast(text, 'info'),
      t,
      qualityText,
      renew: () => connect.request('hq.master', { channel: token.login, codecs })
        .then((r) => buildHq(r.variants, codecs, opts)),
    })
  } catch (e) {
    console.info('[TwitchUnblock] Flux du compte indisponible :', e?.code || e?.message || 'erreur')
    return null
  }
}

// ── Mon proxy (extension 0.6.0) ───────────────────────────────────────────
// Proxys HTTP réglés dans la fenêtre de l'extension (le site n'en voit que les
// numéros) : jeton, liste et playlists du direct passent par eux
// (proxy.master, hq.playlist), la vidéo reste lue en direct, comme « Mon
// proxy » des apps. Lecteur principal seulement, comme les qualités
// supérieures : le multi-live, les téléchargements et « Ouvrir dans… » gardent
// les liens du Worker.
/** Attente de Mon proxy au lancement d'un direct, tous proxys compris. */
const PROXY_WAIT_MS = 8000

/** `before` de askProxy : les proxys placés avant toute source du Worker. */
const PROXY_HEAD = ':head'

/** Proxys de l'ordre à essayer : tous, ceux placés avant la source `before`
 *  (celle que le Worker a trouvée), ou ceux de tête (PROXY_HEAD).
 *  `skipHead` : sans ceux de tête, déjà demandés. */
function proxyIdsBefore(before, { skipHead = false } = {}) {
  const order = api.liveSourceOrder()
  const firstWorker = order.findIndex((id) => !api.isProxySource(id))
  const limit = before === PROXY_HEAD ? firstWorker : before ? order.indexOf(before) : -1
  return order.filter((id, i) => api.isProxySource(id) && (limit < 0 || i < limit) &&
    !(skipHead && (firstWorker < 0 || i < firstWorker)))
}

/** Proxys essayés l'un après l'autre (proxy.master), PROXY_WAIT_MS au plus.
 *  { deadline, result } : promesse de { id, variants } ou de { error }. */
function askProxy(login, before, opts) {
  const deadline = Date.now() + PROXY_WAIT_MS
  const work = (async () => {
    // Page ouverte sur la chaîne : l'extension est peut-être encore en détection.
    if (!canProxy(await connectSettled(2500))) return { error: 'none' }
    const ids = proxyIdsBefore(before, opts)
    if (!ids.length) return { error: 'none' }
    const tried = []
    for (const id of ids) {
      if (Date.now() >= deadline) break
      try {
        const res = await connect.request('proxy.master', { channel: login, slot: api.proxySlotOf(id) })
        return { id, variants: res.variants }
      } catch (e) {
        tried.push(`${id} ${e?.code || 'erreur'}${e?.detail ? ` ${e.detail}` : ''}`)
        // Hors ligne pour l'un : hors ligne pour tous.
        if (e?.code === 'offline') break
      }
    }
    return { error: tried.join(' · ') || 'timeout' }
  })().catch((e) => ({ error: e?.code || 'error' }))
  return { deadline, result: Promise.race([work, new Promise((resolve) => setTimeout(() => resolve({ error: 'timeout' }), PROXY_WAIT_MS))]) }
}

/** Proxys de tête, demandés pendant que le Worker cherche : placés avant
 *  toutes ses sources, celui qui répond joue. Firefox : tout de suite (seules
 *  les requêtes de l'extension passent par lui). Chrome : après la liste du
 *  compte, et pas pour un compte sans pub, qui passe avant — le proxy y vaut
 *  pour tout le navigateur, playlists du compte comprises. */
function headProxyAsk(login, hqAsk) {
  if (extBrowser(connect.state()) === 'firefox' || !hqAsk) return askProxy(login, PROXY_HEAD)
  const deadline = Date.now() + HQ_WAIT_MS + PROXY_WAIT_MS
  const result = hqAsk.result.then((got) => (store.prefs.subAdFree !== false && got?.account?.adFree === true
    ? { error: 'none' } : askProxy(login, PROXY_HEAD).result))
  return { deadline, result }
}

/** Mon proxy placé avant la source du Worker dans l'ordre (ou Worker sans direct). */
function proxyBeatsWorker(id, workerSource) {
  const order = api.liveSourceOrder()
  const p = order.indexOf(id)
  const w = workerSource ? order.indexOf(workerSource) : -1
  return p >= 0 && (w < 0 || p < w)
}

/** Direct par Mon proxy : HqLive (hq.js) sur les variantes du proxy, avec la
 *  source habituelle (liens du Worker) pendant une pause pub de Twitch sur
 *  son flux, comme pour le compte. `force` : sans regarder l'ordre (aucune
 *  source du Worker, changement de source à la main). null : la source
 *  habituelle. */
async function startProxy(token, ask, { force = false } = {}) {
  const got = ask ? await ask.result : null
  if (!got || state.watch !== token) return null
  if (!got.variants) {
    if (got.error && got.error !== 'none') logError('direct', `Mon proxy : ${got.error}`)
    return null
  }
  if (!force && !proxyBeatsWorker(got.id, token.source)) return null
  const [Hls, codecs] = await Promise.all([loadHls(), browserCodecs()])
  if (!Hls?.isSupported() || state.watch !== token) return null
  // Jeton sans compte : 1080p au plus chez Twitch ; tout est gardé.
  const opts = { any: true, maxHeight: 0 }
  const hq = buildHq(got.variants, codecs, opts)
  if (!hq) return null
  const slot = api.proxySlotOf(got.id)
  const live = new HqLive({
    hq,
    source: got.id,
    adFree: { links: token.links ?? {}, variants: token.variants ?? {}, source: token.source },
    player,
    playlist: (id) => connect.request('hq.playlist', { id }).then((d) => d.playlist),
    notify: (text, key) => (key ? noticeOnce(key, text) : toast(text, 'info')),
    renew: () => connect.request('proxy.master', { channel: token.login, slot }).then((r) => buildHq(r.variants, codecs, opts)),
    t,
    qualityText,
    // Liens de la source habituelle trop anciens, au moment d'une pause pub.
    refreshAdFree: () => api.getLive(token.login).then((l) => {
      if (!l?.links || !Object.keys(l.links).length || state.watch !== token) return null
      token.links = l.links
      token.variants = l.variants ?? {}
      token.source = l.source
      return { links: l.links, variants: token.variants, source: l.source }
    }),
    onSettle: () => { if (token.hq === live) token.hq = null },
    // Retour au flux du compte demandé dans le menu après un abandon.
    onResume: () => { if (state.watch === token && !token.hq) token.hq = live },
    log: (m) => logError('lecteur', m),
  })
  if (!(await live.prepare({ timeoutMs: Math.max(1500, ask.deadline - Date.now()) }))) {
    live.destroy()
    logError('direct', `${sourceName(got.id)} : playlist injoignable, source habituelle`)
    return null
  }
  console.info(`[TwitchUnblock] Direct par ${sourceName(got.id)}.`)
  return live
}

/** Proxys annoncés par l'extension : sources de l'ordre (api.js), et la
 *  rubrique des réglages qui en parle. */
function syncProxySources(st) {
  if (api.setExtProxies(proxySlots(st))) {
    const list = $('#src-order')
    if (list) list.innerHTML = sourceOrderHtml()
  }
  const box = $('#src-proxy-box')
  if (box) box.innerHTML = proxySourcesInner()
}

// ── Chat hors ligne : le live se lance tout seul ──────────────────────────
// Lecteur ouvert sur une chaîne hors ligne, son chat à côté : toutes les
// 30 s, une petite requête (GQL, sans le Worker) regarde si elle est passée
// en direct. Oui : le Worker donne ses liens (pas encore : on réessaie à la
// vérification suivante, Twitch met parfois quelques secondes à servir le
// direct), puis le live se lance avec eux, sans couper le chat (goLive),
// et sans agrandir le lecteur s'il était réduit. Arrêté dès que le lecteur
// passe à autre chose (fermé, autre chaîne, Rafraîchir) ; page cachée :
// rien, et une vérification à son retour.
const LIVE_WAIT_MS = 30_000
function waitForLive(token) {
  let busy = false
  const timer = setInterval(() => check(), LIVE_WAIT_MS)
  const onVisible = () => { if (!document.hidden) check() }
  document.addEventListener('visibilitychange', onVisible)
  function stop() {
    clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisible)
  }
  async function check() {
    if (state.watch !== token) return stop()
    if (document.hidden || busy) return
    busy = true
    try {
      const name = await api.liveName(token.login)
      if (!name || state.watch !== token) return
      const links = await api.getLive(token.login).catch(() => null)
      if (state.watch !== token) return stop()
      if (!links?.links || !Object.keys(links.links).length) return
      stop()
      journal.step('direct', 'En direct pendant le chat hors ligne', token.login)
      toast(t('went_live', { c: name }))
      openLive(token.login, { links, keepChat: true, stayMinimized: $('#watch').classList.contains('minimized') })
    } catch {
      // Réseau : la vérification suivante.
    } finally {
      busy = false
    }
  }
}

/** `links` : ceux du Worker, déjà demandés (waitForLive). `keepChat` : le
 *  chat hors ligne de la chaîne reste ouvert (goLive). `stayMinimized` :
 *  lecteur réduit qui le reste, la page en cours garde son adresse. */
async function openLive(rawLogin, { links: ready = null, keepChat = false, stayMinimized = false } = {}) {
  const login = api.cleanLogin(rawLogin)
  if (!login) return
  journal.step('direct', 'Ouverture', login)
  stopPlayback({ keepChat })
  state.watch = { kind: 'live', login, info: null, links: null }
  const token = state.watch
  showWatch('live', login)
  if (stayMinimized) minimizeWatch({ url: false })
  else go(`/${login}`, { watch: true })

  // Qualités supérieures (réglage) : la liste du compte, par l'extension, en
  // même temps que la source habituelle.
  const hqAsk = askHq(login)
  // Mon proxy de tête : pendant que le Worker cherche (headProxyAsk).
  const proxyAsk = headProxyAsk(login, hqAsk)
  // `links` : remplacé par le flux du compte en dernier recours (accountFallback).
  let [links, info] = await Promise.all([
    // « missing » : aucune source n'a de direct (404) ou nom refusé (400) ;
    // « geo » : Twitch réserve ce direct à certains pays, aucune source n'y a
    // accès ; « failed » : une autre erreur du Worker (5xx), ou aucune
    // réponse dans les temps (api.getLive).
    ready ?? api.getLive(login).catch((e) => ({ error: e?.code === 'geo_blocked' ? 'geo'
      : e?.status === 404 || e?.status === 400 ? 'missing'
      : e?.status || e?.name === 'AbortError' ? 'failed' : 'network' })),
    api.getChannelInfo(login).catch(() => null),
  ])
  if (state.watch !== token) return
  // Nos sources disent « rien » alors que la chaîne est en live : réservé à
  // certains pays ? (api.liveCountryRules). Le message et les secours
  // (Mon proxy, le compte) sont alors ceux du blocage par pays.
  if (links?.error === 'missing' && info?.stream && await api.liveCountryRules(login)) links = { error: 'geo' }
  if (state.watch !== token) return
  // Santé du direct (/stats) : la source qui a servi, ou un échec — jamais la
  // chaîne. Aucune source n'a de direct alors que Twitch dit la chaîne en
  // live : elles ont toutes échoué, c'est un échec (il passait pour « hors
  // ligne »). Hors ligne ou introuvable, non.
  const liveOk = links && !links.error && links.links && Object.keys(links.links).length
  const sourcesDown = !liveOk && links?.error === 'missing' && Boolean(info?.stream)
  // Comptée une fois la source choisie (Worker, Mon proxy ou compte). Sources
  // perso suivantes (« custom2 »…) sous « custom », Mon proxy sous « proxy ».
  const countLive = (played) => {
    if (played && api.isProxySource(played)) usage.count('live_proxy', store.prefs.shareUsage)
    else if (liveOk) usage.count(`live_${api.isCustomSource(links.source) ? 'custom' : links.source || 'unknown'}`, store.prefs.shareUsage)
    else if (links?.error !== 'missing' || sourcesDown) usage.count('live_fail', store.prefs.shareUsage)
  }
  if (!liveOk && (links?.error !== 'missing' || sourcesDown)) {
    logError('direct', `${login} : ${sourcesDown ? 'toutes les sources ont échoué' : links?.error || 'aucun lien'}`)
  }
  let fallback = null
  if (!liveOk) {
    const offline = links?.error === 'missing' && Boolean(info) && !sourcesDown
    // Aucune source (ou aucune réponse) alors que la chaîne peut être en
    // direct : Mon proxy (extension 0.6.0), puis le flux du compte en dernier
    // recours. Bloqué par pays : un proxy d'ailleurs peut y avoir accès, et
    // le compte aussi — il passe par la connexion de la personne, qui peut
    // être dans un pays autorisé (fb_mxigciz4 : primevideo depuis les
    // États-Unis, nos sources étant en Europe).
    if (!offline && (sourcesDown || links?.error === 'failed' || links?.error === 'network' || links?.error === 'geo')) {
      fallback = await startProxy(token, proxyAsk, { force: true })
      if (!fallback && state.watch === token) fallback = await startProxy(token, askProxy(login, null, { skipHead: true }), { force: true })
      if (!fallback && state.watch === token) fallback = await accountFallback(token)
      if (state.watch !== token) { fallback?.destroy(); return }
    }
    if (!fallback) {
      countLive(null)
      // Hors ligne : Twitch garde le chat de la chaîne ouvert, on le rejoint
      // (ses commandes de bots restent dans l'en-tête du chat).
      if (offline) {
        // Son chat déjà ouvert (Rafraîchir) : il reste tel quel.
        if (!(keepChat && chat.isOffline(login))) chat.openOffline(login, info?.id ?? null)
        waitForLive(token)
      }
      return showWatchError(links?.error === 'network' ? t('err_network')
        : links?.error === 'geo' ? t('err_geo_blocked')
        : sourcesDown ? t('err_live_sources')
        : offline ? t('offline') : t('err_live'), { twitch: links?.error === 'geo' ? login : null })
    }
    // Rien de la source habituelle : « Ouvrir dans… » et le multi-live n'ont
    // pas de liens, le lecteur lit le proxy ou le compte.
    links = { links: {}, variants: {}, source: fallback.hqSource }
  }
  token.links = links.links
  // Hauteur, cadence et débit de chaque qualité (Worker à jour seulement) :
  // gardés pour un changement de Worker ou de source en cours de lecture.
  token.variants = links.variants ?? {}
  token.source = links.source
  token.info = info
  // Un compte sans pub d'abord (abonné, Turbo) ; puis Mon proxy s'il passe
  // avant la source du Worker dans l'ordre ; puis le compte si sa liste
  // dépasse 1080p et répond à temps ; sinon la source habituelle.
  // `token.links` reste la source habituelle : « Ouvrir dans… », le
  // multi-live et les secours s'en servent.
  let hq = fallback
  if (!hq && hqAsk) hq = await startHq(token, hqAsk, { adFreeOnly: true })
  if (!hq && state.watch === token) hq = await startProxy(token, proxyAsk)
  // Proxys rangés après une source du Worker : demandés seulement s'ils
  // passent avant celle qu'il a trouvée.
  if (!hq && state.watch === token) hq = await startProxy(token, askProxy(login, token.source, { skipHead: true }))
  if (!hq && hqAsk && state.watch === token) hq = await startHq(token, hqAsk)
  if (state.watch !== token) { hq?.destroy(); return }
  token.hq = hq
  token.adBackup = makeAdBackup(token)
  countLive(hq?.hqSource ?? null)
  journal.step('direct', 'Source choisie', `${login} · ${hq ? hq.sourceId() : links.source || '?'} · ${Object.keys((hq ? hq.current() : links).links || {}).length} qualité(s)`)
  // Le son seul (chaîne en 1440p sans autre qualité, au-delà de ce que Twitch
  // donne sans compte) : l'image par la VOD en cours, si la chaîne la garde.
  const noVideo = !hq && audioOnlyLive(links.links)
  if (noVideo) {
    token.archiveId = info?.stream?.archiveVideo?.id || null
    const got = await archiveLiveLinks(token.archiveId)
    if (state.watch !== token) return
    if (got) {
      token.archived = got
      const use = withArchive(token, token.links, token.variants)
      token.links = use.links
      token.variants = use.variants
      logError('lecteur', `${login} : son seul chez Twitch sans compte, image par la VOD en cours (${got.variants?.Source?.h || '?'}p)`)
    } else {
      token.archiveFailed = true
      logError('lecteur', `${login} : son seul chez Twitch sans compte, pas de VOD en cours à lire`)
    }
  }
  $('#watch-loading').hidden = true
  const play = hq ? hq.current() : { links: token.links, variants: token.variants }
  player.load({ links: play.links, variants: play.variants, kind: 'live' })
  player.setLiveSource(hq ? hq.sourceId() : links.source)
  // Une seule qualité vidéo chez Twitch (chaîne sans transcodage, souvent un
  // affilié) : le menu ne propose rien d'autre que la Source et le son, ce
  // qui passait pour un bug de la source Bulgarie (jpuper, 19/11). Dit dans
  // le menu ; showHqMissing, plus bas, ne vise que les chaînes au-dessus de
  // 1080p, qui ont toujours d'autres qualités.
  if (token.archived) player.setQualityNote({ text: t('q_archive_novideo', { q: archiveQ(token) }), action: null })
  else if (!hq && sourceOnly(play.links)) player.setQualityNote({ text: t('q_source_only'), action: null })
  // Le son seul, sans VOD en cours : dit tout de suite (l'image reste noire) ;
  // showHqMissing, plus bas, donne la raison et le remède dans le menu.
  if (noVideo && !token.archived) toast(t('q_no_video'), 'info', 15000)
  tellRelaysBlocked()
  // La chaîne diffuse au-dessus de 1080p mais pas ici : pourquoi, dans le
  // menu de qualité (comme twitch.tv).
  if (!token.archived && (!hq || !store.prefs.higherQualities)) showHqMissing(token).catch(() => {})
  // Passée en direct pendant son chat hors ligne : le même chat continue.
  if (!(keepChat && chat.goLive(login))) chat.openLive({ channel: login, channelId: info?.id ?? null })
  renderLiveInfo(info, links)
  loadFollowState(token)
  if (info?.id) startHermes(token, login, info.id)

  store.addHistory(login, 'channel', info?.displayName || login, { avatar: info?.profileImageURL || links.avatar || '' })
  pushSync()
  renderRecentChannels()

  // Spectateurs et titre : rafraîchis toutes les 30 s. Le temps de live,
  // lui, est recalculé chaque seconde à partir de l'heure de début — il
  // restait figé sur sa valeur d'ouverture.
  clearInterval(infoTimer)
  infoTimer = setInterval(async () => {
    if (document.hidden) return   // en arrière-plan, Hermes suffit
    if (state.watch !== token) return clearInterval(infoTimer)
    const fresh = await api.getChannelInfo(login).catch(() => null)
    if (!fresh || state.watch !== token) return
    // Repli si Hermes n'a rien dit : le live a disparu entre deux relectures.
    // Deux fiches sans direct de suite : une seule (OBS qui se reconnecte,
    // raté de Twitch) arrêtait lecture, chat et points.
    if (!fresh.stream && token.info?.stream) {
      token.noStream = (token.noStream || 0) + 1
      if (token.noStream >= 2) return liveEnded(token)
      return
    }
    token.noStream = 0
    token.info = fresh
    renderLiveInfo(fresh, links)
  }, 30_000)
  clearInterval(uptimeTimer)
  uptimeTimer = setInterval(() => {
    if (state.watch !== token) return clearInterval(uptimeTimer)
    const el = $('#watch-uptime')
    if (el && token.startedAt) el.textContent = uptimeSince(token.startedAt)
  }, 1000)
}

// ── Temps réel (Hermes) ──────────────────────────────────────────────────
function startHermes(token, login, channelId) {
  hermes?.stop()
  // Prédiction lancée avant l'ouverture : Hermes ne dit que les changements
  // (rien pendant qu'elle est verrouillée, jusqu'au résultat).
  api.activePrediction(login).then((ev) => {
    if (ev && state.watch === token && !chat?.pred) chat?.setPrediction(ev)
  })
  hermes = new Hermes({
    topics: [`raid.${channelId}`, `video-playback-by-id.${channelId}`, `predictions-channel-v1.${channelId}`, `pinned-chat-updates-v1.${channelId}`, `hype-train-events-v2.${channelId}`],
    onEvent: (topic, data) => {
      if (state.watch !== token) return
      const kind = topic.split('.')[0]
      if (kind === 'video-playback-by-id') {
        if (data.type === 'viewcount' && Number.isFinite(data.viewers) && token.info?.stream) {
          token.info.stream.viewersCount = data.viewers
          renderLiveInfo(token.info, token.links)
        } else if (data.type === 'stream-down') {
          // Laisse au raid éventuel le temps d'arriver avant d'afficher la fin.
          setTimeout(() => { if (state.watch === token) liveEnded(token) }, 4000)
        }
      } else if (kind === 'raid') onRaid(token, data)
      else if (kind === 'predictions-channel-v1') chat.setPrediction(data.data?.event)
      else if (kind === 'pinned-chat-updates-v1') chat.refreshPinned()
      else if (kind === 'hype-train-events-v2') chat.applyHype(data)
    },
  })
}

/** Raid sortant : bandeau dans le chat, puis on suit le streamer chez sa
 *  cible au départ du raid (réglable). */
function onRaid(token, data) {
  const raid = data.raid
  if (!raid?.target_login) return
  const target = api.cleanLogin(raid.target_login)
  if (!target) return
  token.raidTarget = { login: target, name: raid.target_display_name || target }
  const follow = () => { chat.hideRaid(); openLive(target) }
  if (data.type === 'raid_update_v2' || data.type === 'raid_update') {
    // Extension TwitchUnblock Connect : le raid est rejoint (bonus de points
    // de raid), une fois par raid, sans rien attendre ; la suite est la même
    // avec ou sans elle, réussite ou échec.
    chat.joinRaid(raid.id)
    chat.showRaid(raid, {
      auto: store.prefs.autoRaid,
      onFollow: follow,
      onCancel: () => { token.raidCancelled = true },
    })
  } else if (data.type === 'raid_go_v2' || data.type === 'raid_go') {
    if (store.prefs.autoRaid && !token.raidCancelled) {
      toast(t('raid_following', { u: token.raidTarget.name }))
      follow()
    } else chat.showRaid(raid, { auto: false, onFollow: follow, onCancel: () => {} })
  } else if (data.type === 'raid_cancel_v2' || data.type === 'raid_cancel') {
    token.raidTarget = null
    chat.hideRaid()
  }
}

/** Fin du live : un écran à la place de l'image figée, avec la suite. */
function liveEnded(token) {
  if (state.watch !== token || token.ended) return
  token.ended = true
  if (token.info) token.info.stream = null
  clearInterval(uptimeTimer)
  // Relecture des infos arrêtée aussi : 30 s plus tard, elle remettait la
  // pastille « EN DIRECT » à la place de « Hors ligne », puis toutes les 30 s.
  clearInterval(infoTimer)
  const box = $('#watch-ended')
  const raid = token.raidTarget
  box.innerHTML = `
    <span class="ended-ic">${icon('radio', 30)}</span>
    <p class="ended-title">${esc(t('live_ended'))}</p>
    <div class="ended-actions">
      ${raid ? `<button class="btn primary" type="button" data-ended-raid>${icon('play', 16)}<span>${esc(t('watch_target', { u: raid.name }))}</span></button>` : ''}
      <button class="btn" type="button" data-action="see-vods">${icon('film', 16)}<span>${esc(t('see_vods'))}</span></button>
    </div>`
  const btn = $('[data-ended-raid]', box)
  if (btn) btn.onclick = () => openLive(raid.login)
  $('#watch').classList.add('ended')
  // Plus de bascule ni de retour prévu vers le flux du compte.
  token.hq?.destroy()
  token.hq = null
  token.adBackup?.destroy()
  // Lecteur arrêté, pas seulement en pause : hls.js relisait sans fin la
  // playlist du direct fini (404), sur le quota du Worker.
  player.stop()
  // Extension : plus de minutes regardées ni de relectures pour ce direct.
  chat.stopConnect()
  paintClipButton()
  $('#watch-sub').innerHTML = `<span class="pill sm">${esc(t('offline'))}</span>`
}

function renderLiveInfo(info, links) {
  const name = info?.displayName || state.watch?.login
  const avatar = info?.profileImageURL || links?.avatar
  const s = info?.stream
  const title = s?.title || links?.title || ''
  const game = s?.game?.displayName || links?.game || ''
  const gameId = s?.game?.displayName ? s.game.id : ''
  if (state.watch && s?.createdAt) state.watch.startedAt = s.createdAt
  // VOD en cours d'enregistrement : la barre du lecteur couvre toute la
  // diffusion, et reculer au-delà de ce que garde le direct l'ouvre.
  if (state.watch?.kind === 'live') {
    state.watch.archiveId = s?.archiveVideo?.id || null
    player?.setLiveTimeline(state.watch.archiveId && s?.createdAt
      ? { startedAt: Date.parse(s.createdAt), onRewind: rewindLive } : null)
  }
  setWatchTitle(name)
  setWatchChannel(state.watch?.login)
  $('#mini-title').textContent = `${name}${title ? ` · ${title}` : ''}`
  setAvatar(avatar)
  // En plein écran et en mode théâtre, en haut de l'image : suit les
  // relectures des infos (titre ou jeu changés pendant le direct).
  setHeading({ name, title, game, avatar })
  $('#watch-sub').innerHTML = `
    <span class="pill live sm">${esc(t('live_now'))}</span>
    ${s ? `<span>${icon('eye', 13)} ${esc(formatViewers(s.viewersCount))}</span><span>${icon('clock', 13)} <span id="watch-uptime">${esc(uptimeSince(s.createdAt))}</span></span>` : ''}`
  $('#watch-info').innerHTML = `
    <div class="wi-text">
      <h1 title="${esc(title)}">${titleHtml(title)}</h1>
      ${game ? `<p class="hero-game">${icon('gamepad', 14)} ${gameLink(gameId, game)}</p>` : ''}
      ${tagsHtml((s?.freeformTags ?? []).map((x) => x?.name).filter(Boolean))}
    </div>
    <div class="wi-actions">
      <span id="watch-follow">${followButtonHtml()}</span>
      <span id="watch-clip">${clipButtonHtml()}</span>
      <button class="btn ghost sm" type="button" data-action="multi-add-current" title="${esc(t('multi_add'))}">${icon('grid', 16)}<span>${esc(t('multi_title'))}</span></button>
      <button class="btn ghost sm" type="button" data-action="see-vods">${icon('film', 16)}<span>${esc(t('see_vods'))}</span></button>
      ${shareButton()}
      <button class="btn ghost sm" type="button" data-action="open-in">${icon('external', 16)}<span>${esc(t('open_in'))}</span></button>
    </div>`
}

// ── Suivre la chaîne (extension 0.3.0) ─────────────────────────────────────
// Le site ne peut plus suivre par Helix (Twitch l'a retiré) : l'extension le
// fait avec la session twitch.tv, comme le cœur de l'app (FollowButton).
/** Bouton « Suivre » / « Suivi » du direct ; rien sans l'extension 0.3.0 et
 *  une session, ni avec un autre compte que celui du site. */
function followButtonHtml(w = state.watch) {
  const f = w?.follow
  if (!f || typeof f.following !== 'boolean' || connect.mismatch() || isOwnChannel(w?.login)) return ''
  return `<button class="btn ${f.following ? 'ghost' : 'primary'} sm follow-btn" type="button" data-action="follow-toggle"${f.busy ? ' disabled' : ''} aria-pressed="${f.following}">${icon('heart', 16)}<span>${esc(t(f.following ? 'following' : 'follow'))}</span></button>`
}

function paintFollowButton() {
  const box = $('#watch-follow')
  if (box) box.innerHTML = followButtonHtml()
}

async function loadFollowState(token) {
  if (!canAccount(connect.state()) || connect.mismatch() || !token.login) return
  const r = await connect.request('follow.get', { channel: token.login }).catch(() => null)
  if (!r || state.watch !== token) return
  token.follow = { following: r.following, busy: false }
  paintFollowButton()
}

/** Suivre tout de suite (dans le clic : l'extension veut un vrai clic
 *  récent) ; ne plus suivre, après confirmation, comme dans l'app. */
actions['follow-toggle'] = () => {
  const w = state.watch
  const f = w?.follow
  if (!w?.login || !f || f.busy || typeof f.following !== 'boolean') return
  if (!f.following) return setFollow(w, true)
  const name = w.info?.displayName || w.login
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('unfollow_title', { c: name }))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('unfollow_sub'))}</p>
    <div class="sheet-section confirm-actions">
      <button class="btn danger" type="button" data-action="follow-off">${esc(t('unfollow'))}</button>
      <button class="btn ghost" type="button" data-sheet-close>${esc(t('cancel'))}</button>
    </div>`)
}
actions['follow-off'] = () => {
  closeSheet()
  const w = state.watch
  if (w?.follow) setFollow(w, false)
}

function setFollow(w, want) {
  const f = w.follow
  f.busy = true
  paintFollowButton()
  connect.request('follow.set', { channel: w.login, follow: want }).then((r) => {
    if (state.watch !== w) return
    f.following = r.following
    toast(t(r.following ? 'follow_done' : 'unfollow_done', { c: w.info?.displayName || w.login }), 'success')
    // Le même compte que le site (garde-fou) : ses suivis sont relus.
    state.loaded.followed = 0
    if (state.tab === 'discover' || railShown()) loadFollowed({ silent: true })
  }, (e) => {
    if (state.watch === w) toast(connectErrorText(e), 'error')
  }).finally(() => {
    f.busy = false
    if (state.watch === w) paintFollowButton()
  })
}

// ── Créer un clip (extension 0.3.0) ────────────────────────────────────────
// Comme le bouton Clip de l'app (ClipCreator) : l'extension crée le clip avec
// la session twitch.tv, à l'instant de l'image affichée (le direct a quelques
// secondes de retard sur Twitch).
/** Bouton « Clip » du direct ; rien sans l'extension 0.3.0 et une session,
 *  ni avec un autre compte que celui du site, ni après la fin du direct. */
function clipButtonHtml(w = state.watch) {
  if (w?.kind !== 'live' || !w.login || w.ended || !canAccount(connect.state()) || connect.mismatch()) return ''
  return `<button class="btn ghost sm" type="button" data-action="clip-create" title="${esc(t('clip_make_title'))}"${w.clipBusy ? ' disabled aria-busy="true"' : ''}>${icon('scissors', 16)}<span>${esc(t('clip_make'))}</span></button>`
}

function paintClipButton() {
  const box = $('#watch-clip')
  if (box) box.innerHTML = clipButtonHtml()
}

/** Refus de createClip → phrase. Un délai dépassé ne dit pas que rien n'est
 *  parti : pas de « recommence » (deux clips). */
function clipErrorText(e) {
  if (e?.code === 'offline') return t('clip_err_offline')
  if (e?.code === 'rate_limited') return t('clip_err_rate')
  if (e?.code === 'twitch' && e.detail === 'CLIPS_DISABLED') return t('clip_err_disabled')
  return connectErrorText(e, '', true)
}

// Demande partie dans le clic : l'extension veut un vrai clic récent.
actions['clip-create'] = () => {
  const w = state.watch
  if (w?.kind !== 'live' || !w.login || w.clipBusy || w.ended) return
  const at = Math.round(Date.now() - player.liveDelay() * 1000)
  w.clipBusy = true
  paintClipButton()
  connect.request('clips.create', { channel: w.login, at }).then(openClipMade, (e) => toast(clipErrorText(e), 'error')).finally(() => {
    w.clipBusy = false
    if (state.watch === w) paintClipButton()
  })
}

/** Clip créé : son lien à copier ou à ouvrir sur Twitch ; le direct continue. */
/** Lien vers Twitch ouvert depuis le site, sans référent (noreferrer) :
 *  ?tu=0, que l'extension (« Ouvrir twitch.tv sur TwitchUnblock ») le
 *  laisse sur Twitch. */
function twitchOut(url) {
  try { const u = new URL(url); u.searchParams.set('tu', '0'); return u.href } catch { return url }
}

function openClipMade(r) {
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('clip_made_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('clip_made_sub'))}</p>
    <div class="sheet-group">
      <button class="sheet-row" type="button" data-sheet="copy">${icon('copy', 18)}<span>${esc(t('clip_copy'))}</span></button>
      <a class="sheet-row" href="${esc(twitchOut(r.url))}" target="_blank" rel="noopener noreferrer">${icon('external', 18)}<span>${esc(t('clip_open_twitch'))}</span></a>
    </div>
    <input class="link-box" readonly value="${esc(r.url)}">`)
  const sheet = $('#sheet')
  sheet.onclick = async (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (!e.target.closest('[data-sheet="copy"]')) return
    try { await navigator.clipboard.writeText(r.url) } catch { $('.link-box', sheet).select(); document.execCommand('copy') }
    toast(t('copied'), 'success')
  }
}

// ── Identité dans le chat (extension 0.5.0) ────────────────────────────────
// Comme « Identité dans le chat » de twitch.tv et de l'app (ChatIdentity) :
// le badge montré à côté de son nom, sur Twitch aussi — le badge global
// (Prime Gaming, Turbo, un événement…) et celui de la chaîne regardée
// (abonnement, bits…), qui le remplace là. Ouverte depuis Réglages → Chat
// ou TwitchUnblock Connect.
const identity = { login: null, global: null, channel: null, channelError: null, busy: false, error: null, sending: null }

actions['chat-identity'] = () => {
  Object.assign(identity, { login: state.watch?.login || null, global: null, channel: null, channelError: null, error: null })
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('ci_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('ci_sub'))}</p>
    <div id="chat-identity" class="ci-box" aria-live="polite">${identityInner()}</div>`)
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-ci-reload]')) return loadIdentity()
    const b = e.target.closest('[data-ci-pick]')
    if (b) pickBadge(b.dataset.ciScope, b.dataset.ciPick)
  }
  loadIdentity()
}

async function loadIdentity() {
  if (identity.busy || connect.mismatch()) return paintIdentity()
  identity.busy = true
  paintIdentity()
  const login = identity.login
  // Feuille rouverte pour une autre chaîne pendant la lecture : réponse
  // écartée (les badges de l'ancienne chaîne s'affichaient sous le nom de la
  // nouvelle), puis relecture pour elle.
  let stale = false
  try {
    const [g, c] = await Promise.all([
      connect.request('identity.get'),
      login ? connect.request('identity.channel', { channel: login }).catch((e) => ({ error: e })) : null,
    ])
    stale = identity.login !== login
    if (!stale) {
      identity.global = g
      identity.channel = c && !c.error ? c : null
      identity.channelError = c?.error ?? null
      identity.error = null
    }
  } catch (e) {
    stale = identity.login !== login
    if (!stale) identity.error = e
  }
  identity.busy = false
  if (stale) return loadIdentity()
  paintIdentity()
}

function paintIdentity() {
  const box = $('#chat-identity')
  if (box) box.innerHTML = identityInner()
}

/** Image d'un badge : celle de Twitch en 72 px (« /3 ») plutôt qu'en 18. */
const badgeImage = (url) => (/^https:\/\/static-cdn\.jtvnw\.net\/badges\/v1\/[\w-]+\/1$/.test(url) ? url.slice(0, -1) + '3' : url)

function badgeGridHtml(scope, d) {
  if (!d.available.length) return `<p class="muted small ci-empty">${esc(t('ci_none'))}</p>`
  return `<div class="ci-grid">${d.available.map((b) => {
    const on = b.key === d.selected
    // Sans loading="lazy" : la grille est refaite à chaque choix, les images
    // (en cache) reviennent tout de suite au lieu de clignoter.
    const img = b.imageUrl ? `<img src="${esc(badgeImage(b.imageUrl))}" alt="">` : `<span class="ci-noimg">${icon('user', 18)}</span>`
    const busy = identity.sending === `${scope}:${b.key}` ? ' aria-busy="true"' : ''
    return `<button class="ci-badge${on ? ' on' : ''}" type="button" data-ci-scope="${scope}" data-ci-pick="${esc(b.key)}" aria-pressed="${on}"${identity.sending ? ' disabled' : ''}${busy}>${img}<span>${esc(b.title)}</span>${on ? icon('check', 16) : ''}</button>`
  }).join('')}</div>`
}

function identityInner() {
  // Autre compte dans l'extension : ses badges ne sont pas ceux du site.
  const mismatch = connect.mismatch()
  if (mismatch) return `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(t('cx_mismatch', { e: mismatch.ext, s: mismatch.site }))}</span></p>`
  const reload = `<button class="btn ghost sm dp-reload" type="button" data-ci-reload${identity.busy ? ' disabled' : ''}>${icon('refresh', 16)}<span>${esc(t('refresh'))}</span></button>`
  const err = identity.error ? `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(connectErrorText(identity.error))}</span></p>` : ''
  if (!identity.global) return identity.error ? err + reload : `<p class="muted dp-empty">${esc(t('loading'))}</p>`
  const w = state.watch
  // Nom affiché : direct (info.displayName), VOD (info.owner), clip (info.broadcaster).
  const info = w?.login === identity.login ? w.info : null
  const name = info?.displayName || info?.owner?.displayName || info?.broadcaster?.displayName || identity.login
  const channel = !identity.login ? `<p class="muted small">${esc(t('ci_channel_hint'))}</p>`
    : identity.channelError ? `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(connectErrorText(identity.channelError))}</span></p>`
    : identity.channel ? badgeGridHtml('channel', identity.channel) : ''
  return `<h4>${esc(t('ci_global'))}</h4>
    <p class="muted small">${esc(t('ci_global_sub'))}</p>
    ${badgeGridHtml('global', identity.global)}
    <h4>${esc(identity.login ? t('ci_channel', { c: name }) : t('ci_channel_any'))}</h4>
    <p class="muted small">${esc(t('ci_channel_sub'))}</p>
    ${channel}
    ${reload}`
}

/** Choix d'un badge, envoyé dans le clic (l'extension veut un vrai clic). */
function pickBadge(scope, key) {
  const d = scope === 'global' ? identity.global : identity.channel
  const b = d?.available.find((x) => x.key === key)
  if (!b || identity.sending || b.key === d.selected) return
  const args = { badgeSet: b.badgeSet, badgeVersion: b.badgeVersion }
  const req = scope === 'global'
    ? connect.request('identity.setGlobal', args)
    : connect.request('identity.setChannel', { channel: identity.login, ...args })
  identity.sending = `${scope}:${key}`
  paintIdentity()
  req.then((r) => {
    d.selected = r.selected
    toast(t('ci_done', { b: b.title }), 'success')
  }, (e) => {
    if (e?.code === 'twitch' && e.detail === 'BADGE_NOT_AVAILABLE') {
      toast(t('ci_unavailable'), 'error')
      setTimeout(loadIdentity, 0)
    } else {
      toast(connectErrorText(e, '', true), 'error')
    }
  }).finally(() => {
    identity.sending = null
    paintIdentity()
  })
}

/** Réglages → Chat : « Identité dans le chat » (extension 0.5.0, comme
 *  l'app) ; sans elle, une phrase et le lien vers l'extension. */
function identitySettingInner() {
  const s = connect.state()
  if (canIdentity(s)) {
    return `<span class="setting-text"><span>${esc(t('ci_title'))}</span><small>${esc(t('ci_row_sub'))}</small></span>
      <button class="btn sm ghost" type="button" data-action="chat-identity">${esc(t('ci_choose'))}</button>`
  }
  return `<span class="setting-text"><span>${esc(t('ci_title'))}</span><small>${esc(t('ci_needs_ext'))}
    <a href="${installUrlFor(s)}" target="_blank" rel="noopener">${esc(t('hq_get_ext'))}</a></small></span>`
}

// ── Rétrospective Twitch (extension 0.7.0) ─────────────────────────────────
// Comme twitch.tv/annual-recap : l'année du compte de l'extension (heures,
// chaînes les plus regardées avec leurs heures, catégories, emotes…), et celle
// de streamer s'il y en a une. L'extension trouve seule la dernière année
// (rien à changer en décembre) ; les autres se choisissent. Ouverte depuis les
// réglages (TwitchUnblock Connect). Même écran dans les apps (AnnualRecapView).
const recapPage = { data: null, busy: false, error: null, year: null, login: null }
/** Nombre de la rétrospective : groupé (12 345), à 0,1 près sous 10. */
const rcNum = (n) => Number(n).toLocaleString(lang(), { maximumFractionDigits: n < 10 ? 1 : 0 })
/** Une partie de la rétrospective qui a quelque chose à montrer (pas que des 0). */
const recapHas = (o) => Boolean(o) && Object.values(o).some((x) => (Array.isArray(x) ? x.length > 0 : Boolean(x)))

actions['recap-page'] = () => {
  // Autre compte dans l'extension : rien de l'ancien à l'écran.
  const login = connect.state().session?.login || null
  if (recapPage.login !== login) Object.assign(recapPage, { data: null, error: null, login })
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('rc_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('rc_sub'))}</p>
    <div id="recap-page" class="rc-page" aria-live="polite">${recapPageInner()}</div>`)
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    const y = e.target.closest('[data-rc-year]')
    if (y) return loadRecapPage(Number(y.dataset.rcYear))
    if (e.target.closest('[data-rc-reload]')) return loadRecapPage(recapPage.year)
    // Chaîne ou catégorie : le clic ouvre sa page (gestionnaire du document,
    // juste après), puis la feuille se ferme.
    if (e.target.closest('[data-channel], [data-category]')) setTimeout(closeSheet, 0)
  }
  loadRecapPage(null)
}

async function loadRecapPage(year) {
  if (recapPage.busy) return
  recapPage.busy = true
  recapPage.year = Number.isInteger(year) ? year : null
  paintRecapPage()
  try {
    recapPage.data = await connect.request('recap.get', { year: recapPage.year })
    recapPage.year = recapPage.data.year
    recapPage.error = null
    // Année vue ici : la carte de l'accueil ne l'annonce plus.
    if (recapPage.year) markRecapSeen(recapPage.year)
  } catch (e) {
    recapPage.error = e
  } finally {
    recapPage.busy = false
    paintRecapPage()
  }
}

function paintRecapPage() {
  const box = $('#recap-page')
  if (box) box.innerHTML = recapPageInner()
}

// ── Rétrospective Twitch sortie : carte en haut de l'accueil ──────────────
// Comme RecapAnnouncer (iOS, Android) : en décembre l'année en cours, en
// janvier encore celle d'avant, dès que l'extension (recap.get, 0.7.0) la
// trouve pour ce compte avec des chiffres. Vérifié seulement ces deux mois,
// au plus toutes les 6 h ; plus rien pour l'année une fois la carte fermée,
// « Voir ma rétrospective » touché ou cette année ouverte dans sa feuille.
const RC_ANN_SEEN = 'tu_recap_seen'
const RC_ANN_READY = 'tu_recap_ready'
const RC_ANN_CHECKED = 'tu_recap_checked'
const RC_ANN_EVERY = 6 * 3600_000
const rcAnnNum = (k) => { try { return Number(localStorage.getItem(k)) || 0 } catch { return 0 } }
const rcAnnSet = (k, v) => { try { localStorage.setItem(k, String(v)) } catch {} }
/** Année annoncée ce mois-ci (UTC) : décembre → l'année en cours, janvier →
 *  celle d'avant ; null le reste de l'année (aucune requête alors). */
function recapAnnTarget(d = new Date()) {
  const m = d.getUTCMonth()
  return m === 11 ? d.getUTCFullYear() : m === 0 ? d.getUTCFullYear() - 1 : null
}
/** Année trouvée disponible et pas encore vue. */
function recapAnnPending() {
  const y = recapAnnTarget()
  const ready = rcAnnNum(RC_ANN_READY)
  return y && ready === y && ready > rcAnnNum(RC_ANN_SEEN) ? y : null
}
let recapAnnBusy = false
async function checkRecapReady() {
  renderRecapReady()
  const y = recapAnnTarget()
  if (!y || y < 2023 || recapAnnBusy || recapAnnPending() || y <= rcAnnNum(RC_ANN_SEEN) || !canRecap(connect.state())) return
  if (Date.now() - rcAnnNum(RC_ANN_CHECKED) < RC_ANN_EVERY) return
  // Noté avant : un échec (extension, Twitch, réseau) attend lui aussi 6 h.
  rcAnnSet(RC_ANN_CHECKED, Date.now())
  recapAnnBusy = true
  try {
    const d = await connect.request('recap.get', { year: y })
    if (d?.year === y && (recapHas(d.recap?.viewer) || recapHas(d.recap?.creator))) rcAnnSet(RC_ANN_READY, y)
  } catch {
    // Rien à annoncer cette fois : nouvel essai dans 6 h.
  } finally {
    recapAnnBusy = false
  }
  renderRecapReady()
}
/** Carte fermée, « Voir » touché, ou cette année ouverte : plus d'annonce pour elle. */
function markRecapSeen(y) {
  if (!(y > rcAnnNum(RC_ANN_SEEN))) return
  rcAnnSet(RC_ANN_SEEN, y)
  renderRecapReady()
}
function renderRecapReady() {
  const box = $('#recap-ready')
  if (!box) return
  const y = canRecap(connect.state()) ? recapAnnPending() : null
  if (!y) {
    if (!box.hidden) { box.hidden = true; box.innerHTML = '' }
    return
  }
  // Déjà affichée pour cette année, dans cette langue : rien à refaire.
  if (!box.hidden && box.dataset.year === String(y) && box.dataset.lang === lang()) return
  box.dataset.year = String(y)
  box.dataset.lang = lang()
  box.innerHTML = `<div class="announce" role="status">
    <span class="announce-ic">${icon('sparkles', 18)}</span>
    <div class="announce-body">
      <h3>${esc(t('rc_ready_title', { y }))}</h3>
      <p>${esc(t('rc_ready_msg'))}</p>
      <div class="announce-actions"><button class="btn primary sm" type="button" data-rc-ready-open>${esc(t('rc_ready_btn'))}</button></div>
    </div>
    <button class="icon-btn" type="button" data-rc-ready-close title="${esc(t('close'))}">${icon('x', 18)}</button>
  </div>`
  box.hidden = false
  box.querySelector('[data-rc-ready-open]').onclick = () => { markRecapSeen(y); actions['recap-page']() }
  box.querySelector('[data-rc-ready-close]').onclick = () => markRecapSeen(y)
}

function recapTile(n, key, ic) {
  if (!n) return ''
  return `<div class="rc-tile">${icon(ic, 18)}<b>${esc(rcNum(n))}</b><span>${esc(t(key))}</span></div>`
}

function recapPageInner() {
  const d = recapPage.data
  const err = recapPage.error ? `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(connectErrorText(recapPage.error))}</span></p>` : ''
  const reload = `<button class="btn ghost sm dp-reload" type="button" data-rc-reload${recapPage.busy ? ' disabled' : ''}>${icon('refresh', 16)}<span>${esc(t('refresh'))}</span></button>`
  if (!d) return recapPage.error && !recapPage.busy ? err + reload : `<p class="muted dp-empty">${esc(t('loading'))}</p>`
  const who = recapPage.login ? `<p class="muted small">${esc(t('rc_account', { u: recapPage.login }))}</p>` : ''
  const years = d.years.length > 1
    ? `<div class="rc-years">${d.years.map((y) => `<button class="cx-chip${y === d.year ? ' on' : ''}" type="button" aria-pressed="${y === d.year}" data-rc-year="${y}"${recapPage.busy ? ' disabled' : ''}>${y}</button>`).join('')}</div>`
    : ''
  const foot = `<p class="muted small rc-foot"><a href="https://www.twitch.tv/annual-recap" target="_blank" rel="noopener">${esc(t('rc_full'))}</a></p>`
  const v = recapHas(d.recap?.viewer) ? d.recap.viewer : null
  const c = recapHas(d.recap?.creator) ? d.recap.creator : null
  if (!d.year || (!v && !c)) {
    return err + who + years + `<p class="muted dp-empty">${esc(d.year ? t('rc_empty', { y: d.year }) : t('rc_none'))}</p>` + foot + reload
  }
  return err + who + years + (v ? recapViewerHtml(v) : '') + (c ? recapCreatorHtml(c) : '') + foot + reload
}

function recapCatsHtml(list, key) {
  if (!list.length) return ''
  return `<h3 class="rc-h">${esc(t(key))}</h3><div class="rc-cats">${list.map((x) => {
    const art = x.boxArt ? `<img src="${esc(x.boxArt)}" alt="" loading="lazy">` : `<span class="rc-box">${icon('gamepad', 20)}</span>`
    return x.id
      ? `<button class="rc-cat" type="button" data-category="${esc(x.id)}" data-category-name="${esc(x.displayName)}">${art}<span>${esc(x.displayName)}</span></button>`
      : `<div class="rc-cat">${art}<span>${esc(x.displayName)}</span></div>`
  }).join('')}</div>`
}

function recapViewerHtml(v) {
  const tiles = [
    recapTile(v.hoursWatched, 'rc_hours', 'clock'),
    recapTile(v.daysWatched, 'rc_days', 'calendar'),
    recapTile(v.chats, 'rc_chats', 'chat'),
    recapTile(v.subsGifted, 'rc_subs_gifted', 'gift'),
    recapTile(v.hypeTrains, 'rc_hype_trains', 'train'),
    recapTile(v.clips, 'rc_clips', 'scissors'),
  ].join('')
  const channels = v.channels.length
    ? `<h3 class="rc-h">${esc(t('rc_top_channels'))}</h3><ol class="rc-list">${v.channels.map((ch, i) => `<li>
      <a class="rc-row" href="/${esc(ch.login)}" data-channel="${esc(ch.login)}">
        <span class="rc-rank">${i + 1}</span>
        ${ch.avatar ? `<img class="rc-av" src="${esc(ch.avatar)}" alt="" loading="lazy">` : `<span class="rc-av">${icon('user', 16)}</span>`}
        <span class="rc-name">${esc(ch.name)}</span>
        ${ch.hours ? `<span class="rc-val">${esc(t('rc_hours_short', { n: rcNum(ch.hours) }))}</span>` : ''}
      </a></li>`).join('')}</ol>`
    : ''
  const emotes = v.emotes.length
    ? `<h3 class="rc-h">${esc(t('rc_top_emotes'))}</h3><div class="rc-emotes">${v.emotes.map((e) =>
      `<span class="rc-emote" title="${esc(e.text)}"><img src="https://static-cdn.jtvnw.net/emoticons/v2/${esc(e.id)}/default/dark/2.0" alt="${esc(e.text)}" loading="lazy">${e.count ? `<span>${esc(t('rc_times', { n: rcNum(e.count) }))}</span>` : ''}</span>`).join('')}</div>`
    : ''
  return (tiles ? `<div class="rc-grid">${tiles}</div>` : '') + channels + recapCatsHtml(v.categories, 'rc_top_categories') + emotes
}

function recapCreatorHtml(c) {
  const tiles = [
    recapTile(c.hoursStreamed, 'rc_hours_streamed', 'radio'),
    recapTile(c.streams, 'rc_streams', 'film'),
    recapTile(c.peakViewers, 'rc_peak', 'eye'),
    recapTile(c.hoursWatchedByViewers, 'rc_hours_viewers', 'clock'),
    recapTile(c.newFollowers, 'rc_new_followers', 'heart'),
    recapTile(c.newSubs, 'rc_new_subs', 'star'),
    recapTile(c.chatMessages, 'rc_chat_messages', 'chat'),
    recapTile(c.clips, 'rc_channel_clips', 'scissors'),
    recapTile(c.hypeTrains, 'rc_hype_trains', 'train'),
  ].join('')
  const badges = [c.newAffiliate && t('rc_new_affiliate'), c.newPartner && t('rc_new_partner')].filter(Boolean)
    .map((b) => `<span class="dp-tag on">${esc(b)}</span>`).join('')
  return `<h3 class="rc-h">${esc(t('rc_creator'))}</h3>` + (badges ? `<div class="rc-badges">${badges}</div>` : '') +
    (tiles ? `<div class="rc-grid">${tiles}</div>` : '') + recapCatsHtml(c.categories, 'rc_top_streamed')
}

// ── Page Drops (extension 0.3.0) ───────────────────────────────────────────
// DropsView de l'app : toutes les campagnes du compte — commencées, puis
// celles pas encore commencées —, progression, « Réclamer », compte de jeu à
// lier. Ouverte depuis les réglages (TwitchUnblock Connect) ou la carte
// drops du chat.
const dropsPage = { data: null, busy: false, error: null, claiming: null }
const fmtNum = (n) => Number(n).toLocaleString(lang())
const dropsDate = (ms) => new Date(ms).toLocaleString(lang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

actions['drops-page'] = () => {
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('dp_title'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('dp_sub'))}</p>
    <div id="drops-page" class="dp-list" aria-live="polite">${dropsPageInner()}</div>`)
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-dp-reload]')) return loadDropsPage()
    const b = e.target.closest('[data-dp-claim]')
    if (b) claimFromDropsPage(b.dataset.dpClaim)
  }
  loadDropsPage()
}

/** Page Drops affichée en ce moment (feuille ouverte, pas remplacée). */
const dropsPageShown = () => Boolean($('#drops-page')) && !$('#sheet').hidden

async function loadDropsPage() {
  if (dropsPage.busy) return
  dropsPage.busy = true
  paintDropsPage()
  try {
    dropsPage.data = await connect.request('drops.inventory')
    dropsPage.error = null
  } catch (e) {
    dropsPage.error = e
  } finally {
    dropsPage.busy = false
    paintDropsPage()
  }
}

function paintDropsPage() {
  const box = $('#drops-page')
  if (box) box.innerHTML = dropsPageInner()
}

function dropsPageInner() {
  const d = dropsPage.data
  const reload = `<button class="btn ghost sm dp-reload" type="button" data-dp-reload${dropsPage.busy ? ' disabled' : ''}>${icon('refresh', 16)}<span>${esc(t('refresh'))}</span></button>`
  const err = dropsPage.error ? `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(connectErrorText(dropsPage.error))}</span></p>` : ''
  if (!d) return dropsPage.error ? err + reload : `<p class="muted dp-empty">${esc(t('loading'))}</p>`
  // Campagnes finies : plus rien à y gagner.
  const now = Date.now()
  const camps = d.campaigns.filter((c) => !c.endsAt || c.endsAt > now)
  const list = camps.length ? camps.map(dropsCampaignHtml).join('') : `<p class="muted dp-empty">${esc(t('dp_empty'))}</p>`
  const partial = d.available ? '' : `<p class="muted small dp-note">${esc(t('dp_partial'))}</p>`
  return err + list + partial + reload
}

function dropsCampaignHtml(c) {
  const art = c.gameBoxArt ? `<img class="dp-art" src="${esc(c.gameBoxArt)}" alt="" loading="lazy">` : `<span class="dp-art">${icon('gift', 18)}</span>`
  const soon = !c.started && c.startsAt && c.startsAt > Date.now()
  const when = soon ? t('dp_starts', { d: dropsDate(c.startsAt) }) : c.endsAt ? t('drops_notice_ends', { d: dropsDate(c.endsAt) }) : ''
  const meta = [c.gameName, when].filter(Boolean).join(' · ')
  // Compte de jeu à lier : rien de réclamable d'ici, le lien pour le faire.
  const link = c.needsLink
    ? `<p class="drop-link">${icon('link', 12)} ${c.linkUrl
      ? `<a href="${esc(c.linkUrl)}" target="_blank" rel="noopener noreferrer">${esc(t('drops_link_account'))}</a>`
      : esc(t('drops_link_account'))}</p>`
    : ''
  const drops = c.drops.slice().sort((a, b) => a.requiredMinutes - b.requiredMinutes).map(dropsRowHtml).join('')
  return `<article class="dp-camp">
    <div class="dp-head">${art}<div class="dp-id">
      <h3>${esc(c.name)} <span class="dp-tag${c.started ? ' on' : ''}">${esc(t(c.started ? 'dp_started' : 'dp_not_started'))}</span></h3>
      ${meta ? `<p class="muted small">${esc(meta)}</p>` : ''}
    </div></div>
    ${link}${drops}
  </article>`
}

function dropsRowHtml(x) {
  const cur = Math.min(x.currentMinutes, x.requiredMinutes)
  const pct = x.claimed || !x.requiredMinutes ? 100 : Math.round((cur / x.requiredMinutes) * 100)
  const state = x.claimed
    ? `<span class="drop-ok">${icon('check', 11)}${esc(t('drops_claimed_state'))}</span>`
    : x.dropInstanceId
      ? `<button class="cx-chip drop-claim" type="button" data-dp-claim="${esc(x.dropInstanceId)}"${dropsPage.claiming ? ' disabled' : ''}>${esc(t('drops_claim'))}</button>`
      : `<span class="drop-min">${esc(t('drops_progress', { c: fmtNum(cur), r: fmtNum(x.requiredMinutes) }))}</span>`
  return `<div class="dp-drop">
    ${x.imageUrl ? `<img src="${esc(x.imageUrl)}" alt="" loading="lazy">` : `<span class="dp-ic">${icon('gift', 16)}</span>`}
    <div class="drop-row">
      <div class="drop-line"><span class="drop-name">${esc(x.name)}</span>${state}</div>
      <div class="pred-bar"><i style="width:${pct}%;background:var(--purple)"></i></div>
    </div>
  </div>`
}

/** « Réclamer » sur la page (pas une dépense : pas de confirmation). */
function claimFromDropsPage(id) {
  if (dropsPage.claiming || !id) return
  const drop = dropsPage.data?.campaigns.flatMap((c) => c.drops).find((x) => x.dropInstanceId === id)
  dropsPage.claiming = id
  paintDropsPage()
  connect.request('drops.claim', { dropInstanceId: id }).then((d) => {
    if (!d.claimed) return toast(t('drops_not_claimed'))
    if (drop) Object.assign(drop, { claimed: true, dropInstanceId: null })
    freshDrop(drop?.name || id)
    toast(t('drops_claimed_toast', { n: drop?.name || '?' }), 'success')
    chat?.cx?.dropsStale()
  }, (e) => toast(connectErrorText(e), 'error')).finally(() => {
    dropsPage.claiming = null
    paintDropsPage()
  })
}

/** Drop d'après son id : la carte du chat, sinon la page Drops. */
function knownDrop(id) {
  const lists = [chat?.cx?.drops?.campaigns, dropsPage.data?.campaigns]
  for (const list of lists) {
    const x = list?.flatMap((c) => c.drops).find((d) => d.id === id)
    if (x) return x
  }
  return null
}

// ── Événements du compte (extension 0.3.0) ─────────────────────────────────
// Points, coffres, paris et drops du compte arrivent en direct (Hermes, par
// l'extension) tant que le site les demande : toutes les 25 s, onglet
// visible ou direct en lecture. Sans eux (extension plus ancienne, Hermes
// injoignable), le lecteur relit tout comme avant.
let eventsAt = 0
function keepAccountEvents() {
  if (!canAccount(connect.state()) || (document.hidden && state.watch?.kind !== 'live')) return
  if (Date.now() - eventsAt < EVENTS_KEEP_EVERY - 1000) return
  eventsAt = Date.now()
  connect.request('events.keep').catch(() => {})
}

function startAccountEvents() {
  connect.onEvent((ev) => { onAccountEvent(ev).catch(() => {}) })
  connect.onChange(keepAccountEvents)
  document.addEventListener('visibilitychange', keepAccountEvents)
  setInterval(keepAccountEvents, EVENTS_KEEP_EVERY)
}

async function onAccountEvent(ev) {
  // Solde, coffre et gains de la chaîne regardée : le chat.
  chat?.cx?.accountEvent(ev)
  if (ev.type === 'prediction') {
    // Résultat d'un pari du compte, fait ici ou sur twitch.tv.
    if (ev.result === 'WIN') toast(t('pred_result_won', { n: fmtNum(ev.points) }), 'success')
    else if (ev.result === 'LOSE') toast(t('pred_result_lost'))
    else toast(t('pred_refunded', { n: fmtNum(ev.points) }))
    return
  }
  if (ev.type !== 'drop') return
  let drop = knownDrop(ev.dropId)
  if (!ev.claimed && !ev.ready) {
    // Progression : la page Drops suit, sans relecture.
    if (drop && ev.current != null && ev.current > drop.currentMinutes) {
      drop.currentMinutes = ev.current
      if (dropsPageShown()) paintDropsPage()
    }
    return
  }
  // Drop réclamé par l'extension, prêt à réclamer, ou à lier : son nom (lu
  // dans l'inventaire s'il n'est pas déjà connu), une fois.
  if (!drop) {
    const inv = await connect.request('drops.inventory').catch(() => null)
    if (inv) dropsPage.data = inv
    drop = knownDrop(ev.dropId)
  }
  const name = drop?.name
  if (freshDrop(name || ev.dropId)) {
    if (ev.claimed) toast(name ? t('drops_claimed_toast', { n: name }) : t('drops_claimed_generic'), 'success')
    else if (ev.needsLink) toast(name ? t('drops_link_toast', { n: name }) : t('drops_link_generic'))
    else toast(name ? t('drops_ready_toast', { n: name }) : t('drops_ready_generic'))
  }
  if (dropsPageShown()) loadDropsPage()
}

// ── Clips ────────────────────────────────────────────────────────────────
async function openClip(slug) {
  stopPlayback()
  state.watch = { kind: 'clip', id: slug, info: null, links: null, offset: null }
  const token = state.watch
  showWatch('vod', t('clip'))
  go(`/clip/${encodeURIComponent(slug)}`, { watch: true })
  const clip = await api.getClip(slug).catch(() => null)
  if (state.watch !== token) return
  if (!clip || !Object.keys(clip.links).length) return showWatchError(t('err_clip'))
  token.links = clip.links
  token.info = clip
  // Nom vérifié : il entre dans l'adresse et dans les liens à partager.
  token.login = api.cleanLogin(clip.broadcaster?.login)
  // Adresse complète, comme sur Twitch, une fois la chaîne connue.
  if (token.login) go(`/${token.login}/clip/${encodeURIComponent(slug)}`, { replace: true, watch: true })
  $('#watch-loading').hidden = true
  player.load({ links: clip.links, kind: 'vod', startAt: 0, clip: true })
  // Chat de la VOD d'origine, si elle existe encore.
  if (clip.video?.id && Number.isFinite(clip.videoOffsetSeconds)) {
    token.offset = clip.videoOffsetSeconds
    chat.openVod({ videoId: clip.video.id, channelId: clip.broadcaster?.id ?? null, channelLogin: token.login, startAt: token.offset })
  }
  const name = clip.broadcaster?.displayName || token.login || ''
  setWatchTitle(name)
  setWatchChannel(clip.broadcaster?.login || token.login)
  $('#mini-title').textContent = clip.title || t('clip')
  setAvatar(clip.broadcaster?.profileImageURL)
  setHeading({ name, title: clip.title || '', game: clip.game?.displayName || '', avatar: clip.broadcaster?.profileImageURL || '' })
  $('#watch-sub').innerHTML = `<span class="pill vod sm">${esc(t('clip'))}</span><span>${icon('eye', 13)} ${esc(formatViewers(clip.viewCount ?? 0))}</span><span>${icon('clock', 13)} ${esc(formatClock(clip.durationSeconds ?? 0))}</span>`
  $('#watch-info').innerHTML = `
    <div class="wi-text">
      <h1 title="${esc(clip.title ?? '')}">${titleHtml(clip.title ?? '')}</h1>
      ${clip.game?.displayName ? `<p class="hero-game">${icon('gamepad', 14)} ${gameLink(clip.game.id, clip.game.displayName)}</p>` : ''}
    </div>
    <div class="wi-actions">
      ${token.login ? `<button class="btn ghost sm" type="button" data-action="see-vods">${icon('film', 16)}<span>${esc(t('see_vods'))}</span></button>` : ''}
      ${clip.video?.id ? `<button class="btn ghost sm" type="button" data-action="clip-vod">${icon('play', 16)}<span>${esc(t('full_vod'))}</span></button>` : ''}
      <button class="btn ghost sm" type="button" data-action="clip-download">${icon('download', 16)}<span>${esc(t('dl_download'))}</span></button>
      ${shareButton()}
    </div>`
}

// Clip → VOD d'origine, à l'instant lu dans le clip (comme sur Twitch) ;
// sans décalage connu, la VOD s'ouvre comme d'habitude.
actions['clip-vod'] = () => {
  const w = state.watch
  const vodId = w?.kind === 'clip' ? w.info?.video?.id : null
  if (!vodId) return
  const at = Number.isFinite(w.offset) ? Math.max(0, Math.floor(w.offset + (player.video.currentTime || 0))) : null
  openVod(vodId, undefined, at != null ? { at } : undefined)
}

// Télécharger un clip : le MP4 de la qualité lue (le CDN des clips accepte
// la lecture par la page, CORS ouvert), enregistré sous son titre.
actions['clip-download'] = async () => {
  const w = state.watch
  if (w?.kind !== 'clip' || !w.links) return
  const url = w.links[player.quality] ?? Object.values(w.links)[0]
  if (!url) return
  const name = `${String(w.info?.title || 'clip').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 80) || 'clip'}.mp4`
  toast(t('clip_dl_started'))
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = new Blob([await res.blob()], { type: 'video/mp4' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
  } catch (e) {
    logError('clip', `téléchargement ${w.id} : ${e?.message || e}`)
    toast(t('clip_dl_failed'), 'error')
  }
}

function clipCard(c) {
  const date = new Date(c.createdAt)
  const dateStr = Number.isFinite(date.getTime()) ? date.toLocaleDateString(lang(), { day: 'numeric', month: 'short' }) : ''
  return `
    <a class="card vod-card" href="/clip/${esc(encodeURIComponent(c.slug))}" data-clip="${esc(c.slug)}">
      <div class="thumb">
        <img src="${esc(c.thumbnailURL)}" alt="" loading="lazy" decoding="async">
        <span class="pill duration">${esc(formatClock(c.durationSeconds ?? 0))}</span>
        <span class="pill views">${icon('eye', 12)} ${esc(formatViewers(c.viewCount ?? 0))}</span>
      </div>
      <div class="card-body">
        <div class="card-text">
          <h3 title="${esc(c.title)}">${esc(c.title)}</h3>
          <p class="meta">${esc([dateStr, c.curator?.displayName ? t('clipped_by', { u: c.curator.displayName }) : ''].filter(Boolean).join(' · '))}</p>
        </div>
      </div>
    </a>`
}

/** Section Clips de la page chaîne, chargée à part (période au choix), avec
 *  « Charger plus » (voir api.getClips : 100 d'un coup, puis Helix connecté). */
async function loadChannelClips(period = state.clipPeriod ?? 'LAST_WEEK', { more = false } = {}) {
  const login = state.channel?.login
  const box = $('#channel-clips')
  if (!login || !box) return
  state.clipPeriod = period
  for (const b of document.querySelectorAll('[data-clip-period]')) b.classList.toggle('active', b.dataset.clipPeriod === period)
  // Gardés en mémoire : on revient sur une période sans tout recharger.
  const key = `${login}|${period}`
  state.clipCache ??= new Map()
  let entry = state.clipCache.get(key)
  let added = null
  let failed = false
  if (!entry || more) {
    if (more && !entry?.cursor) return
    if (!more) box.innerHTML = skeleton(4, 'vod')
    const moreBtn = $('#channel-clips-more button')
    if (moreBtn) moreBtn.disabled = true
    const page = await api.getClips(login, period, more ? entry.cursor : null, state.channel.info?.id).catch(() => null)
    if (page) {
      const known = new Set((more ? entry.items : []).map((c) => c.slug))
      added = page.items.filter((c) => !known.has(c.slug))
      entry = { items: more ? [...entry.items, ...added] : added, cursor: page.cursor, locked: page.locked }
      state.clipCache.set(key, entry)
    } else if (more) entry = { ...entry, cursor: null }
    else failed = true
  }
  if (state.channel?.login !== login || state.clipPeriod !== period || !$('#channel-clips')) return
  // « Charger plus » ajoute à la suite : la grille ne remonte pas en haut.
  if (more && added) $('#channel-clips').insertAdjacentHTML('beforeend', added.map(clipCard).join(''))
  // Chargement en échec : pas « Aucun clip », et de quoi réessayer.
  else $('#channel-clips').innerHTML = failed ? retryState(t('err_loading'), 'data-action="retry-clips"')
    : entry?.items?.length ? entry.items.map(clipCard).join('') : emptyState(t('no_clips'), 'film')
  setMore('#channel-clips-more', moreHtml(entry, 'clips-more'))
}

/** Playlists de la chaîne : une rangée défilante par playlist, comme sur Twitch. */
async function loadChannelPlaylists() {
  const login = state.channel?.login
  if (!login) return
  state.playlistCache ??= new Map()
  let lists = state.playlistCache.get(login)
  if (!lists) {
    const b = $('#channel-playlists')
    if (b) b.innerHTML = `<div class="grid vods">${skeleton(4, 'vod')}</div>`
    lists = await api.getCollections(login).catch(() => null)
    if (lists) state.playlistCache.set(login, lists)
  }
  const box = $('#channel-playlists')
  if (state.channel?.login !== login || !box) return
  if (!lists) { box.innerHTML = retryState(t('err_loading'), 'data-action="retry-playlists"'); return }
  if (!lists.length) { box.innerHTML = emptyState(t('no_playlists'), 'list'); return }
  const name = state.channel.info?.displayName || login
  box.innerHTML = `
    ${lists.map((c) => `
      <div class="playlist">
        <div class="playlist-head">
          <h3>${esc(c.title)}</h3>
          <button class="btn ghost sm" type="button" data-play-all="${esc(c.id)}">${icon('play', 14)}<span>${esc(t('play_all'))}</span></button>
        </div>
        <p class="muted playlist-sub">${c.description ? `${esc(c.description)} · ` : ''}${esc(t('videos_count', { n: c.total }))}</p>
        <div class="rail">${c.videos.map((v) => vodCard(v, name)).join('')}</div>
      </div>`).join('')}`
}

/** « Tout lire » : lance la première vidéo, la suivante démarre à la fin. */
function playPlaylist(id) {
  const list = state.playlistCache?.get(state.channel?.login)?.find((c) => c.id === id)
  if (!list) return
  state.playlist = { ids: list.videos.map((v) => String(v.id)) }
  openVod(list.videos[0].id)
}

function playNextInPlaylist() {
  const w = state.watch, q = state.playlist
  if (w?.kind !== 'vod' || !q) return
  const i = q.ids.indexOf(w.id)
  // Vidéo hors de la playlist : la suite n'est pas la première de la liste.
  const next = i >= 0 ? q.ids[i + 1] : null
  if (next) openVod(next, undefined, { keepPlaylist: true })
  else state.playlist = null
}

/** Reculer sur un direct au-delà de ce qu'il garde : sa VOD en cours
 *  d'enregistrement, à l'instant visé (`behind` secondes de retard sur le
 *  temps réel), avec un bouton pour revenir au direct — comme le retour en
 *  arrière de Twitch Turbo et l'app iPhone (fb_mvwy7swa). Faux sans VOD. */
function rewindLive(behind) {
  const w = state.watch
  if (w?.kind !== 'live' || !w.archiveId || !w.startedAt) return false
  const at = Math.max(0, Math.floor((Date.now() - Date.parse(w.startedAt)) / 1000 - behind))
  openVod(w.archiveId, null, { at, fromLive: w.login })
  return true
}

async function openVod(id, preset, { keepPlaylist = false, at = null, fromLive = null } = {}) {
  const vodId = String(id)
  if (!keepPlaylist && !state.playlist?.ids.includes(vodId)) state.playlist = null
  stopPlayback()
  const known = preset ?? state.vodMeta.get(vodId) ?? {}
  // fromLive : ouverte en reculant sur ce direct (rewindLive).
  state.watch = { kind: 'vod', id: vodId, info: null, links: null, fromLive }
  const token = state.watch
  showWatch('vod', known.title || `VOD ${vodId}`)
  go(`/videos/${vodId}`, { watch: true })

  const [links, meta] = await Promise.all([
    api.getVodLinks(vodId).catch((e) => ({ error: e?.status ? 'missing' : 'network' })),
    api.getVodMeta(vodId).catch(() => null),
  ])
  if (state.watch !== token) return
  usage.count(links && !links.error && links.links && Object.keys(links.links).length ? 'vod' : 'vod_fail', store.prefs.shareUsage)
  if (!links || links.error || !links.links || !Object.keys(links.links).length) {
    logError('vod', `${vodId} : ${links?.error || 'aucun lien'}`)
    return showWatchError(links?.error === 'network' ? t('err_network') : t('err_vod'))
  }
  token.links = links.links
  token.variants = links.variants ?? {}
  token.info = meta
  token.login = meta?.owner?.login ?? null

  const length = meta?.lengthSeconds ?? known.length ?? 0
  if (length) store.setLength(vodId, length)
  // L'instant d'un lien (« ?t= ») passe avant la reprise, tel quel — seulement
  // borné à la vidéo : un lien vers les 30 dernières secondes (ou les 10
  // premières) repartait du début.
  let startAt
  if (at != null) startAt = Math.max(0, length ? Math.min(at, length - 1) : at)
  else startAt = resumePoint(vodId, length)

  $('#watch-loading').hidden = true
  player.load({ links: links.links, variants: token.variants, kind: 'vod', startAt })
  tellRelaysBlocked()
  player.setBackToLive(token.fromLive ? () => openLive(token.fromLive) : null)
  api.getVodMarkers(vodId).then((m) => {
    if (state.watch !== token) return
    player.setChapters(m.chapters)
    player.setMuted(m.muted)
    player.setBroadcastStart(m.broadcastStart)
  }).catch(() => {})
  // Vignettes au survol de la barre de progression (storyboard de Twitch).
  api.getVodStoryboard(vodId).then((sb) => {
    if (state.watch !== token) return
    player.setStoryboard(sb)
  }).catch(() => {})
  chat.openVod({ videoId: vodId, channelId: meta?.owner?.id ?? null, channelLogin: meta?.owner?.login ?? null, startAt })
  if (startAt && !at) toast(t('resume_at', { t: formatClock(startAt) }))

  const title = meta?.title || known.title || `VOD ${vodId}`
  const streamer = meta?.owner?.displayName || known.streamer || ''
  const thumbUrl = meta?.previewThumbnailURL || known.thumb || ''
  store.addHistory(vodId, 'vod', title, { thumb: thumbUrl, streamer })
  pushSync()

  setWatchTitle(streamer || title)
  setWatchChannel(meta?.owner?.login)
  $('#mini-title').textContent = title
  setAvatar(meta?.owner?.profileImageURL)
  setHeading({ name: streamer, title, game: meta?.game?.displayName || '', avatar: meta?.owner?.profileImageURL || '' })
  const date = meta?.createdAt ? new Date(meta.createdAt).toLocaleDateString(lang(), { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  $('#watch-sub').innerHTML = `<span class="pill vod sm">VOD</span>${date ? `<span>${esc(date)}</span>` : ''}${length ? `<span>${icon('clock', 13)} ${esc(formatDuration(length))}</span>` : ''}`
  $('#watch-info').innerHTML = `
    <div class="wi-text">
      <h1 title="${esc(title)}">${titleHtml(title)}</h1>
      ${meta?.game?.displayName ? `<p class="hero-game">${icon('gamepad', 14)} ${gameLink(meta.game.id, meta.game.displayName)}</p>` : ''}
    </div>
    <div class="wi-actions">
      <button class="btn ghost sm" type="button" data-action="multi-add-current" title="${esc(t('multi_add'))}">${icon('grid', 16)}<span>${esc(t('multi_title'))}</span></button>
      ${token.login ? `<button class="btn ghost sm" type="button" data-action="see-vods">${icon('film', 16)}<span>${esc(t('see_vods'))}</span></button>` : ''}
      <button class="btn ghost sm" type="button" data-action="vod-download">${icon('download', 16)}<span>${esc(t('dl_download'))}</span></button>
      ${shareButton()}
      <button class="btn ghost sm" type="button" data-action="open-in">${icon('external', 16)}<span>${esc(t('open_in'))}</span></button>
    </div>`
}

function setAvatar(url) {
  const img = $('#watch-avatar')
  if (url) { img.src = url; img.hidden = false } else img.hidden = true
  // Dernier posé de l'en-tête du lecteur (direct, VOD, clip) : l'écran
  // verrouillé le reprend.
  updateMediaSession()
}

// ── Écran verrouillé, touches multimédia (Media Session) ──────────────────
// Titre, chaîne et image du lecteur sur l'écran verrouillé d'un téléphone et
// dans les commandes multimédia de l'ordinateur ; lecture, pause et ±10 s
// depuis ces commandes, et la position d'une VOD ou d'un clip.
function updateMediaSession() {
  if (!('mediaSession' in navigator) || !state.watch) return
  const artist = $('#watch-title')?.textContent || ''
  let title = $('#mini-title')?.textContent || artist
  // Direct : « chaîne · titre » dans la mini-barre ; la chaîne est déjà l'artiste.
  if (artist && title.startsWith(`${artist} · `)) title = title.slice(artist.length + 3)
  const img = $('#watch-avatar')
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title, artist, album: 'TwitchUnblock',
      artwork: img && !img.hidden && img.src ? [{ src: img.src, sizes: '300x300' }] : [],
    })
  } catch { /* navigateur sans MediaMetadata */ }
}

function initMediaSession() {
  if (!('mediaSession' in navigator)) return
  const set = (action, fn) => {
    try { navigator.mediaSession.setActionHandler(action, fn) } catch { /* action inconnue de ce navigateur */ }
  }
  set('play', () => { player.video.play().catch(() => {}) })
  set('pause', () => player.video.pause())
  set('seekbackward', (d) => player.seekBy(-(d?.seekOffset || 10)))
  set('seekforward', (d) => player.seekBy(d?.seekOffset || 10))
  set('seekto', (d) => {
    if (state.watch && state.watch.kind !== 'live' && Number.isFinite(d?.seekTime)) player.video.currentTime = d.seekTime
  })
  set('stop', () => { if (state.watch) closeWatch() })
}

function onPlaybackTime(cur, duration) {
  const w = state.watch
  // Clip : le chat de la VOD d'origine suit, décalé de la position du clip.
  if (w?.kind === 'clip') { if (w.offset != null) chat.tick(w.offset + cur); return }
  // Direct : le retard du chat synchronisé suit l'image, file vide comprise.
  if (w?.kind === 'live') { chat.tick(cur); return }
  if (!w || w.kind !== 'vod') return
  chat.tick(cur)
  if (cur > 0 && Math.abs(cur - lastSave) > 5) {
    lastSave = cur
    store.setProgress(w.id, cur)
    if (Number.isFinite(duration) && duration > 0) store.setLength(w.id, duration)
    pushSync()
  }
}

/** `keepChat` : le chat reste ouvert (chaîne hors ligne passée en direct). */
function stopPlayback({ keepChat = false } = {}) {
  // Qualités supérieures, flux autoplay des pauses pub : plus de bascule
  // ni de retour prévu.
  state.watch?.hq?.destroy()
  state.watch?.adBackup?.destroy()
  hermes?.stop()
  hermes = null
  $('#watch')?.classList.remove('ended')
  clearInterval(infoTimer)
  clearInterval(uptimeTimer)
  player.destroy()
  if (!keepChat) chat.close()
  lastSave = 0
}

/** Nom en tête du lecteur, repris dans l'onglet du navigateur (« xQc -
 *  TwitchUnblock ») tant que le lecteur reste ouvert, mini-lecteur compris
 *  (retour fb_mvzmdf4f). */
function setWatchTitle(text) {
  $('#watch-title').textContent = text
  document.title = text ? `${text} - TwitchUnblock` : 'TwitchUnblock'
}

/** Chaîne, titre et jeu en haut de l'image (plein écran, théâtre : voir
 *  Player.setHeading) et, pour le mode théâtre à barre cachée, où la barre
 *  passe sur l'image, le titre à côté du nom et le jeu à côté de « En
 *  direct » (styles.css). Appelé après setWatchTitle : un titre déjà affiché
 *  à la place du nom (VOD reconstruite) n'est pas répété. */
function setHeading(h = {}) {
  player?.setHeading(h)
  const title = h.title && h.title !== $('#watch-title').textContent ? h.title : ''
  const t = $('#watch-head-title')
  t.textContent = title
  t.title = title
  t.hidden = !title
  const g = $('#watch-head-game')
  g.innerHTML = h.game ? `${icon('gamepad', 13)}<span>${esc(h.game)}</span>` : ''
  g.hidden = !h.game
}

// ── Titre long sous le lecteur (téléphone, tablette) ──────────────────────
// En dessous de 900 px, le titre tient sur une ligne, coupé : un bouton ⌄ à
// côté le déplie, comme un toucher sur le titre (hors @pseudo, qui reste un
// lien). Le bouton n'apparaît que si le titre dépasse (fb_mxv0l4me). Les
// infos du direct sont réécrites toutes les 30 s : l'état déplié est gardé
// pour la vidéo en cours (watchTitleOpen), remis à zéro à la suivante.
function fitWatchTitle() {
  const info = $('#watch-info')
  const box = info.querySelector('.wi-text')
  const h1 = box?.querySelector('h1')
  // Déplié : le titre prend toute la largeur, les boutons passent dessous.
  info.classList.toggle('title-open', Boolean(h1) && watchTitleOpen)
  if (!h1) return
  box.classList.toggle('title-open', watchTitleOpen)
  let btn = box.querySelector('.wi-more')
  const cut = watchTitleOpen || h1.scrollWidth > h1.clientWidth + 1
  box.classList.toggle('title-cut', cut)
  if (!cut) { btn?.remove(); return }
  if (!btn) {
    btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'wi-more'
    btn.dataset.action = 'title-toggle'
    btn.innerHTML = icon('chevronDown', 18)
    h1.after(btn)
  }
  btn.setAttribute('aria-expanded', String(watchTitleOpen))
  btn.setAttribute('aria-label', t('title_full'))
  btn.title = t('title_full')
}

function toggleWatchTitle() {
  watchTitleOpen = !watchTitleOpen
  fitWatchTitle()
}

function initWatchTitle() {
  const info = $('#watch-info')
  // Infos réécrites (autre vidéo, relecture du direct) : seulement ses
  // enfants directs, pas le bouton ajouté dans .wi-text.
  new MutationObserver(() => requestAnimationFrame(fitWatchTitle)).observe(info, { childList: true })
  // Largeur changée (rotation, fenêtre, chat ouvert ou fermé).
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => fitWatchTitle()).observe(info)
  info.addEventListener('click', (e) => {
    if (e.target.closest('a, button') || !e.target.closest('.wi-text.title-cut h1')) return
    toggleWatchTitle()
  })
}

/** Pseudo et avatar du lecteur cliquables : ouvrent la page de la chaîne. */
function setWatchChannel(login) {
  for (const el of [$('#watch-title'), $('#watch-avatar')]) {
    if (!el) continue
    if (login) { el.dataset.channel = String(login).toLowerCase(); el.classList.add('linkish') }
    else { delete el.dataset.channel; el.classList.remove('linkish') }
  }
}

/** `url` : l'adresse suit (page dessous ↔ lecteur), pour que précédent /
 *  suivant passent de l'un à l'autre. */
function minimizeWatch({ url = true } = {}) {
  setRailPeek(false)
  const watch = $('#watch')
  if (watch.hidden || watch.classList.contains('minimized')) return
  if (player.isFullscreen) document.exitFullscreen?.().catch(() => {})
  watch.classList.add('minimized')
  document.documentElement.classList.remove('watching')
  paintRail()
  if (url) go(pagePath())
}

function expandWatch({ url = true } = {}) {
  const watch = $('#watch')
  if (!watch.classList.contains('minimized')) return
  watch.classList.remove('minimized')
  document.documentElement.classList.add('watching')
  paintRail()
  if (url) go(watchPath(), { watch: true })
}

function closeWatch({ url = true } = {}) {
  setRailPeek(false)
  const watch = $('#watch')
  if (player.isFullscreen) document.exitFullscreen?.().catch(() => {})
  stopPlayback()
  flushSync({ force: true })
  state.watch = null
  paintRail()
  document.title = 'TwitchUnblock'
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = null
  watch.classList.remove('open')
  document.documentElement.classList.remove('watching')
  setTimeout(() => { if (!state.watch) { watch.hidden = true; watch.classList.remove('minimized') } }, 220)
  // L'adresse redevient celle de la page sous le lecteur.
  if (url) go(pagePath(), { replace: true })
  renderContinue()
  if (state.channel) {
    // Les barres de progression des cartes ont pu changer.
    const kw = $('#vod-filter')?.value?.trim().toLowerCase() ?? ''
    if (state.tab === 'channel') renderChannel(kw)
  }
}

// ── Retours : bug, idée ────────────────────────────────────────────────────
// Depuis l'en-tête, les réglages ou le lecteur. Le Worker range le message
// (captures comprises) et le transmet sur Discord ; ce qui part est montré
// avant l'envoi. Il rend un jeton que ce navigateur garde : avec lui, on
// relit la discussion (« Mes signalements »), on voit où en est le retour
// (accepté, en cours, fait…) et on répond.
const FEEDBACK_KINDS = ['bug', 'idea', 'other']
const MY_FB_KEY = 'tu_my_feedback'
const MAX_FB_PHOTOS = 3

/** Infos techniques jointes : de quoi reproduire un bug, rien de plus. */
function feedbackInfo() {
  const brands = navigator.userAgentData?.brands?.filter((b) => !/not.?a.?brand/i.test(b.brand))
  const w = state.watch
  return {
    browser: brands?.length ? brands.map((b) => `${b.brand} ${b.version}`).join(', ') : navigator.userAgent.slice(0, 160),
    os: navigator.userAgentData?.platform || navigator.platform || '',
    lang: lang(),
    page: location.pathname + location.search,
    screen: `${screen.width}×${screen.height}`,
    // Ce qui se lisait : la VOD ou la chaîne en cause, pour un bug de lecture.
    watching: w ? [w.kind, w.login, w.kind !== 'live' ? w.id : null].filter(Boolean).join(' ') : null,
    // Lecteur : moteur, qualité, source, vitesse — de quoi trier un bug de
    // lecture (désynchro, qualité). Court : le Worker coupe à 600 caractères.
    player: w && player ? player.debugInfo() : null,
    account: Boolean(session.login),
  }
}

/** Retours envoyés d'ici : id, jeton, et le dernier état connu. */
function myFeedback() {
  try {
    const list = JSON.parse(localStorage.getItem(MY_FB_KEY) || '[]')
    return Array.isArray(list) ? list.filter((r) => r?.id && r?.token) : []
  } catch { return [] }
}
function saveMyFeedback(list) {
  try { localStorage.setItem(MY_FB_KEY, JSON.stringify(list.slice(0, 50))) } catch {}
  updateFeedbackBadges()
}
const fbUnread = (r) => r.lastFrom === 'a' && (r.updatedAt || 0) > (r.seen || 0)
// Terminé (fait ou refusé), dernier mot au développeur : plus rien n'est
// attendu, il n'est plus relu tout seul. Une réponse d'ici le remet au suivi.
const fbClosed = (r) => (r.status === 'done' || r.status === 'refused') && r.lastFrom === 'a'

/** Pastille « nouvelle réponse » sur chaque bouton de retour, et sur la roue
 *  des Réglages de la barre du haut : affichée là seulement quand le bouton
 *  « Bug ou idée » y est masqué (Réglages → Apparence → En-tête), sinon la
 *  pastille ne se voyait plus nulle part hors des Réglages (styles.css). */
function updateFeedbackBadges() {
  const n = myFeedback().filter(fbUnread).length
  for (const b of $$('[data-action="feedback"], [data-fb-mine], .topbar .settings-btn')) {
    let dot = b.querySelector('.fb-dot')
    if (!n) { dot?.remove(); continue }
    if (!dot) { dot = document.createElement('span'); dot.className = 'fb-dot'; b.appendChild(dot) }
    dot.textContent = n > 9 ? '9+' : String(n)
    dot.title = t('fb_unread', { n })
  }
}

/** État des discussions encore suivies, en une requête (au plus toutes les
 *  3 min sans `force`) : un retour terminé (fbClosed) n'est plus relu. Un
 *  retour effacé ou expiré disparaît de la liste.
 *  `notify` : annoncer par un bandeau une réponse arrivée entre-temps. */
let fbCheckedAt = 0
async function refreshFeedbackInbox(force = false, notify = true) {
  const list = myFeedback()
  const followed = list.filter((r) => !fbClosed(r))
  if (!followed.length || (!force && Date.now() - fbCheckedAt < 3 * 60 * 1000)) return list
  fbCheckedAt = Date.now()
  try {
    const { items } = await api.feedbackThreads(followed.map(({ id, token }) => ({ id, token })))
    const byId = new Map((items ?? []).map((i) => [i.id, i]))
    // Liste relue après la requête : un retour envoyé ou retrouvé avec le
    // compte (recoverFeedback) pendant ce temps n'est pas effacé.
    const current = myFeedback()
    const before = new Map(current.map((r) => [r.id, r.updatedAt || 0]))
    const next = current.filter((r) => !byId.get(r.id)?.gone).map((r) => {
      const it = byId.get(r.id)
      return it ? { ...r, status: it.status, updatedAt: it.updatedAt, lastFrom: it.lastFrom, thread: it.thread,
                    closed: Boolean(it.closed), full: Boolean(it.full) } : r
    })
    saveMyFeedback(next)
    // Réponse (ou nouvel état) du développeur depuis la dernière lecture.
    const fresh = next.filter((r) => fbUnread(r) && (r.updatedAt || 0) > (before.get(r.id) || 0))
    if (notify && fresh.length) notifyFeedback(fresh[0])
    return next
  } catch { return list }
}

/** Retours signés avec le compte Twitch connecté, envoyés d'un autre
 *  appareil ou avant une réinstallation : ajoutés à la liste d'ici avec leur
 *  jeton de compte (Worker, /api/feedback/mine). Au plus toutes les 10 min
 *  par compte sans `force`. Route absente (Worker pas encore à jour) : plus
 *  redemandée avant le rechargement de la page. */
const FB_MINE_KEY = 'tu_fb_mine_at'
let fbMineMissing = false
async function recoverFeedback({ force = false } = {}) {
  const userId = session.userId
  if (!session.token || !userId || session.unverified || fbMineMissing) return myFeedback()
  let last = ''
  try { last = localStorage.getItem(FB_MINE_KEY) || '' } catch {}
  const [lastUser, lastAt] = last.split('|')
  if (!force && lastUser === userId && Date.now() - Number(lastAt || 0) < 10 * 60 * 1000) return myFeedback()
  try { localStorage.setItem(FB_MINE_KEY, `${userId}|${Date.now()}`) } catch {}
  let items
  try {
    ({ items } = await api.feedbackMine())
  } catch (err) {
    if (err?.status === 404) fbMineMissing = true
    return myFeedback()
  }
  // Compte changé pendant la requête : rien n'est ajouté.
  if (session.userId !== userId || !Array.isArray(items)) return myFeedback()
  const list = myFeedback()
  const known = new Set(list.map((r) => r.id))
  const added = items.filter((it) => it?.id && it?.token && !known.has(it.id)).map((it) => {
    const first = (it.thread ?? []).find((m) => m.f !== 'a' && m.m)
    const at = Number(it.at) || Number(it.thread?.[0]?.at) || Number(it.updatedAt) || Date.now()
    // Marqués lus : la liste revient, sans une pastille par ancien retour.
    return { id: it.id, token: it.token, at, kind: it.kind || 'other', text: (first?.m || '').slice(0, 200),
             status: it.status, updatedAt: it.updatedAt || at, lastFrom: it.lastFrom, seen: it.updatedAt || at,
             thread: it.thread, closed: Boolean(it.closed), full: Boolean(it.full) }
  })
  if (!added.length) return list
  const next = [...list, ...added].sort((a, b) => (b.at || 0) - (a.at || 0))
  saveMyFeedback(next)
  return next
}

/** Bandeau « réponse à ton signalement » : le message du développeur (ou le
 *  nouvel état), et un bouton vers « Mes signalements ». */
function notifyFeedback(r) {
  const last = [...(r.thread ?? [])].reverse().find((m) => m.f === 'a' && m.m)
  showNotice({
    title: t(last ? 'fb_notif_reply' : 'fb_notif_status'),
    text: last ? last.m : t('fb_status_line', { s: t(`fb_status_${r.status || 'new'}`) }),
    action: t('fb_notif_open'),
    onAction: () => openMyFeedback(),
  })
}

/** Bandeau cliquable en bas de l'écran, avec une action : plus visible
 *  qu'un toast. Il s'efface seul au bout de 10 s. */
function showNotice({ title, text = '', action = '', onAction, icon: iconName = 'inbox' }) {
  let el = $('#notice')
  if (!el) {
    el = document.createElement('div')
    el.id = 'notice'
    el.className = 'notice'
    el.setAttribute('role', 'status')
    document.body.appendChild(el)
  }
  el.innerHTML = `<span class="notice-ic">${icon(iconName, 18)}</span>
    <span class="notice-text"><b>${esc(title)}</b>${text ? `<small>${esc(text)}</small>` : ''}</span>
    ${action ? `<button class="btn sm primary" type="button" data-notice-act>${esc(action)}</button>` : ''}
    <button class="icon-btn xs" type="button" data-notice-close aria-label="${esc(t('close'))}">${icon('x', 14)}</button>`
  el.onclick = (e) => {
    if (e.target.closest('[data-notice-act]')) onAction?.()
    if (e.target.closest('[data-notice-act], [data-notice-close]')) el.classList.remove('show')
  }
  setTimeout(() => el.classList.add('show'), 20)
  clearTimeout(showNotice.timer)
  showNotice.timer = setTimeout(() => el.classList.remove('show'), 10_000)
}

/** Image choisie ou collée → JPEG réduit (1600 px, ~500 Ko au plus), base64. */
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file)
  let side = 1600
  let quality = 0.8
  let out = ''
  for (let i = 0; i < 6; i++) {
    const scale = Math.min(1, side / Math.max(bmp.width, bmp.height))
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(bmp.width * scale))
    c.height = Math.max(1, Math.round(bmp.height * scale))
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
    out = c.toDataURL('image/jpeg', quality)
    if (out.length < 660000) break
    side = Math.round(side * 0.8)
    quality = Math.max(0.5, quality - 0.1)
  }
  bmp.close?.()
  return out
}

/** Pièces jointes d'un formulaire : vignettes, retrait, collage d'une capture. */
function photoPicker(box, input, attach, textarea) {
  const photos = []
  const draw = () => {
    box.innerHTML = photos.map((p, i) => `<span class="fb-thumb"><img src="${p}" alt=""><button type="button" data-unphoto="${i}" aria-label="${esc(t('close'))}">${icon('x', 12)}</button></span>`).join('')
    attach.hidden = photos.length >= MAX_FB_PHOTOS
  }
  const add = async (files) => {
    for (const f of [...files].filter((x) => x.type?.startsWith('image/'))) {
      if (photos.length >= MAX_FB_PHOTOS) { toast(t('fb_photos_max')); break }
      let img
      try { img = await shrinkImage(f) } catch { continue }
      // Retestée après la réduction : deux ajouts en même temps (collage et
      // choix de fichier) passaient tous deux la limite, la 4e jamais envoyée.
      if (photos.length >= MAX_FB_PHOTOS) { toast(t('fb_photos_max')); break }
      photos.push(img)
    }
    draw()
  }
  input.onchange = () => { add(input.files); input.value = '' }
  // Capture d'écran collée (Ctrl+V) directement dans le message.
  textarea.addEventListener('paste', (e) => {
    const files = [...(e.clipboardData?.files ?? [])]
    if (files.some((f) => f.type.startsWith('image/'))) add(files)
  })
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-unphoto]')
    if (!b) return
    photos.splice(Number(b.dataset.unphoto), 1)
    draw()
  })
  return { photos, reset: () => { photos.length = 0; draw() } }
}

/** Vue « Détail » de la fenêtre du journal : erreurs et lignes détaillées
 *  mêlées (journal.js). */
let errlogDetail = false

/** Journal des erreurs du site (errlog.js) : lu, copié, effacé ; réglage
 *  « Journal détaillé » (journal.js) et sa vue « Détail ». */
function openErrorLog() {
  const detailCount = journal.traceCount()
  if (!detailCount) errlogDetail = false
  // Les plus récentes d'abord, comme le journal des erreurs.
  const lines = errlogDetail ? journal.journalLines().reverse() : errorLines()
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('errlog_title'))}</h2>
      <button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="sheet-section">
      <p class="muted small">${esc(t('errlog_sub'))}</p>
      <label class="setting">
        <span class="setting-text"><span>${esc(t('logs_detailed'))}</span><small>${esc(t('logs_detailed_hint'))}</small></span>
        <input type="checkbox" class="switch" data-errlog-detailed ${store.prefs.detailedLog ? 'checked' : ''}>
      </label>
      ${detailCount ? `<label class="setting">
        <span class="setting-text"><span>${esc(t('logs_detail_chip'))} (${detailCount})</span></span>
        <input type="checkbox" class="switch" data-errlog-view ${errlogDetail ? 'checked' : ''}>
      </label>` : ''}
      ${lines.length
        ? `<pre class="errlog">${esc(lines.join('\n'))}</pre>
           <div class="row-actions">
             <button class="btn primary sm" type="button" data-errlog="copy">${esc(t('errlog_copy'))}</button>
             <button class="btn ghost sm" type="button" data-errlog="clear">${esc(t('errlog_clear'))}</button>
           </div>`
        : `<p class="muted">${esc(t('errlog_empty'))}</p>`}
    </div>`)
  const sheet = $('#sheet')
  sheet.onchange = (e) => {
    if (e.target.matches('[data-errlog-detailed]')) {
      store.prefs.detailedLog = e.target.checked
      store.savePrefs()
      journal.setDetailed(e.target.checked, { announce: true })
      return openErrorLog()
    }
    if (e.target.matches('[data-errlog-view]')) {
      errlogDetail = e.target.checked
      return openErrorLog()
    }
  }
  sheet.onclick = async (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    const b = e.target.closest('[data-errlog]')
    if (!b) return
    if (b.dataset.errlog === 'clear') { clearErrors(); journal.clearTrace(); return openErrorLog() }
    const text = `TwitchUnblock ${usage.SITE_VERSION} · ${navigator.userAgent}\n${lines.join('\n')}`
    // Refusée : dit comme tel (« Journal copié » s'affichait en rouge).
    const done = await copyText(text)
    toast(t(done ? 'errlog_copied' : 'errlog_copy_failed'), done ? 'success' : 'error')
  }
}

/** Texte copié : le presse-papiers, sinon l'ancienne commande du navigateur
 *  (permission refusée, page sans HTTPS). false si les deux refusent. */
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true } catch {}
  const area = document.createElement('textarea')
  area.value = text
  area.setAttribute('readonly', '')
  area.style.cssText = 'position:fixed;top:0;left:0;opacity:0'
  document.body.appendChild(area)
  area.select()
  let ok = false
  try { ok = document.execCommand('copy') } catch {}
  area.remove()
  return ok
}

/** Nom joint au retour (formulaire ouvert), pour que le développeur
 *  reconnaisse qui revient : le compte Twitch du site si sa case est cochée,
 *  sinon le pseudo écrit ; le choix et le pseudo sont retenus ici. */
function feedbackName(login) {
  const sign = $('#fb-sign')
  const pseudo = ($('#fb-name')?.value || '').trim().replace(/\s+/g, ' ').slice(0, 30)
  try {
    if (sign) localStorage.setItem('tu_fb_sign', sign.checked ? '1' : '0')
    else localStorage.setItem('tu_fb_name', pseudo)
  } catch {}
  if (sign) return sign.checked && login ? { name: login, nameSource: 'twitch' } : {}
  return pseudo ? { name: pseudo, nameSource: 'pseudo' } : {}
}

function openFeedback(kind = 'bug', { prefill = '' } = {}) {
  // Une vidéo à l'écran : l'état de sa lecture (décrochages, images perdues,
  // tampon…) va au journal joint, pour un saccadement qui ne laisse aucune
  // erreur (player.js, flushHealth).
  if (state.watch) player?.flushHealth?.()
  const info = feedbackInfo()
  const errCount = Math.min(20, errorCount())
  // Journal détaillé actif : ses 400 dernières lignes partent avec (dit ici).
  const journalCount = journal.isDetailed() ? Math.min(400, journal.traceCount() + errorCount()) : 0
  const summary = [info.browser, info.os, `v${usage.SITE_VERSION}`, info.page, info.watching, info.player,
    errCount ? t('fb_errors_attached', { n: errCount }) : null,
    journalCount ? t('fb_journal_attached', { n: journalCount }) : null].filter(Boolean).join(' · ')
  let current = FEEDBACK_KINDS.includes(kind) ? kind : 'bug'
  const mine = myFeedback()
  // Connecté : case « Signer avec mon compte Twitch », cochée d'office et
  // décochable. Sinon : un pseudo facultatif (feedbackName).
  const signLogin = session.login || ''
  let signOn = true
  let pseudo = ''
  try {
    signOn = localStorage.getItem('tu_fb_sign') !== '0'
    pseudo = localStorage.getItem('tu_fb_name') || ''
  } catch {}
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('feedback'))}</h2>
      ${mine.length ? `<button class="btn sm ghost fb-mine-btn" type="button" data-fb-mine>${icon('inbox', 15)}<span>${esc(t('fb_mine'))}</span></button>` : ''}
      <button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <form class="sheet-section feedback-form" id="feedback-form">
      <div class="segmented full" id="fb-kind">
        ${FEEDBACK_KINDS.map((k) => `<button type="button" data-fb="${k}" class="${k === current ? 'active' : ''}">${esc(t(`fb_${k}`))}</button>`).join('')}
      </div>
      <textarea class="text-input" id="fb-message" rows="6" maxlength="2000" placeholder="${esc(t(`fb_ph_${current}`))}">${esc(prefill)}</textarea>
      <div class="fb-photos" id="fb-photos"></div>
      <label class="btn sm ghost fb-attach" id="fb-attach">${icon('image', 15)}<span>${esc(t('fb_add_photos'))}</span><input type="file" id="fb-file" accept="image/*" multiple hidden></label>
      ${signLogin ? `<label class="setting fb-sign">
        <span class="setting-text"><span>${esc(t('fb_sign'))}</span><small>${esc(t('fb_sign_sub', { login: signLogin }))}</small></span>
        <input type="checkbox" class="switch" id="fb-sign" ${signOn ? 'checked' : ''}>
      </label>` : `<input class="text-input" id="fb-name" type="text" maxlength="30" autocomplete="nickname" placeholder="${esc(t('fb_name_ph'))}" value="${esc(pseudo)}">`}
      <input class="text-input" id="fb-contact" type="text" maxlength="100" autocomplete="off" placeholder="${esc(t('fb_contact_ph'))}">
      <p class="muted small">${esc(t('fb_info'))}<br><span class="fb-info">${esc(summary)}</span></p>
      <button class="btn primary" type="submit" id="fb-send">${icon('send', 16)}<span>${esc(t('fb_send'))}</span></button>
    </form>`)
  updateFeedbackBadges()
  const picker = photoPicker($('#fb-photos'), $('#fb-file'), $('#fb-attach'), $('#fb-message'))
  const sheet = $('#sheet')
  sheet.onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-fb-mine]')) return openMyFeedback()
    const b = e.target.closest('[data-fb]')
    if (!b) return
    current = b.dataset.fb
    for (const x of $$('[data-fb]', sheet)) x.classList.toggle('active', x === b)
    $('#fb-message').placeholder = t(`fb_ph_${current}`)
  }
  $('#feedback-form').onsubmit = async (e) => {
    e.preventDefault()
    const message = $('#fb-message').value.trim()
    if (message.length < 5) {
      toast(t('fb_short'), 'error')
      return $('#fb-message').focus()
    }
    const btn = $('#fb-send')
    btn.disabled = true
    try {
      const r = await api.sendFeedback({
        kind: current, message, contact: $('#fb-contact').value.trim(), ...feedbackName(signLogin),
        platform: 'web', version: usage.SITE_VERSION, info, photos: picker.photos,
        errors: errorLines(20),
        ...(journal.isDetailed() ? { journal: journal.journalForReport() } : {}),
      })
      if (r?.id && r?.token) {
        const now = Date.now()
        saveMyFeedback([{ id: r.id, token: r.token, at: now, kind: current, text: message.slice(0, 200), status: 'new', updatedAt: now, lastFrom: 'u', seen: now }, ...myFeedback()])
      }
      closeSheet()
      // Captures non gardées (limite du jour) : le message est parti, on le dit.
      if (r?.photosDropped) toast(t('fb_sent_no_photos'), 'error')
      else toast(t(r?.token ? 'fb_thanks_follow' : 'fb_thanks'), 'success')
    } catch (err) {
      btn.disabled = false
      toast(t(err?.status === 429 ? 'fb_too_many' : 'fb_failed'), 'error')
    }
  }
  if (!prefill) setTimeout(() => $('#fb-message')?.focus(), 250)
}
actions['report-translation'] = () => openFeedback('other', { prefill: `[${lang()}] ` })

const fbDate = (at) => new Date(at).toLocaleString(lang(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
let fbThreadTimer = null
const fbStatus = (s) => `<span class="fb-status ${esc(s || 'new')}">${esc(t(`fb_status_${s || 'new'}`))}</span>`

/** « Mes signalements » : les retours envoyés d'ici, réponses en tête. */
function openMyFeedback() {
  const listHtml = (list) => list.length ? `<div class="fb-mine">${list
    .slice().sort((a, b) => (b.updatedAt || b.at) - (a.updatedAt || a.at))
    .map((r) => `<button class="fb-mine-row ${fbUnread(r) ? 'unread' : ''}" type="button" data-fb-open="${esc(r.id)}">
      <span class="fb-mine-top"><span class="fb-kind ${esc(r.kind)}">${esc(t(`fb_${r.kind || 'other'}`))}</span>${fbStatus(r.status)}
        ${fbUnread(r) ? '<span class="fb-dot">1</span>' : ''}<span class="muted small">${esc(fbDate(r.updatedAt || r.at))}</span></span>
      <span class="fb-mine-text">${esc(r.text || '')}</span>
    </button>`).join('')}</div>` : `<p class="muted small">${esc(t('fb_mine_empty'))}</p>`
  openSheet(`
    <div class="sheet-head"><button class="icon-btn" type="button" data-fb-back>${icon('chevronLeft', 20)}</button><h2>${esc(t('fb_mine'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="sheet-section" id="fb-mine-list">${listHtml(myFeedback())}</div>`)
  // Déjà sous les yeux : pas de bandeau pour une réponse arrivée à l'instant.
  // Les retours signés ailleurs avec le compte arrivent d'abord.
  recoverFeedback().then(() => refreshFeedbackInbox(true, false))
    .then((list) => { const box = $('#fb-mine-list'); if (box) box.innerHTML = listHtml(list) })
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-fb-back]')) return openFeedback()
    const row = e.target.closest('[data-fb-open]')
    if (row) openFeedbackThread(row.dataset.fbOpen)
  }
}

/** Une discussion : messages, état, photos, et la réponse. */
function openFeedbackThread(id) {
  const rec = myFeedback().find((r) => r.id === id)
  if (!rec) return openMyFeedback()
  const chatHtml = (r) => (r.thread?.length ? r.thread : [{ f: 'u', m: r.text, at: r.at }]).map((m) => {
    if (m.s) return `<div class="fb-event">${esc(t('fb_status_line', { s: t(`fb_status_${m.s}`) }))} · ${esc(fbDate(m.at))}</div>`
    const pics = (m.ph ?? []).map((n) => {
      const src = api.feedbackPhotoUrl(r.id, n, r.token)
      return `<a href="${esc(src)}" target="_blank" rel="noopener"><img src="${esc(src)}" alt="" loading="lazy"></a>`
    }).join('')
    const mineMsg = m.f !== 'a'
    return `<div class="fb-bubble ${mineMsg ? 'mine' : ''}">${m.m ? esc(m.m) : ''}${pics ? `<div class="fb-pics">${pics}</div>` : ''}<small>${esc(mineMsg ? t('fb_you') : t('fb_team'))} · ${esc(fbDate(m.at))}</small></div>`
  }).join('')
  const markSeen = () => saveMyFeedback(myFeedback().map((r) => (r.id === id ? { ...r, seen: Date.now() } : r)))
  openSheet(`
    <div class="sheet-head"><button class="icon-btn" type="button" data-fb-back>${icon('chevronLeft', 20)}</button>
      <h2><span class="fb-kind ${esc(rec.kind)}">${esc(t(`fb_${rec.kind || 'other'}`))}</span> <span id="fb-thread-status">${fbStatus(rec.status)}</span></h2>
      <button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="sheet-section">
      <div class="fb-chat" id="fb-chat">${chatHtml(rec)}</div>
      <form class="feedback-form fb-reply-form" id="fb-reply-form">
        ${journal.isDetailed() ? `<p class="muted small">${esc(t('fb_journal_reply'))}</p>` : ''}
        <textarea class="text-input" id="fb-reply" rows="2" maxlength="2000" placeholder="${esc(t('fb_reply_ph'))}"></textarea>
        <div class="fb-photos" id="fb-reply-photos"></div>
        <div class="fb-reply-actions">
          <label class="btn sm ghost fb-attach" id="fb-reply-attach">${icon('image', 15)}<span>${esc(t('fb_add_photos'))}</span><input type="file" id="fb-reply-file" accept="image/*" multiple hidden></label>
          <button class="btn primary sm" type="submit" id="fb-reply-send">${icon('send', 15)}<span>${esc(t('fb_reply_send'))}</span></button>
        </div>
      </form>
      <p class="fb-locked" id="fb-locked" hidden></p>
    </div>`)
  const scrollEnd = () => { const c = $('#fb-chat'); if (c) c.scrollTop = c.scrollHeight }
  scrollEnd()
  markSeen()
  const picker = photoPicker($('#fb-reply-photos'), $('#fb-reply-file'), $('#fb-reply-attach'), $('#fb-reply'))
  // Discussion fermée par le développeur, ou pleine : plus de champ de
  // réponse, et la raison (l'envoi échouait sans rien dire).
  const lock = (r) => {
    const why = r?.closed ? 'fb_closed_note' : r?.full ? 'fb_full_note' : ''
    if (!$('#fb-reply-form')) return
    $('#fb-reply-form').hidden = Boolean(why)
    $('#fb-locked').hidden = !why
    $('#fb-locked').textContent = why ? t(why) : ''
  }
  lock(rec)
  const apply = (item) => {
    const list = myFeedback().map((r) => (r.id === id ? { ...r, status: item.status, updatedAt: item.updatedAt, lastFrom: item.lastFrom, thread: item.thread,
      closed: Boolean(item.closed), full: Boolean(item.full), seen: Date.now() } : r))
    saveMyFeedback(list)
    const r = list.find((x) => x.id === id)
    if (!r || !$('#fb-chat')) return
    $('#fb-chat').innerHTML = chatHtml(r)
    $('#fb-thread-status').innerHTML = fbStatus(r.status)
    lock(r)
    scrollEnd()
  }
  // Version à jour (réponse arrivée depuis la dernière vérification) — même
  // terminé : il a pu être rouvert entre-temps.
  api.feedbackThreads([{ id, token: rec.token }]).then(({ items }) => {
    const it = items?.[0]
    if (it?.gone) { toast(t('fb_gone')); saveMyFeedback(myFeedback().filter((r) => r.id !== id)); return openMyFeedback() }
    if (it) apply(it)
  }).catch(() => {})
  $('#sheet').onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    if (e.target.closest('[data-fb-back]')) return openMyFeedback()
  }
  // Relue toutes les 20 s tant qu'elle est affichée : la réponse et le
  // nouvel état apparaissent sans recharger. Seuls les messages sont
  // redessinés, la réponse en cours d'écriture ne bouge pas.
  const chat = $('#fb-chat')
  clearInterval(fbThreadTimer)
  fbThreadTimer = setInterval(async () => {
    if (!chat.isConnected) return clearInterval(fbThreadTimer)
    if (document.hidden) return
    // Terminé : plus relu, jusqu'à une réponse d'ici.
    const current = myFeedback().find((r) => r.id === id)
    if (!current || fbClosed(current)) return
    try {
      const { items } = await api.feedbackThreads([{ id, token: rec.token }])
      const it = items?.[0]
      const known = myFeedback().find((r) => r.id === id)
      if (it && !it.gone && (it.updatedAt !== known?.updatedAt || Boolean(it.closed) !== Boolean(known?.closed))) apply(it)
    } catch {}
  }, 20000)
  $('#fb-reply-form').onsubmit = async (e) => {
    e.preventDefault()
    const message = $('#fb-reply').value.trim()
    if (!message && !picker.photos.length) return $('#fb-reply').focus()
    const btn = $('#fb-reply-send')
    btn.disabled = true
    try {
      // Journal détaillé actif : joint à la réponse aussi (le développeur peut
      // demander de l'activer et de refaire le bug).
      const lines = journal.journalForReport()
      const r = await api.replyFeedback({ id, token: rec.token, message, photos: picker.photos, ...(lines.length ? { journal: lines } : {}) })
      $('#fb-reply').value = ''
      picker.reset()
      if (r?.item) apply(r.item)
      if (r?.photosDropped) toast(t('fb_sent_no_photos'), 'error')
    } catch (err) {
      // Fermée ou pleine entre-temps : dit, et le champ part.
      if (err?.closed || err?.full) {
        const locked = { closed: err.closed, full: !err.closed }
        saveMyFeedback(myFeedback().map((r) => (r.id === id ? { ...r, ...locked } : r)))
        lock(locked)
        return toast(t(locked.closed ? 'fb_closed_note' : 'fb_full_note'), 'error')
      }
      // Réponse faite seulement de captures, refusées (limite du jour).
      toast(t(err?.photosDropped ? 'fb_photos_paused' : err?.status === 429 ? 'fb_too_many' : 'fb_reply_failed'), 'error')
    } finally { btn.disabled = false }
  }
}

// ── Feuilles : ouvrir dans…, réglages ─────────────────────────────────────
/** En plein écran, seul l'élément en plein écran s'affiche : la feuille et
 *  son fond y passent le temps de leur ouverture (réglages ouverts depuis le
 *  lecteur), puis reviennent dans la page. */
function placeSheet() {
  const host = document.fullscreenElement || document.webkitFullscreenElement || document.body
  for (const el of [$('#sheet-backdrop'), $('#sheet')]) if (el.parentElement !== host) host.appendChild(el)
}
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(ev, () => { if (!$('#sheet').hidden) placeSheet() })
}

/** Fin de la fermeture (200 ms, animation) : annulée par une feuille rouverte
 *  entre-temps — elle était aussitôt cachée. */
let sheetHideTimer = 0

function openSheet(html) {
  clearTimeout(sheetHideTimer)
  const sheet = $('#sheet')
  // Chaque feuille pose ses propres gestionnaires : ceux de la précédente partent.
  sheet.onclick = sheet.oninput = sheet.onchange = null
  sheet.innerHTML = html
  renderIcons(sheet)
  placeSheet()
  $('#sheet-backdrop').hidden = false
  sheet.hidden = false
  requestAnimationFrame(() => { sheet.classList.add('open'); $('#sheet-backdrop').classList.add('open') })
}

function closeSheet() {
  const sheet = $('#sheet')
  // Discussion d'un retour fermée : plus relue. Restée dans la feuille cachée,
  // elle marquait lues des réponses jamais vues (ni pastille ni bandeau).
  clearInterval(fbThreadTimer)
  sheet.classList.remove('open')
  $('#sheet-backdrop').classList.remove('open')
  clearTimeout(sheetHideTimer)
  sheetHideTimer = setTimeout(() => {
    sheet.hidden = true
    $('#sheet-backdrop').hidden = true
    // Ouverte en plein écran : rendue à la page.
    if (sheet.parentElement !== document.body) document.body.append($('#sheet-backdrop'), sheet)
  }, 200)
}

/** Qualité de la source habituelle à donner aux applis : celle du lecteur,
 *  sinon — flux du compte en qualités supérieures, « 1440p60 (Source) »
 *  n'y est pas — la plus proche selon la préférence. */
function streamKey(links) {
  if (Object.hasOwn(links, player.quality)) return player.quality
  return pickQuality(Object.keys(links), store.prefs.qualityPref, state.watch?.variants) ?? Object.keys(links)[0]
}

function currentStreamUrl() {
  const links = state.watch?.links
  if (!links) return ''
  const link = links[streamKey(links)] ?? Object.values(links)[0] ?? ''
  // Proxy coupé : l'appli externe reçoit l'adresse directe de Twitch. Par le
  // proxy : avec un jeton valable (celui du lien, ou un plus frais s'il a
  // expiré) ; l'appli suit ensuite les playlists, qui le portent.
  return api.EXTERNAL_LINKS_VIA_PROXY ? api.withProxyToken(link) : api.directUrl(link)
}

function openInSheet() {
  const url = currentStreamUrl()
  if (!url) return
  const key = streamKey(state.watch.links)
  const name = (state.watch?.login || state.watch?.id || 'Twitch').replace(/[^a-zA-Z0-9]/g, '_')
  // Les trois applis reçoivent l'adresse du flux telle quelle, celle que le
  // Worker et le relais servent (/api/proxy?url=…) : celle d'Infuse devenait
  // « /api/proxy/<nom>.m3u8 », une route qui n'existe pas (404). Infuse la
  // veut encodée dans son paramètre « url », VLC et Outplayer après leur
  // préfixe.
  const apps = isMobile ? `
    <a class="sheet-row" href="vlc://${esc(url)}"><span class="app-dot vlc"></span><span>VLC</span>${icon('chevronRight', 16)}</a>
    <a class="sheet-row" href="outplayer://${esc(url)}"><span class="app-dot outplayer"></span><span>Outplayer</span>${icon('chevronRight', 16)}</a>
    <a class="sheet-row" href="infuse://x-callback-url/play?url=${esc(encodeURIComponent(url))}"><span class="app-dot infuse"></span><span>Infuse</span>${icon('chevronRight', 16)}</a>` : ''
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('open_in'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <p class="muted sheet-sub">${esc(t('quality'))} : ${esc(key ? qualityText(key) : '')}</p>
    <div class="sheet-group">
      ${apps}
      <button class="sheet-row" type="button" data-sheet="copy">${icon('copy', 18)}<span>${esc(t('copy_link'))}</span></button>
      <button class="sheet-row" type="button" data-sheet="m3u">${icon('download', 18)}<span>${esc(t('download_m3u'))}</span></button>
    </div>
    <input class="link-box" readonly value="${esc(url)}">`)

  const sheet = $('#sheet')
  sheet.onclick = async (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    const act = e.target.closest('[data-sheet]')?.dataset.sheet
    if (act === 'copy') {
      try { await navigator.clipboard.writeText(url) } catch { $('.link-box', sheet).select(); document.execCommand('copy') }
      toast(t('copied'), 'success')
    }
    if (act === 'm3u') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([`#EXTM3U\n#EXTINF:-1,${name}\n${url}\n`], { type: 'audio/x-mpegurl' }))
      a.download = `${name}.m3u`
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }
  }
}

// ── Partager ───────────────────────────────────────────────────────────────
/** Bouton « Partager » sous le lecteur (direct, VOD, clip). */
const shareButton = () => `<button class="btn ghost sm" type="button" data-action="share" title="${esc(t('share'))}">${icon('share', 16)}<span>${esc(t('share'))}</span></button>`

/** « 1h2m3s » : un instant au format du « ?t= » de Twitch (que routeFrom
 *  lit aussi). */
function twitchStamp(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m${s % 60}s`
}

/** Liens de ce que joue le lecteur : celui de Twitch, et celui du site (même
 *  chemin, lu par routeFrom), à l'instant pour une VOD. null sans adresse
 *  (VOD reconstruite). */
function shareLinks() {
  const w = state.watch
  const path = watchPath()
  if (!w || !path) return null
  // Position de la vidéo, ou le départ demandé (lien ?t=) pas encore atteint.
  const at = w.kind === 'vod' ? Math.floor(player?.resumeAt() || 0) : 0
  const query = at > 0 ? `?t=${twitchStamp(at)}` : ''
  return {
    at,
    // Clip dont la chaîne n'est pas encore connue : son adresse courte.
    twitch: w.kind === 'clip' && !w.login ? `https://clips.twitch.tv/${encodeURIComponent(w.id)}` : `https://www.twitch.tv${path}${query}`,
    site: `${location.origin}${path}${query}`,
  }
}

/** Feuille « Partager » : le lien Twitch et celui du site. Un clic copie le
 *  lien, et un message le confirme ; sur mobile, il ouvre la feuille de
 *  partage du système quand elle existe. */
function openShareSheet() {
  const links = shareLinks()
  if (!links) return
  const native = isMobile && typeof navigator.share === 'function'
  const row = (id, ic, label, url) => `
    <button class="sheet-row share-row" type="button" data-sheet="${id}">${icon(ic, 18)}<span><b>${esc(label)}</b><small>${esc(url.replace(/^https?:\/\//, ''))}</small></span>${icon(native ? 'share' : 'copy', 16)}</button>`
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('share'))}</h2><button class="icon-btn" type="button" data-sheet-close aria-label="${esc(t('close'))}">${icon('x', 20)}</button></div>
    ${links.at > 0 ? `<p class="muted sheet-sub">${esc(t('share_at', { t: formatClock(links.at) }))}</p>` : ''}
    <div class="sheet-group">
      ${row('twitch', 'twitch', t('share_twitch'), links.twitch)}
      ${row('site', 'link', t('share_site'), links.site)}
    </div>
    <input class="link-box" readonly value="${esc(links.twitch)}">`)

  const sheet = $('#sheet')
  sheet.onclick = async (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    const id = e.target.closest('[data-sheet]')?.dataset.sheet
    const url = id === 'twitch' || id === 'site' ? links[id] : ''
    if (!url) return
    const box = $('.link-box', sheet)
    box.value = url
    if (native) {
      try {
        await navigator.share({ url })
        return closeSheet()
      } catch (err) {
        // Annulée : la feuille reste ouverte. Refusée : le lien est copié.
        if (err?.name === 'AbortError') return
      }
    }
    let copied = false
    try {
      await navigator.clipboard.writeText(url)
      copied = true
    } catch {
      // Sans presse-papiers (page non sécurisée, WebView) : copie à
      // l'ancienne ; à défaut, le lien reste sélectionné dans la feuille.
      box.select()
      try { copied = document.execCommand('copy') } catch {}
    }
    if (!copied) return
    toast(t('copied'), 'success')
    closeSheet()
  }
}

/** Choix du réglage « Qualité préférée ». Une hauteur retenue depuis le
 *  lecteur hors de la liste (1440p…) y figure aussi, à sa place. */
function qualityPrefOptions(cur) {
  const sel = validQualityPref(cur) ? cur : 'auto'
  const heights = QUALITY_PREFS.filter((v) => /^\d+$/.test(v))
  if (/^\d+$/.test(sel) && !heights.includes(sel)) heights.push(sel)
  heights.sort((a, b) => Number(b) - Number(a))
  const label = (v) => (v === 'auto' ? t('q_auto') : v === 'source' ? t('q_source') : v === 'audio' ? t('q_audio') : `${v}p`)
  return ['auto', 'source', ...heights, 'audio']
    .map((v) => `<option value="${v}" ${v === sel ? 'selected' : ''}>${esc(label(v))}</option>`).join('')
}

/** Réglages → TwitchUnblock Connect : état de l'extension dans ce
 *  navigateur, ce qu'elle apporte, la vie privée, et où l'installer. Ses
 *  propres réglages ne se changent que dans sa fenêtre. */
function connectSectionInner() {
  const s = connect.state()
  let line
  let tone = 'on'
  if (s.availability === 'idle' || s.availability === 'detecting') [line, tone] = [t('connect_detecting'), 'wait']
  else if (s.availability === 'absent') [line, tone] = [t('connect_absent'), 'off']
  else if (s.availability === 'off') [line, tone] = [t('connect_state_off'), 'warn']
  else if (s.session) line = t('connect_state_on', { u: s.session.login })
  else if (s.session === null) [line, tone] = [t('connect_state_nosession'), 'warn']
  else line = t('connect_state_installed')
  const installed = s.availability === 'on' || s.availability === 'off'
  if (installed && s.version) line += ` · v${s.version}`
  const opts = s.availability === 'on' && s.session && s.settings
    ? `<p class="muted small">${esc(t(s.settings.autoClaim ? 'connect_autoclaim_on' : 'connect_autoclaim_off'))} · ${esc(t(s.settings.allowSpend ? 'connect_spend_on' : 'connect_spend_off'))}</p>`
    : ''
  // Compte twitch.tv de l'extension ≠ compte du site : dépenses et suivis bloqués.
  const mismatch = connect.mismatch()
  const warn = mismatch ? `<p class="cx-state" data-tone="warn" role="alert"><i></i><span>${esc(t('cx_mismatch', { e: mismatch.ext, s: mismatch.site }))}</span></p>` : ''
  // 0.3.0 : événements du compte en direct (ou relus chaque minute), page Drops.
  const account = canAccount(s)
  const events = account ? `<p class="muted small">${esc(t(s.events ? 'cx_events_on' : 'cx_events_off'))}</p>` : ''
  const drops = account ? `<button class="sheet-row" type="button" data-action="drops-page">${icon('gift', 18)}<span>${esc(t('dp_title'))}</span>${icon('chevronRight', 16)}</button>` : ''
  // 0.5.0 : badge du chat (global, et celui de la chaîne regardée).
  const identityRow = canIdentity(s) && !mismatch ? `<button class="sheet-row" type="button" data-action="chat-identity">${icon('user', 18)}<span>${esc(t('ci_title'))}</span>${icon('chevronRight', 16)}</button>` : ''
  // 0.7.0 : rétrospective annuelle de Twitch (compte de l'extension).
  const recapRow = canRecap(s) ? `<button class="sheet-row" type="button" data-action="recap-page">${icon('sparkles', 18)}<span>${esc(t('rc_title'))}</span>${icon('chevronRight', 16)}</button>` : ''
  return `<h3>${esc(t('connect_title'))}</h3>
    <p class="cx-state" data-tone="${tone}" role="status"><i></i><span>${esc(line)}</span></p>
    ${warn}
    ${opts}
    ${events}
    <p class="muted small cx-about">${esc(t('connect_about'))}</p>
    <p class="muted small cx-about">${esc(t('connect_privacy'))}</p>
    <div class="sheet-group">
      ${drops}
      ${identityRow}
      ${recapRow}
      <a class="sheet-row" href="${installUrlFor(s)}" target="_blank" rel="noopener">${icon(extBrowser(s) === 'firefox' ? 'download' : 'github', 18)}<span>${esc(t(installed ? 'connect_page' : 'connect_install'))}</span>${icon('external', 16)}</a>
    </div>`
}

/** Réglages → Lecteur : « Qualités supérieures (1440p et plus) », proposé
 *  seulement avec l'extension 0.2.0 ou plus, branchée et avec une session
 *  (hq.js) ; sinon une phrase et le lien vers l'extension. Les codecs lus
 *  par ce navigateur s'affichent une fois connus. */
let hqCodecsText = ''
function hqSettingInner() {
  // iPhone, iPad, Safari : pas d'extension possible, pas de lien qui y mène.
  if (!hqAvailable(connect.state()) && noExtensionBrowser()) return `<p class="muted small hq-need">${esc(t('hq_needs_ext_safari'))}</p>`
  if (!hqAvailable(connect.state())) {
    return `<p class="muted small hq-need">${esc(t('hq_needs_ext'))}
      <a href="${installUrlFor(connect.state())}" target="_blank" rel="noopener">${esc(t('hq_get_ext'))}</a></p>`
  }
  if (!hqCodecsText) {
    browserCodecs().then((list) => {
      hqCodecsText = codecLabel(list)
      refreshHqSetting()
    })
  }
  // Sans pub avec l'abonnement : l'extension 0.3.0 dit si le compte en a.
  const adFree = compareVersions(connect.state().version, ACCOUNT_MIN_VERSION) >= 0
    ? `<label class="setting">
      <span class="setting-text"><span>${esc(t('sub_adfree'))}</span><small>${esc(t('sub_adfree_sub'))}</small></span>
      <input type="checkbox" class="switch" id="set-subadfree" ${store.prefs.subAdFree !== false ? 'checked' : ''}>
    </label>`
    : ''
  return `${adFree}<label class="setting">
      <span class="setting-text"><span>${esc(t('hq_setting'))}</span><small>${esc(t('hq_setting_sub', { c: hqCodecsText || '…' }))}</small></span>
      <input type="checkbox" class="switch" id="set-hq" ${store.prefs.higherQualities ? 'checked' : ''}>
    </label>`
}

function refreshHqSetting() {
  const el = $('#set-hq-box')
  if (el) el.innerHTML = hqSettingInner()
}

/** État de l'extension changé : la section des réglages suit, si ouverte. */
function refreshConnectUi() {
  const el = $('#set-connect')
  if (el) el.innerHTML = connectSectionInner()
  const idRow = $('#set-identity')
  if (idRow) idRow.innerHTML = identitySettingInner()
}

/** Pages des réglages : un menu, puis une page par rubrique (la feuille
 *  était devenue une longue liste). [id, icône, titre, sous-titre] */
const SETTINGS_PAGES = () => [
  ['general', 'globe', t('set_general'), t('set_general_sub')],
  ['appearance', 'layers', t('appearance'), t('set_appearance_sub')],
  ['player', 'play', t('player_settings'), t('set_player_sub')],
  ['chat', 'chat', t('chat_settings'), t('set_chat_sub')],
  ['push', 'megaphone', t('push_title'), t('set_push_sub')],
  ['connect', 'points', t('connect_title'), t('set_connect_sub')],
  ['data', 'download', t('set_data'), t('set_data_sub')],
  ['expert', 'terminal', t('expert'), t('set_expert_sub')],
  ['about', 'heart', t('about'), t('set_about_sub')],
]
/** Page des réglages affichée : gardée quand la feuille est refaite. */
let settingsPage = 'menu'

/** Montre le menu des réglages, ou les rubriques d'une page. Le titre de
 *  rubrique qui redit celui de la page est masqué. */
function showSettingsPage(page) {
  const sheet = $('#sheet')
  const entry = SETTINGS_PAGES().find(([id]) => id === page)
  settingsPage = entry ? page : 'menu'
  for (const el of sheet.querySelectorAll('[data-cat]')) el.hidden = el.dataset.cat !== settingsPage
  const head = sheet.querySelector('[data-set-head]')
  if (head) head.hidden = !entry
  const title = sheet.querySelector('#set-page-title')
  if (title) title.textContent = entry ? entry[2] : ''
  for (const h of sheet.querySelectorAll('[data-cat] > h3')) h.hidden = Boolean(entry) && h.textContent === entry[2]
  sheet.scrollTop = 0
}

/** Réglages, sur le menu ou sur une page (« chat », depuis le lecteur). */
function openSettings(page = 'menu') {
  const p = store.prefs
  const toggle = (id, label, checked, sub = '') => `
    <label class="setting">
      <span class="setting-text"><span>${esc(label)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
      <input type="checkbox" class="switch" id="${id}" ${checked ? 'checked' : ''}>
    </label>`
  openSheet(`
    <div class="sheet-head"><h2>${esc(t('settings'))}</h2><button class="icon-btn" type="button" data-sheet-close>${icon('x', 20)}</button></div>
    <div class="set-page-head" data-set-head hidden>
      <button class="icon-btn" type="button" data-set-back aria-label="${esc(t('back'))}" title="${esc(t('back'))}">${icon('chevronLeft', 20)}</button>
      <h3 id="set-page-title"></h3>
    </div>
    <div class="sheet-section" id="settings-account" data-cat="menu"></div>
    <div class="sheet-section" data-cat="menu">
      <button class="feedback-card" type="button" data-action="feedback">
        <span class="feedback-card-ic">${icon('bug', 18)}</span>
        <span class="feedback-card-text"><b>${esc(t('feedback'))}</b><small>${esc(t('feedback_sub'))}</small></span>
        ${icon('chevronRight', 16)}
      </button>
    </div>
    ${installCardHtml().replace('class="sheet-section"', 'class="sheet-section" data-cat="menu"')}
    <div class="sheet-section set-nav" data-cat="menu">
      ${SETTINGS_PAGES().map(([id, ic, label, sub]) => `<button class="set-nav-row" type="button" data-set-page="${id}">
        <span class="set-nav-ic">${icon(ic, 18)}</span>
        <span class="set-nav-text"><b>${esc(label)}</b><small>${esc(sub)}</small></span>
        ${icon('chevronRight', 16)}
      </button>`).join('')}
    </div>
    <div class="sheet-section" data-cat="general">
      <h3>${esc(t('language'))}</h3>
      <div class="segmented full langs" id="set-lang">
        <button type="button" data-l="auto" class="${p.lang ? '' : 'active'}">${esc(t('lang_auto'))}</button>
        ${LANGS.map((l) => `<button type="button" data-l="${l.id}" class="${p.lang === l.id ? 'active' : ''}">${esc(l.label)}</button>`).join('')}
      </div>
      <p class="muted small lang-hint">${esc(t('lang_auto_sub', { l: LANGS.find((x) => x.id === deviceLang())?.label ?? 'English' }))}</p>
      ${LANGS.find((x) => x.id === lang())?.ai ? `<div class="lang-ai">${icon('sparkles', 15)}<span>${esc(t('lang_ai_note'))}</span>
        <button class="btn sm ghost" type="button" data-action="report-translation">${esc(t('lang_ai_report'))}</button></div>` : ''}
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('top_lang'))}</span><small>${esc(t('top_lang_sub', { l: topLangName(deviceTopLang()) }))}</small></span>
        <select class="text-input" id="set-toplang">${topLangOptions(p.topLang)}</select>
      </label>
      ${toggle('set-homelist', t('home_list'), p.homeList, t('home_list_sub'))}
      ${toggle('set-recent', t('show_recent'), p.showRecent !== false, t('show_recent_sub'))}
      ${toggle('set-recs', t('recs_setting'), p.showRecommendations !== false, t('recs_setting_sub'))}
      ${toggle('set-vodprogress', t('vod_progress'), p.vodProgress !== false, t('vod_progress_sub'))}
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('follow_sort'))}</span><small>${esc(t('follow_sort_sub'))}</small></span>
        <select class="text-input" id="set-followsort">${FOLLOW_SORTS.map((v) => `<option value="${v}"${(p.followSort || 'viewers') === v ? ' selected' : ''}>${esc(t('follow_sort_' + v))}</option>`).join('')}</select>
      </label>
      ${toggle('set-pinsort', t('pinned_by_viewers'), p.pinnedByViewers !== false, t('pinned_by_viewers_sub'))}
      ${toggle('set-noaccount', t('no_account'), Boolean(p.hideAccount), t(session.login ? 'no_account_logged' : 'no_account_sub'))
        .replace('class="switch"', session.login ? 'class="switch" disabled' : 'class="switch"')}
    </div>
    <div class="sheet-section" id="set-hidden" data-cat="general">${hiddenSectionInner()}</div>
    <div class="sheet-section" data-cat="appearance">
      <h3>${esc(t('appearance'))}</h3>
      <div class="setting setting-col">
        <span class="setting-text"><span>${esc(t('background_theme'))}</span></span>
        <div class="segmented full langs" id="set-bg">
          ${THEME_BGS.map((b) => `<button type="button" data-bg-choice="${b}" class="${themeBg() === b ? 'active' : ''}">${esc(t(`bg_${b}`))}</button>`).join('')}
        </div>
      </div>
      <div class="setting setting-col">
        <span class="setting-text"><span>${esc(t('accent_color'))}</span></span>
        <div class="accent-swatches" id="set-accent">
          ${THEME_ACCENTS.map(([id, hex]) => `<button type="button" class="swatch${themeAccent() === id ? ' on' : ''}" data-accent-choice="${id}" style="--sw:#${hex}" title="${esc(t(`accent_${id}`))}" aria-label="${esc(t(`accent_${id}`))}"></button>`).join('')}
        </div>
      </div>
      <h4>${esc(t('header_buttons'))}</h4>
      <p class="muted small">${esc(t('header_buttons_sub'))}</p>
      ${toggle('set-hd-discord', t('discord_join'), !headerHidden('discord'))}
      ${toggle('set-hd-kofi', t('kofi_support'), !headerHidden('kofi'))}
      ${toggle('set-hd-feedback', t('feedback'), !headerHidden('feedback'))}
    </div>
    <div class="sheet-section" data-cat="player">
      <h3>${esc(t('player_settings'))}</h3>
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('pref_quality'))}</span><small>${esc(t('pref_quality_sub'))}</small></span>
        <select class="text-input" id="set-quality">${qualityPrefOptions(p.qualityPref)}</select>
      </label>
      <div id="set-hq-box">${hqSettingInner()}</div>
      ${toggle('set-adbackup', t('ad_backup'), p.adBackup !== false, t('ad_backup_sub'))}
      ${toggle('set-clickpause', t('click_pause'), p.clickPause !== false, t('click_pause_sub'))}
      ${toggle('set-theatrebar', t('theatre_bar'), p.theatreBar !== true, t('theatre_bar_sub'))}
      ${toggle('set-lowlatency', t('low_latency'), p.lowLatency !== false, t('low_latency_sub'))}
      ${toggle('set-chanpreview', t('channel_preview'), p.channelPreview !== false, t('channel_preview_sub'))}
      ${toggle('set-bgsaver', t('bg_saver'), Boolean(p.bgDataSaver), t('bg_saver_sub'))}
      <label class="setting" id="set-bgaudio-row"${p.bgDataSaver ? '' : ' hidden'}>
        <span class="setting-text"><span>${esc(t('bg_audio'))}</span><small>${esc(t('bg_audio_sub'))}</small></span>
        <input type="checkbox" class="switch" id="set-bgaudio" ${p.bgAudioOnly ? 'checked' : ''}>
      </label>
      <div class="setting setting-col">
        <span class="setting-text"><span>${esc(t('live_source_order'))}</span><small>${esc(t('live_source_order_sub'))}</small></span>
        <ol class="src-order" id="src-order">${sourceOrderHtml()}</ol>
        <button class="btn ghost sm src-reset" type="button" data-action="src-reset">${esc(t('src_reset'))}</button>
      </div>
      <div id="src-custom-list">${customSourcesHtml(p)}</div>
      <div id="src-proxy-box">${proxySourcesInner()}</div>
    </div>
    <div class="sheet-section" data-cat="push">
      <h3>${esc(t('push_title'))}</h3>
      ${toggle('set-push', t('push_live'), pushOn(), t(isIOSLike && !isStandalone() ? 'push_live_sub_ios' : 'push_live_sub'))}
      <p class="muted small push-status" id="push-status" ${pushOn() ? '' : 'hidden'}>${esc(pushStatusText())}</p>
      <div class="push-actions">
        <button class="btn ghost sm" type="button" id="push-test" data-action="push-test" ${pushOn() ? '' : 'hidden'}>${icon('send', 15)}<span>${esc(t('push_test'))}</span></button>
        <button class="btn ghost sm" type="button" id="push-channels" data-action="push-channels" ${pushOn() ? '' : 'hidden'}>${icon('list', 15)}<span>${esc(t('push_channels'))}</span></button>
        ${isIOSLike && !isStandalone() && installKind() ? `<button class="link-btn" type="button" data-action="install-how">${esc(t('install_how'))}</button>` : ''}
      </div>
      ${isIOSLike && isStandalone() ? `<label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('notif_app'))}</span><small>${esc(t('notif_app_sub'))}</small></span>
        <select class="text-input" id="set-notifapp">${[['', t('notif_app_off')], ['app', 'TwitchUnblock'], ['test', 'TU Test']].map(([v, l]) => `<option value="${v}"${(p.notifApp || '') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
      </label>` : ''}
    </div>
    <div class="sheet-section" data-cat="chat">
      <h3>${esc(t('chat_settings'))}</h3>
      <div class="setting" id="set-identity">${identitySettingInner()}</div>
      ${toggle('set-chatoff', t('chat_off'), Boolean(p.chatOff), t('chat_off_sub'))}
      <h4>${esc(t('chat_group_display'))}</h4>
      <label class="setting">
        <span class="setting-text"><span>${esc(t('chat_size'))}</span></span>
        <span class="size-ctl"><input type="range" id="set-size" min="12" max="20" step="1" value="${p.chatSize}"><output>${p.chatSize}</output></span>
      </label>
      ${toggle('set-ts', t('timestamps'), p.timestamps)}
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('chat_alt'))}</span><small>${esc(t('chat_alt_sub'))}</small></span>
        <select class="text-input" id="set-chatalt">${['', ...CHAT_ALT_COLORS].map((v) => `<option value="${v}"${(p.chatAltBg || '') === v ? ' selected' : ''}>${esc(t(v ? 'chat_alt_' + v : 'chat_alt_off'))}</option>`).join('')}</select>
      </label>
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('time_format'))}</span><small>${esc(t('time_format_sub'))}</small></span>
        <select class="text-input" id="set-timefmt">${[['auto', t('time_auto')], ['12', '12 h'], ['24', '24 h']].map(([v, l]) => `<option value="${v}"${(p.timeFormat || 'auto') === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>
      </label>
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('fs_chat'))}</span><small>${esc(t('fs_chat_sub'))}</small></span>
        <select class="text-input" id="set-fschat">${FS_CHAT.map((v) => `<option value="${v}"${(p.fsChat || 'right-full') === v ? ' selected' : ''}>${esc(t('fs_chat_' + v.replace('-', '_')))}</option>`).join('')}</select>
      </label>
      ${toggle('set-fschathide', t('fs_chat_hide'), Boolean(p.fsChatHide), t('fs_chat_hide_sub'))}
      ${toggle('set-deleted', t('keep_deleted'), p.keepDeleted)}
      <h4>${esc(t('chat_group_filters'))}</h4>
      ${toggle('set-bots', t('hide_bots'), p.hideBots, t('hide_bots_sub'))}
      ${toggle('set-gifts', t('hide_gift_subs'), p.hideGiftSubs, t('hide_gift_subs_sub'))}
      ${toggle('set-streaks', t('hide_watch_streaks'), Boolean(p.hideWatchStreaks), t('hide_watch_streaks_sub'))}
      ${toggle('set-plainhl', t('plain_highlights'), Boolean(p.plainHighlights), t('plain_highlights_sub'))}
      ${toggle('set-cmds', t('hide_commands'), p.hideCommands, t('hide_commands_sub'))}
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('muted_words'))}</span><small>${esc(t('muted_words_sub'))}</small></span>
        <input class="text-input" type="text" id="set-muted" autocomplete="off" spellcheck="false" maxlength="300" value="${esc((p.mutedWords ?? []).join(', '))}">
      </label>
      ${(p.blockedUsers ?? []).length ? `<div class="setting">
        <span class="setting-text"><span>${esc(t('hidden_users', { n: p.blockedUsers.length }))}</span><small>${esc(p.blockedUsers.slice(-6).join(', '))}</small></span>
        <button class="btn sm ghost" type="button" data-action="clear-blocked">${esc(t('clear'))}</button>
      </div>` : ''}
      <div class="setting setting-col" id="set-emotes">${hiddenEmotesInner()}</div>
      <label class="setting setting-col">
        <span class="setting-text"><span>${esc(t('highlight_words'))}</span><small>${esc(t('highlight_words_sub'))}</small></span>
        <input class="text-input" type="text" id="set-words" autocomplete="off" spellcheck="false" maxlength="300" value="${esc((p.highlightWords ?? []).join(', '))}">
      </label>
      <h4>${esc(t('chat_group_behavior'))}</h4>
      ${toggle('set-sync', t('chat_sync'), p.chatSync, t('chat_sync_sub'))}
      ${toggle('set-multichat', t('multi_chat'), p.multiChat !== false, t('multi_chat_sub'))}
      ${toggle('set-multisplit', t('multi_split_chat'), p.multiSplitChat === true, t('multi_split_chat_sub'))}
      ${toggle('set-raid', t('auto_raid'), p.autoRaid, t('auto_raid_sub'))}
      ${toggle('set-history', t('load_history'), p.loadHistory)}
    </div>
    <div class="sheet-section" id="set-connect" data-cat="connect">${connectSectionInner()}</div>
    <div class="sheet-section" data-cat="data">
      <h3>${esc(t('backup'))}</h3>
      <p class="muted small">${esc(t('backup_sub'))}</p>
      <div class="sheet-group">
        <button class="sheet-row" type="button" data-action="export-data">${icon('download', 18)}<span>${esc(t('export_data'))}</span></button>
        <button class="sheet-row" type="button" data-action="import-data">${icon('refresh', 18)}<span>${esc(t('import_data'))}</span></button>
      </div>
      <input type="file" id="import-file" accept="application/json,.json" hidden>
    </div>
    ${moveSectionHtml()}
    <div class="sheet-section" data-cat="data">
      <h3>${esc(t('usage'))}</h3>
      <div class="usage-stats" id="usage-stats"><p class="muted small">${esc(t('loading'))}</p></div>
      <a class="sheet-row" href="/stats" target="_blank" rel="noopener">${icon('trending', 18)}<span>${esc(t('usage_details'))}</span>${icon('external', 16)}</a>
      ${toggle('set-usage', t('share_usage'), p.shareUsage, t('share_usage_sub'))}
    </div>
    <div class="sheet-section" data-cat="expert">
      <h3>${esc(t('expert'))}</h3>
      <div class="setting setting-col">
        <span class="setting-text"><span>${esc(t('expert_worker'))}</span><small>${esc(t('expert_worker_sub'))}</small></span>
        <div class="expert-row">
          <input class="text-input" id="set-worker" type="url" inputmode="url" autocomplete="off" spellcheck="false"
            placeholder="${esc(t('expert_worker_ph'))}" value="${esc(api.CUSTOM_WORKER || '')}">
          <button class="btn sm" type="button" data-action="worker-check">${esc(t('expert_check'))}</button>
        </div>
        <small class="muted" id="worker-status">${api.CUSTOM_WORKER ? esc(t('expert_using', { u: api.CUSTOM_WORKER })) : ''}</small>
        ${api.CUSTOM_WORKER ? `<button class="btn ghost sm expert-reset" type="button" data-action="worker-reset">${esc(t('expert_reset'))}</button>` : ''}
      </div>
      ${api.CUSTOM_WORKER ? toggle('set-worker-all', t('expert_all'), Boolean(p.customWorkerAll), t('expert_all_sub')) : ''}
    </div>
    <div class="sheet-section" data-cat="about">
      <h3>${esc(t('about'))}</h3>
      <p class="muted small">${esc(t('about_text'))}</p>
      <div class="sheet-group">
        <a class="sheet-row" href="/apps" target="_blank" rel="noopener">${icon('download', 18)}<span>${esc(t('apps_page'))}</span>${icon('external', 16)}</a>
        <a class="sheet-row" href="${api.GITHUB_URL}" target="_blank" rel="noopener">${icon('github', 18)}<span>${esc(t('source_site'))}</span>${icon('external', 16)}</a>
        <a class="sheet-row" href="${api.APP_GITHUB_URL}" target="_blank" rel="noopener">${icon('github', 18)}<span>${esc(t('source_app'))}</span>${icon('external', 16)}</a>
        <a class="sheet-row" href="${api.DISCORD_URL}" target="_blank" rel="noopener">${icon('discord', 18)}<span>${esc(t('discord_join'))}</span>${icon('external', 16)}</a>
        <a class="sheet-row" href="${api.KOFI_URL}" target="_blank" rel="noopener">${icon('coffee', 18)}<span>${esc(t('kofi_support'))}</span>${icon('external', 16)}</a>
        <button class="sheet-row" type="button" data-action="feedback">${icon('bug', 18)}<span>${esc(t('feedback'))}</span></button>
        <button class="sheet-row" type="button" data-action="errlog">${icon('terminal', 18)}<span>${esc(t('errlog_title'))}${errorCount() ? ` (${errorCount()})` : ''}</span></button>
        <button class="sheet-row" type="button" data-action="whats-new">${icon('sparkles', 18)}<span>${esc(t('changelog'))}</span></button>
        <button class="sheet-row" type="button" data-action="replay-tutorial">${icon('play', 18)}<span>${esc(t('replay_tutorial'))}</span></button>
      </div>
      ${creditsHtml()}
    </div>`)
  renderSettingsAccount()
  renderUsageStats()
  showSettingsPage(page)
  // Session et réglages de l'extension relus : la section suit (onChange).
  // Coupée aussi : la connexion a pu être rallumée dans sa fenêtre, qui ne
  // prévient pas la page.
  if (['on', 'off'].includes(connect.state().availability)) connect.refreshStatus()

  const sheet = $('#sheet')
  sheet.onclick = (e) => {
    if (e.target.closest('[data-sheet-close]')) return closeSheet()
    // Menu des réglages : une page, ou retour au menu.
    const pageBtn = e.target.closest('[data-set-page]')
    if (pageBtn) return showSettingsPage(pageBtn.dataset.setPage)
    if (e.target.closest('[data-set-back]')) return showSettingsPage('menu')
    // Emotes masquées : ✕ d'une emote, ou « Tout réafficher ». Les messages
    // suivants la montrent de nouveau (ceux déjà affichés gardent son mot).
    const unhideEmote = e.target.closest('[data-unhide-emote], [data-unhide-emotes]')
    if (unhideEmote) {
      const name = unhideEmote.dataset.unhideEmote
      store.prefs.hiddenEmotes = name === undefined ? [] : (store.prefs.hiddenEmotes ?? []).filter((x) => x !== name)
      store.savePrefs()
      const box = $('#set-emotes')
      if (box) box.innerHTML = hiddenEmotesInner()
      return
    }
    // Apparence : fond et couleur d'accent, appliqués tout de suite.
    const bgBtn = e.target.closest('[data-bg-choice]')
    if (bgBtn) {
      store.prefs.themeBg = bgBtn.dataset.bgChoice
      store.savePrefs()
      applyTheme()
      for (const b of $$('[data-bg-choice]', sheet)) b.classList.toggle('active', b === bgBtn)
      return
    }
    const accBtn = e.target.closest('[data-accent-choice]')
    if (accBtn) {
      store.prefs.themeAccent = accBtn.dataset.accentChoice
      store.savePrefs()
      applyTheme()
      for (const b of $$('[data-accent-choice]', sheet)) b.classList.toggle('on', b === accBtn)
      return
    }
    const l = e.target.closest('[data-l]')?.dataset.l
    if (l) {
      // « Appareil » n'enregistre rien : la langue suivra l'appareil, y
      // compris s'il change de langue plus tard.
      store.prefs.lang = l === 'auto' ? null : l
      setLang(l === 'auto' ? deviceLang() : l)
      store.savePrefs()
      // Les notifications partent dans la langue du site. Avec un compte,
      // pas d'ici : ses suivis ne sont peut-être pas lus (autre onglet, échec)
      // et le Worker garderait les seuls suivis locaux. refreshTexts relit
      // l'accueil, dont la synchro emporte la langue (elle est dans le hash).
      if (!store.token) syncPush()
      applyStatic()
      renderAccount()
      refreshTexts()
      // La feuille elle-même est refaite dans la nouvelle langue.
      const scroll = sheet.scrollTop
      openSettings(settingsPage)
      $('#sheet').scrollTop = scroll
    }
  }
  sheet.onchange = (e) => {
    const id = e.target.id
    if (id === 'set-ts') p.timestamps = e.target.checked
    if (id === 'set-chatalt') p.chatAltBg = CHAT_ALT_COLORS.includes(e.target.value) ? e.target.value : null
    if (id === 'set-timefmt') p.timeFormat = ['12', '24'].includes(e.target.value) ? e.target.value : 'auto'
    if (id === 'set-fschat') { p.fsChat = FS_CHAT.includes(e.target.value) ? e.target.value : 'right-full'; applyFsChat() }
    // Coupé pendant un plein écran où il avait caché le chat : le chat revient.
    if (id === 'set-fschathide') {
      p.fsChatHide = e.target.checked
      if (!p.fsChatHide && fsChatAutoHidden) { fsChatAutoHidden = false; applyChatOpen() }
    }
    if (id === 'set-chatoff') { p.chatOff = e.target.checked; applyChatOpen() }
    if (id === 'set-sync') p.chatSync = e.target.checked
    if (id === 'set-multichat') { setMultiChat(e.target.checked); return }
    if (id === 'set-multisplit') { setMultiSplitChat(e.target.checked); return }
    if (id === 'set-push') { togglePush(e.target); return }
    if (id === 'set-notifapp') p.notifApp = NOTIF_APP_SCHEMES[e.target.value] ? e.target.value : null
    if (id === 'set-raid') p.autoRaid = e.target.checked
    if (id === 'set-deleted') p.keepDeleted = e.target.checked
    if (id === 'set-history') p.loadHistory = e.target.checked
    if (id === 'set-bots') p.hideBots = e.target.checked
    if (id === 'set-gifts') p.hideGiftSubs = e.target.checked
    if (id === 'set-streaks') p.hideWatchStreaks = e.target.checked
    if (id === 'set-plainhl') p.plainHighlights = e.target.checked
    // Boutons de la barre du haut : affichés tant que coché.
    const headerBtn = /^set-hd-(discord|kofi|feedback)$/.exec(id)
    if (headerBtn) {
      const hidden = new Set(Array.isArray(p.hiddenHeader) ? p.hiddenHeader : [])
      if (e.target.checked) hidden.delete(headerBtn[1])
      else hidden.add(headerBtn[1])
      p.hiddenHeader = HEADER_BUTTONS.filter((k) => hidden.has(k))
      store.savePrefs()
      applyHeaderButtons()
      return
    }
    if (id === 'set-cmds') p.hideCommands = e.target.checked
    if (id === 'set-muted') {
      p.mutedWords = e.target.value.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean).slice(0, 50)
    }
    // Tags masqués : nettoyés (cleanTag), et les listes repeintes sans eux.
    if (id === 'set-hidden-tags') {
      p.hiddenTags = cleanTags(e.target.value.split(/[,\s]+/))
      store.savePrefs()
      refreshHidden()
      return
    }
    if (id === 'set-words') {
      p.highlightWords = e.target.value.split(',').map((w) => w.trim().toLowerCase()).filter(Boolean).slice(0, 30)
    }
    if (id === 'import-file') { importData(e.target.files?.[0]); e.target.value = ''; return }
    if (id === 'set-clickpause') p.clickPause = e.target.checked
    if (id === 'set-theatrebar') { p.theatreBar = !e.target.checked; applyTheatre() }
    // Marge du direct (Player.extraBehind) : suivie par le lecteur en cours,
    // et entière au prochain direct.
    if (id === 'set-lowlatency') p.lowLatency = e.target.checked
    // Aperçu du direct sur la page d'une chaîne : suivi tout de suite.
    if (id === 'set-chanpreview') { p.channelPreview = e.target.checked; setTimeout(updateChannelPreview, 0) }
    if (id === 'set-adbackup') p.adBackup = e.target.checked
    // Onglet caché : qualité minimale (Player.onVisibility), dès le prochain.
    if (id === 'set-bgsaver') {
      p.bgDataSaver = e.target.checked
      // « Son seul » n'a de sens qu'avec l'économie de données.
      const row = $('#set-bgaudio-row')
      if (row) row.hidden = !p.bgDataSaver
    }
    // Son seul plutôt que la plus basse qualité (Player.lowerForBackground).
    if (id === 'set-bgaudio') p.bgAudioOnly = e.target.checked
    // Vaut pour le prochain direct ou la prochaine VOD.
    if (id === 'set-quality') p.qualityPref = validQualityPref(e.target.value) ? e.target.value : 'auto'
    // Qualités supérieures, sans pub avec l'abonnement : pour le prochain
    // direct lancé.
    if (id === 'set-hq') p.higherQualities = e.target.checked
    if (id === 'set-subadfree') p.subAdFree = e.target.checked
    if (id === 'set-worker-all') {
      p.customWorkerAll = e.target.checked
      store.savePrefs()
      reloadForWorker()
      return
    }
    // Synchroniser mes réglages : réactivé, relu tout de suite ; coupé, plus
    // rien ne part ni n'arrive (ce qui attendait reste ici).
    if (id === 'set-prefsync') {
      p.syncSettings = e.target.checked
      store.savePrefs()
      if (p.syncSettings) syncPrefs({ pull: true })
      else { clearTimeout(prefsTimer); prefsTimer = 0 }
      return
    }
    if (id === 'set-homelist') { p.homeList = e.target.checked; store.savePrefs(); applyLayout(); return }
    if (id === 'set-noaccount') {
      p.hideAccount = e.target.checked
      store.savePrefs()
      renderAccount()
      chat?.refreshComposer()
      loadFollowed({ silent: true })
      return
    }
    if (id === 'set-recent') {
      p.showRecent = e.target.checked
      store.savePrefs()
      // Coupé : les chaînes de l'historique s'effacent d'ici. Réactivé : le
      // compte rend les siennes (relecture).
      if (!p.showRecent) forgetHidden()
      else if (session.userId) pullSync().then(renderRecentChannels, () => {})
      renderRecentChannels()
      return
    }
    if (id === 'set-vodprogress') {
      p.vodProgress = e.target.checked
      store.savePrefs()
      // Coupé : tout ce qui touche aux VODs s'efface d'ici. Réactivé : le
      // compte rend son historique et ses positions (relecture).
      if (!p.vodProgress) forgetHidden()
      else if (session.userId) pullSync().then(renderContinue, () => {})
      renderContinue()
      return
    }
    if (id === 'set-pinsort') { p.pinnedByViewers = e.target.checked; store.savePrefs(); paintFollowed(); return }
    if (id === 'set-recs') { p.showRecommendations = e.target.checked; store.savePrefs(); paintRail(); paintHomeRecs(); return }
    if (id === 'set-followsort') { p.followSort = FOLLOW_SORTS.includes(e.target.value) ? e.target.value : 'viewers'; store.savePrefs(); paintFollowed(); return }
    const customField = /^set-src-custom(?:-([2-5]))?$/.exec(id)
    if (customField) {
      // Source perso n : en tête de l'ordre une fois réglée, retirée de
      // l'ordre une fois effacée ; une adresse refusée ne change rien.
      const slot = Number(customField[1] || 1)
      const sid = api.CUSTOM_SOURCE_IDS[slot - 1]
      const raw = e.target.value.trim()
      const base = raw ? api.customSourceBase(raw) : null
      if (raw && !base) { toast(t('src_custom_bad'), 'error'); return }
      e.target.value = base ?? ''
      if (base === (api.customSourceFor(sid, p) ?? null)) return
      if (slot === 1) p.customSource = base
      else {
        const list = Array.isArray(p.customSources) ? p.customSources.slice(0, 4) : []
        while (list.length < 4) list.push(null)
        list[slot - 2] = base
        p.customSources = list
      }
      const rest = api.liveSourceOrder().filter((x) => x !== sid)
      setLiveSourceOrder(base ? [sid, ...rest] : rest)
      // « Ajouter une source » paraît (ou part) avec la dernière ligne.
      const box = $('#src-custom-list')
      if (box) box.innerHTML = customSourcesHtml(p)
      return
    }
    if (id === 'set-toplang') {
      p.topLang = e.target.value === 'auto' ? null : e.target.value
      store.savePrefs()
      renderTopLocal()
      loadTop('local')
      return
    }
    if (id === 'set-usage') {
      p.shareUsage = e.target.checked
      if (p.shareUsage) usage.ping(() => store.prefs.shareUsage)
      else usage.forget()
    }
    store.savePrefs()
    chat.applyPrefs()
    applyMultiChatPrefs()
  }
  sheet.oninput = (e) => {
    if (e.target.id !== 'set-size') return
    p.chatSize = Number(e.target.value)
    e.target.nextElementSibling.textContent = p.chatSize
    store.savePrefs()
    chat.applyPrefs()
  }
}

// ── Sauvegarde : export / import ───────────────────────────────────────
// Même format que l'app iOS : les suivis passent d'un appareil à l'autre,
// et les réglages communs aux deux portent le même nom.
const BACKUP_FORMAT = 'twitchunblock-backup'
// Réglages d'une sauvegarde (`settings`), exportés et repris : une liste
// blanche, chacun avec son validateur, qui rend la valeur à garder ou
// undefined pour l'ignorer. Avant, l'import prenait toute clé déjà présente
// du même type : un fichier piégé imposait un Worker personnel « tout
// passer par lui » (le jeton Twitch partait chez un tiers), y compris par
// « __proto__ », qui polluait les réglages ; et un réglage absent d'ici
// (thème, accent, ordre des sources…) était perdu sur un navigateur neuf.
// Ni le Worker personnel (enregistré seulement par « Vérifier »), ni ce qui
// dépend de l'appareil (volume, son coupé, chat ouvert) n'y figurent ; les
// listes (suivis, catégories, masqués) passent à part. Mêmes noms que l'app
// iOS pour les réglages communs.
const okBool = (v) => (typeof v === 'boolean' ? v : undefined)
const okLogins = (max) => (v) => (Array.isArray(v)
  ? [...new Set(v.filter((x) => typeof x === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(x)).map((x) => x.toLowerCase()))].slice(0, max)
  : undefined)
const okWords = (max) => (v) => (Array.isArray(v)
  ? v.filter((x) => typeof x === 'string').map((x) => x.trim().toLowerCase().slice(0, 100)).filter(Boolean).slice(0, max)
  : undefined)
// Emotes masquées : codes exacts (casse gardée), sans doublon, les `max`
// plus récentes (en fin de liste).
const okEmoteCodes = (max) => (v) => (Array.isArray(v) ? [...new Set(v.filter(validEmoteCode))].slice(-max) : undefined)
const BACKUP_SETTINGS = {
  lang: (v) => (v === null || LANGS.some((l) => l.id === v) ? v : undefined),
  topLang: (v) => (v === null || TOP_LANGS.includes(v) ? v : undefined),
  catLang: (v) => (v === null || TOP_LANGS.includes(v) ? v : undefined),
  homeList: okBool,
  followRail: okBool,
  followRailMini: okBool,
  homeTab: (v) => (HOME_TABS.includes(v) ? v : undefined),
  showRecent: okBool,
  // Même nom que dans les sauvegardes des apps : le fichier passe d'une plateforme à l'autre.
  showRecommendations: okBool,
  vodProgress: okBool,
  pinned: okLogins(300),
  pinnedByViewers: okBool,
  followSort: (v) => (FOLLOW_SORTS.includes(v) ? v : undefined),
  themeBg: (v) => (THEME_BGS.includes(v) ? v : undefined),
  themeAccent: (v) => (THEME_ACCENTS.some(([id]) => id === v) ? v : undefined),
  timestamps: okBool,
  // Fond alterné du chat : aussi synchronisé avec l'app (section « common ») ;
  // vide ou null = coupé.
  chatAltBg: (v) => (v === null || v === '' ? null : CHAT_ALT_COLORS.includes(v) ? v : undefined),
  timeFormat: (v) => (['auto', '12', '24'].includes(v) ? v : undefined),
  fsChat: (v) => (FS_CHAT.includes(v) ? v : undefined),
  fsChatWidth: (v) => (Number.isFinite(v) ? (v <= 0 ? 0 : Math.min(60, Math.max(5, Math.round(v * 10) / 10))) : undefined),
  // Au-delà de 95 %, la feuille de style le borne de toute façon (place des commandes).
  fsChatHeight: (v) => (Number.isFinite(v) ? (v <= 0 ? 0 : Math.min(95, Math.max(5, Math.round(v * 10) / 10))) : undefined),
  fsChatHide: okBool,
  chatOff: okBool,
  keepDeleted: okBool,
  loadHistory: okBool,
  chatSize: (v) => (Number.isFinite(v) ? Math.min(20, Math.max(12, Math.round(v))) : undefined),
  chatSync: okBool,
  multiChat: okBool,
  multiSplitChat: okBool,
  autoRaid: okBool,
  hideBots: okBool,
  hideGiftSubs: okBool,
  hideWatchStreaks: okBool,
  plainHighlights: okBool,
  hideCommands: okBool,
  mutedWords: okWords(50),
  highlightWords: okWords(30),
  blockedUsers: okLogins(500),
  hiddenEmotes: okEmoteCodes(HIDDEN_EMOTES_MAX),
  hiddenTags: (v) => (Array.isArray(v) ? cleanTags(v) : undefined),
  favoriteEmotes: okEmoteCodes(FAVORITE_EMOTES_MAX),
  hideAccount: okBool,
  // Boutons masqués de la barre du haut : ceux que le site connaît, dans son
  // ordre (propre à l'appareil, mais gardé dans le fichier comme followRail).
  hiddenHeader: (v) => (Array.isArray(v) ? HEADER_BUTTONS.filter((k) => v.includes(k)) : undefined),
  audioCompressor: okBool,
  clickPause: okBool,
  theatreBar: okBool,
  lowLatency: okBool,
  channelPreview: okBool,
  bgDataSaver: okBool,
  bgAudioOnly: okBool,
  theatre: okBool,
  qualityPref: (v) => (validQualityPref(v) ? v : undefined),
  higherQualities: okBool,
  subAdFree: okBool,
  adBackup: okBool,
  vodSpeed: (v) => (typeof v === 'number' ? validSpeed(v) : undefined),
  // Gardé tel quel, sources coupées ou inconnues comprises : liveSourceOrder les ignore.
  liveSourceOrder: (v) => (Array.isArray(v) ? [...new Set(v.filter((id) => /^[a-z][a-z0-9]{1,11}$/.test(id)))].slice(0, 24) : undefined),
  liveSource: (v) => (v === null || api.LIVE_SOURCES.includes(v) ? v : undefined),
  // Source perso : une adresse valable (api.customSourceBase), ou rien.
  customSource: (v) => (v === null ? null : api.customSourceBase(v) ?? undefined),
  // Sources perso 2 à 5 (carte du 30/11) : une adresse refusée devient vide.
  customSources: (v) => (Array.isArray(v) ? v.slice(0, 4).map((x) => (typeof x === 'string' ? api.customSourceBase(x) : null)) : undefined),
}

// Réglages par défaut d'une instance auto-hébergée : SITE_DEFAULTS (Docker),
// écrit dans config.js par docker/entrypoint.sh (`defaultPrefs`). Mêmes noms
// et mêmes contrôles que la sauvegarde (une valeur invalide est ignorée),
// plus le comptage d'usage, qu'elle ne garde pas. Pris pour les réglages que
// ce navigateur n'a jamais enregistrés : le choix de chacun l'emporte.
const SITE_DEFAULT_SETTINGS = { ...BACKUP_SETTINGS, shareUsage: okBool }
function applySiteDefaults() {
  const d = window.TU_CONFIG?.defaultPrefs
  if (d && typeof d === 'object' && !Array.isArray(d)) store.applyDefaults(d, SITE_DEFAULT_SETTINGS)
}

/** Réglages → Données : l'autre adresse officielle du site (move.js), sur
 *  ces deux adresses seulement. Chaque adresse a son propre stockage dans le
 *  navigateur : on récupère celui de l'autre, ou on y emporte le sien. */
function moveSectionHtml() {
  const other = move.otherSite()
  if (!other) return ''
  const host = new URL(other).host
  return `<div class="sheet-section" data-cat="data">
      <h3>${esc(t('move_title'))}</h3>
      <p class="muted small">${esc(t('move_sub', { host }))}</p>
      <div class="sheet-group">
        <button class="sheet-row" type="button" data-action="move-pull">${icon('download', 18)}<span>${esc(t('move_pull', { host }))}</span></button>
        <button class="sheet-row" type="button" data-action="move-push">${icon('external', 18)}<span>${esc(t('move_push', { host }))}</span></button>
      </div>
    </div>`
}

function exportData() {
  const p = store.prefs
  // La liste blanche, aussi à l'export : l'adresse d'un Worker personnel ne
  // part plus dans un fichier qu'on partage.
  const settings = Object.fromEntries(Object.keys(BACKUP_SETTINGS)
    .filter((k) => Object.hasOwn(p, k) && p[k] !== undefined).map((k) => [k, p[k]]))
  const data = {
    format: BACKUP_FORMAT,
    version: 1,
    platform: 'web',
    exportedAt: new Date().toISOString(),
    follows: [...(p.localFollows ?? [])],
    accountFollows: [...(state.accountFollows ?? [])],
    followedCategories: [...(p.followedCategories ?? [])],
    // Même forme que l'app iOS ; `at` en millisecondes.
    hidden: { channels: [...hiddenChannels()], categories: [...hiddenCats()] },
    settings,
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  // Version du site dans le nom (suggestion du 22/12) : même forme que les
  // apps, « twitchunblock-<plateforme>-<version>-<date>.json ». L'import lit
  // le contenu, jamais le nom.
  a.download = `twitchunblock-web-${usage.SITE_VERSION}-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  toast(t('export_done'), 'success')
}

async function importData(file) {
  if (!file) return
  let data
  try {
    if (file.size > 2_000_000) throw new Error('size')
    data = JSON.parse(await file.text())
    if (data?.format !== BACKUP_FORMAT) throw new Error('format')
  } catch {
    return toast(t('import_bad'), 'error')
  }
  const p = store.prefs
  const login = (x) => (typeof x === 'string' && /^[a-zA-Z0-9_]{1,25}$/.test(x) ? x.toLowerCase() : null)
  // Listes seulement : une chaîne « abc » donnait les suivis « a », « b », « c ».
  const list = (v) => (Array.isArray(v) ? v : [])
  const incoming = [...list(data.follows), ...list(data.accountFollows)].map(login).filter(Boolean)
  const before = new Set(p.localFollows ?? [])
  p.localFollows = [...new Set([...(p.localFollows ?? []), ...incoming])].slice(0, 300)
  const added = p.localFollows.filter((l) => !before.has(l)).length

  const cats = new Map((p.followedCategories ?? []).map((c) => [c.id, c]))
  for (const c of list(data.followedCategories)) {
    if (c && typeof c.id === 'string' && typeof c.name === 'string' && !cats.has(c.id)) {
      cats.set(c.id, { id: c.id, name: c.name, box: typeof c.box === 'string' ? c.box : '' })
    }
  }
  p.followedCategories = [...cats.values()].slice(0, 200)

  // Masqués (app ou site) : validés, réunis aux nôtres (le `at` le plus
  // récent l'emporte). Ce qu'on suit maintenant n'y reste pas.
  const hid = data.hidden && typeof data.hidden === 'object' ? data.hidden : {}
  const follows = new Set(p.localFollows)
  p.hiddenChannels = mergeHidden(hiddenChannels(), hid.channels, cleanHiddenChannel, (x) => x.login, HIDDEN_MAX_CHANNELS)
    .filter((x) => !follows.has(x.login))
  p.hiddenCategories = mergeHidden(hiddenCats(), hid.categories, cleanHiddenCat, (x) => x.id, HIDDEN_MAX_CATS)
    .filter((x) => !cats.has(x.id))

  // Réglages : ceux de la liste blanche seulement, chacun validé (une valeur
  // invalide est ignorée). Lus par Object.hasOwn sur le fichier : jamais
  // __proto__, constructor ni prototype, ni rien d'hérité. Une sauvegarde
  // de l'app iOS apporte les réglages communs, exportés sous ces noms-là.
  const s = data.settings
  if (s && typeof s === 'object' && !Array.isArray(s)) {
    for (const [k, valid] of Object.entries(BACKUP_SETTINGS)) {
      if (!Object.hasOwn(s, k)) continue
      const v = valid(s[k])
      if (v !== undefined) p[k] = v
    }
    // Recommandations : une sauvegarde d'app peut aussi les ranger sous le
    // nom de sa plateforme.
    if (!Object.hasOwn(s, 'showRecommendations')) {
      const k = ['ios_showRecommendations', 'android_showRecommendations'].find((x) => Object.hasOwn(s, x) && okBool(s[x]) !== undefined)
      if (k) p.showRecommendations = s[k]
    }
    // Sauvegarde d'avant le réglage « Qualité préférée » : la qualité
    // retenue par son nom exact (« 720p60 »).
    const old = typeof s.quality === 'string' && !Object.hasOwn(s, 'qualityPref') ? qualityPrefOf(s.quality) : null
    if (validQualityPref(old)) p.qualityPref = old
  }
  store.savePrefs()
  // Appliqués tout de suite (thème, langue, accueil, chat), pas seulement
  // au prochain chargement.
  setLang(p.lang || deviceLang())
  applyTheme()
  applyHeaderButtons()
  applyStatic()
  renderAccount()
  applyHomeTab()
  refreshTexts()   // relit l'accueil sur l'onglet Découvrir…
  if (state.tab !== 'discover') loadFollowed()   // … sinon les suivis (et leurs notifications) quand même
  refreshHidden()
  toast(t('import_done', { n: added }), 'success')
  openSettings('data')
}

// ── Langue du top des lives ────────────────────────────────────────────
// Twitch ne filtre pas par pays mais par langue du streamer : on prend la
// langue choisie dans les réglages, sinon la première langue de l'appareil
// que Twitch connaît (« pt-BR » → portugais), sinon l'anglais.
const TOP_LANGS = ['ar', 'bg', 'ca', 'cs', 'da', 'de', 'el', 'en', 'es', 'fi', 'fr', 'hi', 'hu', 'id', 'it', 'ja', 'ko', 'ms', 'nl', 'no', 'pl', 'pt', 'ro', 'ru', 'sk', 'sv', 'th', 'tl', 'tr', 'uk', 'vi', 'zh', 'zh_hk']
const TOP_ALIAS = { nb: 'no', nn: 'no', fil: 'tl' }
function deviceTopLang() {
  for (const raw of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const tag = String(raw || '').toLowerCase()
    if (/^zh-(hk|mo|hant)/.test(tag)) return 'zh_hk'
    const base = tag.split('-')[0]
    const code = TOP_ALIAS[base] ?? base
    if (TOP_LANGS.includes(code)) return code
  }
  return 'en'
}
const topLangCode = () => (TOP_LANGS.includes(store.prefs.topLang) ? store.prefs.topLang : deviceTopLang())
/** Langue des lives dans les catégories ; null = toutes. */
const catLangCode = () => (TOP_LANGS.includes(store.prefs.catLang) ? store.prefs.catLang : null)

/** Choix de la langue d'une catégorie : toutes, celle de l'appareil, puis les autres. */
function catLangOptions(current) {
  const device = deviceTopLang()
  const others = TOP_LANGS.filter((c) => c !== device).map((c) => [c, topLangName(c)])
    .sort((a, b) => a[1].localeCompare(b[1], lang()))
  return `<option value="">${esc(t('cat_lang_all'))}</option>`
    + [[device, topLangName(device)], ...others]
      .map(([c, n]) => `<option value="${c}" ${current === c ? 'selected' : ''}>${esc(n)}</option>`).join('')
}
function topLangName(code) {
  try {
    const n = new Intl.DisplayNames([lang()], { type: 'language' }).of(code === 'zh_hk' ? 'zh-HK' : code)
    return n ? n.charAt(0).toLocaleUpperCase(lang()) + n.slice(1) : code.toUpperCase()
  } catch { return code.toUpperCase() }
}
/** Choix de la langue du top : celle de l'appareil (Auto), puis les autres. */
function topLangOptions(current) {
  return `<option value="auto" ${current ? '' : 'selected'}>${esc(t('lang_auto'))} · ${esc(topLangName(deviceTopLang()))}</option>`
    + TOP_LANGS.map((c) => [c, topLangName(c)]).sort((a, b) => a[1].localeCompare(b[1], lang()))
      .map(([c, n]) => `<option value="${c}" ${current === c ? 'selected' : ''}>${esc(n)}</option>`).join('')
}
function renderTopLocal() {
  const b = $('#top-local')
  if (b) b.textContent = topLangName(topLangCode())
  // Menu du top (demande de 4) : le même choix que Réglages → Top des lives.
  const s = $('#top-lang')
  if (s) {
    s.innerHTML = topLangOptions(store.prefs.topLang)
    s.setAttribute('aria-label', t('top_lang'))
  }
}

// ── Annonce du développeur ─────────────────────────────────────────────
// Même annonce que dans l'app (publiée depuis /stats), en haut de l'accueil.
// Relue à l'ouverture et au retour sur l'onglet (au plus toutes les 5 min) ;
// une annonce fermée ne revient pas (une nouvelle, si).
const ANN_DISMISSED = 'tu_ann_dismissed'
// Réactions : une par appareil, la même toucher deux fois la retire.
const ANN_REACTIONS = ['👍', '❤️', '🔥', '😂', '👎']
// Boutons vers le formulaire de signalement (Worker, cleanAnnounceAction) :
// « feedback » montre les deux.
const ANN_FB_KINDS = { bug: ['bug'], idea: ['idea'], feedback: ['bug', 'idea'] }
const ANN_REACTED = 'tu_ann_reacted'
function annReactions() { try { return JSON.parse(localStorage.getItem(ANN_REACTED) || '{}') } catch { return {} } }
function annReaction(id) { return annReactions()[id] ?? null }
let annReactQueue = Promise.resolve()
let annReactSeq = 0
async function reactToAnnouncement(a, emoji) {
  const all = annReactions()
  const prev = all[a.id] ?? null
  const next = prev === emoji ? null : emoji
  // Affichage immédiat ; on revient en arrière si le serveur refuse.
  const save = (v) => {
    const m = annReactions()
    if (v) m[a.id] = v; else delete m[a.id]
    // Seules les 10 dernières annonces sont gardées.
    try { localStorage.setItem(ANN_REACTED, JSON.stringify(Object.fromEntries(Object.entries(m).slice(-10)))) } catch {}
    renderAnnouncement()
  }
  save(next)
  const seq = ++annReactSeq
  const send = async () => {
    try {
      const res = await fetch(`${api.API_URL}/api/announcement/react`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ announcementId: a.id, id: usage.installId(), emoji: next }),
      })
      if (!res.ok) throw new Error(String(res.status))
    } catch {
      // Une autre touche a suivi : c'est elle qui compte.
      if (seq !== annReactSeq) return
      save(prev)
      toast(t('react_failed'))
    }
  }
  annReactQueue = annReactQueue.then(send, send)
  return annReactQueue
}
// ── Annonce et sondage : un seul appel, au plus toutes les 30 min ─────────
// GET /api/notices (Worker, handleNotices) rend les deux d'un coup. Requête
// simple, sans en-tête particulier : pas de préflight OPTIONS. Avant, chaque
// ouverture de page et chaque retour sur l'onglet faisaient deux appels
// (dont un POST JSON précédé de son préflight) : plus d'un tiers des
// requêtes du jour du Worker en décembre 2026. La dernière réponse est
// gardée ici : une page rechargée ou rouverte dans les 30 min la montre sans
// rien demander. Un vote ou la fin d'un sondage relisent aussitôt (force).
// Worker d'avant cette route (404) : les deux anciens appels.
const NOTICES_KEY = 'tu_notices'
const NOTICES_EVERY = 30 * 60_000
let annFetchedAt = 0
let annCurrent = null
let noticesRun = null
/** Dernière réponse gardée (du même Worker), ou null. */
function storedNotices() {
  try {
    const v = JSON.parse(localStorage.getItem(NOTICES_KEY) || 'null')
    return v && typeof v === 'object' && Number(v.at) > 0 && v.api === api.API_URL ? v : null
  } catch { return null }
}
function saveNotices(at) {
  try { localStorage.setItem(NOTICES_KEY, JSON.stringify({ at, api: api.API_URL, announcement: annCurrent, poll: pollData })) } catch {}
}
/** Annonce et sondage relus si la dernière lecture (ici ou dans un autre
 *  onglet) date de plus de 30 min, ou tout de suite avec `force`. */
function loadNotices(force = false) {
  if (!noticesRun) noticesRun = fetchNotices(force).finally(() => { noticesRun = null })
  return noticesRun
}
async function fetchNotices(force) {
  const kept = storedNotices()
  if (kept && (annFetchedAt < kept.at || pollFetchedAt < kept.at)) {
    // Lu par un autre onglet, ou avant le rechargement de la page.
    annCurrent = kept.announcement ?? null
    pollData = kept.poll && typeof kept.poll === 'object' ? kept.poll : null
    annFetchedAt = pollFetchedAt = kept.at
  }
  const last = Math.min(annFetchedAt, pollFetchedAt)
  const age = Date.now() - last
  // Réserve du quota du Worker (api.js) : ce qui est déjà là reste, sans relecture.
  // Une date dans le futur (horloge reculée) ne bloque pas la relecture.
  if ((!force && age >= 0 && age < NOTICES_EVERY) || api.quotaPaused()) {
    renderAnnouncement()
    renderPoll()
    return
  }
  try {
    // `p=web` : une annonce réservée au site ou à l'app (Worker, announcementFor).
    const res = await fetch(`${api.API_URL}/api/notices?p=web&device=${encodeURIComponent(usage.installId())}`, { cache: 'no-store' })
    api.noteQuotaHint(res)
    if (res.status === 404) {
      await Promise.all([loadAnnouncement(true), loadPoll(true, { old: true })])
      if (annFetchedAt && pollFetchedAt) saveNotices(Math.min(annFetchedAt, pollFetchedAt))
      return
    }
    if (!res.ok) return
    const data = await res.json()
    annCurrent = data.announcement ?? null
    pollData = data.poll && typeof data.poll === 'object' ? data.poll : null
    annFetchedAt = pollFetchedAt = Date.now()
    saveNotices(annFetchedAt)
  } catch { return }
  renderAnnouncement()
  renderPoll()
}
/** Ancien appel de l'annonce seule (Worker sans /api/notices). */
async function loadAnnouncement(force = false) {
  if (!force && Date.now() - annFetchedAt < NOTICES_EVERY) return renderAnnouncement()
  if (api.quotaPaused()) return renderAnnouncement()
  try {
    const res = await fetch(`${api.API_URL}/api/announcement?p=web`, { cache: 'no-store' })
    api.noteQuotaHint(res)
    if (!res.ok) return
    annCurrent = (await res.json()).announcement ?? null
    annFetchedAt = Date.now()
  } catch { return }
  renderAnnouncement()
}
function renderAnnouncement() {
  const box = $('#announcement')
  if (!box) return
  let dismissed = []
  try { dismissed = JSON.parse(localStorage.getItem(ANN_DISMISSED) || '[]') } catch {}
  const a = annCurrent
  if (!a || !(a.until > Date.now()) || dismissed.includes(a.id)) { box.hidden = true; box.innerHTML = ''; return }
  const link = /^https:\/\//i.test(a.link || '') ? a.link : null
  const kinds = ANN_FB_KINDS[a.action] || []
  // Le premier bouton en avant, les autres (et le lien) à côté.
  const fbButtons = kinds.map((k, n) => `<button class="btn ${n ? 'ghost' : 'primary'} sm" type="button" data-ann-fb="${k}">${icon(k === 'idea' ? 'lightbulb' : 'bug', 14)}<span>${esc(t(`announcement_${k}`))}</span></button>`).join('')
  const linkButton = link ? `<a class="btn ${kinds.length ? 'ghost' : 'primary'} sm" href="${esc(link)}" target="_blank" rel="noopener">${esc(t('announcement_open'))} ${icon('external', 14)}</a>` : ''
  box.innerHTML = `<div class="announce" role="status">
    <span class="announce-ic">${icon('megaphone', 18)}</span>
    <div class="announce-body">
      ${a.title ? `<h3>${esc(a.title)}</h3>` : ''}
      ${a.message ? `<p>${esc(a.message)}</p>` : ''}
      ${fbButtons || linkButton ? `<div class="announce-actions">${fbButtons}${linkButton}</div>` : ''}
      <div class="announce-reacts" role="group" aria-label="${esc(t('react'))}">${ANN_REACTIONS.map((e) => `<button type="button" data-react="${e}" class="${annReaction(a.id) === e ? 'on' : ''}" aria-pressed="${annReaction(a.id) === e}">${e}</button>`).join('')}</div>
    </div>
    <button class="icon-btn" type="button" data-ann-close title="${esc(t('close'))}">${icon('x', 18)}</button>
  </div>`
  box.hidden = false
  box.querySelector('.announce-reacts').onclick = (e) => {
    const b = e.target.closest('[data-react]')
    if (b) reactToAnnouncement(a, b.dataset.react)
  }
  const actions = box.querySelector('.announce-actions')
  if (actions) actions.onclick = (e) => {
    const b = e.target.closest('[data-ann-fb]')
    if (b) openFeedback(b.dataset.annFb)
  }
  box.querySelector('[data-ann-close]').onclick = () => {
    try { localStorage.setItem(ANN_DISMISSED, JSON.stringify([...dismissed, a.id].slice(-20))) } catch {}
    box.hidden = true
  }
}

// ── Sondage du développeur ─────────────────────────────────────────────
// Lancé dans /stats ou avec /poll sur Discord, sous l'annonce. Vote anonyme
// par appareil (même identifiant que les réactions), modifiable jusqu'à la
// fin ; résultats montrés après avoir voté, et à tous une fois fini.
const POLL_DISMISSED = 'tu_poll_dismissed'
let pollFetchedAt = 0
let pollData = null       // { poll, mine, results } (Worker)
let pollPicks = null      // plusieurs choix : cochés, pas encore envoyés
let pollEditing = false   // « Changer mon vote » : choix rouverts
let pollSending = false
let pollEndTimer = 0
/** Sondage relu : avec l'annonce (loadNotices), sauf `old` (Worker sans
 *  /api/notices), l'ancien appel seul. */
async function loadPoll(force = false, { old = false } = {}) {
  if (!old) return loadNotices(force)
  if (!force && Date.now() - pollFetchedAt < NOTICES_EVERY) return renderPoll()
  // Réserve du quota du Worker (api.js) : le sondage déjà là reste, sans relecture.
  if (api.quotaPaused()) return renderPoll()
  try {
    const res = await fetch(`${api.API_URL}/api/poll`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
      body: JSON.stringify({ device: usage.installId() }),
    })
    api.noteQuotaHint(res)
    if (!res.ok) return
    pollData = await res.json()
    pollFetchedAt = Date.now()
  } catch { return }
  renderPoll()
}
async function votePoll(choices) {
  const p = pollData?.poll
  if (!p || pollSending) return
  pollSending = true
  renderPoll()
  try {
    const res = await fetch(`${api.API_URL}/api/poll/vote`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ device: usage.installId(), pollId: p.id, choices }),
    })
    if (res.status === 410) {
      // Fini entre-temps : résultats finaux relus.
      toast(t('poll_closed'))
      pollSending = false
      return loadPoll(true)
    }
    const data = res.ok ? await res.json().catch(() => null) : null
    if (!data?.poll) throw new Error(String(res.status))
    pollData = { poll: data.poll, mine: data.mine, results: data.results }
    // Gardé avec l'annonce : une page rouverte montre ce vote (date de
    // lecture inchangée, l'annonce n'a pas été relue).
    if (storedNotices()) saveNotices(Math.min(annFetchedAt, pollFetchedAt))
    pollPicks = null
    pollEditing = false
  } catch { toast(t('poll_failed')) }
  pollSending = false
  renderPoll()
}
/** Temps restant (« 25 min », « 3 h », « 2 j »), dans la langue du site. */
function pollTimeLeft(until) {
  const m = Math.max(1, Math.round((until - Date.now()) / 60_000))
  const [v, unit] = m < 60 ? [m, 'minute'] : m < 48 * 60 ? [Math.round(m / 60), 'hour'] : [Math.round(m / 1440), 'day']
  try { return new Intl.NumberFormat(lang(), { style: 'unit', unit, unitDisplay: 'short' }).format(v) } catch { return `${v} ${unit}` }
}
function renderPoll() {
  const box = $('#poll')
  if (!box) return
  clearTimeout(pollEndTimer)
  let dismissed = []
  try { dismissed = JSON.parse(localStorage.getItem(POLL_DISMISSED) || '[]') } catch {}
  const p = pollData?.poll
  if (!p || dismissed.includes(p.id)) { box.hidden = true; box.innerHTML = ''; return }
  const ended = p.ended || !(p.until > Date.now())
  const mine = Array.isArray(pollData.mine) ? pollData.mine : []
  const results = pollData.results
  // Fini depuis la dernière lecture, page restée ouverte : relu une fois pour
  // les résultats (sans vote d'ici, le Worker ne les avait pas envoyés, et
  // les choix restaient là, « encore 1 min »). Lu avant l'échéance et pas
  // encore fini pour le Worker : une horloge décalée ne relit pas en boucle.
  // Sinon redessiné à l'échéance, attente bornée à un jour (au-delà de
  // 24,8 jours, setTimeout part aussitôt).
  // Pendant la réserve du quota, pas de relecture : loadPoll rappelait aussitôt
  // renderPoll, qui le rappelait… jusqu'au dépassement de pile (page figée).
  if (ended && !p.ended && pollFetchedAt < p.until) { if (!api.quotaPaused()) loadPoll(true) }
  else if (!ended) pollEndTimer = setTimeout(renderPoll, Math.min(p.until - Date.now() + 1000, 86_400_000))
  let body
  if (results && (ended || (mine.length && !pollEditing))) {
    const voters = results.voters || 0
    body = `<ul class="poll-results">${p.options.map((o, i) => {
      const pct = voters ? Math.round(((results.counts[i] || 0) / voters) * 100) : 0
      return `<li class="${mine.includes(i) ? 'mine' : ''}"><div class="poll-bar" style="--pct:${pct}%"></div><span class="poll-opt">${mine.includes(i) ? icon('check', 14) : ''}${esc(o)}</span><span class="poll-pct">${pct}%</span></li>`
    }).join('')}</ul>
    <p class="poll-meta">${esc(t(voters === 1 ? 'poll_voter' : 'poll_voters', { n: voters }))} · ${esc(ended ? t('poll_ended') : t('poll_until', { time: pollTimeLeft(p.until) }))}${ended ? '' : ` · <button type="button" class="link-btn" data-poll-change>${esc(t('poll_change'))}</button>`}</p>`
  } else {
    const picks = pollPicks ?? mine
    body = `<div class="poll-options${p.options.length > 6 ? ' many' : ''}">${p.options.map((o, i) => `<button type="button" data-poll-opt="${i}" class="${picks.includes(i) ? 'on' : ''}" aria-pressed="${picks.includes(i)}"${pollSending ? ' disabled' : ''}>${p.multi ? `<span class="poll-box">${picks.includes(i) ? icon('check', 12) : ''}</span>` : ''}${esc(o)}</button>`).join('')}</div>
    <p class="poll-meta">${esc(t(p.multi ? 'poll_multi_hint' : 'poll_single_hint'))} · ${esc(ended ? t('poll_ended') : t('poll_until', { time: pollTimeLeft(p.until) }))}</p>
    ${p.multi ? `<button type="button" class="btn primary sm" data-poll-send${picks.length && !pollSending ? '' : ' disabled'}>${esc(t('poll_vote'))}</button>` : ''}`
  }
  box.innerHTML = `<div class="announce poll" role="group" aria-label="${esc(t('poll_title'))}">
    <span class="announce-ic">${icon('poll', 18)}</span>
    <div class="announce-body">
      <h3>${esc(p.question)}</h3>
      ${body}
    </div>
    <button class="icon-btn" type="button" data-poll-close title="${esc(t('close'))}">${icon('x', 18)}</button>
  </div>`
  box.hidden = false
  box.querySelectorAll('[data-poll-opt]').forEach((b) => {
    b.onclick = () => {
      const i = Number(b.dataset.pollOpt)
      if (!p.multi) return votePoll([i])
      const cur = pollPicks ?? mine
      pollPicks = cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]
      renderPoll()
    }
  })
  const send = box.querySelector('[data-poll-send]')
  if (send) send.onclick = () => votePoll(pollPicks ?? mine)
  const change = box.querySelector('[data-poll-change]')
  if (change) change.onclick = () => { pollEditing = true; pollPicks = null; renderPoll() }
  box.querySelector('[data-poll-close]').onclick = () => {
    try { localStorage.setItem(POLL_DISMISSED, JSON.stringify([...dismissed, p.id].slice(-20))) } catch {}
    box.hidden = true
  }
}

/** Combien de gens utilisent le site et l'app : aujourd'hui, 7 et 30 jours. */
async function renderUsageStats() {
  const box = $('#usage-stats')
  if (!box) return
  let s = null
  try { s = await usage.fetchStats() } catch {}
  if (!$('#usage-stats')) return
  if (!s) { box.innerHTML = `<p class="muted small">${esc(t('usage_unavailable'))}</p>`; return }
  const web = s.platforms?.web ?? { today: 0, week: 0, month: 0 }
  const ios = s.platforms?.ios ?? { today: s.today, week: s.week, month: s.month }
  const row = (label, k) => `
    <div class="usage-cell">
      <span class="usage-label">${esc(label)}</span>
      <strong>${esc(formatViewers(s[k] ?? 0))}</strong>
      <span class="usage-split">${icon('globe', 12)} ${esc(formatViewers(web[k] ?? 0))} · iOS ${esc(formatViewers(ios[k] ?? 0))}</span>
    </div>`
  box.innerHTML = `
    <div class="usage-grid">${row(t('usage_today'), 'today')}${row(t('usage_week'), 'week')}${row(t('usage_month'), 'month')}</div>
    <p class="muted small">${esc(t('usage_note'))}</p>`
}

function renderSettingsAccount() {
  const box = $('#settings-account')
  if (!box) return
  box.hidden = noAccountMode()
  box.innerHTML = session.login ? `
    <h3>${esc(t('account'))}</h3>
    <div class="account-row">
      ${session.avatar ? `<img class="avatar" src="${esc(session.avatar)}" alt="">` : `<span class="avatar placeholder">${esc(session.login[0].toUpperCase())}</span>`}
      <div class="account-id"><strong>${esc(session.login)}</strong>
        <small class="muted">${esc(session.canChat ? t('connected_as', { u: session.login }) : t('chat_rescope'))}</small></div>
      ${session.canChat ? '' : `<button class="btn sm primary" type="button" data-action="login-again">${esc(t('login'))}</button>`}
      <button class="btn sm danger" type="button" data-action="logout">${icon('logout', 16)}<span>${esc(t('logout'))}</span></button>
    </div>
    <button class="sheet-row switch-account" type="button" data-action="switch-account">${icon('users', 18)}<span class="setting-text"><span>${esc(t('switch_account'))}</span><small>${esc(t('switch_account_sub'))}</small></span></button>
    <label class="setting">
      <span class="setting-text"><span>${esc(t('sync_settings'))}</span><small>${esc(t('sync_settings_sub'))}</small></span>
      <input type="checkbox" class="switch" id="set-prefsync" ${store.prefs.syncSettings !== false ? 'checked' : ''}>
    </label>` : `
    <h3>${esc(t('account'))}</h3>
    <div class="account-row">
      <span class="avatar placeholder">${icon('user', 18)}</span>
      <div class="account-id"><strong>${esc(t('not_connected'))}</strong><small class="muted">${esc(t('login_prompt'))}</small></div>
    </div>
    <button class="btn primary full" type="button" data-action="login">${icon('twitch', 18)}<span>${esc(t('login'))}</span></button>`
}
actions['login-again'] = () => login()
// Le compte actuel reste en place tant que le nouveau n'est pas connecté.
actions['switch-account'] = () => login({ chooseAccount: true })

/** Après un changement de langue : ce qui a été rendu en JS est refait. */
function refreshTexts() {
  renderTopLocal()
  applyLayout()
  renderAnnouncement()
  renderRecapReady()
  renderContinue()
  renderRecentChannels()
  state.loaded.followed = 0
  state.loaded.top = 0
  if (state.tab === 'discover') { loadFollowed(); loadTop(state.topLang) } else if (railShown()) loadFollowed()
  if (state.channel) renderChannel($('#vod-filter')?.value?.trim().toLowerCase() ?? '')
  chat.applyPrefs()
  requestAnimationFrame(fitTopbar)
}
