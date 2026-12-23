// ═══════════════════════════════════════════════════════════════════════════
//  Relais vidéo sur un serveur à soi (un VPS).
//
//  Sur le site, la lecture passe par le relais du Worker (/api/proxy) :
//  chaque segment de VOD, la playlist d'un direct toutes les ~2 s. C'est
//  presque tout le quota de requêtes de Cloudflare. Ce serveur fait la même
//  chose — il exécute la même fonction, celle de worker.js —, sans quota.
//  Le Worker garde tout le reste (comptes, sauvegardes, comptage, annonces).
//
//  Seules /api/proxy et /health sont servies. Le site s'en sert quand
//  `relayUrl` est configuré (api.js) et repasse par le Worker si ce serveur
//  ne répond pas. Et /ntfy : les messages ntfy des apps (aujourd'hui
//  l'invitation à passer aux notifications du site), que le Worker confie
//  à ce serveur (plus bas). Avec LIVE_SOURCE=twitch, aussi
//  /api/get-live : le direct pris depuis l'adresse de ce serveur (plus bas),
//  et /ping + /playlist/… : le même direct, par chaîne (plus bas). Et
//  /api/token : un jeton de séance du proxy (plus bas), dès que le Worker a
//  confié sa clé à ce serveur.
//
//  Il tourne dans l'image Docker du site (même worker.js) :
//    node /app/relay.mjs        voir relay/docker-compose.yml et le README
//
//  Variables :
//    RELAY_PORT       port d'écoute (8788). Pas PORT : l'image le fixe déjà
//                     à 8787 pour le site, le relais s'y mettait.
//    PUBLIC_ORIGIN    adresse publique (https://relais.exemple.fr), utilisée
//                     dans les playlists réécrites ; mal formée, le relais
//                     ne démarre pas
//    PUBLIC_ALIASES   autres noms du relais (relais.twitchunblock.tech),
//                     séparés par des espaces ou des virgules,
//                     séparés par des virgules : une requête venue par l'un
//                     d'eux reçoit des adresses avec ce nom (requestBase)
//    ALLOWED_ORIGINS  sites autorisés, séparés par des virgules ; « * » dans
//                     un nom en remplace une partie
//                     (https://*.twitchunblock-web.pages.dev).
//                     Vide = tous.
//    NTFY_WORKER      Worker dont ce serveur publie les notifications ntfy ;
//                     sa clé publique est lue sur NTFY_WORKER/api/push/key.
//                     Par défaut le Worker officiel ; vide = /ntfy coupée.
//    DISCORD_BOT_TOKEN, FEEDBACK_BOT_SECRET, FEEDBACK_WORKER, DISCORD_ADMIN_IDS
//                     pont Discord des retours (discord-bot.mjs) : répondre
//                     aux retours et changer leur état depuis Discord. Sans
//                     jeton, coupé.
//    CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
//                     facultatifs : le bot surveille les quotas gratuits du
//                     compte Cloudflare du Worker (jeton en lecture seule,
//                     « Account Analytics: Read »). Sans eux, coupé.
//    LIVE_SOURCE      « twitch » : sert aussi /api/get-live (source « bg » des
//                     apps, relais de test en Moldavie). Vide = coupé. Un
//                     direct n'y est ouvert qu'une fois par chaîne, pour tous
//                     ses spectateurs (live-share.mjs).
//    LIVE_IPV6        « 1 » : serveur joignable en IPv4 et en IPv6, les
//                     chaînes de cette source sont réparties entre les deux
//                     adresses (live-share.mjs). Le conteneur doit avoir une
//                     IPv6 (DOCUMENTATION.md) ; si elle ne marche pas, tout repasse par
//                     l'IPv4. Vide = une seule adresse.
//    STATS_WORKER     Worker qui relève les compteurs de ce relais, minute par
//                     minute (POST /minutes, signé par sa clé ; minutes.mjs) :
//                     que des nombres, et les clients extérieurs du proxy
//                     (clients.mjs). Il y joint la clé et le mode du jeton de
//                     séance du proxy. Par défaut le Worker officiel ; vide =
//                     coupé (pas de jeton : tout passe, comme avant).
//    GIT_SHA, GIT_BRANCH  posés par l'image (Dockerfile) : commit et branche
//                     de sa construction, donnés par /health ; le bot prévient
//                     quand GitHub a plus récent.
//
//  /health répond 200 tant que le relais tourne (le site et le Worker ne
//  regardent que ça), en JSON : version, et l'état de la passerelle Discord
//  du bot ; `ok` y est faux quand le bot est arrêté ou déconnecté depuis
//  plus de 5 min (HEALTHCHECK de l'image, docker/healthcheck.mjs).
// ═══════════════════════════════════════════════════════════════════════════

import http from 'node:http'
import https from 'node:https'
import dns from 'node:dns'
import net from 'node:net'
import zlib from 'node:zlib'
import { createHash, randomBytes, webcrypto } from 'node:crypto'
import { Readable, pipeline as pipe } from 'node:stream'
import { pipeline } from 'node:stream/promises'
// worker.js, copié en .mjs dans l'image : Node le lit alors sans hésiter
// comme un module (export default).
import worker from './worker.mjs'
import { createLiveShare } from './live-share.mjs'
import { adAtEnd, createMinutes } from './minutes.mjs'
import { createClients, knownAgent } from './clients.mjs'

const PORT = Number(process.env.RELAY_PORT) || 8788
const PUBLIC_ORIGIN = (process.env.PUBLIC_ORIGIN || '').trim().replace(/\/+$/, '')
// Adresse publique mal formée (« https:// » quand RELAY_DOMAIN manque dans le
// .env) : chaque requête, /health comprise, finissait en 502 sans un mot dans
// le journal. Mieux vaut ne pas démarrer, en disant pourquoi.
if (PUBLIC_ORIGIN) {
  let ok = false
  try { const u = new URL(PUBLIC_ORIGIN); ok = /^https?:$/.test(u.protocol) && Boolean(u.hostname) } catch {}
  if (!ok) {
    console.error(`PUBLIC_ORIGIN invalide (« ${PUBLIC_ORIGIN} ») : mettre RELAY_DOMAIN=… dans le fichier .env (README, « Video relay »).`)
    process.exit(1)
  }
}
// Autres noms du même relais (RELAY_ALIASES dans le .env, séparés par des
// virgules) : relais.twitchunblock.tech à côté de relais.mxfia19.duckdns.org,
// le 15/12/2026. Une requête arrivée par l'un d'eux reçoit des playlists
// réécrites avec ce nom-là : avec PUBLIC_ORIGIN partout, un réseau qui
// bloque l'adresse gratuite échouait aux segments, même passé par le nom de
// domaine. Seulement les noms de la liste : un en-tête Host inventé ne
// change rien.
const ALIAS_HOSTS = new Set(String(process.env.PUBLIC_ALIASES || '').split(/[\s,]+/)
  .map((s) => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/:].*$/, ''))
  .filter((h) => /^[a-z0-9.-]+$/.test(h)))
/** Base des adresses de la réponse : le nom par lequel on est venu s'il est
 *  dans la liste, sinon PUBLIC_ORIGIN (ou l'hôte, sans adresse publique). */
function requestBase(req) {
  const host = String(req.headers.host || '').toLowerCase().replace(/:\d+$/, '')
  if (PUBLIC_ORIGIN && ALIAS_HOSTS.has(host)) return `${new URL(PUBLIC_ORIGIN).protocol}//${host}`
  return PUBLIC_ORIGIN || `http://${req.headers.host || `localhost:${PORT}`}`
}
// Commit et branche de l'image (vides hors de l'image construite par GitHub).
const VERSION = /^[0-9a-f]{7,40}$/i.test(String(process.env.GIT_SHA || '').trim()) ? process.env.GIT_SHA.trim().toLowerCase() : ''
const BRANCH = String(process.env.GIT_BRANCH || '').trim().replace(/[^\w./-]/g, '').slice(0, 100)
// Bot Discord (plus bas), lancé après le serveur : /health le lit.
let bridge = null
const ALLOWED = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean)
  .map((p) => new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]*')}$`, 'i'))

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Allow-Headers': 'Range',
  'Access-Control-Expose-Headers': 'Content-Length, Content-Range',
  'Access-Control-Max-Age': '86400',
}

/** App TwitchUnblock des TV LG (dossier webos/ du dépôt) : installée, elle
 *  tourne depuis file://. Le Chromium de webOS donne à une app installée
 *  l'origine file://<id de l'app>-webos ; selon la version, l'en-tête peut
 *  aussi valoir « null » ou « file:// ». La première ne vient que de cette
 *  app (un site est toujours en http(s)) ; les deux autres, qu'un site peut
 *  obtenir (iframe isolée…), ne passent que depuis une TV LG (agent
 *  « Web0S »), qu'un site ne peut pas imiter dans le navigateur de ses
 *  visiteurs. Acceptées quelle que soit ALLOWED_ORIGINS : l'app se sert du
 *  relais officiel et de celui de Sofia (source « bg »). */
const TV_APP_ORIGIN = 'file://com.mxfia19.twitchunblock-webos'
const tvAppOk = (o, ua) => o === TV_APP_ORIGIN || ((o === 'null' || o === 'file://') && /\bWeb0S\b/i.test(ua || ''))

/** Un autre site ne se sert pas du relais (ni de sa bande passante) : son
 *  origine est refusée. Sans en-tête Origin (lecteur natif de Safari, VLC),
 *  la requête passe ; l'app des TV LG aussi (tvAppOk). */
const originOk = (o, ua) => !o || !ALLOWED.length || ALLOWED.some((re) => re.test(o)) || tvAppOk(o, ua)

// ── Jeton de séance du proxy (worker.js, « Jeton de séance du proxy ») ────
// Clé et mode confiés par le Worker à chaque relevé des compteurs (POST
// /minutes, signé ; handleMinutes), gardés en mémoire seulement, jamais au
// journal. Sans eux (relais qui vient de démarrer, auto-hébergé sans
// Worker) : rien n'est délivré ni vérifié, tout passe comme avant.
let proxyToken = null           // { key, mode } : mode « count » ou « enforce »
const TOKEN_KEY = /^[A-Za-z0-9_-]{43}$/
const TOKEN_MODES = new Set(['count', 'enforce'])
const TOKEN_STATUSES = new Set(['ok', 'none', 'bad', 'expired'])
const tokenEnv = () => (proxyToken ? { PROXY_TOKEN: proxyToken } : {})
// Clients extérieurs du proxy (clients.mjs) : « des nôtres », une origine
// autorisée (ALLOWED_ORIGINS, l'app des TV LG) ; liste vide : toute origine.
const clients = createClients({ ourOrigin: (o, ua) => (ALLOWED.length ? ALLOWED.some((re) => re.test(o)) || tvAppOk(o, ua) : Boolean(o)) })

// ── Message à un programme extérieur (worker.js, « talk_agents ») ─────────
// Noms d'agents reçus du Worker avec les compteurs (/minutes, `ta`). Un
// programme dont l'agent en contient un reçoit le message (vidéo en boucle,
// faite par worker.js : en-tête interne x-tu-talk) ; son adresse est retenue
// 24 h, pour que la même connexion l'ait encore sous un autre nom — jamais
// pour le site (Origin), un jeton de nos apps ou un agent connu (apps,
// lecteurs natifs). L'adresse n'est gardée qu'en empreinte au sel tiré au
// démarrage, en mémoire seulement, jamais écrite.
let talkAgents = []                 // noms en minuscules ; [] : rien à faire
const TALK_AGENT_RE = /^[\x20-\x7e]{3,60}$/
const TALK_AGENTS_MAX = 8
const TALK_STICKY_MS = 24 * 3600 * 1000
const TALK_STICKY_MAX = 5000
const talkSalt = randomBytes(16)
const talkSeen = new Map()          // empreinte de l'adresse → fin (ms)
function talkFor({ ip = '', ua = '', origin = '', tu = '' }) {
  if (!talkAgents.length) return false
  const now = Date.now()
  const key = createHash('sha256').update(talkSalt).update(String(ip)).digest('base64url').slice(0, 16)
  const agent = String(ua || '').toLowerCase()
  if (agent && talkAgents.some((a) => agent.includes(a))) {
    if (!talkSeen.has(key) && talkSeen.size >= TALK_STICKY_MAX) {
      for (const [k, until] of talkSeen) if (until <= now) talkSeen.delete(k)
      if (talkSeen.size >= TALK_STICKY_MAX) talkSeen.delete(talkSeen.keys().next().value)
    }
    talkSeen.set(key, now + TALK_STICKY_MS)
    return true
  }
  const until = talkSeen.get(key)
  if (!until) return false
  if (until <= now) { talkSeen.delete(key); return false }
  return !origin && !tu && !knownAgent(ua)
}

// ── Source du direct prise depuis ce serveur (LIVE_SOURCE=twitch) ──────────
// GET /api/get-live?name=<chaîne> : jeton, liste maîtresse et playlists de la
// vidéo demandés à Twitch depuis l'adresse de ce serveur (source « bg » des
// apps : un relais de test en Moldavie), les segments restant en direct
// (handleGetLive de worker.js, mêmes liens par /api/proxy). Seul `name` est
// lu : la requête faite au Worker est recomposée ici, source Twitch seule —
// une source perso (`custom`) ferait sortir ce serveur vers n'importe quel
// hôte. Si Twitch ne répond pas d'ici, le Worker passait aux proxys : 404, et
// l'app essaie sa source suivante.
const LIVE_SOURCE = (process.env.LIVE_SOURCE || '').trim().toLowerCase() === 'twitch'
// Une ouverture par chaîne, relue par tous ses spectateurs : Twitch met des
// pubs à une adresse qui ouvre trop de directs dans l'heure (live-share.mjs).
const minutes = createMinutes()
// Deux adresses : l'IPv4 sert à tout, comme avant ; l'IPv6 seulement aux
// playlists des chaînes qui lui reviennent. 5 s pour répondre, pas 30 : muette,
// la lecture est refaite en IPv4 sans que le lecteur s'arrête.
const TWO_WAYS = LIVE_SOURCE && /^(1|true|on|yes|oui)$/i.test((process.env.LIVE_IPV6 || '').trim())
const IPV4 = { family: 4, timeout: 30_000 }
const IPV6 = { family: 6, timeout: 5_000 }
const ANY = { family: 0, timeout: 30_000 }
// Jetons et listes maîtresses (fetch de Node) : IPv4 d'abord, comme avant.
if (TWO_WAYS) dns.setDefaultResultOrder('ipv4first')
const liveShare = LIVE_SOURCE ? createLiveShare(TWO_WAYS ? [proxyFetch, (u, init) => proxyFetch(u, init, IPV6)] : proxyFetch, {
  onCount: (what) => minutes.opened(what === 'opened' ? 'open' : 'share'),
  onWayDown: () => console.warn('[relais] IPv6 en échec alors que l\'IPv4 répond : directs par l\'IPv4 pendant 5 min'),
  isAd: adAtEnd,
}) : null
const proxyEnv = () => ({ ...(liveShare ? { PROXY_FETCH: liveShare.fetch, SHARE_LIVE: liveShare.share } : { PROXY_FETCH: proxyFetch }), ...tokenEnv() })

async function handleLiveSource(req, res, url) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (req.method !== 'GET') { res.writeHead(405, CORS); return res.end() }
  if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }
  const ask = new URL('/api/get-live', url.origin)
  ask.searchParams.set('name', url.searchParams.get('name') || '')
  ask.searchParams.set('source', 'twitch')
  ask.searchParams.set('only', '1')
  const r = await worker.fetch(new Request(ask), proxyEnv(), { waitUntil() {}, passThroughOnException() {} })
  let body = await r.text()
  let status = r.status
  if (r.ok) {
    let source = null
    try { source = JSON.parse(body).source } catch {}
    if (source !== 'twitch') { status = 404; body = JSON.stringify({ error: 'Twitch unavailable from this server' }) }
  }
  res.writeHead(status, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(body)
}

// ── Le même direct, par une adresse de liste maîtresse (LIVE_SOURCE=twitch) ──
// GET /playlist/<chaîne>.m3u8?<requête>, le tout encodé comme
// encodeURIComponent : un client y remplace l'adresse de la liste maîtresse
// d'un direct (usher.ttvnw.net), sans le jeton ni la signature. GET /ping lui
// dit que ce serveur répond à ce format. Ici, comme /api/get-live : jeton
// demandé par ce serveur, liste maîtresse réécrite (ses playlists passent par
// /api/proxy, les segments restent en direct). Seule la chaîne est lue, jamais
// un hôte. Directs seulement : les VODs ne passent jamais par ce serveur
// (/vod/… : 404).
async function handleMasterPlaylist(req, res, url) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, CORS); return res.end() }
  if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }
  let item = ''
  try { item = decodeURIComponent(url.pathname.slice('/playlist/'.length)) } catch {}
  const name = /^([a-z0-9_]{1,25})\.m3u8(?:\?|$)/i.exec(item)?.[1]?.toLowerCase()
  if (!name) { res.writeHead(400, CORS); return res.end() }
  const env = proxyEnv()
  const ctx = { waitUntil() {}, passThroughOnException() {} }
  const ask = new URL('/api/get-live', url.origin)
  ask.searchParams.set('name', name)
  ask.searchParams.set('source', 'twitch')
  ask.searchParams.set('only', '1')
  const r = await worker.fetch(new Request(ask), env, ctx)
  const text = await r.text().catch(() => '')
  let live = null
  try { live = r.ok ? JSON.parse(text) : null } catch {}
  const auto = live?.source === 'twitch' && live.links?.Auto
  // Chaîne hors ligne, ou Twitch qui ne répond pas d'ici : le lecteur de l'app
  // affiche son erreur (pas de repli ici).
  if (!auto) { res.writeHead(404, CORS); return res.end() }
  const m = await worker.fetch(new Request(new URL(auto, url.origin)), env, ctx)
  const body = await m.text().catch(() => '')
  if (!m.ok || !body.startsWith('#EXTM3U')) { res.writeHead(502, CORS); return res.end() }
  res.writeHead(200, { ...CORS, 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' })
  res.end(req.method === 'HEAD' ? undefined : body)
}

// ── Liens d'une VOD quand aucun Worker ne répond ───────────────────────────
// GET /api/get-m3u8?id=<VOD> : handleGetM3U8 de worker.js exécuté ici, avec
// l'adresse de ce serveur (liens par son /api/proxy). Le site ne demandait
// les liens des VODs qu'aux Workers : quand les deux avaient épuisé leur
// quota du jour (« error code: 1027 », le 18/11 vers 21:50 UTC), plus aucune
// VOD ne démarrait jusqu'à minuit UTC. Il se tourne maintenant vers les
// relais (api.js, getVodLinks). Seul `id` est lu, comme `name` plus haut :
// liens toujours par le proxy, jamais d'autre hôte.
async function handleVodLinks(req, res, url) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (req.method !== 'GET') { res.writeHead(405, CORS); return res.end() }
  if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }
  const ask = new URL('/api/get-m3u8', url.origin)
  ask.searchParams.set('id', url.searchParams.get('id') || '')
  ask.searchParams.set('proxy', 'true')
  const r = await worker.fetch(new Request(ask), { PROXY_FETCH: proxyFetch, ...tokenEnv() }, { waitUntil() {}, passThroughOnException() {} })
  const body = await r.text()
  res.writeHead(r.status, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(body)
}

/** GET /api/vod-master : liste maîtresse du secours des VODs (worker.js,
 *  handleVodMaster), liens par le /api/proxy de ce serveur. */
async function handleVodMaster(req, res, url) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, CORS); return res.end() }
  if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }
  const ask = new URL('/api/vod-master' + url.search, url.origin)
  const r = await worker.fetch(new Request(ask, { method: req.method }), { PROXY_FETCH: proxyFetch, ...tokenEnv() }, { waitUntil() {}, passThroughOnException() {} })
  const body = req.method === 'HEAD' ? '' : await r.text()
  const out = { ...CORS, 'Content-Type': r.headers.get('content-type') || 'text/plain', 'Cache-Control': r.headers.get('cache-control') || 'no-store' }
  res.writeHead(r.status, out)
  res.end(body)
}

// ── Jeton de séance du proxy ───────────────────────────────────────────────
// GET /api/token → { tu, tuExp } (handleProxyTokenGet de worker.js, avec la
// clé reçue du Worker), ou 404 tant que ce serveur n'en a pas.
async function handleToken(req, res, url) {
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
  if (req.method !== 'GET') { res.writeHead(405, CORS); return res.end() }
  if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }
  const r = await worker.fetch(new Request(new URL('/api/token', url.origin)), tokenEnv(), { waitUntil() {}, passThroughOnException() {} })
  const body = await r.text()
  res.writeHead(r.status, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(body)
}

// ── Messages ntfy des apps ─────────────────────────────────────────────────
// ntfy.sh compte les messages par adresse IP (250 par jour) ; les Workers
// Cloudflare sortent tous par les mêmes adresses, déjà à court : ntfy.sh leur
// répond 429. Le Worker confie donc ses messages à ce serveur (POST /ntfy,
// par lots), qui les publie depuis sa propre adresse. Un lot n'est accepté
// que signé par la clé VAPID du Worker (jeton ES256 : empreinte du corps,
// expiration à 5 minutes, un seul usage). La clé publique est lue chez le
// Worker, jamais dans la requête.
const NTFY_WORKER = (process.env.NTFY_WORKER ?? 'https://test2.kurzmathis4.workers.dev').trim().replace(/\/+$/, '')
const NTFY_URL = 'https://ntfy.sh'
const NTFY_TOPIC = /^tu-[a-z0-9]{20,40}$/
const NTFY_MAX = 50                // messages par lot
// Temps de publication d'un lot : le Worker le confie chaque minute et ne
// retire ses lignes qu'à la réponse. Un lot lent (ntfy.sh qui traîne) était
// encore en cours au passage suivant, qui renvoyait les mêmes messages. Au-delà,
// le reste revient au Worker en 503 (« budget ») : gardé pour le passage suivant.
const NTFY_BUDGET_MS = 35_000
const NTFY_BODY_MAX = 64 * 1024    // octets
// Liens qui n'ouvrent que l'app (« TU Test » a son propre schéma), et le seul
// lien web permis : le guide des notifications du site (invitation du Worker
// à quitter ntfy, ntfySwitchMessage).
const APP_LINK = /^twitchunblock(-test)?:\/\//
const SITE_INSTALL = /^https:\/\/[a-z0-9.-]{1,100}(:[0-9]{1,5})?\/\?install=notifications$/
const okLink = (u) => typeof u === 'string' && (APP_LINK.test(u) || SITE_INSTALL.test(u))
// Vignette du live et avatar de la chaîne : images du CDN de Twitch seulement.
const TWITCH_IMAGE = /^https:\/\/static-cdn\.jtvnw\.net\/\S{1,300}$/

const STATS_WORKER = (process.env.STATS_WORKER ?? 'https://test2.kurzmathis4.workers.dev').trim().replace(/\/+$/, '')
const workerKeys = new Map()       // adresse du Worker → { key, at } : sa clé publique
const usedTokens = new Map()       // en-tête.revendications.r → expiration (secondes)

/** Clé publique du Worker, gardée. Relue quand une signature ne passe pas
 *  (clé changée), une fois par minute au plus. */
async function trustedKey(base, refresh) {
  const known = workerKeys.get(base)
  if (known && (!refresh || Date.now() - known.at < 60_000)) return known.key
  const r = await fetch(`${base}/api/push/key`, { signal: AbortSignal.timeout(10_000) })
  const { key } = await r.json()
  const fresh = {
    key: await webcrypto.subtle.importKey('raw', Buffer.from(key, 'base64url'),
      { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']),
    at: Date.now(),
  }
  workerKeys.set(base, fresh)
  return fresh.key
}

/** Jeton « Bearer en-tête.revendications.signature » du Worker pour ce corps. */
async function signedByWorker(base, auth, body) {
  const m = /^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/.exec(auth || '')
  if (!m) return false
  const [, header, claims, sig] = m
  let alg, c
  try {
    alg = JSON.parse(Buffer.from(header, 'base64url')).alg
    c = JSON.parse(Buffer.from(claims, 'base64url'))
  } catch { return false }
  const now = Math.floor(Date.now() / 1000)
  // Un jeton se reconnaît à ce qu'il signe (empreinte du corps, expiration,
  // identifiant jti des Workers récents) et à r, la première moitié de sa
  // signature. Une signature ECDSA a deux formes valides, (r, s) et (r, n−s) :
  // même r, la seconde est un rejeu. Une nouvelle signature du même contenu a
  // un autre r : deux lots identiques signés dans la même seconde par un
  // Worker sans jti (deux appuis sur « Tester ») ne passent plus pour un rejeu.
  const signed = `${header}.${claims}`
  const id = `${signed}.${Buffer.from(sig, 'base64url').subarray(0, 32).toString('base64url')}`
  if (alg !== 'ES256' || !(c?.exp > now && c.exp <= now + 600) || usedTokens.has(id)) return false
  if (c.sha !== createHash('sha256').update(body).digest('base64url')) return false
  // Retenu avant la moindre attente : deux requêtes simultanées avec le même
  // jeton passaient toutes les deux. Libéré si la signature ne tient pas.
  for (const [s, exp] of usedTokens) if (exp <= now) usedTokens.delete(s)
  usedTokens.set(id, c.exp)
  const verify = async (key) => webcrypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key,
    Buffer.from(sig, 'base64url'), Buffer.from(signed))
  let ok = false
  try {
    ok = (await verify(await trustedKey(base, false))) || (await verify(await trustedKey(base, true)))
  } finally {
    if (!ok) usedTokens.delete(id)
  }
  return ok
}

/** Publie les messages un par un ; après un refus (429), le reste attend.
 *  Pour chacun : { status } de ntfy.sh (0 : injoignable) et le code
 *  d'erreur d'un 429 (42908 : quota du jour). */
async function publishNtfy(messages) {
  const results = []
  const deadline = Date.now() + NTFY_BUDGET_MS
  for (const m of messages) {
    if (results.at(-1)?.status === 429) { results.push(results.at(-1)); continue }
    // Temps écoulé : pas tenté, ni compté comme un échec (relay) par le Worker.
    if (Date.now() > deadline) { results.push({ status: 503, code: 0, relay: 'budget' }); continue }
    if (!NTFY_TOPIC.test(String(m?.topic ?? ''))) { results.push({ status: 400, code: 0 }); continue }
    // Champs connus seulement ; un clic n'ouvre que l'app, ou le guide des
    // notifications du site.
    const msg = {
      topic: m.topic,
      title: String(m.title ?? '').slice(0, 200),
      message: String(m.message ?? '').slice(0, 1000),
      priority: Math.min(5, Math.max(1, Math.round(Number(m.priority)) || 3)),
    }
    // « TU Test » a son propre schéma (twitchunblock-test://).
    if (okLink(m.click)) msg.click = m.click.slice(0, 300)
    if (Array.isArray(m.tags)) msg.tags = m.tags.slice(0, 5).map((t) => String(t).slice(0, 40))
    // Images du CDN de Twitch seulement (vignette en pièce jointe, avatar en
    // icône : anciennes notifications de live). Boutons (action view) : l'app
    // ou le guide des notifications du site, rien d'autre.
    if (typeof m.attach === 'string' && TWITCH_IMAGE.test(m.attach)) msg.attach = m.attach
    if (typeof m.icon === 'string' && TWITCH_IMAGE.test(m.icon)) msg.icon = m.icon
    if (Array.isArray(m.actions)) {
      const actions = m.actions.slice(0, 3)
        .filter((a) => a?.action === 'view' && okLink(a.url))
        .map((a) => ({ action: 'view', label: String(a.label ?? '').slice(0, 40) || 'Open', url: a.url.slice(0, 300), clear: a.clear === true }))
      if (actions.length) msg.actions = actions
    }
    try {
      const r = await fetch(NTFY_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
        signal: AbortSignal.timeout(15_000),
      })
      const text = await r.text().catch(() => '')
      let code = 0
      if (r.status === 429) try { code = Number(JSON.parse(text).code) || 0 } catch {}
      results.push({ status: r.status, code })
    } catch {
      results.push({ status: 0, code: 0 })
    }
  }
  return results
}

/** Corps de la requête, null au-delà de `max` octets. */
async function readBody(req, max) {
  if (Number(req.headers['content-length']) > max) return null
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    if (size > max) return null
    chunks.push(c)
  }
  return Buffer.concat(chunks)
}

async function handleNtfy(req, res) {
  if (!NTFY_WORKER) { res.writeHead(404); return res.end() }
  if (req.method !== 'POST') { res.writeHead(405); return res.end() }
  const body = await readBody(req, NTFY_BODY_MAX)
  if (!body) { res.writeHead(413); return res.end() }
  if (!(await signedByWorker(NTFY_WORKER, req.headers.authorization, body))) {
    console.warn('ntfy : lot refusé (signature)')
    res.writeHead(403)
    return res.end('Bad signature')
  }
  let messages
  try { messages = JSON.parse(body).messages } catch {}
  if (!Array.isArray(messages) || !messages.length || messages.length > NTFY_MAX) { res.writeHead(400); return res.end() }
  const results = await publishNtfy(messages)
  const sent = results.filter((r) => r.status >= 200 && r.status < 300).length
  const other = results.filter((r) => r.status < 200 || r.status >= 300).map((r) => r.code || r.status)
  console.log(`ntfy : ${sent}/${results.length} publié(s)${other.length ? `, refus ${[...new Set(other)].join(' ')}` : ''}`)
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ results }))
}

// ── Compteurs minute par minute ────────────────────────────────────────────
// POST /minutes { from: « 2026-12-16T13 », tk, tm } : les compteurs de
// minutes.mjs et les clients du proxy (clients.mjs) depuis cette heure, pour
// le tableau de bord du propriétaire. Le Worker seul les obtient (corps signé
// par sa clé, comme /ntfy) : ils ne regardent que lui. Il y joint la clé du
// jeton de séance du proxy (`tk`, 43 caractères) et son mode (`tm` : off,
// count, enforce), gardés ici en mémoire (~80 octets : le corps reste sous
// 1 Ko). Un Worker d'avant n'en dit rien : rien ne change.
const BOOT = Date.now()
async function handleMinutes(req, res) {
  if (!STATS_WORKER) { res.writeHead(404); return res.end() }
  if (req.method !== 'POST') { res.writeHead(405); return res.end() }
  const body = await readBody(req, 1024)
  if (!body) { res.writeHead(413); return res.end() }
  if (!(await signedByWorker(STATS_WORKER, req.headers.authorization, body))) { res.writeHead(403); return res.end('Bad signature') }
  let asked = {}
  try { asked = JSON.parse(body) || {} } catch {}
  const from = /^\d{4}-\d\d-\d\dT\d\d$/.test(String(asked.from || '')) ? String(asked.from) : ''
  const before = proxyToken?.mode || 'off'
  if (asked.tm === 'off') proxyToken = null
  else if (TOKEN_MODES.has(asked.tm) && TOKEN_KEY.test(String(asked.tk || ''))) proxyToken = { key: asked.tk, mode: asked.tm }
  // Le mode seulement, jamais la clé.
  if ((proxyToken?.mode || 'off') !== before) console.log(`[relais] jeton du proxy : ${proxyToken?.mode || 'off'}`)
  // Programmes à qui parler (Worker d'avant : pas de `ta`, rien ne change).
  if (Array.isArray(asked.ta)) {
    const next = [...new Set(asked.ta.filter((x) => typeof x === 'string' && TALK_AGENT_RE.test(x.trim())).map((x) => x.trim().toLowerCase()))].slice(0, TALK_AGENTS_MAX)
    if (next.join('\n') !== talkAgents.join('\n')) console.log(`[relais] message aux programmes extérieurs : ${next.length} nom(s)`)
    talkAgents = next
  }
  res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify({ boot: BOOT, version: VERSION || null, hours: minutes.since(from), clients: clients.since(from) }))
}

/** Réponse de /api/proxy comptée (minutes.mjs, clients.mjs) : de quel hôte,
 *  pour qui, avec quel jeton (`token` : statut donné par worker.js). */
function countProxy(req, url, { status, bytes, text, wait, token = null }) {
  let up = null
  try { up = new URL(url.searchParams.get('url')) } catch {}
  const ad = text ? adAtEnd(text) : null
  const host = up?.hostname || ''
  // usher : la liste maîtresse, lue une fois à l'ouverture ; elle ne dit ni
  // direct regardé ni VOD regardée.
  const usher = host.startsWith('usher.')
  // Segment d'un direct (réseau qui bloque Twitch : le site les fait passer
  // par ici) : ni pub ni attente à y lire.
  const live = ad !== null || (!text && host.endsWith('.hls.ttvnw.net'))
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
  const ua = String(req.headers['user-agent'] || ''), origin = String(req.headers.origin || '')
  // Sorte de requête et ce qu'elle regarde (empreinte seulement, clients.mjs) :
  // la chaîne d'un direct quand ce serveur l'a ouvert, sinon la playlist.
  const path = up?.pathname || ''
  const kind = !host ? 'other' : usher ? 'usher' : url.searchParams.get('isVod') === 'true' ? 'vod'
    : ad !== null || /\.m3u8$/i.test(path) || /(^|\.)playlist\.ttvnw\.net$/.test(host) ? 'live'
    : host.endsWith('.hls.ttvnw.net') ? 'seg' : 'other'
  const subject = kind === 'live' ? (liveShare?.loginOf(up.href) || `p:${host}${path}`)
    : kind === 'usher' ? `u:${path}` : kind === 'vod' ? `v:${path.split('/').filter(Boolean)[0] || ''}` : null
  const { outside } = clients.see({ ip, ua, origin, token, tu: url.searchParams.get('tu') || '', kind, subject, status })
  minutes.hit({
    ip, ua, origin, status, bytes, wait: ad === null ? null : wait,
    live, ad: ad === true, vod: !live && !usher && status < 400 && Boolean(host),
    chan: live && liveShare ? liveShare.loginOf(up.href) : null,
    token, outside,
  })
}

// ── Vidéo : accès à l'amont ────────────────────────────────────────────────
// Le proxy (worker.js) suit lui-même les redirections et revérifie chaque
// adresse (https, hôtes de Twitch et des sources). Ici, en plus : jamais de
// connexion vers une adresse interne du serveur — boucle locale, réseau privé
// du VPS, passerelle Docker et conteneurs voisins, service de métadonnées du
// cloud (169.254.169.254) —, vérifiée au moment même de la connexion (une
// réponse DNS qui changerait entre la vérification et l'accès ne passe pas).
// Une redirection de l'amont pouvait y mener (SSRF).
const INTERNAL = new net.BlockList()
for (const [a, p] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]]) {
  INTERNAL.addSubnet(a, p, 'ipv4')
  // La même plage vue par le NAT64 du réseau (64:ff9b::<IPv4>, VPS en IPv6
  // seulement) : une IPv4 publique y passe toujours, une interne non.
  const [w, x, y, z] = a.split('.').map(Number)
  INTERNAL.addSubnet(`64:ff9b::${((w << 8) | x).toString(16)}:${((y << 8) | z).toString(16)}`, 96 + p, 'ipv6')
}
// IPv6 : boucle locale et IPv4 « compatible » (::/96, obsolète), réseaux
// privés, lien local, multicast, et les traductions d'IPv4 qu'on ne sait pas
// relire — NAT64 local (64:ff9b:1::/48), Teredo (2001::/32), 6to4
// (2002::/16) — dont aucun CDN ne se sert. Une IPv4 mappée (::ffff:…) est
// comparée par BlockList aux plages IPv4.
for (const [a, p] of [['::', 96], ['64:ff9b:1::', 48], ['2001::', 32], ['2002::', 16], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8]]) {
  INTERNAL.addSubnet(a, p, 'ipv6')
}

function internalAddress(ip) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)
  try {
    return mapped ? INTERNAL.check(mapped[1], 'ipv4') : INTERNAL.check(ip, net.isIPv6(ip) ? 'ipv6' : 'ipv4')
  } catch { return true }
}

/** dns.lookup, sans aucune adresse interne. */
function publicLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (err, list) => {
    if (err) return callback(err)
    const bad = list.find((a) => internalAddress(a.address))
    if (bad || !list.length) {
      return callback(Object.assign(new Error(`${hostname} : adresse interne refusée (${bad?.address ?? 'aucune'})`), { code: 'EINTERNAL' }))
    }
    if (options.all) callback(null, list)
    else callback(null, list[0].address, list[0].family)
  })
}

// Connexions gardées ouvertes (une playlist de direct toutes les 2 s), fermées
// après 4 s sans usage, comme le fetch de Node.
const upstreamAgent = new https.Agent({ keepAlive: true, timeout: 4_000, lookup: publicLookup })

/** Réponse Node → Response, corps décompressé comme le ferait fetch(). */
function toResponse(res) {
  const headers = new Headers()
  for (let i = 0; i < res.rawHeaders.length; i += 2) {
    try { headers.append(res.rawHeaders[i], res.rawHeaders[i + 1]) } catch {}
  }
  const enc = String(res.headers['content-encoding'] || '').trim().toLowerCase()
  const unzip = enc === 'gzip' || enc === 'x-gzip' ? zlib.createGunzip()
    : enc === 'deflate' ? zlib.createInflate()
    : enc === 'br' ? zlib.createBrotliDecompress() : null
  let body = res
  if (unzip) {
    body = pipe(res, unzip, () => {})
    headers.delete('content-encoding')
    headers.delete('content-length')
  }
  if ([204, 205, 304].includes(res.statusCode)) {
    res.resume()
    return new Response(null, { status: res.statusCode, headers })
  }
  // File comptée en octets : face à un spectateur lent, l'amont attend au
  // lieu de remplir la mémoire d'un segment entier.
  return new Response(Readable.toWeb(body, { strategy: new ByteLengthQueuingStrategy({ highWaterMark: 64 * 1024 }) }),
    { status: res.statusCode, headers })
}

/** fetch() du proxy pour worker.js (env.PROXY_FETCH) : GET en https
 *  seulement, redirections jamais suivies (le proxy les examine), adresses
 *  internes refusées, 30 s au plus sans recevoir un octet. `way` : par quelle
 *  adresse du serveur (LIVE_IPV6, plus haut). */
function proxyFetch(input, init = {}, way = TWO_WAYS ? IPV4 : ANY) {
  const url = new URL(String(input))
  if (url.protocol !== 'https:') return Promise.reject(new TypeError('https seulement'))
  const host = url.hostname.replace(/^\[|\]$/g, '')
  // Une adresse IP écrite telle quelle ne passe pas par le DNS.
  if (net.isIP(host) && internalAddress(host)) return Promise.reject(Object.assign(new Error(`${host} : adresse interne refusée`), { code: 'EINTERNAL' }))
  const headers = {}
  new Headers(init.headers).forEach((v, k) => { headers[k] = v })
  // Playlists compressées, comme les demandait le fetch de Node (une playlist
  // de VOD : 26 Ko au lieu de 238 Ko) ; toResponse les décompresse. Pas pour
  // une plage d'octets (segments) : une réponse partielle compressée ne se
  // décompresse pas seule.
  if (!headers.range) headers['accept-encoding'] ??= 'gzip, br'
  const attempt = (retry) => new Promise((resolve, reject) => {
    let answered = false
    const req = https.request(url, { method: init.method || 'GET', headers, agent: upstreamAgent, family: way.family, timeout: way.timeout }, (res) => {
      answered = true
      try { resolve(toResponse(res)) } catch (e) { res.destroy(); reject(e) }
    })
    req.on('timeout', () => req.destroy(Object.assign(new Error(`amont muet depuis ${way.timeout / 1000} s`), { code: 'ETIMEDOUT' })))
    req.on('error', (e) => {
      // Connexion gardée ouverte que le serveur venait de fermer, avant toute
      // réponse : une seconde chance. (Après, l'erreur passe par le corps.)
      if (!answered && retry && req.reusedSocket && (e.code === 'ECONNRESET' || e.code === 'EPIPE')) resolve(attempt(false))
      else reject(e)
    })
    req.end()
  })
  return attempt(true)
}

// En-têtes de la réponse à ne pas recopier : ceux de la connexion, et la
// compression — fetch() a déjà décompressé le corps.
const SKIP = new Set(['connection', 'keep-alive', 'transfer-encoding', 'content-encoding', 'upgrade'])

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', requestBase(req))
    if (url.pathname === '/health') {
      // Toujours 200 tant que le relais répond : le site et le Worker ne
      // regardent que le code (vidéo, ntfy). `ok` dit en plus si le bot
      // Discord va bien (HEALTHCHECK de l'image).
      const discord = bridge?.health?.() ?? null
      res.writeHead(200, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end(JSON.stringify({
        ok: !discord || discord.ok, relay: 'ok', version: VERSION || null, branch: BRANCH || null,
        uptime: Math.round(process.uptime()), discord,
        // Directs ouverts chez Twitch cette heure-ci et la précédente (UTC).
        ...(liveShare ? { live: liveShare.stats() } : {}),
      }))
    }
    if (url.pathname === '/ntfy') return await handleNtfy(req, res)
    if (url.pathname === '/minutes') return await handleMinutes(req, res)
    if (url.pathname === '/api/get-live' && LIVE_SOURCE) return await handleLiveSource(req, res, url)
    if (url.pathname === '/ping' && LIVE_SOURCE) {
      res.writeHead(200, { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      return res.end('{"status":"online"}')
    }
    if (url.pathname.startsWith('/playlist/') && LIVE_SOURCE) return await handleMasterPlaylist(req, res, url)
    if (url.pathname === '/api/get-m3u8') return await handleVodLinks(req, res, url)
    if (url.pathname === '/api/vod-master') return await handleVodMaster(req, res, url)
    if (url.pathname === '/api/token') return await handleToken(req, res, url)
    if (url.pathname !== '/api/proxy') { res.writeHead(404, CORS); return res.end() }
    if (req.method === 'OPTIONS') { res.writeHead(204, CORS); return res.end() }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, CORS); return res.end() }
    // Sans en-tête CORS : le site voit un échec réseau et repasse par le Worker.
    if (!originOk(req.headers.origin, req.headers['user-agent'])) { res.writeHead(403); return res.end('Origin not allowed') }

    const headers = new Headers()
    if (req.headers.range) headers.set('Range', req.headers.range)
    const talkIp = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
    if (talkFor({ ip: talkIp, ua: req.headers['user-agent'], origin: req.headers.origin, tu: url.searchParams.get('tu') || '' })) headers.set('x-tu-talk', '1')
    // Qui demande, pour worker.js en mode « enforce » (proxyClientKind) : le
    // site (origine acceptée plus haut, app des TV LG comprise) ou une de nos
    // apps (agent connu) gardent le refus, qui leur fait reprendre un jeton ;
    // les autres reçoivent la vidéo qui explique le refus.
    const ours = req.headers.origin ? 'site' : knownAgent(req.headers['user-agent']) ? 'app' : ''
    if (ours) headers.set('x-tu-ours', ours)
    const asked = performance.now()
    const r = await worker.fetch(new Request(url, { headers }), proxyEnv(), { waitUntil() {}, passThroughOnException() {} })
    const wait = performance.now() - asked

    // Statut du jeton de séance, donné par worker.js pour les compteurs par un
    // en-tête interne : retiré de la réponse, sauf sur le refus du mode
    // « enforce », qui le montre exprès (exposé par son nom en CORS).
    const token = TOKEN_STATUSES.has(r.headers.get('x-tu-token')) ? r.headers.get('x-tu-token') : null
    const shown = /(?:^|,)\s*x-tu-token\s*(?:,|$)/i.test(r.headers.get('access-control-expose-headers') || '')
    // Playlist réécrite ou corps décompressé : la longueur d'origine est fausse.
    const playlist = /mpegurl/i.test(r.headers.get('content-type') || '')
    const stale = r.headers.has('content-encoding') || playlist
    const out = {}
    r.headers.forEach((v, k) => {
      if (SKIP.has(k) || (k === 'content-length' && stale) || (k === 'x-tu-token' && !shown)) return
      out[k] = v
    })
    res.writeHead(r.status, out)
    if (!r.body || req.method === 'HEAD') {
      // HEAD : rien à envoyer, la connexion vers l'amont est rendue tout de suite.
      await r.body?.cancel().catch(() => {})
      countProxy(req, url, { status: r.status, bytes: 0, wait, token })
      return res.end()
    }
    // Playlist : déjà du texte en mémoire (réécrite par worker.js), lue ici
    // pour savoir si le direct est dans une pub.
    if (playlist) {
      const text = await r.text()
      countProxy(req, url, { status: r.status, bytes: Buffer.byteLength(text), text, wait, token })
      return res.end(text)
    }
    // Au fil de l'eau : un segment n'est jamais gardé en mémoire en entier.
    const before = res.socket?.bytesWritten || 0
    const socket = res.socket
    try { await pipeline(Readable.fromWeb(r.body), res) } finally {
      countProxy(req, url, { status: r.status, bytes: Math.max(0, (socket?.bytesWritten || 0) - before), wait, token })
    }
  } catch (e) {
    // Spectateur parti en cours de route : rien à dire. Sinon, une ligne au
    // journal (chemin seul : l'adresse relayée peut porter un jeton) — un
    // 502 muet ne se diagnostiquait pas.
    if (!res.headersSent) {
      console.warn(`${(req.url || '/').split('?')[0]} : 502, ${e?.cause?.code || e?.code || e?.name || 'erreur'} ${e?.cause?.message || e?.message || ''}`.trim())
      if ((req.url || '').startsWith('/api/proxy')) minutes.hit({ status: 502 })
      res.writeHead(502, CORS); res.end()
    } else res.destroy()
  }
})

server.keepAliveTimeout = 65_000
// Minutes rangées même sans personne (zéro spectateur n'est pas une panne).
setInterval(minutes.tick, 5_000).unref()
server.listen(PORT, () => {
  console.log(`Relais vidéo sur le port ${PORT}${PUBLIC_ORIGIN ? ` — ${PUBLIC_ORIGIN}` : ''}`
    + (ALLOWED.length ? ` — ${ALLOWED.length} origine(s) autorisée(s)` : ' — toutes origines')
    + (NTFY_WORKER ? ` — ntfy pour ${NTFY_WORKER}` : '')
    + (TWO_WAYS ? ' — directs répartis entre IPv4 et IPv6' : '')
    + (VERSION ? ` — image ${VERSION.slice(0, 7)}${BRANCH ? ` (${BRANCH})` : ''}` : ''))
})

// ── Pont Discord des retours (facultatif) ─────────────────────────────────
// Avec un jeton de bot : les retours se lisent, se répondent et changent
// d'état dans un salon forum de Discord (voir discord-bot.mjs).
// Un échec du bot (variable mal écrite, erreur de syntaxe, exception au
// démarrage) ne fait plus tomber le relais : le conteneur bouclait, et
// /api/proxy, ntfy et /api/get-live avec lui. Le bot est alors absent (dit
// au journal), la vidéo continue.
if (process.env.DISCORD_BOT_TOKEN?.trim()) {
  try {
    const { startDiscordBridge } = await import('./discord-bot.mjs')
    bridge = startDiscordBridge({
      token: process.env.DISCORD_BOT_TOKEN.trim(),
      secret: (process.env.FEEDBACK_BOT_SECRET || '').trim(),
      worker: (process.env.FEEDBACK_WORKER || NTFY_WORKER || 'https://test2.kurzmathis4.workers.dev').trim(),
      admins: (process.env.DISCORD_ADMIN_IDS || '').split(',').map((s) => s.trim()).filter((s) => /^\d{5,25}$/.test(s)),
      ...(process.env.DISCORD_API ? { api: process.env.DISCORD_API } : {}),
      ...(process.env.DISCORD_GATEWAY ? { gateway: process.env.DISCORD_GATEWAY } : {}),
      // Workers de secours surveillés, heure et fuseau du résumé du matin.
      ...(process.env.FALLBACK_WORKERS ? { fallbacks: process.env.FALLBACK_WORKERS.split(',').map((s) => s.trim()).filter(Boolean) } : {}),
      ...(process.env.SUMMARY_TZ ? { summaryTz: process.env.SUMMARY_TZ.trim() } : {}),
      ...(Number.isInteger(Number(process.env.SUMMARY_HOUR)) && process.env.SUMMARY_HOUR ? { summaryHour: Number(process.env.SUMMARY_HOUR) } : {}),
      // Version de l'image (alerte « VPS pas à jour ») et quotas de Cloudflare.
      version: VERSION,
      branch: BRANCH,
      cloudflare: { token: (process.env.CLOUDFLARE_API_TOKEN || '').trim(), account: (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim() },
    })
  } catch (e) {
    console.error(`Pont Discord non démarré : ${e?.stack || e}`)
    bridge = null
  }
}
// Promesse rejetée sans être attrapée (le bot surtout) : notée, le relais
// continue — Node arrêtait le processus, et la vidéo avec lui.
process.on('unhandledRejection', (e) => { console.error(`[relais] promesse rejetée non attrapée : ${e?.stack || e}`) })

// Arrêt propre (docker stop) : on finit les réponses en cours.
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => { bridge?.stop(); server.close(() => process.exit(0)) })
}
