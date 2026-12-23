// ═══════════════════════════════════════════════════════════════════════════
//  TwitchUnblock Connect : client du pont entre le site et l'extension.
//  Le site ne peut pas se servir de la session web Twitch (cookie de
//  twitch.tv) ; l'extension la garde chez elle et fait pour le site une
//  liste fermée d'opérations : points gagnés en regardant, coffres,
//  prédictions, sondages, bonus de raid, drops, récompenses de la chaîne.
//  Protocole commun : extension/PROTOCOL.md (v1).
//  Tout passe par window.postMessage vers la page elle-même (sa propre
//  origine), que le content script de l'extension écoute : rien ne part
//  vers le Worker ni le relais. Le comptage d'usage (usage.js) n'en dit que
//  la version et le navigateur de l'extension, ou son absence (usageFields).
//  Sans `window` (vérifications Node), le module se charge quand même :
//  createConnect() prend une fausse fenêtre.
// ═══════════════════════════════════════════════════════════════════════════

export const PROTOCOL = 1
// Dernière release (workflow « Extension » sur main) : les deux zips à
// télécharger sans compte GitHub, et les étapes d'installation en anglais.
export const INSTALL_URL = 'https://github.com/TwitchUnblock/TwitchUnblock-Web/releases/latest'
// Firefox : la page de l'extension sur Firefox Add-ons (AMO), où le workflow
// envoie chaque version ; installée de là, elle se met à jour seule.
export const AMO_URL = 'https://addons.mozilla.org/firefox/addon/twitchunblock-connect/'

// ── Version publiée : bandeau de mise à jour, comptage d'usage ────────────
/** Dernière version publiée de l'extension : celle de extension/manifest.json
 *  (extension/dev/check-site-version.mjs le vérifie en CI). Installée à la
 *  main depuis GitHub (Chrome, Edge, Brave), l'extension ne se met jamais à
 *  jour seule : plus ancienne, le site le dit (connect-update.js). */
export const CONNECT_LATEST = '0.7.4'
/** Première version qui suit une chaîne (follow.*) et dit si le compte est
 *  sans pub (hq.master `account`). */
export const ACCOUNT_MIN_VERSION = '0.3.0'
/** Première version qui lit et choisit le badge du chat (identity.*). */
export const IDENTITY_MIN_VERSION = '0.5.0'
/** Première version qui a Mon proxy (proxy.master, proxy.settings, `proxies`
 *  de hello). */
export const PROXY_MIN_VERSION = '0.6.0'
/** Première version qui lit la rétrospective annuelle de Twitch (recap.get). */
export const RECAP_MIN_VERSION = '0.7.0'
/** Première version qui donne les chaînes live recommandées au compte (recs.get). */
export const RECS_MIN_VERSION = '0.7.3'
/** Version comptée par /stats : trois nombres (« 0.1.0 »), comme le Worker. */
export const USAGE_VERSION_RE = /^\d{1,4}\.\d{1,4}\.\d{1,4}$/

/** Compare deux versions nombre par nombre (« 0.10.0 » après « 0.9.1 »,
 *  « 1.0 » = « 1.0.0 ») : -1, 0 ou 1 ; NaN si l'une n'en est pas une. */
export function compareVersions(a, b) {
  const parse = (v) => (typeof v === 'string' && /^\d{1,9}(\.\d{1,9}){0,3}$/.test(v) ? v.split('.').map(Number) : null)
  const x = parse(a)
  const y = parse(b)
  if (!x || !y) return NaN
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d) return Math.sign(d)
  }
  return 0
}

/** Navigateur de l'extension : celui que dit `hello` ; une annonce arrivée
 *  avant lui (ou après une installation, page ouverte), ou pas d'extension :
 *  celui de la page, le même (Edge, Brave… font tourner la version Chrome). */
export function extBrowser(st, ua = globalThis.navigator?.userAgent ?? '') {
  return st?.browser ?? (/Firefox\//.test(ua) ? 'firefox' : /Chrom(e|ium)\//.test(ua) ? 'chrome' : 'other')
}

/** Où installer l'extension : Firefox Add-ons pour Firefox, la release GitHub
 *  pour les autres (Chrome, Edge, Brave). */
export function installUrlFor(st, ua) {
  return extBrowser(st, ua) === 'firefox' ? AMO_URL : INSTALL_URL
}

/** Mise à jour à proposer : { latest, current } quand l'extension détectée
 *  (branchée ou connexion au site coupée) est plus ancienne que `latest` ;
 *  null sinon — absente, pas encore détectée, à jour, version illisible, et
 *  sur Firefox : celle d'AMO se met à jour seule, et la nouvelle version n'y
 *  est qu'une fois relue par Mozilla (le bandeau l'annoncerait trop tôt). */
export function updateFor(st, latest = CONNECT_LATEST, ua) {
  if (st?.availability !== 'on' && st?.availability !== 'off') return null
  if (extBrowser(st, ua) === 'firefox') return null
  return compareVersions(st.version, latest) < 0 ? { latest, current: st.version } : null
}

/** Ce que le signal d'usage (usage.js) dit de l'extension, rien d'autre (ni
 *  réglages ni session) : { ext: '0.1.0', extBrowser } si elle est là,
 *  { ext: 'none' } si elle est absente, {} tant que la détection n'a pas
 *  abouti. */
export function usageFields(st, ua = globalThis.navigator?.userAgent ?? '') {
  if (st?.availability === 'absent') return { ext: 'none' }
  if (st?.availability !== 'on' && st?.availability !== 'off') return {}
  if (!USAGE_VERSION_RE.test(st.version ?? '')) return {}
  return { ext: st.version, extBrowser: extBrowser(st, ua) }
}
/** Liste fermée du protocole : rien d'autre ne part. `hq.*` : extension
 *  0.2.0 et plus seulement (qualités supérieures, hq.js) ; `follow.*`,
 *  `clips.create`, `drops.inventory` et `events.keep` : 0.3.0 ;
 *  `identity.*` (badge du chat) : 0.5.0 ; `proxy.*` (Mon proxy) : 0.6.0 ;
 *  `recap.get` (rétrospective de Twitch) : 0.7.0 ; `recs.get` (chaînes live
 *  pour toi) : 0.7.3 ; `rewards.message` (message mis en évidence, message
 *  en mode abonnés) : 0.7.4. */
export const OPS = Object.freeze(['hello', 'status', 'points.get', 'points.claim', 'watch.beat',
  'predictions.get', 'predictions.bet', 'polls.get', 'polls.vote', 'raid.join',
  'drops.get', 'drops.claim', 'drops.pulse', 'rewards.get', 'rewards.redeem', 'rewards.message',
  'hq.master', 'hq.playlist', 'follow.get', 'follow.set', 'clips.create', 'drops.inventory', 'events.keep',
  'identity.get', 'identity.channel', 'identity.setGlobal', 'identity.setChannel', 'proxy.master', 'proxy.settings',
  'recap.get', 'recs.get'])
/** Peuvent devoir obtenir un jeton d'intégrité Twitch : 45 s au lieu de 15.
 *  `drops.pulse` et `hq.master` aussi : le jeton de lecture du compte peut en
 *  demander un ; `proxy.master` : deux requêtes par un proxy (12 s chacune au
 *  plus chez l'extension) ; `recap.get` : plusieurs requêtes la première
 *  fois (0.7.0). */
const SLOW_OPS = new Set(['points.claim', 'watch.beat', 'predictions.bet', 'polls.vote',
  'raid.join', 'drops.claim', 'drops.pulse', 'rewards.redeem', 'rewards.message', 'hq.master', 'follow.set', 'clips.create',
  'identity.setGlobal', 'identity.setChannel', 'proxy.master', 'recap.get'])
/** Dépenses et actions du compte : refusées ici quand le compte twitch.tv de
 *  l'extension n'est pas celui du site (accountMismatch). Les points gagnés
 *  en regardant, les coffres et les drops vont au compte de l'extension :
 *  permis. */
const GUARDED_OPS = new Set(['predictions.bet', 'polls.vote', 'rewards.redeem', 'rewards.message', 'follow.set', 'clips.create',
  'identity.setGlobal', 'identity.setChannel'])

/** Comptes différents : { ext, site } quand l'extension a une session à un
 *  autre pseudo que le compte connecté sur le site ; null sinon (pas de
 *  compte d'un côté ou de l'autre, ou le même). */
export function accountMismatch(st, siteLogin) {
  const ext = typeof st?.session?.login === 'string' ? st.session.login.toLowerCase() : ''
  const site = typeof siteLogin === 'string' ? siteLogin.toLowerCase() : ''
  return ext && site && ext !== site ? { ext, site } : null
}

/** Actions du compte par l'extension (suivre une chaîne, créer un clip, page
 *  Drops, événements du compte) : 0.3.0, branchée, avec une session. */
export const canAccount = (st) => st?.availability === 'on' && Boolean(st.session) &&
  compareVersions(st.version, ACCOUNT_MIN_VERSION) >= 0
/** Mon proxy : numéros des proxys que l'extension (0.6.0, branchée) dit
 *  utilisables, dans l'ordre ; [] sinon. Pas besoin de session twitch.tv. */
export const proxySlots = (st) => (st?.availability === 'on' && compareVersions(st.version, PROXY_MIN_VERSION) >= 0 &&
  Array.isArray(st.proxies) ? st.proxies : [])
export const canProxy = (st) => proxySlots(st).length > 0
/** Numéros de proxys relus (1 à 5, sans doublon, dans l'ordre). */
export const cleanProxyList = (v) => (Array.isArray(v)
  ? v.filter((n, i) => Number.isInteger(n) && n >= 1 && n <= 5 && v.indexOf(n) === i).sort((a, b) => a - b) : [])
/** Identité dans le chat par l'extension : 0.5.0, branchée, avec une session. */
export const canIdentity = (st) => st?.availability === 'on' && Boolean(st.session) &&
  compareVersions(st.version, IDENTITY_MIN_VERSION) >= 0
/** Rétrospective annuelle de Twitch par l'extension : 0.7.0, branchée, avec une session. */
export const canRecap = (st) => st?.availability === 'on' && Boolean(st.session) &&
  compareVersions(st.version, RECAP_MIN_VERSION) >= 0
/** Chaînes live pour toi par l'extension : 0.7.3, branchée, et pas sans
 *  session — une session encore inconnue (`status` pas encore demandé) est
 *  tentée : l'extension répond `no_session` s'il n'y en a pas, et le site
 *  prend sa propre liste (recs.js). */
export const canRecs = (st) => st?.availability === 'on' && st.session !== null &&
  compareVersions(st.version, RECS_MIN_VERSION) >= 0
/** Événements du compte : `events.keep` toutes les 25 s tant qu'une page en
 *  veut (l'extension garde la connexion 90 s après la dernière demande). */
export const EVENTS_KEEP_EVERY = 25_000
export const timeoutFor = (op) => (SLOW_OPS.has(op) ? 45_000 : 15_000)

/** Détection : `hello` à 0 ; 0,5 ; 1,5 et 3 s, tant que rien n'a répondu. */
export const HELLO_AT = Object.freeze([0, 500, 1500, 3000])
/** Toujours rien 1,5 s après le dernier : absente. Une annonce plus tardive
 *  (extension installée ou rechargée entre-temps) la rend présente. */
export const ABSENT_AFTER = 4500

/** Mise d'une prédiction : entier de 1 à 250 000 (règle de Twitch). */
export const MAX_BET = 250_000
const LOGIN_RE = /^[a-z0-9_]{1,25}$/
const RAID_ID_RE = /^[A-Za-z0-9-]{1,64}$/
const DROP_INSTANCE_RE = /^[A-Za-z0-9#._:-]{1,200}$/
/** Variante de la liste du compte : identifiant opaque de l'extension. */
const HQ_ID_RE = /^[A-Za-z0-9]{22}$/
/** Codecs annoncés à Twitch (hq.master), du plus efficace au plus courant. */
export const HQ_CODECS = Object.freeze(['av1', 'h265', 'h264'])
/** Texte d'une récompense qui en demande un : 1 à 200 caractères. */
export const MAX_REWARD_INPUT = 200
/** Message des récompenses automatiques de Twitch (rewards.message, 0.7.4) :
 *  une ligne de 1 à 500 caractères, comme un message du chat. */
export const MAX_REWARD_MESSAGE = 500
/** Récompenses automatiques gardées par l'extension 0.7.4 (rewards.get). */
const AUTO_KINDS = ['highlight', 'subMode']
/** Clip créé : son identifiant dans clips.twitch.tv/<slug>. */
const CLIP_SLUG_RE = /^[A-Za-z0-9_-]{3,120}$/
/** Instant d'un clip (date de l'image affichée, en ms) : de 2017 à 2099. */
const MOMENT_MIN = 1.5e12
const MOMENT_MAX = 4.1e12
const NUM_ID_RE = /^[0-9]{1,20}$/
/** Badge du chat : son jeu (premium, subscriber…) et sa version (1, 3012…). */
const BADGE_RE = /^[A-Za-z0-9_-]{1,64}$/

/** Erreur d'une demande : `code` du protocole (disabled, no_session,
 *  needs_activation, spend_disabled, bad_args, unknown_op, rate_limited,
 *  integrity, twitch, offline, no_claim, timeout, internal) ; `detail` :
 *  le texte court de l'extension (pour `twitch`, le code de Twitch). */
export class ConnectError extends Error {
  constructor(code, detail = '') {
    super(detail ? `${code}: ${detail}` : code)
    this.name = 'ConnectError'
    this.code = code
    this.detail = detail
  }
}

// ── Formes des réponses ───────────────────────────────────────────────────
// Chaque réponse est relue avant usage : un champ obligatoire absent ou du
// mauvais type rend la réponse entière invalide (erreur `internal`), un
// champ facultatif inconnu devient null — jamais inventé.
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
const isStr = (v) => typeof v === 'string'
/** Nombre de points ou de votes : entier positif ou nul. */
const count = (v) => (Number.isFinite(v) && v >= 0 ? Math.floor(v) : null)
/** Comme `count`, mais null permis ; `undefined` si la valeur est invalide. */
const countOrNull = (v) => (v == null ? null : count(v) ?? undefined)
const text = (v, max = 300) => (isStr(v) ? v.slice(0, max) : null)
const ident = (v) => (isStr(v) && v.length > 0 && v.length <= 128 ? v : null)
function time(v) {
  const ms = isStr(v) ? Date.parse(v) : v
  return Number.isFinite(ms) && ms > 0 ? ms : null
}
/** Adresse d'image : https seulement (elle finit dans un <img>). */
function httpsUrl(v) {
  if (!isStr(v) || v.length > 1000) return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' ? u.href : null
  } catch { return null }
}

const PRED_STATUS = new Set(['ACTIVE', 'LOCKED', 'RESOLVE_PENDING', 'RESOLVED', 'CANCELED'])
const POLL_STATUS = new Set(['ACTIVE', 'COMPLETED', 'TERMINATED', 'ARCHIVED'])

function normHello(d) {
  if (d.protocol !== PROTOCOL || typeof d.enabled !== 'boolean') return null
  return {
    protocol: PROTOCOL,
    version: text(d.version, 40),
    enabled: d.enabled,
    browser: d.browser === 'chrome' || d.browser === 'firefox' ? d.browser : null,
    // 0.6.0 : numéros des proxys utilisables ; [] avant.
    proxies: d.enabled ? cleanProxyList(d.proxies) : [],
  }
}

function normStatus(d) {
  if (typeof d.enabled !== 'boolean' || !isObj(d.settings)) return null
  const { autoClaim, allowSpend } = d.settings
  if (typeof autoClaim !== 'boolean' || typeof allowSpend !== 'boolean') return null
  let session = null
  if (d.session != null) {
    if (!isObj(d.session)) return null
    const login = isStr(d.session.login) ? d.session.login.toLowerCase() : ''
    if (!LOGIN_RE.test(login)) return null
    session = { login, userId: ident(d.session.userId) }
  }
  return { enabled: d.enabled, session, settings: { autoClaim, allowSpend } }
}

function normPoints(d) {
  const balance = count(d.balance)
  if (balance === null || typeof d.claimAvailable !== 'boolean') return null
  return {
    channelId: ident(d.channelId),
    balance,
    claimAvailable: d.claimAvailable,
    pointsName: text(d.pointsName, 60) || null,
    pointsIconUrl: httpsUrl(d.pointsIconUrl),
    // Série de visionnage sur la chaîne : facultative (null si inconnue).
    watchStreak: count(d.watchStreak),
  }
}

function normClaim(d) {
  const claimed = countOrNull(d.claimed)
  const balance = countOrNull(d.balance)
  if (claimed === undefined || balance === undefined) return null
  return { claimed, balance }
}

function normBeat(d) {
  if (typeof d.live !== 'boolean') return null
  const claim = normClaim(d)
  return claim && { live: d.live, ...claim }
}

/** Mise de l'utilisateur : null (aucune), ou `undefined` si mal formée. */
function normSelfBet(s) {
  if (s == null) return null
  if (!isObj(s) || !ident(s.outcomeId) || count(s.points) === null) return undefined
  return { outcomeId: s.outcomeId, points: count(s.points) }
}

function normEvent(e) {
  if (e == null) return null
  if (!isObj(e) || !ident(e.id) || !PRED_STATUS.has(e.status) || !Array.isArray(e.outcomes)) return undefined
  const outcomes = e.outcomes.slice(0, 10).map((o) => (isObj(o) && ident(o.id) ? {
    id: o.id,
    title: text(o.title, 200) ?? '',
    color: o.color === 'PINK' ? 'PINK' : 'BLUE',
    totalPoints: count(o.totalPoints),
    totalUsers: count(o.totalUsers),
  } : null))
  const self = normSelfBet(e.self)
  if (!outcomes.length || outcomes.includes(null) || self === undefined) return undefined
  return {
    id: e.id,
    title: text(e.title) ?? '',
    status: e.status,
    createdAt: time(e.createdAt),
    windowSeconds: count(e.windowSeconds),
    winningOutcomeId: ident(e.winningOutcomeId),
    outcomes,
    self,
  }
}

function normPrediction(d) {
  // `event` est toujours là (null sans prédiction) : absent, la réponse est mal formée.
  if (!Object.hasOwn(d, 'event')) return null
  const event = normEvent(d.event)
  const balance = countOrNull(d.balance)
  if (event === undefined || balance === undefined) return null
  return { balance, event }
}

function normBet(d) {
  const self = normSelfBet(d.self)
  const balance = countOrNull(d.balance)
  if (!self || balance === undefined) return null
  return { balance, self }
}

function normPollObj(p) {
  if (p == null) return null
  if (!isObj(p) || !ident(p.id) || !POLL_STATUS.has(p.status) || !Array.isArray(p.choices)) return undefined
  const choices = p.choices.slice(0, 10).map((c) => (isObj(c) && ident(c.id)
    ? { id: c.id, title: text(c.title, 200) ?? '', votes: count(c.votes) }
    : null))
  if (!choices.length || choices.includes(null)) return undefined
  let self = null
  if (p.self != null) {
    if (!isObj(p.self) || !Array.isArray(p.self.choiceIds)) return undefined
    self = { choiceIds: p.self.choiceIds.filter((x) => ident(x)).slice(0, 10), votes: count(p.self.votes) }
  }
  const pv = isObj(p.pointsVoting) ? p.pointsVoting : {}
  return {
    id: p.id,
    title: text(p.title) ?? '',
    status: p.status,
    startedAt: time(p.startedAt),
    durationSeconds: count(p.durationSeconds),
    totalVotes: count(p.totalVotes),
    choices,
    pointsVoting: { enabled: pv.enabled === true, cost: count(pv.cost) },
    self,
  }
}

function normPoll(d) {
  if (!Object.hasOwn(d, 'poll')) return null
  const poll = normPollObj(d.poll)
  return poll === undefined ? null : { poll }
}

function normRaid(d) {
  return typeof d.joined === 'boolean' ? { joined: d.joined } : null
}

/** Drop réclamable : identifiant de son instance, ou null. */
const dropInstance = (v) => (isStr(v) && DROP_INSTANCE_RE.test(v) ? v : null)

/** Campagne de drops (drops.get, drops.inventory) ; null si mal formée. */
function normCampaign(c) {
  if (!isObj(c) || !ident(c.id) || !Array.isArray(c.drops)) return null
  const drops = []
  for (const x of c.drops.slice(0, 50)) {
    if (!isObj(x) || !ident(x.id) || typeof x.claimed !== 'boolean') return null
    const requiredMinutes = count(x.requiredMinutes)
    const currentMinutes = count(x.currentMinutes)
    if (requiredMinutes === null || currentMinutes === null) return null
    drops.push({
      id: x.id,
      name: text(x.name, 200) ?? '',
      imageUrl: httpsUrl(x.imageUrl),
      requiredMinutes,
      currentMinutes,
      claimed: x.claimed,
      dropInstanceId: dropInstance(x.dropInstanceId),
    })
  }
  // 0.3.0 : compte de jeu à lier (rien de réclamable), et son adresse.
  const needsLink = c.needsLink === true
  return { id: c.id, name: text(c.name, 200) ?? '', gameName: text(c.gameName, 200) || null, endsAt: time(c.endsAt), drops,
    needsLink, linkUrl: needsLink ? httpsUrl(c.linkUrl) : null }
}

function normDrops(d) {
  if (typeof d.channelHasDrops !== 'boolean' || !Array.isArray(d.campaigns)) return null
  const campaigns = d.campaigns.slice(0, 20).map(normCampaign)
  return campaigns.includes(null) ? null : { channelHasDrops: d.channelHasDrops, campaigns }
}

/** Page Drops : toutes les campagnes du compte, commencées ou non ;
 *  `available` faux quand celles pas encore commencées n'ont pas pu être
 *  lues (jeton d'intégrité pas encore obtenu par l'extension). */
function normDropsInventory(d) {
  if (!Array.isArray(d.campaigns) || typeof d.available !== 'boolean') return null
  const campaigns = []
  for (const c of d.campaigns.slice(0, 50)) {
    const camp = normCampaign(c)
    if (!camp) return null
    campaigns.push({ ...camp, started: c.started === true, startsAt: time(c.startsAt), gameBoxArt: httpsUrl(c.gameBoxArt) })
  }
  return { campaigns, available: d.available }
}

function normDropClaim(d) {
  return typeof d.claimed === 'boolean' ? { claimed: d.claimed } : null
}

function normPulse(d) {
  if (typeof d.active !== 'boolean' || !Array.isArray(d.claimed)) return null
  return { active: d.active, claimed: d.claimed.filter(isStr).slice(0, 20).map((n) => n.slice(0, 200)) }
}

/** Couleur d'une récompense (elle finit dans un style) : #rgb à #rrggbbaa. */
const color = (v) => (isStr(v) && /^#[0-9a-f]{3,8}$/i.test(v) ? v : null)

function normRewards(d) {
  const balance = countOrNull(d.balance)
  if (balance === undefined || !Array.isArray(d.rewards)) return null
  const rewards = []
  for (const r of d.rewards.slice(0, 100)) {
    if (!isObj(r) || !ident(r.id) || count(r.cost) === null) return null
    if (['requiresInput', 'enabled', 'paused', 'inStock'].some((k) => typeof r[k] !== 'boolean')) return null
    rewards.push({
      id: r.id,
      title: text(r.title, 200) ?? '',
      cost: count(r.cost),
      prompt: text(r.prompt, 1000) || null,
      requiresInput: r.requiresInput,
      enabled: r.enabled,
      paused: r.paused,
      inStock: r.inStock,
      cooldownEndsAt: time(r.cooldownEndsAt),
      color: color(r.color),
      imageUrl: httpsUrl(r.imageUrl),
    })
  }
  // 0.7.4 : récompenses automatiques de Twitch (null avant : pas de tuile) et
  // abonnement à la chaîne (null : pas lu ou inconnu).
  let automatic = null
  if (Array.isArray(d.automatic)) {
    automatic = []
    for (const r of d.automatic.slice(0, 10)) {
      if (!isObj(r) || !ident(r.id) || !AUTO_KINDS.includes(r.kind) || !(count(r.cost) > 0) || r.enabled !== true) continue
      if (automatic.some((x) => x.kind === r.kind)) continue
      automatic.push({
        id: r.id,
        kind: r.kind,
        cost: count(r.cost),
        hiddenForSubs: r.hiddenForSubs === true,
        color: color(r.color),
        imageUrl: httpsUrl(r.imageUrl),
      })
    }
  }
  const subscriber = typeof d.subscriber === 'boolean' ? d.subscriber : null
  return { balance, rewards, automatic, subscriber }
}

/** Message d'une récompense automatique : une ligne (blancs repliés, bords
 *  coupés), 500 caractères au plus, coupée par caractères (un emoji n'est
 *  jamais coupé en deux), sans caractère de contrôle. '' si rien ne reste. */
export function rewardMessage(raw) {
  const one = String(raw ?? '').replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim()
  return Array.from(one).slice(0, MAX_REWARD_MESSAGE).join('').trim()
}

function normRedeem(d) {
  const balance = countOrNull(d.balance)
  return balance === undefined ? null : { balance }
}

/** Variantes de la liste du compte : identifiant, nom, original ou non,
 *  taille, cadence, débit, codecs — jamais d'adresse (PROTOCOL.md). */
function normHqMaster(d) {
  if (!Array.isArray(d.variants) || !d.variants.length) return null
  const variants = []
  for (const v of d.variants.slice(0, 20)) {
    if (!isObj(v) || !isStr(v.id) || !HQ_ID_RE.test(v.id) || typeof v.source !== 'boolean') return null
    const width = count(v.width)
    const height = count(v.height)
    const bandwidth = count(v.bandwidth)
    if (width === null || height === null || bandwidth === null || height > 10_000) return null
    if (!isStr(v.codecs) || !/^[A-Za-z0-9.,]{1,120}$/.test(v.codecs)) return null
    variants.push({
      id: v.id,
      name: isStr(v.name) && /^[A-Za-z0-9_.-]{1,24}$/.test(v.name) ? v.name : '',
      source: v.source,
      width,
      height,
      fps: Number.isFinite(v.fps) && v.fps > 0 && v.fps <= 300 ? v.fps : 0,
      bandwidth,
      codecs: v.codecs,
    })
  }
  // 0.3.0 : ce que Twitch a écrit dans le jeton du compte (sans pub : abonné,
  // ou Turbo que la chaîne accepte) ; null avant.
  const account = isObj(d.account) ? { adFree: d.account.adFree === true, subscriber: d.account.subscriber === true } : null
  return { variants, account }
}

/** Liste d'un direct par Mon proxy : mêmes variantes que hq.master, sans compte. */
function normProxyMaster(d) {
  const r = normHqMaster(d)
  return r ? { variants: r.variants } : null
}

/** Suivi de la chaîne par le compte de l'extension. */
function normFollow(d) {
  if (typeof d.following !== 'boolean') return null
  return { following: d.following, followedAt: time(d.followedAt) }
}

/** Playlist d'une variante, réécrite par l'extension (texte HLS). */
function normHqPlaylist(d) {
  return isStr(d.playlist) && d.playlist.startsWith('#EXTM3U') && d.playlist.length <= 2_000_000 ? { playlist: d.playlist } : null
}

/** Clip créé : l'adresse est refaite d'après l'identifiant relu. */
function normClip(d) {
  return isStr(d.slug) && CLIP_SLUG_RE.test(d.slug) ? { slug: d.slug, url: `https://clips.twitch.tv/${d.slug}` } : null
}

function normEventsKeep(d) {
  return typeof d.connected === 'boolean' ? { connected: d.connected } : null
}

/** Badge choisi, « jeu/version », ou null. */
function badgeKey(v) {
  if (!isStr(v)) return null
  const parts = v.split('/')
  return parts.length === 2 && BADGE_RE.test(parts[0]) && BADGE_RE.test(parts[1]) ? v : null
}

/** Badges du chat (identity.get, identity.channel) : jeu et version relus,
 *  sans doublon, image https ; `key` = « jeu/version ». */
function normIdentity(d) {
  if (!Array.isArray(d.available)) return null
  const seen = new Set()
  const available = []
  for (const b of d.available.slice(0, 100)) {
    if (!isObj(b) || !isStr(b.badgeSet) || !BADGE_RE.test(b.badgeSet) || !isStr(b.badgeVersion) || !BADGE_RE.test(b.badgeVersion)) continue
    const key = `${b.badgeSet}/${b.badgeVersion}`
    if (seen.has(key)) continue
    seen.add(key)
    available.push({ badgeSet: b.badgeSet, badgeVersion: b.badgeVersion, key, title: text(b.title, 100) || b.badgeSet, imageUrl: httpsUrl(b.imageUrl) })
  }
  return { available, selected: badgeKey(d.selected) }
}

function normIdentitySet(d) {
  const selected = badgeKey(d.selected)
  return selected ? { selected } : null
}

const numId = (v) => (isStr(v) && NUM_ID_RE.test(v) ? v : null)
const int = (v) => (Number.isFinite(v) ? Math.trunc(v) : null)

/** Événement du compte (Hermes, relayé par l'extension 0.3.0) : liste
 *  fermée, champ par champ ; null pour tout le reste. */
export function normAccountEvent(e) {
  if (!isObj(e)) return null
  const channelId = numId(e.channelId)
  if (e.type === 'points') {
    if (!channelId || count(e.balance) === null) return null
    return { type: 'points', channelId, balance: count(e.balance), gain: int(e.gain),
      reason: isStr(e.reason) && /^[A-Z_]{1,40}$/.test(e.reason) ? e.reason : null }
  }
  if (e.type === 'chest') return channelId ? { type: 'chest', channelId, claimed: e.claimed === true, balance: count(e.balance) } : null
  if (e.type === 'prediction') {
    if (!channelId || !['WIN', 'LOSE', 'REFUND'].includes(e.result)) return null
    return { type: 'prediction', channelId, eventId: ident(e.eventId), result: e.result, points: count(e.points) ?? 0 }
  }
  if (e.type === 'drop') {
    if (!ident(e.dropId)) return null
    return { type: 'drop', dropId: e.dropId, channelId, current: count(e.current), required: count(e.required),
      ready: e.ready === true, claimed: e.claimed === true, needsLink: e.needsLink === true, dropInstanceId: dropInstance(e.dropInstanceId) }
  }
  return null
}

/** Rétrospective annuelle de Twitch (recap.get, 0.7.0) : nombres positifs ou
 *  null, images du CDN de Twitch seulement, 10 éléments au plus par liste. */
const recapNum = (v) => (Number.isFinite(v) && v >= 0 ? v : null)
function recapImg(v) {
  const u = httpsUrl(v)
  return u && u.startsWith('https://static-cdn.jtvnw.net/') ? u : null
}
const RECAP_EMOTE_RE = /^[A-Za-z0-9_-]{1,64}$/
const recapList = (v) => (Array.isArray(v) ? v.slice(0, 10) : [])
function normRecapCategories(list) {
  return recapList(list).filter((c) => isObj(c) && text(c.displayName, 100))
    .map((c) => ({ id: ident(c.id), name: text(c.name, 100) || text(c.displayName, 100), displayName: text(c.displayName, 100), boxArt: recapImg(c.boxArt) }))
}
function normRecapViewer(v) {
  if (!isObj(v)) return null
  return {
    hoursWatched: recapNum(v.hoursWatched), daysWatched: recapNum(v.daysWatched), chats: recapNum(v.chats),
    subsGifted: recapNum(v.subsGifted), hypeTrains: recapNum(v.hypeTrains), clips: recapNum(v.clips),
    channels: recapList(v.channels).filter((c) => isObj(c) && isStr(c.login) && LOGIN_RE.test(c.login))
      .map((c) => ({ login: c.login, name: text(c.name, 64) || c.login, avatar: recapImg(c.avatar), hours: recapNum(c.hours), chats: recapNum(c.chats), points: recapNum(c.points) })),
    categories: normRecapCategories(v.categories),
    emotes: recapList(v.emotes).filter((e) => isObj(e) && isStr(e.id) && RECAP_EMOTE_RE.test(e.id))
      .map((e) => ({ id: e.id, text: text(e.text, 64) ?? '', count: recapNum(e.count) })),
  }
}
const RECAP_CREATOR_NUMS = ['hoursStreamed', 'streams', 'peakViewers', 'hoursWatchedByViewers', 'newFollowers', 'newSubs', 'chatMessages', 'clips', 'hypeTrains']
function normRecapCreator(c) {
  if (!isObj(c)) return null
  const out = {}
  for (const k of RECAP_CREATOR_NUMS) out[k] = recapNum(c[k])
  return { ...out, newAffiliate: c.newAffiliate === true, newPartner: c.newPartner === true, categories: normRecapCategories(c.categories) }
}
function normRecap(d) {
  if (!Array.isArray(d.years)) return null
  const years = d.years.filter((y) => Number.isInteger(y) && y >= 2023 && y <= 2100).slice(0, 80)
  const year = Number.isInteger(d.year) && years.includes(d.year) ? d.year : null
  const r = isObj(d.recap) ? d.recap : null
  return { year, years, recap: r ? { viewer: normRecapViewer(r.viewer), creator: normRecapCreator(r.creator), error: text(r.error, 64) || null } : null }
}

/** Chaînes live pour toi (recs.get, 0.7.3) : pseudo valable, image du CDN
 *  de Twitch seulement, 12 chaînes au plus, sans doublon ; un champ
 *  facultatif illisible devient null. */
function normRecs(d) {
  if (!Array.isArray(d.channels)) return null
  const seen = new Set()
  const channels = []
  for (const c of d.channels.slice(0, 50)) {
    if (!isObj(c) || !isStr(c.login) || !LOGIN_RE.test(c.login) || seen.has(c.login)) continue
    seen.add(c.login)
    const at = isStr(c.startedAt) ? time(c.startedAt) : null
    channels.push({
      login: c.login,
      displayName: text(c.displayName, 64) || c.login,
      avatar: recapImg(c.avatar),
      title: text(c.title, 300) || null,
      game: text(c.game, 100) || null,
      gameId: isStr(c.gameId) && NUM_ID_RE.test(c.gameId) ? c.gameId : null,
      viewers: count(c.viewers),
      startedAt: at ? new Date(at).toISOString() : null,
      tags: Array.isArray(c.tags) ? c.tags.filter(isStr).map((x) => x.slice(0, 40)).filter(Boolean).slice(0, 10) : [],
    })
    if (channels.length >= 12) break
  }
  return { channels }
}

const NORMALIZE = {
  hello: normHello,
  status: normStatus,
  'points.get': normPoints,
  'points.claim': normClaim,
  'watch.beat': normBeat,
  'predictions.get': normPrediction,
  'predictions.bet': normBet,
  'polls.get': normPoll,
  'polls.vote': normPoll,
  'raid.join': normRaid,
  'drops.get': normDrops,
  'drops.claim': normDropClaim,
  'drops.pulse': normPulse,
  'rewards.get': normRewards,
  'rewards.redeem': normRedeem,
  'rewards.message': normRedeem,
  'hq.master': normHqMaster,
  'hq.playlist': normHqPlaylist,
  'follow.get': normFollow,
  'follow.set': normFollow,
  'clips.create': normClip,
  'drops.inventory': normDropsInventory,
  'events.keep': normEventsKeep,
  'identity.get': normIdentity,
  'identity.channel': normIdentity,
  'identity.setGlobal': normIdentitySet,
  'identity.setChannel': normIdentitySet,
  'proxy.master': normProxyMaster,
  'proxy.settings': (d) => (d.opened === true ? { opened: true } : null),
  'recap.get': normRecap,
  'recs.get': normRecs,
}

/** Badge demandé : jeu et version, ou null. */
const badgeArgs = (a) => (isStr(a.badgeSet) && BADGE_RE.test(a.badgeSet) && isStr(a.badgeVersion) && BADGE_RE.test(a.badgeVersion)
  ? { badgeSet: a.badgeSet, badgeVersion: a.badgeVersion } : null)

/** Relit une réponse `data` d'une opération : sa forme propre, ou null. */
export function normalize(op, data) {
  return isObj(data) && NORMALIZE[op] ? NORMALIZE[op](data) : null
}

/** Arguments d'une demande, vérifiés comme le fera l'arrière-plan (le
 *  login de la chaîne en minuscules) : null s'ils ne passent pas. */
export function cleanArgs(op, a) {
  if (op === 'hello' || op === 'status' || op === 'drops.inventory' || op === 'events.keep' || op === 'identity.get' || op === 'proxy.settings' || op === 'recs.get') return {}
  // Rétrospective : année 2023 à 2100, ou null pour la dernière.
  if (op === 'recap.get') {
    const y = isObj(a) ? a.year : null
    return y == null ? { year: null } : Number.isInteger(y) && y >= 2023 && y <= 2100 ? { year: y } : null
  }
  if (!isObj(a)) return null
  // Sans chaîne : un drop se réclame par son instance, une playlist du
  // compte se demande par l'identifiant de sa variante, le badge global
  // par son jeu et sa version.
  if (op === 'drops.claim') return dropInstance(a.dropInstanceId) ? { dropInstanceId: a.dropInstanceId } : null
  if (op === 'hq.playlist') return isStr(a.id) && HQ_ID_RE.test(a.id) ? { id: a.id } : null
  if (op === 'identity.setGlobal') return badgeArgs(a)
  const channel = isStr(a.channel) ? a.channel.trim().toLowerCase() : ''
  if (!LOGIN_RE.test(channel)) return null
  if (op === 'identity.setChannel') {
    const badge = badgeArgs(a)
    return badge ? { channel, ...badge } : null
  }
  // Mon proxy : numéro 1 à 5 (réglé dans l'extension).
  if (op === 'proxy.master') return Number.isInteger(a.slot) && a.slot >= 1 && a.slot <= 5 ? { channel, slot: a.slot } : null
  if (op === 'hq.master') {
    // Liste fermée, sans doublon, H.264 compris ; envoyée dans l'ordre de HQ_CODECS.
    const list = Array.isArray(a.codecs) ? a.codecs : []
    if (!list.length || new Set(list).size !== list.length || !list.every((c) => HQ_CODECS.includes(c)) || !list.includes('h264')) return null
    return { channel, codecs: HQ_CODECS.filter((c) => list.includes(c)) }
  }
  if (op === 'predictions.bet') {
    const { eventId, outcomeId, points } = a
    if (!ident(eventId) || !ident(outcomeId) || !Number.isInteger(points) || points < 1 || points > MAX_BET) return null
    return { channel, eventId, outcomeId, points }
  }
  if (op === 'polls.vote') {
    const { pollId, choiceId, withPoints } = a
    if (!ident(pollId) || !ident(choiceId) || typeof withPoints !== 'boolean') return null
    return { channel, pollId, choiceId, withPoints }
  }
  if (op === 'raid.join') {
    if (!isStr(a.raidId) || !RAID_ID_RE.test(a.raidId)) return null
    return { channel, raidId: a.raidId }
  }
  if (op === 'follow.set') return typeof a.follow === 'boolean' ? { channel, follow: a.follow } : null
  if (op === 'clips.create') {
    // Instant du clip : date de l'image affichée (ms entières).
    return Number.isInteger(a.at) && a.at >= MOMENT_MIN && a.at <= MOMENT_MAX ? { channel, at: a.at } : null
  }
  if (op === 'rewards.redeem') {
    const { rewardId, cost, title, prompt = null, input = null } = a
    if (!ident(rewardId) || !Number.isInteger(cost) || cost < 1 || cost > 1e9 || !isStr(title) || title.length > 200) return null
    if (prompt !== null && (!isStr(prompt) || prompt.length > 1000)) return null
    // Texte demandé par la récompense : 1 à 200 caractères (rien sinon).
    if (input !== null && (!isStr(input) || !input.trim() || input.length > MAX_REWARD_INPUT)) return null
    return { channel, rewardId, cost, title, prompt, input }
  }
  if (op === 'rewards.message') {
    const { rewardId, cost, message } = a
    if (!ident(rewardId) || !Number.isInteger(cost) || cost < 1 || cost > 1e9) return null
    // Déjà replié par rewardMessage : 1 à 500 caractères, une ligne.
    if (!isStr(message) || !message || message !== rewardMessage(message)) return null
    return { channel, rewardId, cost, message }
  }
  return { channel }
}

// ── Client ────────────────────────────────────────────────────────────────
let seq = 0
/** Identifiant de demande (≤ 64 caractères), unique dans la page. */
function newId() {
  seq = (seq + 1) % 1e9
  let rnd = ''
  try {
    const a = new Uint32Array(2)
    globalThis.crypto.getRandomValues(a)
    rnd = a[0].toString(36) + a[1].toString(36)
  } catch { rnd = Math.random().toString(36).slice(2, 12) }
  return `tu-${seq.toString(36)}-${rnd}`
}

/**
 * @param {Window|null} win  la fenêtre de la page (une fausse dans les
 *   vérifications Node : addEventListener, removeEventListener,
 *   postMessage, location.origin)
 * @param {{setTimeout?: Function, clearTimeout?: Function}} [timers]
 */
export function createConnect(win, timers = {}) {
  const setT = timers.setTimeout ?? ((fn, ms) => setTimeout(fn, ms))
  const clearT = timers.clearTimeout ?? ((id) => clearTimeout(id))
  const pending = new Map()      // id → { op, resolve, reject, timer }
  const listeners = new Set()
  const eventListeners = new Set()
  const detectTimers = []
  let started = false
  let answered = false
  /** availability : idle (pas lancée), detecting, absent, off (présente mais
   *  connexion au site coupée), on. session : undefined tant que `status`
   *  n'a pas répondu, null sans session Twitch dans ce navigateur. events :
   *  événements du compte reçus en direct (dernier `events.keep`). */
  let st = Object.freeze({ availability: 'idle', version: null, browser: null, session: undefined, settings: null, events: false, proxies: [] })
  /** Pseudo du compte connecté sur le site (main.js), pour accountMismatch. */
  let siteLogin = null

  function set(patch) {
    const next = { ...st, ...patch }
    if (Object.keys(next).every((k) => JSON.stringify(next[k]) === JSON.stringify(st[k]))) return
    st = Object.freeze(next)
    for (const fn of [...listeners]) {
      try { fn(st) } catch { /* un abonné en erreur ne prive pas les autres */ }
    }
  }

  /** Réponse valide : elle prouve que l'extension est là et branchée. */
  function seen(op, data) {
    if (op === 'hello') {
      answered = true
      set({ availability: data.enabled ? 'on' : 'off', version: data.version ?? st.version, browser: data.browser ?? st.browser, proxies: data.proxies ?? [] })
    } else if (op === 'status') {
      answered = true
      set({ availability: data.enabled ? 'on' : 'off', session: data.session, settings: data.settings })
    } else {
      answered = true
      const patch = st.availability === 'on' ? {} : { availability: 'on' }
      if (op === 'events.keep') patch.events = data.connected
      set(patch)
    }
  }

  /** Erreur rendue par l'extension : ce qu'elle dit de son état. */
  function failed(err, op) {
    answered = true
    if (err.code === 'disabled') return set({ availability: 'off', events: false, proxies: [] })
    const patch = st.availability === 'on' ? {} : { availability: 'on' }
    if (err.code === 'no_session') patch.session = null
    if (err.code === 'no_session' || op === 'events.keep') patch.events = false
    if (err.code === 'spend_disabled' && st.settings) patch.settings = { ...st.settings, allowSpend: false }
    set(patch)
  }

  function onAnnounce(m) {
    if (m.protocol !== PROTOCOL || typeof m.enabled !== 'boolean') return
    answered = true
    set({ availability: m.enabled ? 'on' : 'off', version: text(m.version, 40) ?? st.version, proxies: m.enabled ? cleanProxyList(m.proxies) : [], ...(m.enabled ? {} : { events: false }) })
  }

  /** Événement du compte relayé par le content script : relu, puis aux abonnés. */
  function onAccountEvent(raw) {
    const ev = normAccountEvent(raw)
    if (!ev) return
    for (const fn of [...eventListeners]) {
      try { fn(ev) } catch { /* un abonné en erreur ne prive pas les autres */ }
    }
  }

  function onMessage(e) {
    // Seulement la page elle-même, à sa propre origine, et nos messages.
    if (!e || e.source !== win || e.origin !== win.location.origin) return
    const m = e.data
    if (!isObj(m) || m.tuConnect !== 1) return
    if (m.dir === 'hello') return onAnnounce(m)
    if (m.dir === 'event') return onAccountEvent(m.event)
    // Nos propres demandes (dir « req ») reviennent aussi à la page : ignorées.
    if (m.dir !== 'res' || !isStr(m.id)) return
    const p = pending.get(m.id)
    if (!p) return
    pending.delete(m.id)
    clearT(p.timer)
    if (m.ok === true) {
      const data = normalize(p.op, m.data)
      if (data) { seen(p.op, data); p.resolve(data); return }
    } else if (m.ok === false && isObj(m.error) && isStr(m.error.code) && m.error.code) {
      const err = new ConnectError(m.error.code.slice(0, 40), text(m.error.message, 200) ?? '')
      failed(err, p.op)
      p.reject(err)
      return
    }
    p.reject(new ConnectError('internal', 'malformed'))
  }

  /**
   * Demande une opération. La demande part TOUT DE SUITE (pas d'attente
   * avant postMessage) : appelée dans un clic, elle arrive à l'extension
   * pendant que le geste de l'utilisateur compte encore (dépenses).
   * @returns {Promise<object>} la réponse relue (voir normalize)
   */
  function request(op, args = {}) {
    if (!OPS.includes(op)) return Promise.reject(new ConnectError('unknown_op'))
    const clean = cleanArgs(op, args)
    if (!clean) return Promise.reject(new ConnectError('bad_args'))
    // Autre compte que celui du site : rien ne part sur le mauvais compte.
    if (GUARDED_OPS.has(op) && accountMismatch(st, siteLogin)) return Promise.reject(new ConnectError('account_mismatch'))
    if (!win) return Promise.reject(new ConnectError('internal', 'no window'))
    listen()
    const id = newId()
    return new Promise((resolve, reject) => {
      const timer = setT(() => {
        if (!pending.delete(id)) return
        if (op === 'events.keep') set({ events: false })
        reject(new ConnectError('timeout'))
      }, timeoutFor(op))
      pending.set(id, { op, resolve, reject, timer })
      try {
        win.postMessage({ tuConnect: 1, dir: 'req', id, op, args: clean }, win.location.origin)
      } catch {
        clearT(timer)
        pending.delete(id)
        reject(new ConnectError('internal', 'postMessage'))
      }
    })
  }

  function listen() {
    if (started || !win) return
    started = true
    win.addEventListener('message', onMessage)
  }

  /** Lance la détection (une fois) : écoute des annonces, et `hello` aux
   *  instants de HELLO_AT tant que rien n'a répondu. */
  function start() {
    if (!win || st.availability !== 'idle') return
    listen()
    set({ availability: 'detecting' })
    for (const at of HELLO_AT) {
      detectTimers.push(setT(() => { if (!answered) request('hello').catch(() => {}) }, at))
    }
    detectTimers.push(setT(() => {
      if (!answered && st.availability === 'detecting') set({ availability: 'absent' })
    }, ABSENT_AFTER))
  }

  /** Relit l'état de l'extension (session, réglages) ; null en cas d'échec. */
  function refreshStatus() {
    return request('status').catch(() => null)
  }

  /** Abonnement aux changements d'état ; rend la fonction de désabonnement. */
  function onChange(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }

  /** Abonnement aux événements du compte (normAccountEvent) ; rend la
   *  fonction de désabonnement. Ils n'arrivent que pendant les `events.keep`. */
  function onEvent(fn) {
    listen()
    eventListeners.add(fn)
    return () => eventListeners.delete(fn)
  }

  /** Vérifications : tout arrêter, sans laisser de minuteur. */
  function destroy() {
    for (const id of detectTimers.splice(0)) clearT(id)
    for (const [id, p] of pending) { clearT(p.timer); pending.delete(id); p.reject(new ConnectError('timeout')) }
    if (started) win.removeEventListener('message', onMessage)
    started = false
    listeners.clear()
    eventListeners.clear()
  }

  /** Compte connecté sur le site (null sans) : les dépenses le comparent à
   *  celui de l'extension. */
  function setSiteLogin(login) {
    const next = typeof login === 'string' && login ? login.toLowerCase() : null
    if (next === siteLogin) return
    siteLogin = next
    // Les abonnés repeignent leurs avis (garde-fou de compte).
    for (const fn of [...listeners]) {
      try { fn(st) } catch { /* un abonné en erreur ne prive pas les autres */ }
    }
  }

  return {
    start, request, refreshStatus, onChange, onEvent, destroy, setSiteLogin,
    state: () => st,
    mismatch: () => accountMismatch(st, siteLogin),
    pendingCount: () => pending.size,
  }
}

/** Le client de la page (aucun effet avant connect.start()). */
export const connect = createConnect(typeof window === 'undefined' ? null : window)
