// ═══════════════════════════════════════════════════════════════════════════
//  Accès réseau : le Worker (flux vidéo, sauvegarde), Helix (compte connecté)
//  et GQL (métadonnées publiques, sans connexion).
// ═══════════════════════════════════════════════════════════════════════════

import { store } from './store.js'
import { logError } from './errlog.js'
import { browserCodecs, videoFamily } from './hq.js'
import { setSourceNames } from './i18n.js'
import { cleanSources, completeOrder, orderToSave, storeSources, storedSources } from './sources.js'
import { createProxyTokens, tokenInit } from './proxytoken.js'

// Auto-hébergement : public/config.js peut remplacer l'adresse du Worker
// (« same-origin » = le site et le Worker servis ensemble, comme sous Docker)
// et l'application Twitch utilisée pour la connexion.
const CFG = window.TU_CONFIG ?? {}

// ── Worker personnel (réglages experts) ───────────────────────────────────
// Si les Workers officiels tombent, ou si le projet disparaît, chacun peut
// déployer le sien (ce dépôt : Cloudflare ou Docker) et le donner dans les
// réglages. Il passe alors en premier pour la lecture (lives, VODs,
// playlists) ; les officiels restent en secours. « Tout passer par lui » y
// envoie aussi la sauvegarde (avec le jeton Twitch), les retours, les
// annonces, les notifications et le comptage. Lu au chargement : la page se
// recharge quand il change.
/** Adresse nettoyée (« https:// » ajouté, « / » et « /api » finaux ôtés) ; null si invalide. */
export function normalizeWorker(raw) {
  let s = String(raw || '').trim()
  if (!s) return null
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`
  try {
    const u = new URL(s)
    if (!/^https?:$/.test(u.protocol) || !u.hostname || u.search) return null
    return `${u.origin}${u.pathname.replace(/\/+$/, '').replace(/\/api$/i, '')}`
  } catch { return null }
}

/** Un Worker TwitchUnblock répond à un nom de chaîne vide par une erreur
 *  JSON (400 « Nom invalide ») : c'est ce qu'on vérifie avant de s'en servir. */
export async function checkWorker(base) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 10_000)
  try {
    const res = await fetch(`${base}/api/get-live?name=`, { cache: 'no-store', signal: ctrl.signal })
    const data = await res.json()
    return (res.status === 400 || res.ok) && Boolean(data && (data.error || data.links))
  } catch { return false } finally { clearTimeout(timer) }
}

const CUSTOM = normalizeWorker(store.prefs.customWorker)
const CUSTOM_ALL = Boolean(CUSTOM && store.prefs.customWorkerAll)
export const CUSTOM_WORKER = CUSTOM

const OFFICIAL_URL = CFG.apiUrl === 'same-origin' ? location.origin : (CFG.apiUrl || 'https://test2.kurzmathis4.workers.dev')
export const API_URL = CUSTOM_ALL ? CUSTOM : OFFICIAL_URL

// ── Workers de secours ─────────────────────────────────────────────────────
// Le Worker gratuit est limité à 100 000 requêtes par jour et par compte
// Cloudflare : au-delà, il répond « error code: 1027 » (HTTP 429) jusqu'à
// minuit UTC. Un second Worker, déployé sur un autre compte (README,
// « Fallback Worker »), prend alors le relais pour tout ce qui ne dépend pas
// de la base D1 : lives, VODs, relais vidéo, commandes Moobot. Sauvegarde,
// comptage et annonces restent sur le principal : leurs données y sont.
// Une instance avec sa propre adresse (config.js) n'hérite pas des secours
// officiels : elle donne les siens dans `fallbackApiUrls`, ou aucun.
const DEFAULT_FALLBACK_URLS = ['https://test2-fallback.vxcraftmanpetit.workers.dev']
const FALLBACK_URLS = CFG.fallbackApiUrls ?? (CFG.apiUrl ? [] : DEFAULT_FALLBACK_URLS)
const originOf = (u) => { try { return new URL(u).origin } catch { return null } }
/** Le principal d'abord, puis les secours (et le Worker personnel), dans l'ordre. */
export const WORKER_BASES = [...new Set([API_URL, OFFICIAL_URL, ...FALLBACK_URLS.map(originOf).filter(Boolean), ...(CUSTOM ? [CUSTOM] : [])])]
/**
 * Ordre pour tout ce qui ne dépend pas de D1 (lives, VODs, relais vidéo,
 * Moobot) : les secours d'abord, le principal en dernier recours. Son quota
 * reste ainsi pour ce que lui seul sait faire — /stats, sauvegardes,
 * comptage, annonces, retours — qui tombaient avec lui quand la lecture
 * l'avait épuisé.
 */
// Un Worker personnel passe avant tous les autres.
const LOOKUP_BASES = CUSTOM
  ? [CUSTOM, ...WORKER_BASES.filter((b) => b !== CUSTOM)]
  : [...WORKER_BASES.slice(1), WORKER_BASES[0]]

// ── Relais vidéo (serveur à soi) ───────────────────────────────────────────
// La lecture fait presque tout le quota de requêtes du Worker : chaque
// segment de VOD, la playlist d'un direct toutes les ~2 s. Un relais sur un
// VPS (docker/relay.mjs, README « Video relay ») exécute le même proxy, sans
// quota : les liens de lecture du Worker y sont redirigés, le Worker garde
// tout le reste. Relais injoignable → le relais de Sofia, ou le Worker s'il
// l'est aussi ; le relais est écarté 2 min, et la lecture y revient dès que
// son /health répond (watchRelayBack). Un relais seulement lent ne fait rien
// changer (« Relais de Sofia », plus bas). Une instance avec sa propre
// adresse (config.js) n'hérite pas du relais officiel : elle donne le sien
// dans `relayUrl`, ou aucun.
const DEFAULT_RELAY_URL = 'https://relais.mxfia19.duckdns.org'
// Avec un Worker personnel, pas de relais officiel : la vidéo ne repasse
// pas par l'infrastructure du projet.
export const RELAY_BASE = CUSTOM ? null : originOf(CFG.relayUrl ?? (CFG.apiUrl ? '' : DEFAULT_RELAY_URL))
/** Relais d'autres pays (d'autres VPS, même relay.mjs) : sources du direct
 *  (relayLive), données par le Worker (/api/sources, sources.js), gardées sur
 *  l'appareil et relues au démarrage (refreshSources). « bg » (Moldavie) est
 *  à Chisinau depuis le 15/12/2026, à Sofia avant. */
let sourceList = storedSources().list
const relayOf = (id) => sourceList.find((s) => s.id === id)?.url ?? null
/** Source servie par un relais d'un autre pays (« bg »…) ? */
export const isRelaySource = (id) => Boolean(relayOf(id))
/** Relais vus depuis l'ouverture de la page : une lecture lancée avant un
 *  changement de liste reste reconnue. */
const seenRelays = new Set(sourceList.map((s) => s.url).filter(Boolean))
/** Secours du relais principal en panne (le premier de ces relais ; nom
 *  gardé du temps de Sofia), pour les directs comme pour les VODs (« Relais
 *  de Sofia », plus bas). Seulement derrière le relais officiel : une
 *  instance avec le sien (config.js), ou un Worker personnel, n'envoie pas
 *  sa vidéo vers Sofia. */
const backupRelay = () => (RELAY_BASE && RELAY_BASE === originOf(DEFAULT_RELAY_URL) ? sourceList.find((s) => s.url)?.url ?? null : null)
export let SOFIA_BASE = backupRelay()
/** Relais d'un autre pays (secours compris), derrière le relais officiel. */
const isSofia = (base) => Boolean(SOFIA_BASE) && seenRelays.has(base)

// ── Jeton de séance du proxy (proxytoken.js) ───────────────────────────────
// Les liens /api/proxy portent un jeton de 24 h (`&tu=`), donné avec les
// réponses JSON des Workers et des relais. Les serveurs qui partagent une
// clé forment un groupe : les officiels (Workers, secours, relais
// principal et relais des autres pays) ; une instance avec sa propre adresse
// (config.js), pour ses Workers et son relais — les relais des autres pays
// restent officiels ; un Worker personnel, seul. Le jeton d'un groupe ne
// part jamais chez un autre.
/** Groupe et base d'une adresse de nos serveurs (une base, ou une adresse
 *  /api/proxy) ; null pour toute autre. */
function proxyTokenGroup(url) {
  let u
  try { u = new URL(url) } catch { return null }
  const base = u.origin + u.pathname.replace(/\/api\/proxy$/, '').replace(/\/+$/, '')
  if (CUSTOM && base === CUSTOM) return { group: `custom ${CUSTOM}`, base }
  if (base !== u.origin) return null
  if (seenRelays.has(base)) return { group: 'official', base }
  if (base === RELAY_BASE || WORKER_BASES.includes(base)) return { group: CFG.apiUrl ? `own ${OFFICIAL_URL}` : 'official', base }
  return null
}
let tokenStorage = null
try { tokenStorage = typeof localStorage === 'undefined' ? null : localStorage } catch {}
const proxyTokens = createProxyTokens({ groupOf: proxyTokenGroup, storage: tokenStorage })
/** Jeton d'une réponse JSON de `base` ({ tu, tuExp }), gardé s'il y en a un
 *  et si `from` (res.url) est bien un serveur du même groupe. */
const noteProxyToken = (base, data, from) => proxyTokens.note(base, data, from)
/** Options de fetch d'une adresse qui peut porter le jeton : aucune
 *  redirection suivie avec lui (proxytoken.js). */
export { tokenInit }
/** Adresse prête à partir : une adresse /api/proxy de nos serveurs reçoit le
 *  jeton valable s'il lui en manque un ou si le sien a expiré ; toute autre
 *  reste telle quelle. Sans jeton connu, partie sans (un jeton est demandé
 *  en fond pour les suivantes). */
export const withProxyToken = (url) => proxyTokens.add(url)
/** Adresse /api/proxy de `base` pour `target`, avec le jeton s'il est connu. */
export const proxyLink = (base, target, isVod = false) => proxyTokens.link(base, target, isVod)
/** Jeton valable pour `base`, demandé (4 s au plus) s'il n'y en a pas ; null
 *  sans jeton. Pour ce qui peut attendre un peu, jamais pour la lecture. */
export const proxyTokenReady = (base) => proxyTokens.ready(base)
/** Jeton refusé par un serveur pour cette adresse (403, en-tête X-TU-Token). */
export const proxyTokenRefused = (url) => proxyTokens.refused(url)

// Worker mis de côté sur cet appareil, pour ne pas le retenter à chaque
// requête. La page d'erreur de Cloudflare n'a pas d'en-tête CORS : le
// navigateur ne voit qu'un échec réseau, jamais le code 1027. Un Worker qui
// échoue alors qu'un autre répond est donc écarté 30 minutes, puis retenté —
// son quota repart à minuit UTC.
const DOWN_KEY = 'tu_worker_down'
const DOWN_MS = 30 * 60_000
// Le relais, lui, n'a pas de quota : une coupure vient d'un redémarrage (la
// mise à jour du bot du VPS le relance avec lui) et dure une minute ou deux.
const RELAY_DOWN_MS = 2 * 60_000
// Copie en mémoire : la mise à l'écart tient aussi quand le navigateur refuse
// le stockage (navigation privée, cookies bloqués) — sinon chaque requête
// repassait d'abord par le Worker en panne.
const downMem = {}
function downStored() {
  try { return JSON.parse(localStorage.getItem(DOWN_KEY) || '{}') || {} } catch { return {} }
}
// Relais bloqués sur cet appareil (« Relais bloqués chez le spectateur »,
// plus bas) : écartés tant que c'est le cas, pas seulement 2 min — sinon
// chaque vidéo échouait d'abord sur les deux relais.
let blocked = false
const isDown = (base) => (blocked && Boolean(base) && (base === RELAY_BASE || isSofia(base)))
  || Math.max(downStored()[base] || 0, downMem[base] || 0) > Date.now()

// ── Réserve du quota du jour (worker.js) ───────────────────────────────────
// Passé 80 % de son quota, le Worker principal le signale (en-tête
// X-TU-Quota: reserve) sur le comptage, les annonces et les sondages : leurs
// envois automatiques attendent alors minuit UTC (Retry-After), pour laisser
// le reste du quota à la lecture et aux sauvegardes. Le refus ne servirait à
// rien : le Worker compte toute requête reçue, refusée ou non.
const QUOTA_PAUSE_KEY = 'tu_quota_pause'
let quotaPauseMem = 0
/** Lit l'avis de la réserve sur une réponse du Worker. */
export function noteQuotaHint(res) {
  if (res?.headers?.get?.('X-TU-Quota') !== 'reserve') return
  const s = Number(res.headers.get('Retry-After'))
  const until = Date.now() + Math.min(s > 0 ? s : 3600, 86400) * 1000
  quotaPauseMem = Math.max(quotaPauseMem, until)
  try { localStorage.setItem(QUOTA_PAUSE_KEY, String(quotaPauseMem)) } catch {}
}
/** Envois automatiques en pause (réserve du quota) ? */
export function quotaPaused() {
  let stored = 0
  try { stored = Number(localStorage.getItem(QUOTA_PAUSE_KEY)) || 0 } catch {}
  return Math.max(stored, quotaPauseMem) > Date.now()
}

/** Un autre Worker peut-il prendre le relais de celui-ci ? */
export const hasOtherWorker = (base) => WORKER_BASES.length > 1 && WORKER_BASES.includes(base)

/** Écarte un Worker en panne. `false` s'il n'y a aucun autre Worker vers
 *  qui se tourner : l'appelant garde alors son comportement habituel. */
export function markWorkerDown(base) {
  // Les relais des VPS (le principal, et celui de Sofia) ont toujours un
  // recours : le Worker. Une coupure y dure une minute ou deux.
  const relay = Boolean(base) && (base === RELAY_BASE || isSofia(base))
  if (!relay && !hasOtherWorker(base)) return false
  const until = Date.now() + (relay ? RELAY_DOWN_MS : DOWN_MS)
  downMem[base] = until
  const m = downStored()
  m[base] = until
  try { localStorage.setItem(DOWN_KEY, JSON.stringify(m)) } catch {}
  if (base === RELAY_BASE) watchRelayBack()
  return true
}

/** Fin de la mise à l'écart (relais revenu avant la fin de son délai). */
function clearWorkerDown(base) {
  delete downMem[base]
  const m = downStored()
  if (!(base in m)) return
  delete m[base]
  try { localStorage.setItem(DOWN_KEY, JSON.stringify(m)) } catch {}
}

// Relais coupé : ce qui lisait par lui passait par un Worker — le secours
// d'abord — jusqu'à la vidéo suivante ou au rechargement de la page, et en
// usait le quota (alerte à 75 % le 05/11, après trois mises à jour du bot
// dans la nuit). Son /health est revérifié toutes les 30 s, 30 min au plus ;
// dès qu'il répond, l'événement « tu-relay-back » fait revenir la lecture
// (main.js) et les tuiles du multi-live (multi.js).
let relayWatch = null
function watchRelayBack() {
  if (!RELAY_BASE || relayWatch) return
  let tries = 0
  const tick = async () => {
    if (++tries > 60) { relayWatch = null; return }
    if (navigator.onLine === false || !(await answers(`${RELAY_BASE}/health`))) {
      relayWatch = setTimeout(tick, 30_000)
      return
    }
    relayWatch = null
    clearWorkerDown(RELAY_BASE)
    // Relais « bloqués » qui répondent : ils ne l'étaient plus (site mis en
    // exception dans le bloqueur), ou c'était une vraie panne.
    if (blocked) { blocked = false; clearWorkerDown(SOFIA_BASE) }
    console.info('[TwitchUnblock] Relais vidéo revenu')
    window.dispatchEvent(new Event('tu-relay-back'))
  }
  relayWatch = setTimeout(tick, 30_000)
}

/** Qui relaie cette adresse : le relais vidéo ou un Worker, sinon null. */
export function proxyBaseOf(url) {
  const o = originOf(url)
  return o && (o === RELAY_BASE || WORKER_BASES.includes(o)) ? o : null
}

/** Liens de lecture d'un relais à l'autre (même route /api/proxy des deux
 *  côtés) : vers le relais vidéo s'il répond, vers le Worker sinon. Le
 *  jeton suit (même clé), ou est ajouté s'il manquait ; vers un serveur d'un
 *  autre groupe (Worker personnel ↔ officiels), celui de ce groupe. */
function moveLinks(links, from, to) {
  const out = {}
  for (const [q, link] of Object.entries(links ?? {})) {
    let moved = link
    try {
      const u = new URL(link)
      if (from(u.origin) && u.pathname === '/api/proxy') moved = proxyTokens.add(`${to}${u.pathname}${u.search}`)
    } catch {}
    out[q] = moved
  }
  return out
}
/** Premier Worker de lecture qui n'est pas écarté (un secours d'abord, pour
 *  ménager le principal). */
const firstWorker = () => LOOKUP_BASES.find((b) => !isDown(b)) ?? LOOKUP_BASES[0]
/** Relais de Sofia, s'il peut prendre la suite du relais principal (pas
 *  écarté lui-même) ; null sinon, ou sans relais officiel. */
const sofiaUp = () => (SOFIA_BASE && !isDown(SOFIA_BASE) ? SOFIA_BASE : null)

/** Liens qu'un Worker vient de donner : par le relais principal ; s'il est
 *  en panne, par celui de Sofia ; laissés au Worker si Sofia l'est aussi. */
const viaRelay = (data) => {
  if (!RELAY_BASE || !data?.links) return data
  const to = isDown(RELAY_BASE) ? sofiaUp() : RELAY_BASE
  return to ? { ...data, links: moveLinks(data.links, (o) => WORKER_BASES.includes(o), to) } : data
}

/** Où va une lecture quand le relais principal tombe : le relais de Sofia,
 *  ou un Worker (un secours d'abord) s'il est en panne lui aussi. Pour un
 *  direct, Sofia ne relaie que les playlists (les segments viennent du
 *  CDN) ; pour une VOD, tous ses segments, mais le temps de la panne
 *  seulement (« tu-relay-back », main.js). */
export const relayFallback = () => sofiaUp() ?? firstWorker()
/** Relais principal en panne en pleine lecture : les mêmes liens, par
 *  relayFallback. */
export const withoutRelay = (links) => moveLinks(links, (o) => o === RELAY_BASE, relayFallback())

/** Par où passeraient maintenant les playlists d'une lecture : le relais
 *  vidéo s'il n'est pas écarté, sinon relayFallback. Sert à l'app TV pour le
 *  direct par le compte (webos/src/websession.js), qu'elle demande
 *  elle-même. */
export const playbackBase = () => (RELAY_BASE && !isDown(RELAY_BASE) ? RELAY_BASE : relayFallback())

/** Relais principal revenu : les liens d'une lecture repassent par lui,
 *  qu'ils soient partis par un Worker ou par le relais de Sofia pendant sa
 *  panne. Sauf ceux d'un direct de la source « bg » (`keepSofia`) : Sofia y
 *  est la source elle-même, pas un secours. */
export const backToRelay = (links, { keepSofia = false } = {}) => {
  if (!RELAY_BASE) return links
  return moveLinks(links, (o) => WORKER_BASES.includes(o) || (!keepSofia && isSofia(o)), RELAY_BASE)
}

/** Worker en panne en pleine lecture d'une VOD reconstruite (rien à
 *  redemander) : les mêmes liens, par un autre Worker ; null s'il n'y en a
 *  pas. */
export function linksAvoiding(links, base) {
  const to = LOOKUP_BASES.find((b) => b !== base && !isDown(b)) ?? LOOKUP_BASES.find((b) => b !== base)
  return to ? moveLinks(links, (o) => o === base, to) : null
}

// ── Relais de Sofia : secours en cas de panne seulement ────────────────────
// Du 18 au 19/11, une VOD qui ramait sur le relais principal passait par
// celui de Sofia pendant 30 min (« Relais lent »). Mais aux heures de pointe
// le relais principal rame toujours : son VPS plafonne vers 50 Mb/s (mesuré
// le 19/11, processeur au repos). Presque toutes les VODs partaient donc par
// Sofia, environ 260 Go par jour, alors que son forfait est de 3 To par
// mois, entrées et sorties comprises : une vidéo relayée y compte deux fois.
// Sofia ne sert plus qu'à la source « bg », aux pannes du relais principal
// (viaRelay, withoutRelay : directs et VODs, le temps de la panne) et aux
// liens des VODs quand aucun Worker ne répond (vpsVodLinks). Une lenteur
// est seulement notée au journal (slowrelay.js, main.js).
// Délai « relais lent » gardé sur l'appareil avant le 19/11 : plus lu.
try { localStorage.removeItem('tu_relay_slow') } catch {}

/** Relais de Sofia en panne pendant une lecture de secours (VOD, ou direct
 *  venu là pendant une panne du relais principal) : les mêmes liens par un
 *  Worker — un secours d'abord —, comme withoutRelay. */
export const withoutSofia = (links) => (SOFIA_BASE
  ? moveLinks(links, isSofia, firstWorker())
  : links)

/** Une adresse servie par `from`, la même par `to` (requêtes d'une lecture
 *  déjà lancée, player.js). */
export const linkMoved = (url, from, to) => moveLinks({ u: url }, (o) => o === from, to).u

/** Relais d'un VPS qui sert cette adresse : le principal ou celui de Sofia ;
 *  null sinon. (proxyBaseOf ne connaît pas Sofia : les liens du direct
 *  « bg » y passent, et leurs règles — Workers, marges du direct — restent
 *  celles d'avant.) */
export function vpsRelayOf(url) {
  const o = originOf(url)
  return o && (o === RELAY_BASE || isSofia(o)) ? o : null
}

/** Comment une adresse répond, en 8 s au plus : 'ok' (2xx), 'http' (une
 *  autre réponse), 'timeout', ou 'neterr' — aucune réponse : serveur
 *  injoignable, ou requête bloquée sur l'appareil (bloqueur, filtre DNS). */
async function reach(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    return (await fetch(url, { cache: 'no-store', signal: ctrl.signal })).ok ? 'ok' : 'http'
  } catch (e) {
    return e?.name === 'AbortError' ? 'timeout' : 'neterr'
  } finally { clearTimeout(timer) }
}
/** L'adresse répond-elle (2xx) en moins de 8 s ? */
const answers = async (url) => (await reach(url)) === 'ok'

// ── Relais bloqués chez le spectateur ──────────────────────────────────────
// Des listes de filtres (uBlock Origin, NextDNS, Pi-hole…) bloquent les noms
// de « DNS dynamique », dont duckdns.org (relais principal) et sslip.io
// (Sofia) — chez hippxrr le 19/11 : la source Bulgarie retombait sur Twitch
// sans un mot, et toute sa lecture passait par un Worker (une playlist
// toutes les 2 s, sur son quota). Signe retenu : les deux relais, chez deux
// hébergeurs et sous deux noms différents, échouent sans aucune réponse
// alors qu'un Worker répond. Une vraie panne des deux à la fois est rare.
// L'avis (« tu-relays-blocked » : main.js, app TV) et une ligne du menu de
// qualité (player.js) le disent, avec les adresses à autoriser. (`blocked`
// est déclaré avec isDown, plus haut.)
export const relaysBlocked = () => blocked
/** Noms des relais officiels (avis « relais bloqués »). */
export const relayHosts = () => [RELAY_BASE, SOFIA_BASE].filter(Boolean).map((b) => new URL(b).hostname)

// Relais injoignable (VPS arrêté, mal configuré) : on le sait dès le
// chargement de la page, plutôt qu'après les essais du lecteur. Écarté
// seulement si l'appareil est en ligne et qu'un Worker répond, lui : un
// réseau mobile lent (plus de 4 s, l'ancien délai) mettait le relais à
// l'écart 30 min à tort. Sinon, un nouvel essai deux minutes plus tard.
// Sans aucune réponse, celui de Sofia est essayé aussi : muets tous les
// deux, ils sont bloqués ici (voir plus haut), et écartés tous les deux.
async function checkRelay(again = true) {
  if (!RELAY_BASE || isDown(RELAY_BASE)) return
  const main = await reach(`${RELAY_BASE}/health`)
  if (main === 'ok') return
  const worker = LOOKUP_BASES.find((b) => !isDown(b)) ?? LOOKUP_BASES[0]
  if (navigator.onLine !== false && await answers(`${worker}/`)) {
    markWorkerDown(RELAY_BASE)
    if (main === 'neterr' && SOFIA_BASE && (await reach(`${SOFIA_BASE}/health`)) === 'neterr') {
      markWorkerDown(SOFIA_BASE)
      blocked = true
      console.info('[TwitchUnblock] Relais bloqués sur cet appareil (bloqueur ou filtre DNS) : lecture par les Workers.')
      window.dispatchEvent(new Event('tu-relays-blocked'))
    }
  } else if (again) setTimeout(() => checkRelay(false), 120_000)
}
checkRelay()

/**
 * JSON d'une route du Worker qui ne touche pas à la base D1, en passant au
 * Worker suivant quand l'un d'eux ne répond pas (quota atteint) — ceux qui
 * répondent d'abord, les Workers écartés en dernier recours.
 * Une réponse d'erreur du Worker lui-même (404 « VOD introuvable », 502
 * « Twitch injoignable »…) n'est pas une panne : un autre Worker dirait la
 * même chose — le 502 l'écartait 30 min à tort. N'en sont une qu'un échec
 * réseau (la page d'erreur de Cloudflare, quota 1027 ou plantage 1101, n'a
 * pas d'en-tête CORS), un 429, ou une erreur 5xx qui n'est pas le JSON du
 * Worker.
 * `avoid` : le Worker qui vient de lâcher en pleine lecture. Essayé après
 * les autres, il n'est écarté que si l'un d'eux répond — sinon, c'est la
 * connexion de l'appareil qui est en cause.
 */
export async function workerJson(path, { timeout = 0, avoid = null } = {}) {
  const bases = LOOKUP_BASES.filter((b) => !isDown(b) && b !== avoid)
  const failed = []
  for (const base of [...bases, ...LOOKUP_BASES.filter((b) => !bases.includes(b))]) {
    const ctrl = timeout ? new AbortController() : null
    const timer = ctrl ? setTimeout(() => ctrl.abort(), timeout) : null
    let res
    try {
      res = await fetch(base + path, ctrl ? { signal: ctrl.signal } : undefined)
    } catch (e) {
      // Trop lent n'est pas « hors service » : le service derrière le
      // Worker peut traîner (Moobot), un autre Worker n'y changerait rien.
      if (e?.name === 'AbortError') throw e
      failed.push(base)
      continue
    } finally {
      clearTimeout(timer)
    }
    if (res.status === 429 || (res.status >= 500 && !/json/i.test(res.headers.get('content-type') || ''))) {
      failed.push(base)
      continue
    }
    // Ce Worker répond : ceux qui ont échoué avant lui sont bien en panne —
    // pas la connexion de l'appareil —, on les écarte un moment.
    for (const b of failed) markWorkerDown(b)
    if (avoid && base !== avoid) markWorkerDown(avoid)
    if (!res.ok) {
      // 404 : pas de direct ou VOD introuvable, une réponse normale.
      if (res.status !== 404) logError('worker', `${path.split('?')[0]} → HTTP ${res.status}`)
      const err = new Error(`HTTP ${res.status}`)
      err.status = res.status
      // Raison donnée par le Worker (« geo_blocked » : direct réservé à
      // certains pays par Twitch).
      err.code = await res.json().then((j) => (typeof j?.code === 'string' ? j.code : null), () => null)
      throw err
    }
    // Jeton du proxy donné avec les liens (direct, VOD, VOD récupérée).
    const data = await res.json()
    noteProxyToken(base, data, res.url)
    return data
  }
  // Aucun Worker joignable : erreur sans statut, affichée comme un problème
  // de réseau, pas comme une vidéo introuvable.
  logError('worker', `${path.split('?')[0]} : aucun Worker joignable (${failed.length} essayés)`)
  throw new Error('Worker injoignable')
}
/** Liens donnés aux applis externes (VLC, Outplayer, Infuse) : par le proxy
 *  (`true`) ou en direct depuis Twitch (`false`, ne charge pas le Worker).
 *  Décidé ici plutôt que par chaque visiteur. La lecture sur le site, elle,
 *  passe toujours par le proxy : le CDN des VODs n'accepte que twitch.tv. */
export const EXTERNAL_LINKS_VIA_PROXY = true
export const GITHUB_URL = 'https://github.com/TwitchUnblock/TwitchUnblock-Web'
export const APP_GITHUB_URL = 'https://github.com/TwitchUnblock/TwitchUnblock'
export const DISCORD_URL = 'https://discord.gg/cEsMRdxsVq'
export const KOFI_URL = 'https://ko-fi.com/mxfia19'
export const HELIX_CLIENT_ID = CFG.twitchClientId || 'uyvqdqrz614y5wx5l4kev6c4ln7u9a'
export const GQL_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko'
/** Client-ID public de l'app Android de Twitch (la technique d'Xtra). Twitch
 *  n'exige le jeton d'intégrité dès la 2e page d'une liste que pour le
 *  Client-ID web (vérifié le 2026-10-14). Seulement pour les pages suivantes
 *  des listes (gqlNext) : jamais avec un jeton, jamais pour les jetons de
 *  lecture, les fiches ou le chat, qui restent sur GQL_CLIENT_ID. */
const GQL_NEXT_CLIENT_ID = 'kd1unb4b3q4t58fwlpcbzcbnm76a8fp'
/** Retour de la connexion Twitch : l'accueil du site lui-même, pour que la
 *  popup et la page soient de même origine (index.html, main.js). Chaque
 *  adresse doit être déclarée telle quelle chez Twitch (dev.twitch.tv →
 *  l'application → OAuth Redirect URLs) : le site sur Cloudflare Pages et
 *  l'aperçu de la branche de test. L'ancienne adresse déclarée
 *  (test2-fawn-eta.vercel.app, que Vercel renvoyait vers le site) est morte
 *  avec la pause du compte Vercel, le 21/11/2026. Hors d'une page web
 *  (outils de test, file://) : l'adresse officielle. */
export const REDIRECT_URI = CFG.redirectUri
  || (typeof location !== 'undefined' && /^https?:$/.test(location.protocol) ? `${location.origin}/` : 'https://twitchunblock-web.pages.dev/')
/** `chat:read` / `chat:edit` en plus de l'ancien périmètre : sans eux, l'IRC
 *  refuse le jeton et on ne peut que lire le chat en anonyme. */
export const SCOPES = ['user:read:follows', 'chat:read', 'chat:edit']
/** Outils de modération du chat : liste complète des présents, exclure un
 *  moment, bannir, retirer un message. Jamais demandés à la connexion
 *  ordinaire : seulement quand un modérateur les active depuis le chat
 *  (liste des présents ou fiche d'une personne). */
export const MOD_SCOPES = ['moderator:read:chatters', 'moderator:manage:banned_users', 'moderator:manage:chat_messages']
/** Posé quand le compte a accordé les droits de modération : les connexions
 *  suivantes les redemandent (sans lui, se reconnecter les perdait). Retiré à
 *  la déconnexion (appareil partagé). */
export const MOD_TOOLS_KEY = 'tu_mod_tools'
export const hasModScopes = (scopes) => MOD_SCOPES.every((s) => scopes?.includes(s))

const LOGIN_RE = /^[a-z0-9_]{1,25}$/

export function cleanLogin(raw) {
  const login = String(raw || '').trim().toLowerCase().replace(/^@/, '')
  return LOGIN_RE.test(login) ? login : null
}

/** « gql.twitch.tv/gql », sans les paramètres (ils peuvent porter un jeton). */
const where = (url) => { try { const u = new URL(url); return u.host + u.pathname } catch { return '?' } }

async function json(url, init) {
  let res
  try {
    res = await fetch(url, init)
  } catch (e) {
    if (e?.name !== 'AbortError') logError('réseau', `${where(url)} : ${e?.message || e}`)
    throw e
  }
  if (!res.ok) {
    logError('réseau', `${where(url)} → HTTP ${res.status}`)
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

// ── GQL public ─────────────────────────────────────────────────────────────
/** Toujours avec des variables : un nom saisi n'est jamais recollé tel quel
 *  dans le texte de la requête. */
export async function gql(query, variables = {}) {
  const data = await gqlRaw(query, variables)
  return data?.data ?? null
}

/** Réponse entière : Twitch signale ses erreurs en HTTP 200, dans `errors`,
 *  avec des champs nuls dans `data` — à distinguer d'un vrai « rien ». */
export async function gqlRaw(query, variables = {}) {
  return json('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': GQL_CLIENT_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  })
}

/** Prédiction en cours d'une chaîne (ouverte, sinon verrouillée), lue à
 *  l'ouverture du direct : Hermes ne dit que les changements, et une
 *  prédiction lancée avant n'apparaissait qu'à son résultat. Même requête
 *  enregistrée que l'app iPhone (ChannelPointsPredictionContext), sans
 *  compte. Rendue sous la forme d'un événement d'Hermes (predFromHermes),
 *  ou null. */
export async function activePrediction(login) {
  const res = await json('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': GQL_CLIENT_ID, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      operationName: 'ChannelPointsPredictionContext',
      variables: { count: 1, channelLogin: String(login).toLowerCase() },
      extensions: { persistedQuery: { version: 1, sha256Hash: 'beb846598256b75bd7c1fe54a80431335996153e358ca9c7837ce7bb83d7d383' } },
    }),
  }).catch(() => null)
  const chan = res?.data?.community?.channel
  const open = chan?.activePredictionEvents?.[0]
  const ev = open ?? chan?.lockedPredictionEvents?.[0]
  if (!ev?.id) return null
  return {
    id: ev.id,
    title: ev.title ?? '',
    status: ev.status ?? (open ? 'ACTIVE' : 'LOCKED'),
    created_at: ev.createdAt,
    prediction_window_seconds: ev.predictionWindowSeconds,
    winning_outcome_id: ev.winningOutcome?.id ?? null,
    outcomes: (ev.outcomes ?? []).map((o) => ({
      id: o.id, title: o.title, color: o.color, total_points: o.totalPoints, total_users: o.totalUsers,
    })),
  }
}

/** Page suivante d'une liste, avec le Client-ID Android (voir
 *  GQL_NEXT_CLIENT_ID). Twitch signale un refus en HTTP 200 : la liste
 *  vaut null et `errors` dit « failed integrity check ». On le distingue
 *  donc d'une fin de liste : { data, refused }. Une erreur 4xx (Client-ID
 *  fermé, requête rejetée) reviendrait à l'identique à chaque clic : c'est
 *  un refus aussi. Une panne réseau, une 408, une 429 ou une 5xx lèvent,
 *  comme gql(). */
async function gqlNext(query, variables = {}) {
  let res
  try {
    res = await json('https://gql.twitch.tv/gql', {
      method: 'POST',
      headers: { 'Client-ID': GQL_NEXT_CLIENT_ID, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    })
  } catch (e) {
    if (e?.status >= 400 && e.status < 500 && e.status !== 408 && e.status !== 429) return { data: null, refused: true }
    throw e
  }
  const refused = (res?.errors ?? []).some((e) => e?.extensions?.code === 'IntegrityCheckFailed' || /failed integrity check/i.test(e?.message ?? ''))
  return { data: res?.data ?? null, refused }
}

/** Curseur de la suite d'une liste GQL : celui de la dernière arête, et
 *  seulement si Twitch dit qu'il y a une suite (sans suite, les curseurs
 *  des clips sont nuls ; un `after` nul redonnerait la page 1). */
const nextCursor = (conn) => (conn?.pageInfo?.hasNextPage && conn.edges?.at(-1)?.cursor) || null

/** Infos d'une chaîne : identité, et le live en cours s'il y en a un. */
export async function getChannelInfo(login) {
  const data = await gql(`query($l: String!) {
    user(login: $l) {
      id login displayName profileImageURL(width: 150) lastBroadcast { startedAt }
      stream { id title viewersCount createdAt game { id displayName name } previewImageURL(width: 640, height: 360) freeformTags { name } archiveVideo { id } }
      broadcastSettings { title game { id displayName } }
    }
  }`, { l: login })
  return data?.user ?? null
}

/** En direct ou pas, en une petite requête (chat d'une chaîne hors ligne
 *  qui attend son live) : son nom affiché si elle est en direct, sinon null. */
export async function liveName(login) {
  const data = await gql(`query($l: String!) { user(login: $l) { displayName stream { id } } }`, { l: login })
  return data?.user?.stream?.id ? (data.user.displayName || login) : null
}

/** Résolution, cadence et codec de ce que la chaîne envoie à Twitch (pas
 *  forcément ce que Twitch donne à voir) : à part des infos du direct, pour
 *  qu'un champ refusé n'y casse rien. null hors direct. */
export async function getStreamFormat(login) {
  const data = await gql(`query($l: String!) { user(login: $l) { stream { width height averageFPS codec } } }`, { l: login })
  const s = data?.user?.stream
  return s ? { width: Number(s.width) || 0, height: Number(s.height) || 0, fps: Number(s.averageFPS) || 0, codec: typeof s.codec === 'string' ? s.codec : '' } : null
}

export async function searchChannels(query) {
  const data = await gql(`query($q: String!) {
    searchUsers(userQuery: $q, first: 6) {
      edges { node { login displayName profileImageURL(width: 70) stream { viewersCount } } }
    }
  }`, { q: query })
  return (data?.searchUsers?.edges ?? []).map((e) => e.node).filter(Boolean)
}

/** Forme commune des cartes de live, quelle que soit la source. */
function streamFromGQL(n) {
  return {
    login: n?.broadcaster?.login ?? '',
    name: n?.broadcaster?.displayName ?? n?.broadcaster?.login ?? '',
    avatar: n?.broadcaster?.profileImageURL ?? '',
    title: n?.title ?? '',
    game: n?.game?.displayName ?? '',
    gameId: n?.game?.id ?? '',
    viewers: n?.viewersCount ?? 0,
    thumb: n?.previewImageURL ?? '',
    startedAt: n?.createdAt ?? null,
    // Tags de la chaîne, langue comprise (« English », « DropsEnabled »…).
    tags: (n?.freeformTags ?? []).map((x) => x?.name).filter(Boolean),
  }
}

/** Chaînes (avatar + live éventuel) par GQL public, 100 par requête.
 *  [{ login, name, avatar, stream }] ; stream au format des cartes, ou null. */
export async function getChannelsByLogins(logins) {
  const out = []
  for (let i = 0; i < logins.length; i += 100) {
    const data = await gql(`query($l: [String!]) { users(logins: $l) { login displayName profileImageURL(width: 70)
      lastBroadcast { startedAt }
      videos(first: 1, type: ARCHIVE, sort: TIME) { edges { node { publishedAt lengthSeconds } } }
      stream { title viewersCount createdAt previewImageURL(width: 440, height: 248) game { id displayName } freeformTags { name } } } }`, { l: logins.slice(i, i + 100) })
    for (const u of data?.users ?? []) {
      if (!u?.login) continue
      // Fin du dernier live : la dernière VOD (début + durée) ou, si plus
      // tard, le dernier live lancé.
      const v = u.videos?.edges?.[0]?.node
      const vodEnd = v ? Date.parse(v.publishedAt) + (v.lengthSeconds || 0) * 1000 : NaN
      const started = Date.parse(u.lastBroadcast?.startedAt)
      const best = Math.max(Number.isFinite(vodEnd) ? vodEnd : 0, Number.isFinite(started) ? started : 0)
      out.push({ login: u.login, name: u.displayName || u.login, avatar: u.profileImageURL || '', lastEnd: best ? new Date(best).toISOString() : null, stream: u.stream ? streamFromGQL({ ...u.stream, broadcaster: u }) : null })
    }
  }
  return out
}

/** Toutes les chaînes suivies par le compte (Helix, pages de 100, 1 000 max). */
export async function getFollowedLogins(userId) {
  const logins = []
  let after = ''
  do {
    const data = await helix(`channels/followed?user_id=${encodeURIComponent(userId)}&first=100${after ? `&after=${encodeURIComponent(after)}` : ''}`)
    for (const f of data?.data ?? []) if (f.broadcaster_login) logins.push(f.broadcaster_login.toLowerCase())
    after = data?.pagination?.cursor ?? ''
  } while (after && logins.length < 1000)
  return logins
}

// ── Catégories (GQL public) ────────────────────────────────────────────────
const CAT_FIELDS = 'id name displayName slug boxArtURL(width: 285, height: 380) viewersCount'
const catFrom = (n) => ({ id: n.id, name: n.displayName || n.name, slug: n.slug || '', box: n.boxArtURL || '', viewers: n.viewersCount ?? null })

/** Une catégorie par son nom d'adresse (« just-chatting », comme sur Twitch). */
export async function getCategoryBySlug(slug) {
  const data = await gql(`query($s: String!) { game(slug: $s) { ${CAT_FIELDS} } }`, { s: slug })
  return data?.game ? catFrom(data.game) : null
}

// Pagination. On prend d'un coup les 100 premiers (le maximum accepté) avec
// le Client-ID web, servis par tranches. Avec lui, Twitch exige un jeton
// d'intégrité dès la 2e page (« failed integrity check ») : la suite passe
// donc par gqlNext (Client-ID Android), sans compte. Si Twitch la refuse,
// Helix continue avec le compte Twitch ; sans compte, la liste s'arrête là.
// Le « curseur » est un objet opaque :
//   { rest: à servir, seen: déjà vus, more: Twitch en a d'autres,
//     next: curseur GQL de la suite, blocked: suite GQL refusée,
//     after: curseur Helix }
function servePage(c, step) {
  const items = c.rest.slice(0, step)
  const rest = c.rest.slice(step)
  const canGql = Boolean(c.next && !c.blocked)
  // Suite Helix (compte) impossible sans l'id de la chaîne (clips :
  // broadcasterId null) : « Charger plus » restait, et ne chargeait rien.
  const helixOk = c.broadcasterId !== null
  const later = c.more && (canGql || (Boolean(store.token) && helixOk))
  // `locked` : Twitch en a d'autres, mais il faut le compte pour les voir.
  return { items, cursor: rest.length || later ? { ...c, rest } : null, locked: !rest.length && c.more && !canGql && !store.token && helixOk }
}

/** Page suivante sans compte, sans ce qui est déjà affiché : les lives
 *  bougent et l'ordre diffère un peu d'un Client-ID à l'autre, une page peut
 *  n'avoir que des doublons — jusqu'à 3 pages pour trouver du neuf, comme
 *  helixMore. `fetchNext(after)` rend { items, next, refused }.
 *  Refus : la liste est marquée bloquée (on ne rejoue pas une requête
 *  refusée à chaque clic), puis `helixFrom(c)` repart du début avec le
 *  compte ; sans compte, la page est verrouillée. Panne réseau : le curseur
 *  reste, et « Charger plus » avec lui. */
async function gqlMore(c, fetchNext, keyOf, step, helixFrom = null) {
  let next = c.next
  let refused = false
  const fresh = []
  try {
    for (let i = 0; i < 3 && fresh.length < step && next; i++) {
      const r = await fetchNext(next)
      if (r.refused) { refused = true; break }
      next = r.next
      for (const x of r.items) {
        const k = keyOf(x)
        if (k && !c.seen.has(k)) { c.seen.add(k); fresh.push(x) }
      }
    }
  } catch { /* panne : on garde le dernier curseur reçu */ }
  if (refused) {
    const blocked = { ...c, rest: fresh, next: null, blocked: true }
    return !fresh.length && store.token && helixFrom ? helixFrom(blocked) : servePage(blocked, step)
  }
  return servePage({ ...c, rest: fresh, next, more: Boolean(next) }, step)
}

/** Page Helix suivante, sans ce qui est déjà affiché (Helix repart du début :
 *  ses 100 premiers recouvrent ceux de GQL). Jusqu'à 3 pages pour trouver du
 *  neuf ; une erreur clôt la liste au lieu de la vider. */
async function helixMore(c, path, convert, keyOf, step) {
  let after = c.after
  const fresh = []
  try {
    for (let i = 0; i < 3 && fresh.length < step; i++) {
      const data = await helix(`${path}${path.includes('?') ? '&' : '?'}first=100${after ? `&after=${encodeURIComponent(after)}` : ''}`)
      after = data?.pagination?.cursor ?? null
      for (const x of (data?.data ?? []).map(convert)) {
        const k = keyOf(x)
        if (k && !c.seen.has(k)) { c.seen.add(k); fresh.push(x) }
      }
      if (!after) break
    }
  } catch {
    after = null
  }
  return servePage({ ...c, rest: fresh, more: Boolean(after), after }, step)
}

const catFromHelix = (g) => ({ id: g.id, name: g.name, box: String(g.box_art_url ?? '').replace('{width}', '285').replace('{height}', '380'), viewers: null })

const TOP_CATS_Q = `query($after: Cursor) { games(first: 100, after: $after) { edges { cursor node { ${CAT_FIELDS} } } pageInfo { hasNextPage } } }`
const topCatsFrom = (data) => ({ items: (data?.games?.edges ?? []).filter((e) => e?.node).map((e) => catFrom(e.node)), next: nextCursor(data?.games) })

/** Catégories les plus regardées. { items, cursor, locked } (voir servePage) */
export async function getTopCategories(cursor = null) {
  const helixFrom = (c) => helixMore(c, 'games/top', catFromHelix, (x) => x.id, 40)
  let page
  if (cursor?.rest?.length) page = servePage(cursor, 40)
  else if (cursor?.next && !cursor.blocked) {
    page = await gqlMore(cursor, async (after) => {
      const r = await gqlNext(TOP_CATS_Q, { after })
      return { ...topCatsFrom(r.data), refused: r.refused }
    }, (x) => x.id, 40, helixFrom)
  } else if (cursor) page = await helixFrom(cursor)
  else {
    const data = await gql(TOP_CATS_Q, { after: null })
    const { items, next } = topCatsFrom(data)
    page = servePage({ rest: items, seen: new Set(items.map((x) => x.id)), more: Boolean(data?.games?.pageInfo?.hasNextPage), next, after: null }, 40)
  }
  // Helix ne donne pas l'audience : complétée par GQL, en une requête.
  const missing = page.items.filter((x) => x.viewers == null).map((x) => x.id)
  if (missing.length) {
    const byId = Object.fromEntries((await getCategoriesByIds(missing).catch(() => [])).map((x) => [x.id, x]))
    page.items = page.items.map((x) => byId[x.id] ?? x)
  }
  return page
}

export async function searchCategories(q) {
  const data = await gql(`query($q: String!) { searchCategories(query: $q, first: 30) { edges { node { ${CAT_FIELDS} } } } }`, { q })
  return (data?.searchCategories?.edges ?? []).map((e) => catFrom(e.node))
}

/** Audience et jaquette à jour de catégories connues (suivies). Un alias
 *  par catégorie (pas de filtre par identifiants), 15 au plus par requête :
 *  Twitch refuse au-delà (« root field aliases limit allowed (15) », vu le
 *  04/11 — la requête de 60 ne rendait plus rien). Paquets envoyés ensemble ;
 *  l'erreur ne remonte que si aucun n'a répondu. */
export async function getCategoriesByIds(ids) {
  ids = ids.slice(0, 60)
  if (!ids.length) return []
  const chunks = []
  for (let i = 0; i < ids.length; i += 15) chunks.push(ids.slice(i, i + 15))
  const parts = await Promise.allSettled(chunks.map(async (part) => {
    const vars = Object.fromEntries(part.map((id, i) => [`i${i}`, String(id)]))
    const q = `query(${part.map((_, i) => `$i${i}: ID`).join(', ')}) { ${part.map((_, i) => `g${i}: game(id: $i${i}) { ${CAT_FIELDS} }`).join(' ')} }`
    const data = await gql(q, vars)
    return part.map((_, i) => data?.[`g${i}`]).filter(Boolean).map(catFrom)
  }))
  if (parts.every((p) => p.status === 'rejected')) throw parts[0].reason
  return parts.flatMap((p) => (p.status === 'fulfilled' ? p.value : []))
}

/** Catégories suivies par un compte sur Twitch, 100 au plus. Publiques : lues
 *  par son pseudo, sans session (Helix n'a rien pour ça ; l'app iPhone les lit
 *  avec la session web, ou ainsi sans elle). → [catégorie] */
export async function getUserFollowedCategories(login) {
  const l = String(login || '').toLowerCase()
  if (!/^[a-z0-9_]{1,25}$/.test(l)) return []
  const data = await gql(`query($l: String!) { user(login: $l) { followedGames(first: 100, type: ALL) { nodes { ${CAT_FIELDS} } } } }`, { l })
  return (data?.user?.followedGames?.nodes ?? []).filter((n) => n?.id).map(catFrom)
}

/** Lives d'une catégorie, par tranches de 30, d'une seule langue si
 *  `language` (« fr », « zh_hk »), et seulement ceux qui portent tous les
 *  `tags` (freeformTags de Twitch, sans la casse ; demande fb_mxcjo3rd,
 *  comme sur twitch.tv). { items, cursor } (voir servePage) */
export async function getCategoryStreams(id, cursor = null, language = null, tags = []) {
  const tagList = (tags ?? []).filter(Boolean)
  const helixLang = language ? `&language=${encodeURIComponent(language.toLowerCase().replace('_', '-'))}` : ''
  // Helix ne filtre pas par tag : un live sans tous les tags n'a pas de clé,
  // helixMore le saute.
  const hasTags = (s) => tagList.every((x) => (s.tags ?? []).some((y) => String(y).toLowerCase() === x.toLowerCase()))
  const helixFrom = (c) => helixMore(c, `streams?game_id=${encodeURIComponent(id)}${helixLang}`, streamFromHelix, (s) => (hasTags(s) ? s.login : null), 30)
  // Même requête pour la page 1 (Client-ID web) et la suite (gqlNext), avec
  // les mêmes langues et les mêmes tags.
  const q = `query($id: ID!, $langs: [Language!], $tags: [String!], $after: Cursor) { game(id: $id) { streams(first: 100, after: $after, options: { broadcasterLanguages: $langs, freeformTags: $tags }) {
      edges { cursor node { title viewersCount createdAt previewImageURL(width: 440, height: 248) game { id displayName } freeformTags { name }
        broadcaster { login displayName profileImageURL(width: 50) } } } pageInfo { hasNextPage } } } }`
  const vars = (after) => ({ id, langs: language ? [language.toUpperCase().replace('-', '_')] : null, tags: tagList.length ? tagList : null, after })
  const from = (data) => ({ items: (data?.game?.streams?.edges ?? []).map((e) => streamFromGQL(e?.node)).filter((s) => s.login), next: nextCursor(data?.game?.streams) })
  let page
  if (cursor?.rest?.length) page = servePage(cursor, 30)
  else if (cursor?.next && !cursor.blocked) {
    page = await gqlMore(cursor, async (after) => {
      const r = await gqlNext(q, vars(after))
      return { ...from(r.data), refused: r.refused }
    }, (s) => s.login, 30, helixFrom)
  } else if (cursor) page = await helixFrom(cursor)
  else {
    const data = await gql(q, vars(null))
    const { items, next } = from(data)
    page = servePage({ rest: items, seen: new Set(items.map((s) => s.login)), more: Boolean(data?.game?.streams?.pageInfo?.hasNextPage), next, after: null }, 30)
  }
  // Helix ne donne pas les photos de profil : complétées en une requête.
  const missing = page.items.filter((s) => !s.avatar).map((s) => s.login)
  if (missing.length) {
    const avatars = await getAvatars(missing)
    for (const s of page.items) if (!s.avatar) s.avatar = avatars[s.login] ?? ''
  }
  return page
}

/** Lesquelles de ces chaînes sont en live (suivis sans compte), par GQL public. */
export async function getLiveByLogins(logins) {
  const out = []
  for (let i = 0; i < logins.length; i += 100) {
    const data = await gql(`query($l: [String!]) { users(logins: $l) { login displayName profileImageURL(width: 50)
      stream { title viewersCount createdAt previewImageURL(width: 440, height: 248) game { id displayName } freeformTags { name } } } }`, { l: logins.slice(i, i + 100) })
    for (const u of data?.users ?? []) {
      if (u?.stream) out.push(streamFromGQL({ ...u.stream, broadcaster: u }))
    }
  }
  return out.sort((a, b) => b.viewers - a.viewers)
}

export function streamFromHelix(s) {
  return {
    login: s.user_login,
    name: s.user_name || s.user_login,
    avatar: '',
    title: s.title ?? '',
    game: s.game_name ?? '',
    gameId: s.game_id ?? '',
    viewers: s.viewer_count ?? 0,
    thumb: String(s.thumbnail_url ?? '').replace('{width}', '440').replace('{height}', '248'),
    startedAt: s.started_at ?? null,
    tags: Array.isArray(s.tags) ? s.tags : [],
  }
}

const TOP_STREAMS_Q = `query($n: Int!, $langs: [Language!], $tags: [String!], $after: Cursor) {
    streams(first: $n, after: $after, options: { broadcasterLanguages: $langs, freeformTags: $tags }) {
      edges { cursor node {
        title viewersCount createdAt previewImageURL(width: 440, height: 248) freeformTags { name }
        broadcaster { login displayName profileImageURL(width: 50) }
        game { id displayName }
      } }
      pageInfo { hasNextPage }
    }
  }`
const topStreamsFrom = (data) => ({ items: (data?.streams?.edges ?? []).map((e) => streamFromGQL(e?.node)).filter((s) => s.login), next: nextCursor(data?.streams) })

/** Page suivante du top des lives, sans compte (gqlNext) : 30 lives, le
 *  plafond de Twitch pour `streams`. { items, next, refused } ; lève sur une
 *  panne réseau. Sert à « Charger plus » et à compléter le top. `tags` :
 *  seulement les lives qui les portent tous (voir getTopStreams). */
export async function getTopStreamsAfter(language, after, tags = []) {
  const r = await gqlNext(TOP_STREAMS_Q, { n: 30, langs: language ? [language.toUpperCase()] : null, tags: tags?.length ? tags : null, after })
  return { ...topStreamsFrom(r.data), refused: r.refused }
}

/** Top des lives, sans connexion : la requête GQL est publique. L'ancien
 *  site passait par Helix et réservait donc l'accueil aux comptes connectés.
 *  24 lives d'abord, puis par 30 avec `cursor` (voir servePage). `tags` :
 *  seulement les lives qui portent tous ces tags (freeformTags de Twitch,
 *  sans la casse, comme dans une catégorie). { items, cursor, locked } */
export async function getTopStreams(language, cursor = null, tags = []) {
  const tagList = (tags ?? []).filter(Boolean)
  const helixLang = language ? `?language=${encodeURIComponent(language.toLowerCase().replace('_', '-'))}` : ''
  // Helix ne filtre pas par tag : un live sans tous les tags n'a pas de clé,
  // helixMore le saute (getCategoryStreams).
  const hasTags = (s) => tagList.every((x) => (s.tags ?? []).some((y) => String(y).toLowerCase() === x.toLowerCase()))
  const helixFrom = (c) => helixMore(c, `streams${helixLang}`, streamFromHelix, (s) => (hasTags(s) ? s.login : null), 30)
  let page
  if (cursor?.rest?.length) page = servePage(cursor, 30)
  else if (cursor?.next && !cursor.blocked) page = await gqlMore(cursor, (after) => getTopStreamsAfter(language, after, tagList), (s) => s.login, 30, helixFrom)
  else if (cursor) page = await helixFrom(cursor)
  else {
    const data = await gql(TOP_STREAMS_Q, { n: 24, langs: language ? [language.toUpperCase()] : null, tags: tagList.length ? tagList : null, after: null })
    const { items, next } = topStreamsFrom(data)
    page = servePage({ rest: items, seen: new Set(items.map((s) => s.login)), more: Boolean(data?.streams?.pageInfo?.hasNextPage), next, after: null }, 24)
  }
  // Helix ne donne pas les photos de profil : complétées en une requête.
  const missing = page.items.filter((s) => !s.avatar).map((s) => s.login)
  if (missing.length) {
    const avatars = await getAvatars(missing)
    for (const s of page.items) if (!s.avatar) s.avatar = avatars[s.login] ?? ''
  }
  return page
}

/** Photos de profil d'une liste de chaînes, en une requête. */
export async function getAvatars(logins) {
  if (!logins.length) return {}
  try {
    const data = await gql('query($l: [String!]) { users(logins: $l) { login profileImageURL(width: 50) } }', { l: logins.slice(0, 100) })
    const out = {}
    for (const u of data?.users ?? []) if (u?.login) out[u.login] = u.profileImageURL
    return out
  } catch {
    return {}
  }
}

/** Lectures des infos d'une VOD en cours, par id : la tuile d'une VOD du
 *  multi-live et son chat les demandaient en même temps (deux requêtes
 *  identiques, quatre avec un chat sous chaque vidéo). Partagée tant
 *  qu'elle n'a pas répondu ; rien n'est gardé ensuite (la durée d'une VOD
 *  encore en cours d'enregistrement change). */
const vodMetaPending = new Map()

export function getVodMeta(id) {
  const key = String(id)
  let pending = vodMetaPending.get(key)
  if (!pending) {
    pending = readVodMeta(key).finally(() => vodMetaPending.delete(key))
    vodMetaPending.set(key, pending)
  }
  return pending
}

async function readVodMeta(id) {
  const data = await gql(`query($id: ID!) {
    video(id: $id) {
      id title lengthSeconds createdAt
      previewThumbnailURL(width: 320, height: 180)
      owner { id login displayName profileImageURL(width: 70) }
      game { id displayName }
    }
  }`, { id })
  return data?.video ?? null
}

// ── Worker ─────────────────────────────────────────────────────────────────
// Dans le navigateur, la lecture passe TOUJOURS par le proxy : le CDN des
// VODs de Twitch ne renvoie aucun en-tête CORS, un lien direct est donc
// bloqué — chargement infini et « CORS error » dans la console. Le réglage
// « proxy » ne concerne plus que les liens donnés aux applis externes
// (VLC, Infuse…), voir `directUrl`.
/** `avoid` : Worker en panne en pleine lecture (voir workerJson).
 *  Délai : le Worker donne 5 s à chaque source (sept) et 10 s à GQL ; un
 *  Worker d'avant ces délais (Docker pas à jour) faisait attendre ~100 s
 *  quand une source acceptait la connexion sans répondre. */
const LIVE_TIMEOUT = 45_000
export async function getLive(login, { avoid = null } = {}) {
  // Ordre des sources (réglages) : le Worker les essaie l'une après l'autre.
  // `source` (la première) pour un Worker d'avant l'ordre. Mon proxy passe
  // par l'extension (main.js, askProxy) : jamais demandé au Worker.
  let order = liveSourceOrder().filter((id) => !isProxySource(id))
  // Sofia a dit « réservé à certains pays » (droits de diffusion).
  let bgGeo = false
  // Relais d'un autre pays (Moldavie…) en tête : directement, comme l'app iPhone
  // (un Worker pas encore à jour ne la connaît pas, et ça lui épargne une
  // requête). Sans réponse, le Worker fait la suite de l'ordre, sans elle.
  while (isRelaySource(order[0])) {
    // Relais écarté (panne, bloqué ici) : pas d'essai — 8 s perdues à chaque
    // direct avant la source suivante.
    const got = isDown(relayOf(order[0])) ? null : await relayLive(order[0], login)
    if (got?.links) return got
    bgGeo ||= got?.geo === true
    order = order.length > 1 ? order.slice(1) : ['twitch']
  }
  // Sources perso de l'ordre (« custom », « custom2 »…) : leur adresse, au
  // paramètre du même nom (un Worker d'avant le 01/12 ne lit que « custom »).
  const custom = order.filter(isCustomSource).map((id) => `&${id}=${encodeURIComponent(customSourceFor(id))}`).join('')
  try {
    return viaRelay(await workerJson(`/api/get-live?name=${encodeURIComponent(login)}&proxy=true&source=${order[0]}&order=${order.join(',')}${custom}`, { avoid, timeout: LIVE_TIMEOUT }))
  } catch (e) {
    // Sofia : réservé à certains pays ; le Worker : rien du tout. C'est le
    // blocage par pays qu'on dit — « toutes les sources ont échoué »
    // s'affichait pour primevideo le 10/12 (fb_mxigciz4).
    if (bgGeo && e?.status === 404 && !e.code) e.code = 'geo_blocked'
    throw e
  }
}

/** Direct réservé à certains pays ? Demandé d'ici, avec l'adresse de la
 *  personne (GQL répond à toutes les origines) : `geoblock_reason` (son pays
 *  n'y a pas accès) ou `ci_gb` (vrai pour un direct à règles par pays, faux
 *  ailleurs — sondé le 19/12). Pour quand nos sources ne disent que « rien »
 *  alors que la chaîne est en live : un match réservé aux États-Unis,
 *  regardé depuis les États-Unis, affichait « aucune source ne répond »
 *  (fb_mxs8ajqc) — le Worker y avait un jeton sans blocage, refusé ensuite. */
export async function liveCountryRules(login) {
  try {
    const data = await gql('query($login: String!) { streamPlaybackAccessToken(channelName: $login, params: {platform: "web", playerBackend: "mediaplayer", playerType: "embed"}) { value } }', { login })
    const v = JSON.parse(data?.streamPlaybackAccessToken?.value || '{}')
    return Boolean(v.geoblock_reason) || v.ci_gb === true
  } catch {
    return false
  }
}

/** Relais d'un autre pays (source `id` : « bg »…, relay.mjs avec
 *  LIVE_SOURCE=twitch) : jeton, liste maîtresse et playlists de la vidéo pris
 *  depuis son pays, ses liens passant par lui. Même réponse que /api/get-live du Worker ; null sans
 *  réponse en 8 s (délai écrit à la main : AbortSignal.timeout manque au
 *  moteur des TV LG de 2023) ou si Twitch n'y sert pas ce direct ;
 *  `{ geo: true }` si Twitch le réserve à certains pays (404 « geo_blocked »). */
async function relayLive(id, login) {
  const relay = relayOf(id)
  if (!relay) return null
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const r = await fetch(`${relay}/api/get-live?name=${encodeURIComponent(login)}`, { cache: 'no-store', signal: ctrl.signal })
    if (!r.ok) {
      const j = r.status === 404 ? await r.json().catch(() => null) : null
      return j?.code === 'geo_blocked' ? { geo: true } : null
    }
    const data = await r.json()
    noteProxyToken(relay, data, r.url)
    return data?.links && typeof data.links === 'object' && Object.keys(data.links).length ? { ...data, source: id } : null
  } catch {
    // Peut-être un relais remplacé depuis : la liste est relue (2 min au moins
    // entre deux), pour le prochain direct.
    refreshSources({ force: true })
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Autre source d'un direct pour une pause pub (adbackup.js), dans toutes
 *  ses qualités : le premier relais de l'ordre si la source en cours est Twitch
 *  officiel, sinon Twitch officiel par le Worker (seul, sans Sofia). Une
 *  nouvelle séance : Twitch coud ses pubs par séance, et une pause sur une
 *  source manque souvent à l'autre (fb_mxj2xmid). Même forme que getLive ;
 *  null sans réponse à temps (8 s). */
export async function alternateLive(login, current) {
  if (current === 'twitch') {
    const id = liveSourceOrder().find((x) => isRelaySource(x) && !isDown(relayOf(x)))
    const got = id ? await relayLive(id, login) : null
    return got?.links ? got : null
  }
  try {
    const data = viaRelay(await workerJson(`/api/get-live?name=${encodeURIComponent(login)}&proxy=true&source=twitch&order=twitch`, { timeout: 8000 }))
    return data?.links && Object.keys(data.links).length ? { ...data, source: data.source || 'twitch' } : null
  } catch {
    return null
  }
}

/** Flux d'aperçu de Twitch pour les pauses pub (adbackup.js) : lecteur
 *  « autoplay », platform « android », sans Device-ID — 360p au plus, et
 *  presque jamais de pub. Le jeton est demandé d'ici (GQL répond à toutes
 *  les origines) ; usher et ses playlists passent par le proxy du relais,
 *  comme les liens du Worker : usher n'envoie pas d'en-tête CORS, et lu
 *  depuis le Worker, ce flux avait une pub d'ouverture sur 2 chaînes sur 3
 *  le 11/12, contre aucune par le relais de Paris. Même forme que
 *  /api/get-live (links, variants) ; null sans jeton, sans réponse en 5 s
 *  ou sans qualité vidéo. */
export async function autoplayLive(login) {
  // Jeton du proxy, demandé pendant celui de Twitch s'il n'est pas connu
  // (déjà là d'habitude : donné avec les liens du direct).
  const proxyReady = proxyTokenReady(playbackBase())
  let tok = null
  try {
    const data = await gqlRaw('query($login: String!) { streamPlaybackAccessToken(channelName: $login, params: {platform: "android", playerBackend: "mediaplayer", playerType: "autoplay"}) { value signature } }', { login })
    tok = data?.data?.streamPlaybackAccessToken
  } catch {
    return null
  }
  if (!tok?.value || !tok?.signature) return null
  await proxyReady
  const q = new URLSearchParams({
    allow_source: 'true', allow_audio_only: 'true', allow_spectre: 'true', fast_bread: 'true', player: 'twitchweb',
    playlist_include_framerate: 'true', segment_preference: '4', sig: tok.signature, token: tok.value,
  })
  const usher = `https://usher.ttvnw.net/api/channel/hls/${encodeURIComponent(login)}.m3u8?${q}`
  const auto = viaRelay({ links: { Auto: proxyLink(API_URL, usher) } }).links.Auto
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 5000)
  let text = ''
  try {
    const r = await fetch(auto, tokenInit(auto, { cache: 'no-store', signal: ctrl.signal }))
    if (!r.ok) return null
    text = await r.text()
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
  const set = masterLinks(text)
  if (!Object.values(set.variants).some((v) => v.h > 0)) return null
  return { links: { Auto: auto, ...set.links }, variants: set.variants }
}

/** Qualités d'une liste maîtresse déjà passée par le proxy (ses adresses
 *  réécrites) : nommées comme le Worker (VIDEO, « chunked » → « Source »),
 *  avec hauteur, images par seconde et débit (variantInfo du Worker). */
export function masterLinks(text) {
  const links = {}
  const variants = {}
  let inf = null
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim()
    if (l.startsWith('#EXT-X-STREAM-INF')) inf = l
    else if (inf && l && !l.startsWith('#')) {
      const attr = (name) => (inf.match(new RegExp(`[:,]${name}="([^"]+)"`)) || [])[1]
      const group = attr('VIDEO') || attr('STABLE-VARIANT-ID') || attr('IVS-NAME') || ''
      const name = group === 'chunked' ? 'Source' : group
      if (name && !links[name]) {
        const num = (re) => Number((inf.match(re) || [])[1]) || 0
        links[name] = l
        variants[name] = { h: num(/[:,]RESOLUTION=\d+x(\d+)/), fps: Math.round(num(/[:,]FRAME-RATE=([\d.]+)/)), bw: num(/[:,]BANDWIDTH=(\d+)/) }
      }
      inf = null
    }
  }
  return { links, variants }
}

/** Source perso (Réglages → Lecteur, prefs.customSource ; demande de
 *  hippxrr) : l'adresse d'un serveur luminous-ttv à soi, que le Worker
 *  essaie à son rang dans l'ordre. Rend l'adresse nettoyée (sans « / »
 *  final), ou null : https seulement, un nom de domaine (ni adresse IP ni
 *  nom local), port 443, ni identifiants, ni requête, ni fragment — les
 *  mêmes règles que le Worker. */
export function customSourceBase(v) {
  if (typeof v !== 'string' || !v.trim() || v.length > 200) return null
  try {
    const u = new URL(v.trim())
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return null
    if (u.port && u.port !== '443') return null
    const host = u.hostname.toLowerCase()
    if (!host.includes('.') || /^[\d.]+$/.test(host) || host.startsWith('[')
      || /(^|\.)(localhost|local|internal|lan|home|arpa)$/.test(host)) return null
    return `https://${host}${u.pathname.replace(/\/+$/, '')}`
  } catch { return null }
}

/** Plusieurs sources perso (carte du 30/11) : « custom » (prefs.customSource)
 *  puis « custom2 » à « custom5 » (prefs.customSources, 4 au plus), comme
 *  les apps. */
export const CUSTOM_SOURCE_IDS = ['custom', 'custom2', 'custom3', 'custom4', 'custom5']
export const isCustomSource = (id) => CUSTOM_SOURCE_IDS.includes(id)

/** Adresse réglée et valable de la source perso `id`, ou null. */
export function customSourceFor(id, prefs = store.prefs) {
  const i = CUSTOM_SOURCE_IDS.indexOf(id)
  if (i < 0) return null
  return customSourceBase(i === 0 ? prefs.customSource : (Array.isArray(prefs.customSources) ? prefs.customSources[i - 1] : null))
}

/** Mon proxy (extension TwitchUnblock Connect 0.6.0) : « proxy » puis
 *  « proxy2 » à « proxy5 », les proxys réglés dans la fenêtre de l'extension,
 *  comme les apps. Le site n'en connaît que les numéros (`proxies` de son
 *  annonce, main.js → setExtProxies). */
export const PROXY_SOURCE_IDS = ['proxy', 'proxy2', 'proxy3', 'proxy4', 'proxy5']
export const isProxySource = (id) => PROXY_SOURCE_IDS.includes(id)
/** Numéro (1 à 5) d'une source « proxy… », null pour une autre. */
export const proxySlotOf = (id) => (isProxySource(id) ? PROXY_SOURCE_IDS.indexOf(id) + 1 : null)
let extProxies = []
/** Proxys que l'extension dit utilisables (numéros). true s'ils ont changé. */
export function setExtProxies(slots) {
  const ids = (Array.isArray(slots) ? slots : []).map((n) => PROXY_SOURCE_IDS[n - 1]).filter(Boolean)
  if (ids.join() === extProxies.join()) return false
  extProxies = ids
  return true
}
/** Sources « proxy… » utilisables en ce moment (dans l'ordre des numéros). */
export const extProxyIds = () => [...extProxies]

/** Sources du direct, dans l'ordre automatique : celui de la liste du Worker.
 *  Par défaut Moldavie (bg, test : le relais TwitchUnblock d'un second VPS, à
 *  Chisinau, prend jeton et playlists depuis la Moldavie), puis Twitch officiel. */
export let LIVE_SOURCES = sourceList.map((s) => s.id)
setSourceNames(sourceList)

// Une heure : la liste change rarement (réglée à la main dans /dashboard), et
// la relire à chaque retour sur l'onglet pesait ~5 000 requêtes par jour sur
// le Worker (décembre 2026). Un relais en panne la fait relire plus tôt.
const SOURCES_EVERY = 60 * 60_000
let sourcesAsked = 0
/** Relit la liste des sources du Worker : au démarrage et au retour sur la
 *  page (une heure au moins entre deux), et après l'échec d'un relais
 *  (`force`, 2 min). Pour les prochains directs ; celui qui joue n'est pas
 *  touché. */
export async function refreshSources({ force = false } = {}) {
  const now = Date.now()
  if (quotaPaused() || now - sourcesAsked < 2 * 60_000 || (!force && now - storedSources().at < SOURCES_EVERY)) return
  sourcesAsked = now
  try {
    const res = await fetch(`${API_URL}/api/sources`, { cache: 'no-cache' })
    const list = res.ok ? cleanSources((await res.json())?.sources) : null
    if (!list) return
    storeSources(list)
    if (JSON.stringify(list) === JSON.stringify(sourceList)) return
    sourceList = list
    for (const s of list) if (s.url) seenRelays.add(s.url)
    LIVE_SOURCES = list.map((s) => s.id)
    SOFIA_BASE = backupRelay()
    setSourceNames(list)
    window.dispatchEvent(new Event('tu-sources'))
  } catch {}
}
/** Proxys retirés le 18/11 (Luminous, PerfProd, nadeko/TTV.LOL) : ils
 *  laissaient passer des centaines de pubs par jour. Un ordre enregistré qui
 *  en contient encore date d'avant : il reprend l'ordre automatique (Ma
 *  source gardée). */
const RETIRED_SOURCES = new Set(['as', 'pp', 'al', 'al2', 'eu', 'eu2'])
/** Ordre choisi dans les réglages ; avant lui, une seule source préférée
 *  (`liveSource`), mise en tête. Une source inconnue (ou coupée) est ignorée,
 *  une nouvelle ajoutée à sa place (completeOrder) : toutes restent essayées.
 *  Un ordre jamais touché suit celui de la liste. */
export function liveSourceOrder(prefs = store.prefs) {
  let saved = Array.isArray(prefs.liveSourceOrder) ? prefs.liveSourceOrder
    : LIVE_SOURCES.includes(prefs.liveSource) ? [prefs.liveSource] : []
  if (saved.some((id) => RETIRED_SOURCES.has(id))) saved = saved.filter((id) => isCustomSource(id) || isProxySource(id))
  // Sources perso, quand une adresse valable est réglée : en tête tant
  // qu'on ne les a pas rangées ailleurs (dans l'ordre des réglages). Mon
  // proxy (extension) avant Ma source, comme l'app iPhone.
  const customs = CUSTOM_SOURCE_IDS.filter((id) => customSourceFor(id, prefs))
  const proxies = extProxyIds()
  const own = [...proxies, ...customs]
  return completeOrder([...own.filter((id) => !saved.includes(id)), ...saved], LIVE_SOURCES, (id) => own.includes(id))
}
/** Ordre choisi → prefs.liveSourceOrder (sources.js, orderToSave). */
export const sourceOrderToSave = (order) => orderToSave(order, LIVE_SOURCES)

export async function getVodLinks(id, { avoid = null } = {}) {
  const path = `/api/get-m3u8?id=${encodeURIComponent(id)}&proxy=true`
  let data
  try {
    data = viaRelay(await workerJson(path, { avoid }))
  } catch (e) {
    // Une vraie réponse d'un Worker (404 : VOD introuvable) n'est pas une
    // panne : les relais diraient la même chose.
    if (e?.status || e?.name === 'AbortError') throw e
    data = await vpsVodLinks(path, avoid)
    if (!data) throw e
  }
  return withoutUndecodableSource(data)
}

/** L'original d'une VOD (« Source », repris sur le CDN par le Worker au-dessus
 *  de 1080p : worker.js, cdnOriginal) en HEVC ou en AV1 que ce navigateur ne
 *  décode pas en matériel (hq.js, browserCodecs, comme les qualités
 *  supérieures des directs) est retiré d'avance, avec tout autre nom qui sert
 *  la même playlist (« Auto » du secours). Sinon la lecture partait dessus,
 *  puis l'écartait avec un avis, à chaque VOD d'une chaîne en 1440p. Sans
 *  codec connu (Worker d'avant, original en TS), rien ne change. */
async function withoutUndecodableSource(data) {
  const fam = videoFamily(data?.variants?.Source?.codecs)
  const url = data?.links?.Source
  if (!url || (fam !== 'h265' && fam !== 'av1')) return data
  if ((await browserCodecs()).includes(fam)) return data
  const links = Object.fromEntries(Object.entries(data.links).filter(([, u]) => u !== url))
  if (!Object.keys(links).length) return data
  console.info(`[TwitchUnblock] Original de la VOD en ${fam === 'av1' ? 'AV1' : 'HEVC'}, non décodé en matériel par ce navigateur : qualité retirée.`)
  const { Source: _dropped, ...variants } = data.variants
  return { ...data, links, variants }
}

/** Liens d'une VOD quand aucun Worker ne répond (quota du jour épuisé
 *  partout, « error code: 1027 », jusqu'à minuit UTC) : demandés aux relais
 *  des VPS, qui exécutent la même route (docker/relay.mjs, handleVodLinks) —
 *  liens par leur propre /api/proxy. Le relais principal d'abord, celui de
 *  Sofia s'il est en panne (écarté, ou sans réponse) ; `avoid`, celui qui
 *  vient de lâcher, n'est pas redemandé. null si aucun ne donne de liens ;
 *  un 404 (VOD introuvable) est une vraie réponse et remonte tel quel. */
async function vpsVodLinks(path, avoid = null) {
  const order = [RELAY_BASE, SOFIA_BASE]
  for (const base of order.filter((b, i, all) => b && b !== avoid && !isDown(b) && all.indexOf(b) === i)) {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 15_000)
    try {
      const res = await fetch(base + path, { cache: 'no-store', signal: ctrl.signal })
      // 404 en JSON : la route a répondu (VOD introuvable). Un 404 nu vient
      // d'un relais d'avant cette route : on passe au suivant.
      if (res.status === 404 && /json/i.test(res.headers.get('content-type') || '')) {
        const err = new Error('HTTP 404')
        err.status = 404
        throw err
      }
      if (!res.ok) continue
      const data = await res.json()
      noteProxyToken(base, data, res.url)
      if (!data?.links || !Object.keys(data.links).length) continue
      console.info(`[TwitchUnblock] Workers injoignables : liens de la VOD par le relais ${base === SOFIA_BASE ? 'de Sofia' : 'principal'}`)
      return data
    } catch (e) {
      if (e?.status) throw e
    } finally {
      clearTimeout(timer)
    }
  }
  return null
}

/** Adresse d'origine derrière un lien du proxy, pour les applis externes
 *  (et la sonde du son d'une VOD, relais de Sofia compris). */
export function directUrl(link) {
  try {
    const u = new URL(link)
    if ((proxyBaseOf(link) || vpsRelayOf(link)) && u.pathname === '/api/proxy') return u.searchParams.get('url') || link
  } catch {}
  return link
}

/**
 * Corrige les adresses relatives que le Worker ne réécrit pas.
 *
 * Twitch sert désormais ses VODs en fMP4, avec un segment d'initialisation
 * déclaré par `#EXT-X-MAP:URI="init-0.mp4"`. Le Worker réécrit les lignes de
 * segments mais pas les attributs URI des balises : le lecteur résolvait
 * donc `init-0.mp4` par rapport au Worker (`/api/init-0.mp4`, 404) et la
 * vidéo ne démarrait jamais. On renvoie ces adresses vers le proxy, à côté
 * de la playlist d'origine.
 */
export function fixProxiedUrl(url, playlistUrl) {
  try {
    const u = new URL(url)
    // Qui a servi la playlist : le relais vidéo, le Worker ou un secours.
    const base = proxyBaseOf(playlistUrl) ?? API_URL
    // Sous-playlists de direct (Luminous, playlist.ttvnw.net) laissées en
    // direct par le Worker : le navigateur s'y faisait refuser (403) et
    // « Auto » ne démarrait pas. La cause est l'en-tête Origin qu'il ajoute
    // (mesuré le 14/10), pas un jeton lié à l'adresse IP : le proxy reste.
    if (/(^|\.)playlist\.ttvnw\.net$|(^|\.)luminous\.dev$/.test(u.hostname)) {
      // Liste maîtresse lue sans proxy (« Auto » d'une source perso) : par le
      // relais vidéo, comme les autres playlists, s'il répond.
      const via = proxyBaseOf(playlistUrl) ?? (RELAY_BASE && !isDown(RELAY_BASE) ? RELAY_BASE : base)
      return proxyLink(via, url)
    }
    if (u.origin !== base || u.pathname === '/api/proxy') return url
    const source = new URL(playlistUrl).searchParams.get('url')
    if (!source) return url
    const name = u.pathname.replace(/^\/api\//, '').replace(/^\//, '')
    const target = new URL(name + u.search, source).href
    return proxyLink(base, target, true)
  } catch {
    return url
  }
}

// ── Notifications de live (Web Push) : Worker principal (base D1) ─────────
async function pushPost(path, body) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    throw err
  }
  return res.json()
}

/** Clé publique VAPID du Worker (base64url). */
export async function pushKey() {
  const res = await fetch(`${API_URL}/api/push/key`, { cache: 'no-store' })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return (await res.json()).key
}
/** `replaces` : adresse de l'abonnement précédent, effacé par le Worker. */
export const pushSubscribe = (subscription, channels, lang, replaces = '') =>
  pushPost('/api/push/subscribe', { subscription, channels, lang, ...(replaces ? { replaces } : {}) })
export const pushUnsubscribe = (subscription) => pushPost('/api/push/unsubscribe', { subscription })
export const pushTest = (subscription, lang) => pushPost('/api/push/test', { subscription, lang })

/** Retour (bug, idée) : rangé par le Worker principal (base D1), qui le
 *  transmet aussi sur Discord. Rend `{ id, token }` : le jeton permet de
 *  suivre la discussion. Lève avec `status` en cas de refus.
 *  Signé avec le compte Twitch : le jeton du compte part avec, le Worker
 *  vérifie le login et rattache le retour au compte (feedbackMine). */
export async function sendFeedback(body) {
  return feedbackPost('/api/feedback', body, body?.nameSource === 'twitch' ? authHeader() : {})
}

/** Retours signés avec ce compte Twitch, d'ici ou d'un autre appareil :
 *  `{ items: [{ id, token, at, kind, status, thread… }] }` (jeton d'accès
 *  propre au compte). Lève avec `status` (401 sans compte, 404 tant que le
 *  Worker n'a pas la route). */
export async function feedbackMine() {
  return feedbackPost('/api/feedback/mine?testStatus=1', {}, authHeader())
}

/** État et messages des retours envoyés depuis ce navigateur. */
export async function feedbackThreads(items) {
  return feedbackPost('/api/feedback/thread?testStatus=1', { items })
}

/** Réponse de la personne dans sa discussion. */
export async function replyFeedback(body) {
  return feedbackPost('/api/feedback/reply?testStatus=1', body)
}

/** Photo d'une discussion (le jeton du retour en donne l'accès). */
export function feedbackPhotoUrl(id, n, token) {
  return `${API_URL}/api/feedback/photo?id=${encodeURIComponent(id)}&n=${Number(n)}&token=${encodeURIComponent(token)}`
}

async function feedbackPost(path, body, headers = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    cache: 'no-store',
  })
  if (!res.ok) {
    const err = new Error(`HTTP ${res.status}`)
    err.status = res.status
    // Réponse faite seulement de captures, refusées (limite du jour) : le
    // Worker le précise, le message affiché n'est pas « trop de messages ».
    const data = await res.json().catch(() => null)
    err.photosDropped = data?.photosDropped || 0
    // Discussion fermée par le développeur, ou pleine.
    err.closed = Boolean(data?.closed)
    err.full = Boolean(data?.full)
    throw err
  }
  return res.json()
}

// VODs d'une chaîne : en GQL depuis le navigateur, comme les autres listes.
// La route du Worker ne sait pas donner la suite (curseur de fin nul pour
// les vidéos, Client-ID web) ; elle ne sert plus que de repli pour la
// page 1, et elle épargne une requête Worker par page de chaîne.
const CHANNEL_VODS_Q = `query($l: String!, $after: Cursor) { user(login: $l) { profileImageURL(width: 70)
  videos(first: 100, type: ARCHIVE, sort: TIME, after: $after) {
    edges { cursor node { id title publishedAt lengthSeconds viewCount previewThumbnailURL(height: 180, width: 320) } }
    pageInfo { hasNextPage }
  } } }`
const vodsFrom = (conn) => ({
  videos: (conn?.edges ?? []).map((e) => e?.node).filter((v) => v?.id),
  after: nextCursor(conn),
  more: Boolean(conn?.pageInfo?.hasNextPage),
})

/** Les 100 dernières VODs d'une chaîne : { videos, avatar, pagination,
 *  after, more } — `after` pour la suite (getChannelVideosAfter), `more`
 *  si Twitch en a d'autres. null si la chaîne n'existe pas. Twitch
 *  injoignable depuis le navigateur : la route du Worker, sans suite. */
export async function getChannelVideos(login) {
  let data
  try {
    data = await gql(CHANNEL_VODS_Q, { l: login, after: null })
  } catch {
    const w = await workerJson(`/api/get-channel-videos?name=${encodeURIComponent(login)}`)
    return { ...w, after: null, more: Boolean(w?.pagination?.hasNextPage) }
  }
  const u = data?.user
  if (!u) return null
  const page = vodsFrom(u.videos)
  return { ...page, avatar: u.profileImageURL ?? '', pagination: { hasNextPage: page.more } }
}

/** VODs suivantes, sans compte (gqlNext) : { videos, after, more, refused }.
 *  Lève sur une panne réseau. */
export async function getChannelVideosAfter(login, after) {
  const r = await gqlNext(CHANNEL_VODS_Q, { l: login, after })
  const page = vodsFrom(r.data?.user?.videos)
  return { ...page, more: page.more || r.refused, refused: r.refused }
}

// Jeux de chaque VOD, chapitres compris (filtre par jeu de la page d'une
// chaîne). Le champ `game` d'une VOD n'est que sa première catégorie : une
// VOD lancée sur « Just Chatting » puis passée sur un jeu n'y montre que
// « Just Chatting » (sur 100 VODs d'une chaîne, 16 jeux par `game`, 91 par
// les chapitres, 18/11). Ses chapitres (moments VIDEO_CHAPTER_MARKERS) les
// donnent tous, comme le filtre de Twitch (`options: { gameIDs }`, qui
// garde aussi une VOD où le jeu ne passe qu'en cours de route). À part de
// CHANNEL_VODS_Q, qui reste aussi léger qu'avant (+50 % de poids avec les
// chapitres) : même liste, même curseur, demandée à côté.
const CHANNEL_VOD_GAMES_Q = `query($l: String!, $after: Cursor) { user(login: $l) {
  videos(first: 100, type: ARCHIVE, sort: TIME, after: $after) {
    edges { node { id game { id displayName }
      moments(first: 25, momentRequestType: VIDEO_CHAPTER_MARKERS) { edges { node { details { ... on GameChangeMomentDetails { game { id displayName } } } } } } } }
  } } }`

/** Jeux de chaque VOD d'une page de la liste (même `after` que
 *  getChannelVideos / getChannelVideosAfter) : Map id de VOD → [{ id, name }],
 *  dans l'ordre où ils passent. Page 1 avec le Client-ID web, la suite sans
 *  compte (gqlNext). null si Twitch ne les donne pas (refus, requête en
 *  erreur : pas de jeux à moitié). Lève sur une panne réseau. */
export async function getChannelVideoGames(login, after = null) {
  let data
  if (after) {
    const r = await gqlNext(CHANNEL_VOD_GAMES_Q, { l: login, after })
    if (r.refused) return null
    data = r.data
  } else {
    const r = await gqlRaw(CHANNEL_VOD_GAMES_Q, { l: login, after: null })
    if (r?.errors?.length) return null
    data = r?.data
  }
  const edges = data?.user?.videos?.edges
  if (!Array.isArray(edges)) return null
  const out = new Map()
  for (const e of edges) {
    const v = e?.node
    if (!v?.id) continue
    const games = new Map()
    for (const g of [v.game, ...(v.moments?.edges ?? []).map((m) => m?.node?.details?.game)]) {
      const id = g?.id ? String(g.id) : ''
      if (id && !games.has(id)) games.set(id, { id, name: String(g.displayName || id) })
    }
    out.set(String(v.id), [...games.values()])
  }
  return out
}

// ── Récupération de VODs supprimées ──────────────────────────────────────────
// Tout passe par le Worker : le navigateur ne peut joindre ni la source de
// métadonnées ni le CDN de Twitch (CORS).
export function getRecoverableStreams(channel) {
  return workerJson(`/api/recover-list?channel=${encodeURIComponent(channel)}`)
}
/** Liens d'une diffusion supprimée, ou lève (404) si le CDN ne la sert plus. */
export async function resolveRecovery(login, streamID, epoch) {
  return viaRelay(await workerJson(`/api/recover-resolve?login=${encodeURIComponent(login)}&streamID=${encodeURIComponent(streamID)}&epoch=${encodeURIComponent(epoch)}`))
}

// La sauvegarde exige le jeton Twitch de son propriétaire : le Worker le fait
// confirmer par Twitch et vérifie qu'il correspond à l'identifiant.
const authHeader = () => (store.token ? { Authorization: `Bearer ${store.token}` } : {})

export async function syncPull(userId) {
  try {
    // Au plus 8 s : l'ouverture de la page attend la synchro (adoptToken).
    return await json(`${API_URL}/api/sync/get?userId=${encodeURIComponent(userId)}`, { headers: authHeader(), signal: AbortSignal.timeout?.(8000) })
  } catch {
    return null
  }
}

/** Envoi qui peut finir après la fermeture de l'onglet (keepalive) : le
 *  navigateur le borne à 64 Ko pour tous les envois en cours, en octets. La
 *  longueur comptait les caractères (un accent pèse deux octets) ; la marge
 *  laisse aussi passer la sauvegarde et les réglages partis ensemble. */
const keepaliveOk = (body) => new TextEncoder().encode(body).length < 30_000

/** Réponse du Worker (`{ success, gens }`) s'il a gardé la sauvegarde,
 *  false sinon. */
export async function syncPush(userId, data) {
  try {
    const body = JSON.stringify({ userId, data })
    const res = await fetch(`${API_URL}/api/sync/post`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body,
      // Permet à l'envoi de finir quand l'onglet se ferme (limite : 64 Ko).
      keepalive: keepaliveOk(body),
    })
    if (!res.ok) return false
    return await res.json().catch(() => ({}))
  } catch { return false /* la sauvegarde distante est un plus, pas une dépendance */ }
}

/** Réglages synchronisés du compte (voir main.js) : { v, sections }, ou
 *  null si le Worker n'a pas pu les rendre. */
export async function prefsPull(userId) {
  try {
    return await json(`${API_URL}/api/sync/prefs?userId=${encodeURIComponent(userId)}`, { headers: authHeader(), signal: AbortSignal.timeout?.(8000) })
  } catch {
    return null
  }
}

/** Envoie des sections ({ nom: { at, data } }). Réponse du Worker
 *  ({ accepted, sections }), ou null en cas d'échec. */
export async function prefsPush(userId, sections) {
  try {
    const body = JSON.stringify({ userId, sections })
    const res = await fetch(`${API_URL}/api/sync/prefs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeader() },
      body,
      // L'envoi finit même si l'onglet se ferme (limite : 64 Ko).
      keepalive: keepaliveOk(body),
    })
    return res.ok ? await res.json() : null
  } catch { return null }
}

// ── Helix (compte connecté) ────────────────────────────────────────────────
function helix(path) {
  return json(`https://api.twitch.tv/helix/${path}`, {
    headers: { Authorization: `Bearer ${store.token}`, 'Client-Id': HELIX_CLIENT_ID },
  })
}

/** Vérifie le jeton et renvoie son titulaire et ses droits. `null` = expiré
 *  ou révoqué ; `offline` = Twitch n'a pas répondu (réseau, panne, plus de
 *  8 s : id.twitch.tv filtré laissait la page en suspens). */
export async function validateToken(token) {
  const offline = { userId: null, login: null, scopes: [], offline: true }
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 8000)
  try {
    const res = await fetch('https://id.twitch.tv/oauth2/validate', {
      headers: { Authorization: `OAuth ${token}` },
      signal: ctrl.signal,
    })
    // Une panne de Twitch ne dit rien du jeton : on ne déconnecte pas.
    if (res.status >= 500 || res.status === 429) return offline
    if (!res.ok) return null
    const v = await res.json()
    return { userId: v.user_id, login: v.login, scopes: v.scopes ?? [] }
  } catch {
    // Hors ligne : on ne déconnecte pas pour autant.
    return offline
  } finally {
    clearTimeout(timer)
  }
}

export async function getMe() {
  const data = await helix('users')
  return data?.data?.[0] ?? null
}

// ── Modération du chat (compte modérateur de la chaîne) ────────────────────
/** Appel Helix des outils de modération : la réponse et son statut, sans
 *  lever d'erreur — le chat dit lui-même ce qui n'a pas marché (droits
 *  manquants, pas modérateur, déjà banni…). */
async function helixSend(method, path, body) {
  const place = `api.twitch.tv/helix/${path.split('?')[0]}`
  try {
    const res = await fetch(`https://api.twitch.tv/helix/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${store.token}`,
        'Client-Id': HELIX_CLIENT_ID,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = res.status === 204 ? null : await res.json().catch(() => null)
    if (!res.ok) logError('réseau', `${place} → HTTP ${res.status}`)
    return { ok: res.ok, status: res.status, message: String(data?.message ?? ''), data }
  } catch (e) {
    logError('réseau', `${place} : ${e?.message || e}`)
    return { ok: false, status: 0, message: String(e?.message || e), data: null }
  }
}

/** Personnes présentes dans le chat (Helix) : Twitch ne la donne qu'à la
 *  chaîne et à ses modérateurs (droit moderator:read:chatters). Par pages
 *  de 1000, au plus `max` ; `total` = le compte de Twitch. */
export async function getChatters(broadcasterId, moderatorId, max = 5000) {
  const users = []
  let total = 0
  let after = ''
  do {
    const q = new URLSearchParams({ broadcaster_id: broadcasterId, moderator_id: moderatorId, first: '1000' })
    if (after) q.set('after', after)
    const r = await helixSend('GET', `chat/chatters?${q}`)
    if (!r.ok) return users.length ? { users, total } : { error: true, status: r.status, message: r.message }
    total = Number(r.data?.total) || total
    for (const u of r.data?.data ?? []) if (u?.user_login) users.push({ login: u.user_login, name: u.user_name || u.user_login, id: u.user_id })
    after = r.data?.pagination?.cursor ?? ''
  } while (after && users.length < max)
  return { users, total: Math.max(total, users.length) }
}

/** Exclut un moment (`seconds`, 1 s à 14 jours) ou bannit (sans durée)
 *  quelqu'un du chat de la chaîne. */
export function banUser(broadcasterId, moderatorId, userId, seconds) {
  const q = new URLSearchParams({ broadcaster_id: broadcasterId, moderator_id: moderatorId })
  return helixSend('POST', `moderation/bans?${q}`, { data: { user_id: userId, ...(seconds ? { duration: seconds } : {}) } })
}

/** Lève un bannissement ou une exclusion. */
export function unbanUser(broadcasterId, moderatorId, userId) {
  const q = new URLSearchParams({ broadcaster_id: broadcasterId, moderator_id: moderatorId, user_id: userId })
  return helixSend('DELETE', `moderation/bans?${q}`)
}

/** Retire un message du chat (moins de 6 h, pas d'un modérateur). */
export function deleteChatMessage(broadcasterId, moderatorId, messageId) {
  const q = new URLSearchParams({ broadcaster_id: broadcasterId, moderator_id: moderatorId, message_id: messageId })
  return helixSend('DELETE', `moderation/chat?${q}`)
}

/** Identifiant Twitch d'un pseudo (GQL public), ou null. */
export async function getUserId(login) {
  const d = await gql('query($l: String!) { user(login: $l) { id } }', { l: login }).catch(() => null)
  return d?.user?.id ?? null
}

/** VIPs d'une chaîne (GQL public, au plus 100). Les modérateurs, eux, ne
 *  sont pas publics : le chat les reconnaît à leur badge. */
export async function getChannelVips(login) {
  const d = await gql('query($l: String!) { user(login: $l) { vips(first: 100) { edges { node { id login displayName } } } } }', { l: login }).catch(() => null)
  return (d?.user?.vips?.edges ?? []).map((e) => e?.node).filter((n) => n?.login)
}

export async function getFollowedStreams(userId) {
  const data = await helix(`streams/followed?user_id=${encodeURIComponent(userId)}&first=40`)
  const streams = (data?.data ?? []).map(streamFromHelix)
  // Helix ne donne pas les photos de profil : complétées en une requête.
  const avatars = await getAvatars(streams.map((s) => s.login))
  for (const s of streams) s.avatar = avatars[s.login] ?? ''
  return streams
}

/** Posé à la déconnexion, jamais retiré : dès lors, Twitch montre sa page
 *  d'autorisation (avec « Ce n'est pas vous ? ») au lieu de reconnecter en
 *  silence le compte dont il se souvient — impossible, sinon, de passer sur
 *  un autre compte. */
export const FORCE_VERIFY_KEY = 'tu_force_verify'

/** `mod` : droits de modération en plus (bouton « Activer les outils de
 *  modération » du chat), redemandés ensuite à chaque connexion tant que le
 *  compte les garde (MOD_TOOLS_KEY). */
export function loginUrl({ chooseAccount = false, mod = false } = {}) {
  // Valeur aléatoire vérifiée au retour (index.html et main.js).
  const state = crypto.randomUUID?.() ?? String(Math.random()).slice(2) + Date.now()
  try { localStorage.setItem('tu_oauth_state', state) } catch {}
  let verify = chooseAccount
  try { verify ||= localStorage.getItem(FORCE_VERIFY_KEY) === '1' } catch {}
  let modTools = mod
  try { modTools ||= localStorage.getItem(MOD_TOOLS_KEY) === '1' } catch {}
  const params = new URLSearchParams({
    state,
    client_id: HELIX_CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'token',
    scope: (modTools ? [...SCOPES, ...MOD_SCOPES] : SCOPES).join(' '),
  })
  if (verify) params.set('force_verify', 'true')
  return `https://id.twitch.tv/oauth2/authorize?${params}`
}

// ── Clips ──────────────────────────────────────────────────────────────────
/** Clips d'une chaîne, les plus vus sur la période (LAST_DAY, LAST_WEEK,
 *  LAST_MONTH, ALL_TIME). */
/** Highlights d'une chaîne (les 50 plus récents). */
export async function getHighlights(login) {
  const data = await gql(`query($l: String!) { user(login: $l) {
    videos(first: 50, type: HIGHLIGHT, sort: TIME) { edges { node {
      id title lengthSeconds createdAt publishedAt viewCount previewThumbnailURL(width: 320, height: 180)
    } } }
  } }`, { l: login })
  return (data?.user?.videos?.edges ?? []).map((e) => e.node).filter((v) => v?.id)
}

/** Playlists (collections) d'une chaîne, avec leurs vidéos — vides exclues. */
export async function getCollections(login) {
  const data = await gql(`query($l: String!) {
    user(login: $l) { collections(first: 20) { edges { node {
      id title description
      items(first: 50) { totalCount edges { node { ... on Video {
        id title lengthSeconds createdAt viewCount
        previewThumbnailURL(width: 320, height: 180)
      } } } }
    } } } }
  }`, { l: login })
  return (data?.user?.collections?.edges ?? [])
    .map((e) => e.node)
    .filter(Boolean)
    .map((c) => ({ ...c, videos: (c.items?.edges ?? []).map((e) => e.node).filter((v) => v?.id), total: c.items?.totalCount ?? 0 }))
    .filter((c) => c.videos.length)
}

const CLIP_PERIOD_DAYS = { LAST_DAY: 1, LAST_WEEK: 7, LAST_MONTH: 30 }
const clipFromHelix = (c) => ({
  slug: c.id, title: c.title ?? '', viewCount: c.view_count ?? 0, durationSeconds: c.duration ?? 0,
  createdAt: c.created_at ?? null, thumbnailURL: c.thumbnail_url ?? '', curator: { displayName: c.creator_name ?? '' },
})

/** Clips les plus vus d'une chaîne sur la période, par tranches de 24.
 *  { items, cursor, locked } — même pagination que les catégories
 *  (servePage) : les 100 premiers, puis la suite sans compte (gqlNext) ;
 *  si Twitch la refuse, Helix continue avec le compte (il lui faut l'id
 *  de la chaîne). */
export async function getClips(login, period = 'LAST_WEEK', cursor = null, broadcasterId = null) {
  const helixFrom = (c) => {
    if (!c.broadcasterId) return { items: [], cursor: null }
    const days = CLIP_PERIOD_DAYS[period]
    const now = new Date()
    // Sans date de fin, Helix s'arrête une semaine après le début.
    const range = days ? `&started_at=${new Date(now - days * 86_400_000).toISOString()}&ended_at=${now.toISOString()}` : ''
    return helixMore(c, `clips?broadcaster_id=${encodeURIComponent(c.broadcasterId)}${range}`, clipFromHelix, (x) => x.slug, 24)
  }
  const q = `query($l: String!, $p: ClipsPeriod, $after: Cursor) {
    user(login: $l) { clips(first: 100, after: $after, criteria: { period: $p, sort: VIEWS_DESC }) { edges { cursor node {
      slug title viewCount durationSeconds createdAt thumbnailURL(width: 480, height: 272)
      curator { displayName }
    } } pageInfo { hasNextPage } } }
  }`
  const from = (data) => ({ items: (data?.user?.clips?.edges ?? []).map((e) => e?.node).filter((c) => c?.slug), next: nextCursor(data?.user?.clips) })
  if (cursor?.rest?.length) return servePage(cursor, 24)
  if (cursor?.next && !cursor.blocked) {
    return gqlMore(cursor, async (after) => {
      const r = await gqlNext(q, { l: login, p: period, after })
      return { ...from(r.data), refused: r.refused }
    }, (c) => c.slug, 24, helixFrom)
  }
  if (cursor) return helixFrom(cursor)
  const data = await gql(q, { l: login, p: period, after: null })
  const { items, next } = from(data)
  return servePage({ rest: items, seen: new Set(items.map((c) => c.slug)), more: Boolean(data?.user?.clips?.pageInfo?.hasNextPage), next, after: null, broadcasterId }, 24)
}

/** Fiche « À propos » d'une chaîne : description, followers, réseaux et
 *  panneaux (image, lien, texte), comme sous le lecteur de Twitch. */
export async function getChannelAbout(login) {
  const data = await gql(`query($l: String!) { user(login: $l) {
    description followers { totalCount }
    channel { socialMedias { name title url } }
    panels { id type ... on DefaultPanel { title imageURL linkURL description } }
  } }`, { l: login })
  const u = data?.user
  if (!u) return null
  return {
    description: u.description ?? '',
    followers: u.followers?.totalCount ?? null,
    socials: (u.channel?.socialMedias ?? []).filter((s) => /^https?:\/\//i.test(s?.url ?? '')),
    panels: (u.panels ?? []).filter((p) => p?.type === 'DEFAULT' && (p.title || p.imageURL || p.description)),
  }
}

// ── Planning d'une chaîne ──────────────────────────────────────────────────
// Fenêtre : douze heures en arrière (un créneau en cours), quatre semaines
// devant, comme dans l'app.
const SCHEDULE_BACK = 12 * 3_600_000
const SCHEDULE_AHEAD = 28 * 86_400_000
const noSchedule = () => ({ segments: [], vacation: null })

/**
 * Planning d'une chaîne : ses créneaux à venir et ses vacances. Connecté,
 * Helix `schedule` (documenté : créneaux répétés, annulés, vacances) ; sans
 * compte, ou s'il échoue, GQL public ; s'il refuse la requête, l'export
 * iCalendar de Helix, public lui aussi. Les trois acceptent les appels du
 * navigateur (CORS) : pas de détour par le Worker.
 * { segments: [{ id, start, end, title, category, categoryId, recurring,
 * canceled }], vacation: { start, end } | null }, dates en ms — vide pour
 * une chaîne sans planning ; null si rien n'a répondu.
 */
export async function getChannelSchedule(login, channelId = null) {
  const id = /^\d{1,20}$/.test(String(channelId ?? '')) ? String(channelId) : ''
  if (store.token && id) {
    const s = await helixSchedule(id).catch(() => null)
    if (s) return s
  }
  const s = await gqlSchedule(login).catch(() => null)
  if (s || !id) return s
  return icalSchedule(id).catch(() => null)
}

/** Créneaux de la fenêtre, triés et sans doublon ; vacances pas encore
 *  finies, sinon null. */
function finishSchedule(list, vacation, now = Date.now()) {
  const seen = new Set()
  const segments = list
    .filter((s) => Number.isFinite(s.start) && (s.end ?? s.start + 3_600_000) > now - SCHEDULE_BACK && s.start < now + SCHEDULE_AHEAD)
    .filter((s) => {
      const key = `${s.id}|${s.start}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .sort((a, b) => a.start - b.start)
  const ok = vacation && Number.isFinite(vacation.start) && Number.isFinite(vacation.end) && vacation.end > now
  return { segments, vacation: ok ? vacation : null }
}

/** Planning par Helix, avec le jeton du compte. 404 : pas de planning — la
 *  plupart des chaînes, rien à noter au journal (d'où ce fetch à part).
 *  null si Twitch refuse (jeton expiré…). */
async function helixSchedule(id) {
  const res = await fetch(`https://api.twitch.tv/helix/schedule?broadcaster_id=${id}&first=25`, {
    headers: { Authorization: `Bearer ${store.token}`, 'Client-Id': HELIX_CLIENT_ID },
  })
  if (res.status === 404) return noSchedule()
  if (!res.ok) return null
  const d = (await res.json())?.data
  if (!d) return null
  const segments = (d.segments ?? []).map((s) => ({
    id: s.id ?? '',
    start: Date.parse(s.start_time),
    end: Date.parse(s.end_time) || null,
    title: s.title ?? '',
    category: s.category?.name ?? '',
    categoryId: s.category?.id ?? '',
    recurring: Boolean(s.is_recurring),
    // Annulé par le streamer, ou pendant ses vacances.
    canceled: Boolean(s.canceled_until),
  }))
  const v = d.vacation
  return finishSchedule(segments, v ? { start: Date.parse(v.start_time), end: Date.parse(v.end_time) } : null)
}

/** Planning par GQL public : `segments(relativeDate:)` rend la semaine qui
 *  contient la date. Twitch n'en sert qu'une par requête HTTP et par chaîne
 *  (plusieurs alias, ou un lot, en rendent une seule, au hasard) : une
 *  requête par semaine : celle en cours, puis les trois suivantes en
 *  parallèle. Pas de « répété » dans GQL, mais `repeatEndsAfterCount` vaut
 *  1 pour un créneau unique (0 : répété sans fin). Les vacances sont son
 *  « interruption ». null si Twitch refuse la requête ; chaîne sans
 *  planning : vide. */
async function gqlSchedule(login) {
  const now = Date.now()
  const fields = 'id startAt endAt title isCancelled repeatEndsAfterCount categories { id displayName }'
  // Dates calculées ici, jamais saisies : écrites dans la requête, leur type
  // GQL n'a pas à être nommé.
  const week = (k, extra = '') => gqlRaw(`query($l: String!) { user(login: $l) { channel { schedule {
    ${extra}
    segments(relativeDate: "${new Date(now + k * 7 * 86_400_000).toISOString()}") { ${fields} }
  } } } }`, { l: login })
  const first = await week(0, 'nextSegment { id } interruption { startAt endAt }')
  if (first?.errors?.length) return null
  const sched = first?.data?.user?.channel?.schedule
  if (!sched) return noSchedule()
  // Ni prochain live ni vacances (la plupart des chaînes) : les semaines
  // suivantes n'ont rien à dire.
  const rest = sched.nextSegment || sched.interruption ? await Promise.all([1, 2, 3].map((k) => week(k))) : []
  if (rest.some((r) => r?.errors?.length)) return null
  const segments = [first, ...rest].flatMap((r) => r?.data?.user?.channel?.schedule?.segments ?? []).filter((s) => s?.startAt).map((s) => ({
    id: s.id ?? '',
    start: Date.parse(s.startAt),
    end: Date.parse(s.endAt) || null,
    title: s.title ?? '',
    category: s.categories?.[0]?.displayName ?? '',
    categoryId: s.categories?.[0]?.id ?? '',
    recurring: s.repeatEndsAfterCount != null && s.repeatEndsAfterCount !== 1,
    canceled: Boolean(s.isCancelled),
  }))
  const v = sched.interruption
  return finishSchedule(segments, v ? { start: Date.parse(v.startAt), end: Date.parse(v.endAt) } : null, now)
}

/** Planning par l'export iCalendar de Helix, public (sans jeton) : créneaux
 *  répétés compris (RRULE). Les vacances n'y sont qu'un texte : ignorées.
 *  404 : pas de planning. */
async function icalSchedule(id) {
  const res = await fetch(`https://api.twitch.tv/helix/schedule/icalendar?broadcaster_id=${id}`)
  if (res.status === 404) return noSchedule()
  if (!res.ok) return null
  return parseICal(await res.text())
}

/** Créneaux d'un calendrier iCalendar (RFC 5545) : chaque VEVENT, et ses
 *  répétitions dans la fenêtre. */
function parseICal(text, now = Date.now()) {
  // Lignes repliées (RFC 5545, 3.1) : une ligne qui commence par une espace
  // ou une tabulation prolonge la précédente.
  const lines = String(text).replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const segments = []
  let ev = null
  for (const line of lines) {
    const upper = line.trim().toUpperCase()
    if (upper === 'BEGIN:VEVENT') { ev = { EXDATE: [] }; continue }
    if (upper === 'END:VEVENT') {
      if (ev) segments.push(...icalOccurrences(ev, now))
      ev = null
      continue
    }
    const colon = line.indexOf(':')
    if (!ev || colon < 0) continue
    const [name, ...params] = line.slice(0, colon).split(';')
    const tzid = params.find((p) => /^TZID=/i.test(p))?.slice(5).replace(/"/g, '') ?? ''
    const value = line.slice(colon + 1)
    if (name.toUpperCase() === 'EXDATE') ev.EXDATE.push(...value.split(',').map((v) => icalDate(v, tzid)).filter(Number.isFinite))
    else ev[name.toUpperCase()] = { tzid, value }
  }
  return finishSchedule(segments, null, now)
}

/** Occurrences d'un VEVENT dans la fenêtre : lui seul, ou ses répétitions
 *  (RRULE quotidienne ou hebdomadaire ; dates exclues par EXDATE), à la
 *  même heure de son fuseau d'une semaine à l'autre, heure d'été comprise. */
function icalOccurrences(ev, now) {
  const start = ev.DTSTART && icalParts(ev.DTSTART.value)
  if (!start) return []
  const tz = ev.DTSTART.value.trim().endsWith('Z') ? 'UTC' : icalZone(ev.DTSTART.tzid)
  const first = zonedTime(start, tz)
  const end = ev.DTEND ? icalDate(ev.DTEND.value, ev.DTEND.tzid) : NaN
  const length = Number.isFinite(end) && end > first ? end - first : null
  const uid = ev.UID?.value ?? ''
  const base = { title: icalText(ev.SUMMARY?.value), category: icalText(ev.CATEGORIES?.value), categoryId: '', canceled: /^CANCELLED$/i.test(ev.STATUS?.value?.trim() ?? '') }
  const at = (ms, recurring) => ({ ...base, id: `${uid}-${ms}`, start: ms, end: length != null ? ms + length : null, recurring })
  // Règle de répétition : FREQ, INTERVAL, COUNT, UNTIL.
  const rule = {}
  for (const part of String(ev.RRULE?.value ?? '').split(';')) {
    const [k, v] = part.split('=')
    if (k && v) rule[k.toUpperCase()] = v
  }
  const step = { DAILY: 1, WEEKLY: 7 }[String(rule.FREQ ?? '').toUpperCase()]
  if (!step) return [at(first, false)]
  const days = step * Math.max(1, Number(rule.INTERVAL) || 1)
  const count = Number(rule.COUNT) || Infinity
  const until = rule.UNTIL ? icalDate(rule.UNTIL, ev.DTSTART.tzid) : NaN
  const from = now - SCHEDULE_BACK
  const out = []
  // Droit vers la fenêtre, sans parcourir des années de répétitions.
  for (let k = Math.max(0, Math.floor((from - first) / (days * 86_400_000)) - 1); k < count && out.length < 60; k++) {
    const ms = zonedTime({ ...start, d: start.d + k * days }, tz)
    if (ms >= now + SCHEDULE_AHEAD || ms > until) break
    if ((length ?? 3_600_000) + ms > from && !ev.EXDATE.some((x) => Math.abs(x - ms) < 60_000)) out.push(at(ms, true))
  }
  return out
}

/** « 20261020T200000Z », « 20261020T200000 » ou « 20261020 » → ses parties. */
function icalParts(raw) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?Z?$/.exec(String(raw ?? '').trim())
  return m ? { y: +m[1], mo: +m[2] - 1, d: +m[3], h: +(m[4] ?? 0), mi: +(m[5] ?? 0), s: +(m[6] ?? 0) } : null
}

/** Date iCalendar → ms : UTC pour « …Z », sinon l'heure du fuseau TZID. */
function icalDate(raw, tzid) {
  const p = icalParts(raw)
  return p ? zonedTime(p, String(raw).trim().endsWith('Z') ? 'UTC' : icalZone(tzid)) : NaN
}

/** Texte iCalendar : « \, », « \; » et « \\ » rendus, retours à la ligne en espaces. */
const icalText = (raw) => String(raw ?? '').replace(/\\([nN])|\\(.)/g, (_, n, c) => (n ? ' ' : c)).trim()

/** Format d'heure par fuseau, pour zoneOffset (créé une fois chacun). */
const zoneFormats = new Map()
const zoneFormat = (tz) => {
  if (!zoneFormats.has(tz)) {
    zoneFormats.set(tz, new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
    }))
  }
  return zoneFormats.get(tz)
}

/** Fuseau d'un TZID (« /Europe/Paris » chez Twitch, barre de tête comprise),
 *  UTC s'il est inconnu. */
function icalZone(tzid) {
  const known = (z) => { try { zoneFormat(z); return true } catch { return false } }
  const id = String(tzid ?? '').replace(/^\//, '')
  if (id && known(id)) return id
  // Préfixe d'éditeur (« /mozilla.org/…/Europe/Paris ») : les deux derniers éléments.
  const tail = id.split('/').slice(-2).join('/')
  return tail && known(tail) ? tail : 'UTC'
}

/** Décalage du fuseau `tz` à l'instant `ms` (heure locale − UTC, en ms). */
function zoneOffset(ms, tz) {
  const p = {}
  for (const x of zoneFormat(tz).formatToParts(ms)) p[x.type] = Number(x.value)
  return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(ms / 1000) * 1000
}

/** Heure `p` du fuseau `tz` → ms. Deux passes : le décalage retenu est celui
 *  de l'instant obtenu (passage à l'heure d'été). */
function zonedTime(p, tz) {
  const wall = Date.UTC(p.y, p.mo, p.d, p.h, p.mi, p.s)
  if (tz === 'UTC') return wall
  return wall - zoneOffset(wall - zoneOffset(wall, tz), tz)
}

/** Un clip prêt à lire : MP4 signé, et de quoi rejouer le chat de la VOD
 *  d'origine à cet instant quand elle existe encore. */
export async function getClip(slug) {
  const data = await gql(`query($s: ID!) { clip(slug: $s) {
    slug title viewCount durationSeconds createdAt
    broadcaster { id login displayName profileImageURL(width: 70) }
    game { id displayName }
    video { id } videoOffsetSeconds
    playbackAccessToken(params: { platform: "web", playerType: "site", playerBackend: "mediaplayer" }) { signature value }
    videoQualities { quality frameRate sourceURL }
    assets { type videoQualities { quality frameRate sourceURL } }
  } }`, { s: slug })
  const c = data?.clip
  // Depuis décembre 2026, `videoQualities` ne donne plus qu'une adresse
  // commune à toutes les qualités, sans « .mp4 » (…/landscape) : le lecteur
  // n'y reconnaissait plus un clip. Les fichiers par qualité
  // (…/h264/1080/index.mp4) sont dans `assets` : l'original (SOURCE) d'abord,
  // sinon la version recadrée, sinon l'ancienne liste.
  const assets = c?.assets ?? []
  const qualities = [assets.find((a) => a?.type === 'SOURCE'), ...assets]
    .map((a) => a?.videoQualities).find((list) => list?.length) ?? c?.videoQualities
  if (!c?.playbackAccessToken || !qualities?.length) return null
  const sig = `sig=${encodeURIComponent(c.playbackAccessToken.signature)}&token=${encodeURIComponent(c.playbackAccessToken.value)}`
  const links = {}
  for (const q of qualities) {
    if (!/^https:\/\//.test(q.sourceURL ?? '')) continue
    const label = `${q.quality}p${q.frameRate >= 50 ? Math.round(q.frameRate) : ''}`
    links[label] = `${q.sourceURL}${q.sourceURL.includes('?') ? '&' : '?'}${sig}`
  }
  return { ...c, links }
}

/** « clips.twitch.tv/Slug » ou « twitch.tv/chaine/clip/Slug » → Slug. */
export function clipSlugFrom(url) {
  const m = String(url).match(/^(?:https?:\/\/)?(?:www\.|m\.)?(?:clips\.twitch\.tv\/|twitch\.tv\/[a-z0-9_]+\/clip\/)([A-Za-z0-9_-]{3,100})/i)
  return m ? m[1] : null
}

/**
 * Repères d'une VOD : chapitres (changements de jeu) et passages dont Twitch a
 * coupé le son (musique protégée) — publiés par blocs de 3 min, fusionnés ici.
 */
export async function getVodMarkers(id) {
  const data = await gql(`query($id: ID!) { video(id: $id) {
    createdAt broadcastType
    moments(first: 50, momentRequestType: VIDEO_CHAPTER_MARKERS) {
      edges { node { positionMilliseconds durationMilliseconds description } }
    }
    muteInfo { mutedSegmentConnection { nodes { offset duration } } }
  } }`, { id })
  const chapters = (data?.video?.moments?.edges ?? [])
    .map((e) => e.node)
    .filter(Boolean)
    .map((n) => ({ start: (n.positionMilliseconds ?? 0) / 1000, duration: (n.durationMilliseconds ?? 0) / 1000, title: n.description ?? '' }))
    .sort((a, b) => a.start - b.start)
  const muted = []
  const raw = (data?.video?.muteInfo?.mutedSegmentConnection?.nodes ?? [])
    .filter((n) => Number(n?.duration) > 0)
    .map((n) => ({ start: Number(n.offset) || 0, end: (Number(n.offset) || 0) + Number(n.duration) }))
    .sort((a, b) => a.start - b.start)
  for (const r of raw) {
    const last = muted[muted.length - 1]
    if (last && r.start <= last.end + 1) last.end = Math.max(last.end, r.end)
    else muted.push({ ...r })
  }
  // Début de la diffusion (archives seulement, pas un highlight ni un
  // upload) : l'heure réelle de chaque instant de la VOD.
  const started = data?.video?.broadcastType === 'ARCHIVE' ? Date.parse(data.video.createdAt) : NaN
  return { chapters, muted, broadcastStart: Number.isFinite(started) ? started : null }
}

/**
 * Storyboard d'une VOD : planches de vignettes de Twitch, pour l'aperçu au
 * survol de la barre de progression et des cartes de VOD. L'adresse vient de
 * GQL (`seekPreviewsURL`) ; son JSON, sur le CloudFront de Twitch, n'a pas
 * d'en-tête CORS pour une autre origine que twitch.tv : il passe par le
 * /api/proxy de la lecture, qui accepte déjà les storyboards, et par la même
 * route que la vidéo d'une VOD : le relais principal, sinon son secours
 * (relayFallback : Sofia, ou un Worker si Sofia est en panne elle aussi).
 * Quelques Ko, une requête par VOD, gardée en mémoire. Les planches JPG,
 * elles, se chargent directement (une image n'a pas besoin de CORS).
 * → { sheets, cols, rows, w, h, interval, count } ou null (VOD encore en
 * cours d'enregistrement : Twitch n'a pas encore de storyboard).
 */
const storyboards = new Map()
export function getVodStoryboard(id) {
  const key = String(id)
  if (!/^\d{1,15}$/.test(key)) return Promise.resolve(null)
  let p = storyboards.get(key)
  if (!p) {
    p = loadStoryboard(key).catch(() => null)
    storyboards.set(key, p)
    // Échec ou VOD en cours : redemandé au prochain survol après 5 min, pas à
    // chaque mouvement de souris.
    p.then((sb) => { if (!sb) setTimeout(() => storyboards.delete(key), 5 * 60_000) })
  }
  return p
}

async function loadStoryboard(id) {
  const data = await gql('query($id: ID!) { video(id: $id) { status seekPreviewsURL } }', { id })
  const video = data?.video
  if (!video?.seekPreviewsURL || video.status === 'RECORDING') return null
  const info = new URL(video.seekPreviewsURL)
  if (info.protocol !== 'https:' || !info.pathname.endsWith('-info.json')) return null
  for (const base of [...new Set([playbackBase(), relayFallback()])].filter(Boolean)) {
    // Relais qui refuse l’origine ou ne répond pas en 8 s, Worker à court de
    // quota, réponse qui n’est pas du JSON (page d’erreur) : le suivant. Sans
    // ça, un relais saturé faisait attendre la vignette sans fin, et une page
    // d’erreur laissait la VOD sans vignettes 5 min sans essayer le suivant.
    // Jeton du proxy demandé d'abord s'il n'est pas connu (survol d'une
    // carte avant toute lecture), 4 s au plus.
    let list
    try {
      await proxyTokenReady(base)
      const link = proxyLink(base, info.href)
      const res = await fetch(link, tokenInit(link, { signal: AbortSignal.timeout?.(8000) }))
      if (!res.ok) continue
      list = JSON.parse(await res.text())
    } catch {
      continue
    }
    return pickStoryboard(list, info)
  }
  return null
}

/** Planche « high » de préférence (vignettes plus nettes), sinon « low ». */
function pickStoryboard(list, info) {
  if (!Array.isArray(list)) return null
  const ok = (s) => s && Array.isArray(s.images) && s.images.length
    && [s.count, s.cols, s.rows, s.width, s.height, s.interval].every((n) => Number(n) > 0)
  const s = list.find((x) => x?.quality === 'high' && ok(x)) ?? list.find(ok)
  if (!s) return null
  return {
    sheets: s.images.map((name) => new URL(String(name), info).href),
    cols: Number(s.cols),
    rows: Number(s.rows),
    w: Number(s.width),
    h: Number(s.height),
    interval: Number(s.interval),
    count: Number(s.count),
  }
}

/** Position d'une vignette du storyboard pour l'instant `sec`, mise à
 *  l'échelle pour une largeur affichée `width` : de quoi remplir le style
 *  d'un élément (background-image, -position et -size). */
export function storyboardFrame(sb, sec, width) {
  const idx = Math.max(0, Math.min(sb.count - 1, Math.floor(sec / sb.interval)))
  const perSheet = sb.cols * sb.rows
  const sheet = sb.sheets[Math.min(sb.sheets.length - 1, Math.floor(idx / perSheet))]
  const cell = idx % perSheet
  const scale = width / sb.w
  return {
    url: sheet,
    width: Math.round(sb.w * scale),
    height: Math.round(sb.h * scale),
    x: -Math.round((cell % sb.cols) * sb.w * scale),
    y: -Math.round(Math.floor(cell / sb.cols) * sb.h * scale),
    sizeW: Math.round(sb.cols * sb.w * scale),
    sizeH: Math.round(sb.rows * sb.h * scale),
  }
}

/** Applique storyboardFrame à un élément. */
export function paintStoryboard(el, sb, sec, width) {
  const f = storyboardFrame(sb, sec, width)
  el.style.width = `${f.width}px`
  el.style.height = `${f.height}px`
  el.style.backgroundImage = `url("${f.url}")`
  el.style.backgroundPosition = `${f.x}px ${f.y}px`
  el.style.backgroundSize = `${f.sizeW}px ${f.sizeH}px`
  return f
}
