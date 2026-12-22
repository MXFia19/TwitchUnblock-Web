// ═══════════════════════════════════════════════════════════════════════════
//  Recommandations, comme dans la colonne de gauche de twitch.tv :
//  - « Chaînes live pour toi » : une dizaine de directs sous les chaînes
//    suivies. Avec l'extension TwitchUnblock Connect 0.7.3 connectée à
//    twitch.tv, la liste du compte (recs.get) ; sinon, ou si elle échoue,
//    celle que Twitch donne sans compte, dans la langue du site.
//  - « Les spectateurs de X regardent aussi » : 5 directs proches d'une
//    chaîne, sans compte.
//  Même requête que twitch.tv (GQL personalSections), document anonyme (sans
//  operationName : Twitch refuse un nom qui ne nomme rien). X-Device-Id est
//  exigé : sans lui, Twitch rend une liste mondiale sans rapport
//  (POPULAR_SECTION). Un identifiant tiré une fois, gardé dans ce navigateur.
//  Une liste vide ou une demande en échec ne montre rien : jamais d'erreur à
//  l'écran. Gardées 5 min (pour toi) et 10 min par chaîne (regardent aussi) ;
//  un échec attend 2 min avant un nouvel essai : pas de boucle serrée.
//  Sans `window` ni `fetch` (vérifications Node), tout s'injecte dans
//  createRecs.
// ═══════════════════════════════════════════════════════════════════════════
import { canRecs } from './connect.js'

const GQL_URL = 'https://gql.twitch.tv/gql'
/** Client-ID public du site twitch.tv, le même que api.js (GQL_CLIENT_ID). */
const GQL_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko'
/** Identifiant d'appareil envoyé à Twitch (X-Device-Id) : 32 caractères hexadécimaux. */
export const DEVICE_KEY = 'tu_twitch_device_id'
const DEVICE_RE = /^[0-9a-f]{32}$/
const LOGIN_RE = /^[a-z0-9_]{1,25}$/

export const RECS_TTL = 5 * 60_000
export const SIMILAR_TTL = 10 * 60_000
export const RETRY_AFTER = 2 * 60_000
/** Liste gardée malgré un échec de sa relecture, au plus 15 min. */
export const STALE_MAX = 15 * 60_000
export const RECS_MAX = 10
export const SIMILAR_MAX = 5
const SIMILAR_KEEP = 40

// Champs lus pour chaque chaîne : ceux essayés chez Twitch le 22/12 (sans compte).
const ITEMS = 'type items { __typename ... on PersonalSectionChannel { user { id login displayName profileImageURL(width: 70) } '
  + 'content { __typename ... on Stream { id title viewersCount createdAt game { id displayName } freeformTags { name } } } } }'
const CONTEXT = 'platform: "web", clientApp: "twilight", referrerDomain: "", viewportHeight: 900, viewportWidth: 1400'
export const RECS_QUERY = `query { personalSections(input: { sectionInputs: [RECOMMENDED_SECTION], recommendationContext: { ${CONTEXT}, location: "home" } }) { ${ITEMS} } }`
/** La chaîne passe en variable : un nom n'est jamais recollé dans le texte de
 *  la requête (et il est vérifié avant, LOGIN_RE). */
export const SIMILAR_QUERY = `query($ch: String!) { personalSections(input: { sectionInputs: [SIMILAR_SECTION], recommendationContext: { ${CONTEXT}, location: "channel", channelName: $ch }, contextChannelName: $ch }) { ${ITEMS} } }`

/** Langue du site → Accept-Language (la langue des directs proposés). */
const ACCEPT = { fr: 'fr-FR', en: 'en-US', es: 'es-ES', it: 'it-IT', ru: 'ru-RU', 'zh-Hant': 'zh-TW', ar: 'ar' }
export const acceptLanguage = (l) => ACCEPT[l] ?? 'en-US'

export const cleanLogin = (v) => {
  const l = typeof v === 'string' ? v.trim().toLowerCase() : ''
  return LOGIN_RE.test(l) ? l : null
}
const cdnImage = (v) => (typeof v === 'string' && v.length <= 600 && /^https:\/\/static-cdn\.jtvnw\.net\/[^\s"'<>\\]+$/.test(v) ? v : '')
const textOf = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '')

/** Une chaîne au format des cartes de live du site (api.js, streamFromGQL),
 *  ou null. Miniature : l'aperçu du direct, que Twitch sert à toute taille. */
export function cleanStream(c) {
  const login = cleanLogin(c?.login)
  if (!login) return null
  const viewers = Number(c.viewers)
  const started = typeof c.startedAt === 'string' ? Date.parse(c.startedAt) : NaN
  return {
    login,
    name: textOf(c.name, 64).trim() || login,
    avatar: cdnImage(c.avatar),
    title: textOf(c.title, 300),
    game: textOf(c.game, 100),
    gameId: typeof c.gameId === 'string' && /^\d{1,20}$/.test(c.gameId) ? c.gameId : '',
    viewers: Number.isFinite(viewers) && viewers >= 0 ? Math.floor(viewers) : 0,
    thumb: `https://static-cdn.jtvnw.net/previews-ttv/live_user_${login}-{width}x{height}.jpg`,
    startedAt: Number.isFinite(started) ? new Date(started).toISOString() : null,
    tags: Array.isArray(c.tags) ? c.tags.filter((x) => typeof x === 'string' && x).map((x) => x.slice(0, 40)).slice(0, 10) : [],
  }
}

/** Sections de personalSections → chaînes en direct. `type` : la section
 *  voulue ; POPULAR_SECTION en repli. `items` est une union : seuls les
 *  PersonalSectionChannel dont le contenu est un Stream comptent. */
export function sectionStreams(sections, type, { max = RECS_MAX, skip = null } = {}) {
  const list = Array.isArray(sections) ? sections.filter((s) => s && typeof s === 'object') : []
  const sec = list.find((s) => s.type === type) ?? list.find((s) => s.type === 'POPULAR_SECTION')
  const out = []
  const seen = new Set()
  for (const it of Array.isArray(sec?.items) ? sec.items : []) {
    if (out.length >= max) break
    if (it?.__typename !== 'PersonalSectionChannel' || it.content?.__typename !== 'Stream') continue
    const c = it.content
    const s = cleanStream({
      login: it.user?.login, name: it.user?.displayName, avatar: it.user?.profileImageURL,
      title: c.title, game: c.game?.displayName, gameId: c.game?.id, viewers: c.viewersCount, startedAt: c.createdAt,
      tags: Array.isArray(c.freeformTags) ? c.freeformTags.map((x) => x?.name) : [],
    })
    if (!s || seen.has(s.login) || s.login === skip) continue
    seen.add(s.login)
    out.push(s)
  }
  return out
}

/** Réponse de recs.get (relue par connect.js) → cartes. */
export const fromExtension = (d) => (Array.isArray(d?.channels) ? d.channels : [])
  .map((c) => cleanStream({ ...c, name: c?.displayName })).filter(Boolean).slice(0, RECS_MAX)

/**
 * @param {object} o
 * @param {Function} [o.fetchFn]  fetch (une fausse dans les vérifications)
 * @param {Storage|null} [o.storage]  localStorage
 * @param {object} o.connect  le client de l'extension (connect.js)
 * @param {() => string} o.lang  langue du site
 * @param {() => number} [o.now]
 * @param {() => void} [o.onUpdate]  une liste est arrivée (ou la façon de la
 *   lire a changé) : à repeindre. Jamais appelée pendant forYou() ou similar().
 */
export function createRecs({ fetchFn = (...a) => globalThis.fetch(...a), storage = null, connect, lang, now = () => Date.now(), onUpdate = () => {} }) {
  const mine = { key: null, at: 0, list: null, busy: false, failKey: null, failAt: 0 }
  const similar = new Map()   // « login|langue » → { at, list, busy, failed }
  let lastKey = null
  let memDevice = null

  function deviceId() {
    let id = null
    try { id = storage?.getItem(DEVICE_KEY) ?? null } catch { /* stockage fermé */ }
    if (typeof id === 'string' && DEVICE_RE.test(id)) return id
    if (memDevice) return memDevice
    const bytes = new Uint8Array(16)
    globalThis.crypto.getRandomValues(bytes)
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
    memDevice = id
    try { storage?.setItem(DEVICE_KEY, id) } catch { /* gardé pour cette visite */ }
    return id
  }

  async function sections(query, variables) {
    const res = await fetchFn(GQL_URL, {
      method: 'POST',
      headers: {
        'Client-Id': GQL_CLIENT_ID,
        'Content-Type': 'text/plain;charset=UTF-8',
        'Accept-Language': acceptLanguage(lang()),
        'X-Device-Id': deviceId(),
      },
      body: JSON.stringify(variables ? { query, variables } : { query }),
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const j = await res.json()
    const list = j?.data?.personalSections
    if (!Array.isArray(list)) throw new Error('personalSections')
    return list
  }

  /** Extension utilisable pour la liste du compte : 0.7.3, branchée, pas sans
   *  session, et le même compte que celui du site (s'il y en a un). */
  const viaExtension = (st) => canRecs(st) && !connect.mismatch()

  /** Façon de lire « pour toi » en ce moment ; null tant que l'extension est
   *  en cours de détection (au plus 4,5 s) : pas de liste sans compte lue
   *  pour rien juste avant celle du compte. */
  function forYouKey() {
    const st = connect.state()
    if (st.availability === 'idle' || st.availability === 'detecting') return null
    return viaExtension(st) ? `ext:${st.session?.login ?? ''}` : `anon:${lang()}`
  }

  /** { list, own } : `own`, la liste vient du compte (extension). */
  async function loadMine(key) {
    if (key.startsWith('ext:')) {
      try {
        const list = fromExtension(await connect.request('recs.get'))
        if (list.length) return { list, own: true }
      } catch { /* liste sans compte */ }
    }
    // Rien du compte (opération inconnue, refus, liste vide) : celle de Twitch sans compte.
    try {
      return { list: sectionStreams(await sections(RECS_QUERY), 'RECOMMENDED_SECTION'), own: false }
    } catch {
      return { list: null, own: false }
    }
  }

  function startMine(key) {
    if (mine.busy) return
    if (mine.failKey === key && now() - mine.failAt < RETRY_AFTER) return
    mine.busy = true
    loadMine(key).then(({ list, own }) => {
      mine.busy = false
      // L'extension a dit « pas de session » pendant ce temps : la liste sans
      // compte est rangée sous la façon de lire du moment (pas relue aussitôt).
      const k = own || !key.startsWith('ext:') ? key : (forYouKey() ?? key)
      if (list) Object.assign(mine, { key: k, at: now(), list, failKey: null })
      else {
        Object.assign(mine, { failKey: k, failAt: now() })
        if (mine.key !== k || now() - mine.at > STALE_MAX) Object.assign(mine, { key: null, at: 0, list: null })
      }
      lastKey = forYouKey()
      onUpdate()
    })
  }

  /** « Chaînes live pour toi » : la liste gardée (peut-être d'avant), et une
   *  relecture si elle a vieilli ou si la façon de la lire a changé. */
  function forYou() {
    const key = forYouKey()
    lastKey = key
    if (key && (mine.key !== key || now() - mine.at >= RECS_TTL)) startMine(key)
    return mine.list
  }

  /** « Les spectateurs de X regardent aussi » : 5 directs proches, sans la
   *  chaîne elle-même ; null tant que rien n'est arrivé. */
  function similarTo(rawLogin) {
    const login = cleanLogin(rawLogin)
    if (!login) return null
    const k = `${login}|${lang()}`
    let e = similar.get(k)
    const due = !e || (!e.busy && now() - e.at >= (e.failed ? RETRY_AFTER : SIMILAR_TTL))
    if (due) {
      e = { at: e?.at ?? 0, list: e?.list ?? null, busy: true, failed: false }
      similar.set(k, e)
      const entry = e
      sections(SIMILAR_QUERY, { ch: login })
        .then((list) => sectionStreams(list, 'SIMILAR_SECTION', { max: SIMILAR_MAX, skip: login }))
        .then((list) => Object.assign(entry, { list, failed: false }), () => Object.assign(entry, { failed: true, list: now() - entry.at > STALE_MAX ? null : entry.list }))
        .finally(() => {
          Object.assign(entry, { busy: false, at: now() })
          // Les plus anciennes partent au-delà de SIMILAR_KEEP chaînes.
          while (similar.size > SIMILAR_KEEP) similar.delete(similar.keys().next().value)
          onUpdate()
        })
    }
    return e.list
  }

  // Extension détectée, branchée, coupée, session trouvée ou perdue, compte
  // du site changé : si la façon de lire « pour toi » change, à repeindre
  // (le prochain forYou() relit).
  connect.onChange(() => {
    const key = forYouKey()
    if (key !== lastKey && key !== null) { lastKey = key; onUpdate() }
  })

  return { forYou, similar: similarTo, deviceId, forYouKey }
}
