// ═══════════════════════════════════════════════════════════════════════════
//  Clients du proxy du relais : jeton de séance et clients extérieurs
//  (tableau de bord du propriétaire, /dashboard, et alerte Discord du Worker).
//
//  Chaque réponse de /api/proxy passe ici (relay.mjs, countProxy) avec le
//  statut de son jeton `tu` (worker.js, checkProxyToken : ok, none, bad,
//  expired ; null quand le relais n'a pas encore de clé). On en tire, heure
//  par heure :
//   - les requêtes par sorte d'appareil et par statut du jeton, pour savoir
//     quand le mode « enforce » ne casserait plus les vieilles versions des
//     apps ;
//   - les clients extérieurs (20 au plus, les plus gros d'abord) : jeton
//     faux, jeton expiré qui revient, jeton partagé entre plusieurs réseaux,
//     ou agent inconnu sans Origin des nôtres avec du volume ; à part, sans
//     alerte, un client qui boucle sur une playlist morte (presque que des
//     refus de Twitch).
//
//  Un client = son adresse et son agent passés par une empreinte au sel du
//  jour (tiré au hasard, gardé en mémoire, jamais écrit) : 8 caractères, les
//  mêmes toute la journée UTC. Ni adresse IP, ni nom de chaîne, ni jeton ne
//  sont gardés ou rendus : seulement leurs empreintes, et pour un client
//  repéré son agent (120 caractères) et son Origin (60).
//
//  Le Worker les relève avec les compteurs (POST /minutes, relay.mjs) et les
//  range dans D1 (table stats_clients). Un redémarrage du relais les perd,
//  comme les minutes, et change les empreintes (nouveau sel).
// ═══════════════════════════════════════════════════════════════════════════
import { createHash, randomBytes } from 'node:crypto'
import { deviceOf, hourKey, KEEP_HOURS } from './minutes.mjs'

export const DEVICES = ['web', 'ios', 'tv', 'android', 'other']
/** Statut du jeton → compteur (off : pas de clé, rien de vérifié). */
const SLOT = { ok: 'ok', none: 'none', bad: 'bad', expired: 'exp' }
export const LIST_MAX = 20
const UA_MAX = 120
const ORIGIN_MAX = 60
/** Un même jeton vu chez plus de SHARED_NETS réseaux (/24 en IPv4, /48 en
 *  IPv6) dans l'heure : partagé (un lien copié, un programme qui le répand). */
export const SHARED_NETS = 4
/** Seuils d'une heure : jetons faux, jetons expirés, requêtes d'un agent
 *  inconnu sans Origin des nôtres. Un jeton expiré revient aussi chez un
 *  lecteur resté plus de 24 h sur le même direct (rare) ; un seul jeton faux,
 *  une adresse abîmée en route. */
export const BAD_MIN = 3
export const EXPIRED_MIN = 60
export const UNKNOWN_MIN = 120
/** Boucle sur une playlist morte : LOOP_MIN requêtes dans l'heure, 90 % au
 *  moins refusées par Twitch (4xx), sur une ou deux playlists. Vue chez un
 *  lecteur de l'app Android resté sur un direct terminé (20/12/2026) : à
 *  montrer, mais ce n'est pas un client extérieur (ni alerte). */
export const LOOP_MIN = 120
const LOOP_SHARE = 0.9
const CLIENTS_MAX = 20_000   // clients suivis par heure ; au-delà, comptés par appareil seulement
const SUBJECTS_MAX = 200     // chaînes ou VODs différentes retenues par client
const TOKENS_MAX = 50_000    // jetons suivis par heure (partage)

/** Agents connus qui n'envoient pas d'Origin : les lecteurs natifs et les
 *  apps. Le site, lui, envoie toujours son origine. */
const KNOWN = [
  /\bAppleCoreMedia\//,                // lecteur d'Apple : iPhone, iPad, Apple TV, Mac (apps et Safari natif)
  /\bCFNetwork\/[\d.]+ Darwin\//,      // requêtes des apps iPhone et Apple TV (URLSession)
  // Lecteur de l'app Android (Config.USER_AGENT : un agent de navigateur sans
  // « Chrome » ni « KHTML », qu'aucun navigateur n'envoie) et ses requêtes.
  /^Mozilla\/5\.0 \(Windows NT 10\.0; Win64; x64\) AppleWebKit\/537\.36 Safari\/537\.36$/,
  /^okhttp\/[\d.]+$/,
  /\b(?:ExoPlayerLib|AndroidXMedia3)\//, // lecteur Android par défaut
  /\bWeb0S\b/,                         // TV LG
  // Récepteur AirPlay (TV) : le direct envoyé depuis l'iPhone, l'iPad ou le
  // Mac, que la TV va chercher elle-même avec son agent (vu le 20/12/2026).
  /^AirPlay\/[\d.]+ /,
  /^VLC\/|\bLibVLC\//,                 // VLC
  // Safari natif, agent complet (« Version/… Safari/… », ni Chrome ni autre).
  /^Mozilla\/5\.0 \((?:iPhone|iPad|iPod|Macintosh)[^)]*\) AppleWebKit\/[\d.]+ \(KHTML, like Gecko\) Version\/[\d.]+(?: Mobile\/\w+)? Safari\/[\d.]+$/,
]
export const knownAgent = (ua) => KNOWN.some((re) => re.test(String(ua || '')))

/** Réseau d'une adresse : /24 en IPv4, /48 en IPv6. */
export function netOf(ip = '') {
  const s = String(ip).trim().toLowerCase().replace(/%.*$/, '')
  const v4 = /(?:^|:)(\d{1,3}\.\d{1,3}\.\d{1,3})\.\d{1,3}$/.exec(s)
  if (v4) return `${v4[1]}.0/24`
  if (!s.includes(':')) return s
  const [head, tail] = s.split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return `${groups.slice(0, 3).map((g) => g.padStart(4, '0')).join(':')}::/48`
}

const clean = (v, max) => String(v || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max)
const counts = () => ({ ok: 0, none: 0, bad: 0, exp: 0, off: 0 })

/** Raisons d'un client ; `ext` : client extérieur (la boucle seule n'en fait
 *  pas un). Un client connu sans jeton n'est jamais extérieur : les vieilles
 *  versions des apps n'en envoient pas. */
export function verdict(c) {
  const why = []
  if (c.n.bad >= BAD_MIN) why.push('bad')
  if (c.n.exp >= EXPIRED_MIN) why.push('expired')
  if (c.shared) why.push('shared')
  if (!c.known && !c.ours && c.req >= UNKNOWN_MIN) why.push('unknown')
  const ext = why.length > 0
  if (c.req >= LOOP_MIN && c.e4 >= c.req * LOOP_SHARE && c.subjects.size <= 2) why.push('loop')
  return { why, ext }
}

/** `ourOrigin(origin, ua)` : origine d'un de nos sites (relay.mjs, ALLOWED_ORIGINS). */
export function createClients({ now = Date.now, ourOrigin = (o) => Boolean(o) } = {}) {
  const hours = new Map()   // « 2026-12-20T13 » → rapport d'une heure finie
  let cur = null
  let day = null            // { d: « 2026-12-20 », salt }

  const saltOf = (t) => {
    const d = new Date(t).toISOString().slice(0, 10)
    if (day?.d !== d) day = { d, salt: randomBytes(16) }
    return day.salt
  }
  const print = (salt, text, n) => createHash('sha256').update(salt).update(String(text)).digest('base64url').slice(0, n)

  const open = (key) => ({ key, clients: new Map(), tokens: new Map(), dev: Object.fromEntries(DEVICES.map((d) => [d, counts()])) })

  function report(h) {
    const list = []
    for (const c of h.clients.values()) {
      const { why, ext } = verdict(c)
      if (!why.length) continue
      list.push({ id: c.id, ua: c.ua, origin: c.origin, dev: c.dev, why, ext, req: c.req, e4: c.e4, n: { ...c.n },
        kinds: [...c.kinds], chans: c.subjects.size, first: c.first, last: c.last })
    }
    // Les extérieurs d'abord, puis les plus gros.
    list.sort((a, b) => (b.ext - a.ext) || (b.req - a.req))
    return { dev: structuredClone(h.dev), list: list.slice(0, LIST_MAX) }
  }

  /** L'heure en cours ; la précédente, finie, réduite à son rapport. */
  function hour(t) {
    const key = hourKey(t)
    if (cur?.key === key) return cur
    if (cur) {
      hours.set(cur.key, report(cur))
      for (const k of hours.keys()) if (k < hourKey(t - (KEEP_HOURS - 1) * 3_600_000)) hours.delete(k)
    }
    return (cur = open(key))
  }

  /** Une réponse de /api/proxy. `token` : statut du jeton (null : pas de
   *  clé) ; `tu` : le jeton tel que reçu (seule son empreinte est gardée) ;
   *  `kind` : live (playlist d'un direct), seg (segment d'un direct), usher,
   *  vod, other ; `subject` : la chaîne ou la VOD (empreinte seulement) ;
   *  `status` : code de la réponse. Rend { outside } : client extérieur. */
  function see({ ip = '', ua = '', origin = '', token = null, tu = '', kind = 'other', subject = null, status = 200 } = {}) {
    const t = now(), h = hour(t), salt = saltOf(t), minute = Math.floor(t / 60_000) * 60_000
    const slot = SLOT[token] || 'off'
    const dev = deviceOf(origin, ua)
    h.dev[dev][slot]++
    const id = print(salt, `${ip}|${ua}`, 8)
    let c = h.clients.get(id)
    if (!c) {
      if (h.clients.size >= CLIENTS_MAX) return { outside: false }
      c = { id, ua: clean(ua, UA_MAX), origin: clean(origin, ORIGIN_MAX), ours: Boolean(origin) && ourOrigin(origin, ua),
        known: knownAgent(ua), dev, n: counts(), req: 0, e4: 0, kinds: new Set(), subjects: new Set(),
        first: minute, last: minute, shared: false }
      h.clients.set(id, c)
    }
    c.req++
    c.n[slot]++
    if (status >= 400 && status < 500) c.e4++
    c.kinds.add(kind)
    if (subject && c.subjects.size < SUBJECTS_MAX) c.subjects.add(print(salt, subject, 8))
    c.last = minute
    // Jeton présenté : de combien de réseaux ? (Même sans clé : le partage se
    // voit sans savoir si le jeton est bon.)
    const given = String(tu || '')
    if (given && given.length <= 80) {
      const th = print(salt, given, 12)
      let e = h.tokens.get(th)
      if (!e && h.tokens.size < TOKENS_MAX) h.tokens.set(th, e = { nets: new Set(), ids: new Set(), shared: false })
      if (e) {
        if (e.nets.size <= SHARED_NETS) e.nets.add(print(salt, netOf(ip), 8))
        if (e.ids.size < 50) e.ids.add(id)
        if (!e.shared && e.nets.size > SHARED_NETS) {
          e.shared = true
          for (const x of e.ids) { const o = h.clients.get(x); if (o) o.shared = true }
        }
        if (e.shared) c.shared = true
      }
    }
    return { outside: verdict(c).ext }
  }

  /** Rapports des heures depuis `from` (« 2026-12-20T13 »), l'heure en cours
   *  comprise (telle qu'elle est à cet instant). */
  function since(from = '') {
    const h = hour(now())
    const out = Object.fromEntries([...hours].filter(([k]) => k >= from))
    if (h.key >= from) out[h.key] = report(h)
    return out
  }
  return { see, since }
}
