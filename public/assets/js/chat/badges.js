// ═══════════════════════════════════════════════════════════════════════════
//  Badges de chat.
//
//  L'app passe par Helix, qui exige d'être connecté. Ici GQL suffit : la
//  requête est publique, et les badges s'affichent donc aussi pour qui lit
//  le chat sans compte.
// ═══════════════════════════════════════════════════════════════════════════

import { gql } from '../api.js'

const globalBadges = {}   // set → { version → url }
/** Titre et description (« Moderator », « 3-Month Subscriber »…) pour la
 *  fiche d'un badge touché : set → { version → { title, description } }. */
const globalTitles = {}
let globalsPromise = null
/** Badges propres aux chaînes, par login : { badges, titles, promise, retry }.
 *  Plusieurs chats peuvent être ouverts à la fois (multi-live, « Un chat sous
 *  chaque vidéo ») : chacun lit ceux de sa chaîne, par le `login` des
 *  fonctions ci-dessous. Gardés tant qu'un chat ouvert affiche la chaîne, et
 *  ceux de la dernière chargée jusqu'au chargement suivant. */
const channels = new Map()
/** Chat (client LiveChat ou VodChat) → login de la chaîne qu'il affiche. */
const holders = new Map()
/** Chaîne du dernier chat chargé : celle des appels sans `login`. */
let lastLogin = null
/** Badges de la chaîne `login` (undefined : celle du dernier chat chargé). */
const channelOf = (login) => channels.get(login === undefined ? lastLogin : login || null)

function index(list, into, titles) {
  for (const b of list ?? []) {
    if (!b?.setID || !b?.imageURL) continue
    ;(into[b.setID] ??= {})[b.version] = b.imageURL
    if (b.title) (titles[b.setID] ??= {})[b.version] = { title: b.title, description: b.description ?? '' }
  }
}

// Un échec (réseau, ou erreur de Twitch en HTTP 200 : réponse sans la liste)
// n'est pas gardé : la prochaine ouverture d'un chat redemande. Avant, plus
// aucun badge ne s'affichait jusqu'au rechargement de la page.
export function loadGlobalBadges() {
  globalsPromise ??= gql('query { badges { setID version title description imageURL(size: DOUBLE) } }')
    .then((d) => {
      if (!Array.isArray(d?.badges)) throw new Error('badges')
      index(d.badges, globalBadges, globalTitles)
    })
    .catch(() => { globalsPromise = null })
  return globalsPromise
}

/** Badges propres à la chaîne du chat `holder`. La lecture en cours (ou
 *  finie) est rendue aux appels suivants pour la même chaîne : le second
 *  rendait la main avant eux. Les chaînes qu'aucun chat n'affiche plus sont
 *  oubliées : sans login (chaîne d'une VOD inconnue), ceux de la chaîne
 *  précédente s'appliquaient à tort. */
export function loadChannelBadges(login, holder = null) {
  const key = login || null
  holders.set(holder, key)
  lastLogin = key
  const held = new Set(holders.values())
  for (const k of channels.keys()) if (!held.has(k)) channels.delete(k)
  if (!key) return Promise.resolve()
  const known = channels.get(key)
  if (known && !known.retry) return known.promise
  const rec = { badges: {}, titles: {}, promise: null, retry: false }
  channels.set(key, rec)
  rec.promise = readChannelBadges(rec, key)
  return rec.promise
}

/** Chat fermé : sa chaîne peut être oubliée au prochain chargement. */
export function releaseChannelBadges(holder = null) {
  holders.delete(holder)
}

async function readChannelBadges(rec, login) {
  try {
    const d = await gql(
      'query($l: String!) { user(login: $l) { broadcastBadges { setID version title description imageURL(size: DOUBLE) } } }',
      { l: login },
    )
    if (channels.get(login) !== rec) return
    if (!d?.user) throw new Error('badges')
    index(d.user.broadcastBadges, rec.badges, rec.titles)
  } catch {
    // Décoratifs : leur absence ne casse rien, mais ils seront redemandés.
    if (channels.get(login) === rec) rec.retry = true
  }
}

/** Le badge de chaîne l'emporte : un abonnement a son propre visuel par canal.
 *  `login` : la chaîne du chat (undefined : celle du dernier chat chargé). */
export function resolveBadge(set, version, login) {
  return channelOf(login)?.badges[set]?.[version] ?? globalBadges[set]?.[version] ?? ''
}

/** Titre et description d'un badge (chaîne `login` d'abord) ; sans version,
 *  le premier connu du jeu. */
export function badgeInfo(set, version, login) {
  const pick = (titles) => (version ? titles[set]?.[version] : Object.values(titles[set] ?? {})[0])
  const own = channelOf(login)
  return (own ? pick(own.titles) : null) ?? pick(globalTitles) ?? null
}

/** `subscriber/12,premium/1` → liste d'URLs prêtes à afficher, avec les
 *  badges de la chaîne `login`. */
export function parseBadgeTag(raw, login) {
  if (!raw) return []
  const out = []
  for (const part of raw.split(',')) {
    const [set, version] = part.split('/')
    if (!set || !version) continue
    const url = resolveBadge(set, version, login)
    if (url) out.push({ id: `${set}/${version}`, set, url, title: badgeInfo(set, version, login)?.title ?? '' })
  }
  return out
}
