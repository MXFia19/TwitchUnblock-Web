// ════════════════════════════════════════════════════════════════════════════
//  Journal détaillé du site — réglage « Journal détaillé » (prefs.detailedLog,
//  coupé par défaut, comme les apps). Bien plus de lignes que le journal des
//  erreurs (errlog.js) : étapes du lecteur, événements de hls.js et de la
//  vidéo, requêtes de la page (fetch), décisions de source, débit du chat,
//  page figée… pour comprendre un bug. Rangées à part (3 000 au plus, gardées
//  dans ce navigateur) : elles ne poussent jamais les erreurs hors de leur
//  journal. Tant qu'il est actif, un signalement ou une réponse emporte les
//  400 dernières lignes, erreurs comprises (journalForReport), jetons et
//  signatures retirés (le Worker refait ce tri). Écrites pour le développeur,
//  en français, jamais traduites.
//
//  « Page bloquée » (startWatch) vaut réglage coupé aussi : le code du site a
//  gelé l'onglet 3 s ou plus, onglet visible ; la ligne va au journal des
//  erreurs avec la dernière étape notée avant le gel (step / trace), comme
//  « Fil principal bloqué » des apps. De même pour « Page arrêtée à
//  l'écran » (watchAlive), notée au lancement suivant.
// ════════════════════════════════════════════════════════════════════════════
import { errorEntries, logError } from './errlog.js'

const KEY = 'tu_journal'
const MAX = 3000
let on = false
let lines = null          // lu au premier besoin
let saveTimer = 0
let lastStep = null       // { what, at } : dernière étape notée

function load() {
  if (lines) return lines
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]')
    lines = Array.isArray(list) ? list.filter((e) => e && typeof e.at === 'number').slice(-MAX) : []
  } catch { lines = [] }
  return lines
}

function scheduleSave() {
  if (!saveTimer) saveTimer = setTimeout(flush, 5000)
}

/** Écrit les lignes dans ce navigateur (toutes les 5 s au plus, et en
 *  quittant la page). */
function flush() {
  clearTimeout(saveTimer)
  saveTimer = 0
  if (!lines) return
  try {
    if (lines.length) localStorage.setItem(KEY, JSON.stringify(lines))
    else localStorage.removeItem(KEY)
  } catch { /* stockage plein ou bloqué : la mémoire reste */ }
}
globalThis.addEventListener?.('pagehide', flush)

export const isDetailed = () => on

/** Réglage changé (ou relu au démarrage). */
export function setDetailed(value, { announce = false } = {}) {
  const was = on
  on = Boolean(value)
  if (on && (announce || !was)) trace('page', 'Journal détaillé actif', deviceSummary())
}

/** Ligne du journal détaillé (rien réglage coupé). `where` : d'où elle
 *  vient (« lecteur », « réseau »…). */
export function trace(where, msg, detail) {
  if (!on) return
  const list = load()
  const at = Date.now()
  const entry = { at, w: String(where).slice(0, 40), m: String(msg ?? '').slice(0, 300) }
  if (detail != null && detail !== '') entry.d = String(detail).slice(0, 300)
  list.push(entry)
  if (list.length > MAX) list.splice(0, list.length - MAX)
  // Lignes de la page elle-même (tâche longue, onglet) : pas une étape.
  if (entry.w !== 'page') lastStep = { what: `${entry.w} · ${entry.m}`.slice(0, 160), at }
  scheduleSave()
}

/** Étape qui peut figer la page (changement de source ou de qualité,
 *  lecteur recréé…) : retenue pour « Page bloquée » même réglage coupé,
 *  notée au journal détaillé s'il est actif. */
export function step(where, msg, detail) {
  lastStep = { what: `${where} · ${msg}`.slice(0, 160), at: Date.now() }
  if (on) trace(where, msg, detail)
}

export const traceCount = () => (lines || load()).length

export function clearTrace() {
  lines = []
  flush()
}

const pad = (n, w = 2) => String(n).padStart(w, '0')

/** Une ligne : « ◎ 14:03:12.345 · lecteur · … — détail ». ⚠ : une erreur
 *  du journal des erreurs, mêlée aux lignes détaillées. */
function format(e) {
  const d = new Date(e.at)
  const when = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`
  return `${e.err ? '⚠' : '◎'} ${when} · ${e.w} · ${e.m}${e.d ? ` — ${e.d}` : ''}${e.n > 1 ? ` ×${e.n}` : ''}`
}

/** Lignes détaillées et erreurs mêlées, dans l'ordre (plus anciennes
 *  d'abord), `limit` dernières. */
export function journalLines(limit = MAX) {
  const all = [...errorEntries().map((e) => ({ ...e, err: true })), ...load()].sort((a, b) => a.at - b.at)
  return all.slice(-limit).map((e) => scrub(format(e)))
}

/** Journal joint à un signalement ou à une réponse : les 400 dernières
 *  lignes, réglage actif ; vide sinon. */
export function journalForReport(limit = 400) {
  return on ? journalLines(limit) : []
}

const SECRET_PARAM = /([?&;](?:token|sig|signature|auth|access_token|oauth_token|refresh_token|client_secret|password|pwd|apikey|api_key)=)[^&\s"']+/gi
const AUTH_HEADER = /\b(OAuth|Bearer)\s+[A-Za-z0-9._~+/-]{8,}=*/gi

/** Jetons, signatures et en-têtes d'autorisation retirés d'une ligne. */
export function scrub(line) {
  return String(line).replace(SECRET_PARAM, '$1…').replace(AUTH_HEADER, '$1 …')
}

/** Navigateur, écran, processeur, mémoire et réseau : tête du journal. */
function deviceSummary() {
  const n = navigator
  const c = n.connection
  return [
    n.userAgent.slice(0, 160),
    `écran ${screen.width}×${screen.height} @${devicePixelRatio || 1}`,
    n.hardwareConcurrency ? `${n.hardwareConcurrency} cœurs` : null,
    n.deviceMemory ? `${n.deviceMemory} Go` : null,
    c ? `réseau ${c.effectiveType || '?'}${c.downlink ? ` ${c.downlink} Mb/s` : ''}${c.saveData ? ' économie de données' : ''}` : null,
  ].filter(Boolean).join(' · ')
}

/** Adresse d'une requête pour le journal : hôte et chemin, sans les
 *  paramètres (jetons, signatures) ; morceaux de plus de 40 caractères
 *  masqués (signature d'une playlist de Twitch) ; opération GQL. Les
 *  chaînes Kick suivies restent sur l'appareil : leur nom est masqué. */
export function describeRequest(url, body) {
  let u
  try { u = new URL(String(url), location.href) } catch { return '?' }
  const pathname = u.host === 'kick.com' ? u.pathname.replace(/(\/channels\/)[^/]+/, '$1…') : u.pathname
  const path = pathname.split('/').map((p) => (p.length > 40 ? '…' : p)).join('/')
  let out = `${u.host}${path}`.slice(0, 120)
  if (u.host === 'gql.twitch.tv' && typeof body === 'string' && body.length < 32768) {
    const op = /"operationName"\s*:\s*"([A-Za-z0-9_]{1,60})"/.exec(body)
    if (op) out += ` (${op[1]})`
  }
  return out
}

/** Requêtes de la page (fetch) au journal détaillé : méthode, adresse
 *  (describeRequest), code, durée. Réglage coupé : fetch tel quel. Les
 *  playlists et segments de hls.js passent par ses propres événements
 *  (player.js), pas par ici. */
export function installFetchTrace() {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function' || window.__tuFetchTrace) return
  window.__tuFetchTrace = true
  const original = window.fetch
  window.fetch = function tracedFetch(input, init) {
    if (!on) return original.call(window, input, init)
    const started = performance.now()
    let method = 'GET'
    let url = ''
    try {
      url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url || ''
      method = String(init?.method || (input && typeof input === 'object' && input.method) || 'GET').toUpperCase()
    } catch { /* adresse illisible : notée « ? » */ }
    const target = describeRequest(url, init?.body)
    const ms = () => `${Math.round(performance.now() - started)} ms`
    return original.call(window, input, init).then((r) => {
      trace('réseau', `${method} ${target} → ${r.status}`, ms())
      return r
    }, (err) => {
      trace('réseau', `${method} ${target} ${err?.name === 'AbortError' ? 'annulée' : 'en échec'}`, `${ms()} · ${err?.name || 'erreur'}`)
      throw err
    })
  }
}

/** Page figée : une minuterie toutes les demi-secondes, onglet visible
 *  seulement (un onglet caché est ralenti par le navigateur, sans être
 *  bloqué). 3 s ou plus sans elle : « Page bloquée » au journal des erreurs,
 *  avec la dernière étape notée. Tâches longues (Chrome) de 200 ms ou plus :
 *  au journal détaillé. */
export function startWatch() {
  if (typeof document === 'undefined' || startWatch.started) return
  startWatch.started = true
  let last = performance.now()
  let visibleSince = document.visibilityState === 'visible' ? last : 0
  document.addEventListener('visibilitychange', () => {
    visibleSince = document.visibilityState === 'visible' ? performance.now() : 0
    if (on) trace('page', document.visibilityState === 'visible' ? 'Onglet visible' : 'Onglet caché')
  })
  setInterval(() => {
    const now = performance.now()
    const gap = now - last
    last = now
    if (!visibleSince || visibleSince > now - gap || gap < 3500) return
    const blockedAt = Date.now() - gap
    const before = lastStep ? `${lastStep.what} (${Math.max(0, (blockedAt - lastStep.at) / 1000).toFixed(1)} s avant)` : null
    logError('page', `Page bloquée ${(gap / 1000).toFixed(1)} s${before ? ` · dernière étape : ${before}` : ''}`)
  }, 500)
  watchAlive()
  try {
    if (PerformanceObserver.supportedEntryTypes?.includes('longtask')) {
      new PerformanceObserver((list) => {
        if (!on) return
        for (const e of list.getEntries()) {
          if (e.duration >= 200) trace('page', 'Tâche longue', `${Math.round(e.duration)} ms${lastStep ? ` · dernière étape : ${lastStep.what}` : ''}`)
        }
      }).observe({ type: 'longtask', buffered: false })
    }
  } catch { /* navigateur sans PerformanceObserver : la minuterie reste */ }
}

// ── Page arrêtée à l'écran ──────────────────────────────────────────────
// « L'écran devient noir et se fige ; seul remède, fermer et relancer »
// (fb_mx63975u, site ajouté à l'écran d'accueil d'un iPhone) : la page a
// planté ou s'est figée pour de bon, et plus rien ne tournait pour le noter
// (« Page bloquée » attend la fin du gel). Page visible et active, un
// battement toutes les 5 s dans ce navigateur (ALIVE_KEY) : l'heure, ce qui
// se lit (setWatchContext) et la dernière étape. Page cachée, inactive
// (sélecteur d'apps, autre fenêtre) ou quittée normalement : il le dit. Au
// lancement suivant, un battement resté « active » veut dire que la page
// s'est arrêtée à l'écran : une ligne au journal des erreurs. Une app tuée
// en arrière-plan (passée par « cachée ») n'est pas notée. Un battement de
// moins de 10 s peut venir d'une autre page du site encore ouverte (autre
// onglet, autre fenêtre) : revu 6 s plus tard, avant le premier de celle-ci.
const ALIVE_KEY = 'tu_alive'
const ALIVE_MS = 5000
const DAY_MS = 86_400_000
let watchContext = null

/** Ce qui se lit, pour le battement (main.js) : fonction qui rend un texte
 *  court, ou null quand rien ne se lit. */
export function setWatchContext(fn) {
  watchContext = typeof fn === 'function' ? fn : null
}

function readAlive() {
  try {
    const rec = JSON.parse(localStorage.getItem(ALIVE_KEY) || 'null')
    return rec && typeof rec.t === 'number' ? rec : null
  } catch { return null }
}

/** Arrêtée à l'écran : dernier battement « active », sans sortie normale,
 *  de moins de 7 jours. */
export function stoppedOnScreen(rec, now = Date.now()) {
  return Boolean(rec && rec.a === 1 && !rec.c && now - rec.t >= 0 && now - rec.t < 7 * DAY_MS)
}

const clock = (ms) => {
  const d = new Date(ms)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
const span = (ms) => {
  const m = Math.max(0, Math.round(ms / 60_000))
  return m >= 60 ? `${Math.floor(m / 60)} h ${pad(m % 60)}` : `${m} min`
}

/** Ligne « Page arrêtée à l'écran » du journal des erreurs, notée au
 *  lancement `now` : 300 caractères au plus (logError), ce qui se lisait
 *  dans la place qui reste. */
export function stopLine(rec, now = Date.now()) {
  const ago = Math.max(0, now - rec.t)
  const head = [
    'Page arrêtée à l’écran (plantée ou figée)',
    rec.sa ? 'app de l’écran d’accueil' : null,
    `dernier signe ${ago < 60_000 ? `${Math.round(ago / 1000)} s` : span(ago)} avant la relance`,
    rec.s ? `ouverte depuis ${span(rec.t - rec.s)}` : null,
    rec.r && rec.t - rec.r < 60_000 ? `revenue au premier plan ${Math.round((rec.t - rec.r) / 1000)} s avant` : null,
    rec.st ? `dernière étape : ${String(rec.st).slice(0, 60)}${rec.sat ? ` (${Math.max(0, Math.round((rec.t - rec.sat) / 1000))} s avant)` : ''}` : null,
  ].filter(Boolean).join(' · ')
  const room = 300 - head.length - 3
  if (!rec.x || room < 20) return head
  const x = String(rec.x)
  return `${head} · ${x.length > room ? `${x.slice(0, room - 1).replace(/[\s·]+$/, '')}…` : x}`
}

function watchAlive() {
  try { if (!globalThis.localStorage) return } catch { return }
  const id = Math.random().toString(36).slice(2, 10)
  const started = Date.now()
  const standalone = Boolean(globalThis.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone)
  let hidden = document.visibilityState !== 'visible'
  let blurred = false
  let resumedAt = 0
  let holding = false
  const beat = (clean = false) => {
    if (holding) return
    const now = Date.now()
    const rec = { id, t: now, s: started }
    if (clean) rec.c = 1
    else if (!hidden && !blurred) {
      rec.a = 1
      if (standalone) rec.sa = 1
      if (resumedAt) rec.r = resumedAt
      let x = null
      try { x = watchContext?.() } catch { /* contexte illisible : sans lui */ }
      if (x) rec.x = String(x).slice(0, 200)
      if (lastStep) { rec.st = lastStep.what; rec.sat = lastStep.at }
    }
    try { localStorage.setItem(ALIVE_KEY, JSON.stringify(rec)) } catch { /* stockage plein ou bloqué */ }
  }
  const prev = readAlive()
  if (stoppedOnScreen(prev)) {
    if (Date.now() - prev.t < 2 * ALIVE_MS) {
      holding = true
      setTimeout(() => {
        const again = readAlive()
        if (again && again.id === prev.id && again.t === prev.t) logError('page', stopLine(prev))
        holding = false
        beat()
      }, ALIVE_MS + 1000)
    } else logError('page', stopLine(prev))
  }
  beat()
  setInterval(() => { if (!hidden && !blurred) beat() }, ALIVE_MS)
  document.addEventListener('visibilitychange', () => {
    hidden = document.visibilityState !== 'visible'
    if (!hidden) resumedAt = Date.now()
    beat()
  })
  window.addEventListener('blur', (e) => { if (e.target === window) { blurred = true; beat() } })
  window.addEventListener('focus', (e) => { if (e.target === window) { blurred = false; beat() } })
  window.addEventListener('pagehide', () => beat(true))
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return
    hidden = document.visibilityState !== 'visible'
    blurred = false
    resumedAt = Date.now()
    beat()
  })
}
