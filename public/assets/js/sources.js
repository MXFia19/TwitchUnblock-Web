// ═══════════════════════════════════════════════════════════════════════════
//  Sources du direct données par le Worker (/api/sources).
//
//  Le propriétaire ajoute, range ou coupe un relais depuis /dashboard ; le
//  site (et l'app TV LG, qui partage ce fichier) relit la liste au démarrage
//  et garde la dernière reçue. Jamais reçue, ou illisible : DEFAULT_SOURCES.
//  Les apps iPhone, Apple TV et Android font de même, avec les mêmes règles.
//
//  Ici, rien que des règles et le stockage : ni réseau, ni page
//  (tools/sources-check.mjs).
// ═══════════════════════════════════════════════════════════════════════════
export const DEFAULT_SOURCES = [{ id: 'bg', url: 'https://bg.twitchunblock.tech' }, { id: 'twitch' }]
const KEY = 'tu_sources'
/** Un relais est sous notre nom de domaine, sinon la liste est refusée : même
 *  un Worker détourné n'enverrait personne ailleurs. */
const RELAY = /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]{0,40}[a-z0-9])?\.){1,3}twitchunblock\.tech$/
/** Identifiants pris par autre chose (sources perso, compte, réglages). */
const TAKEN = /^(?:auto|account|worker|unknown|other|custom\d?|proxy\d?|as|pp|al2?|eu2?)$/

/** Liste reçue, vérifiée ; null si elle ne vaut rien. */
export function cleanSources(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 12) return null
  const out = []
  for (const x of raw) {
    const id = typeof x?.id === 'string' ? x.id : ''
    if (!/^[a-z][a-z0-9]{1,11}$/.test(id) || TAKEN.test(id) || out.some((s) => s.id === id)) continue
    if (id === 'twitch') { out.push({ id }); continue }
    if (typeof x.url !== 'string' || !RELAY.test(x.url)) continue
    out.push({
      id, url: x.url,
      ...(/^[A-Z]{2}$/.test(x.country || '') ? { country: x.country } : {}),
      ...(typeof x.name === 'string' && x.name.trim() ? { name: x.name.trim().slice(0, 40) } : {}),
    })
  }
  // Twitch officiel : le dernier recours, toujours là.
  if (!out.some((s) => s.id === 'twitch')) out.push({ id: 'twitch' })
  return out
}

/** { list, at } gardés sur l'appareil (at : 0 sans liste reçue). */
export function storedSources() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    const list = cleanSources(v?.list)
    if (list) return { list, at: Number(v.at) || 0 }
  } catch {}
  return { list: DEFAULT_SOURCES, at: 0 }
}
export function storeSources(list) {
  try { localStorage.setItem(KEY, JSON.stringify({ list, at: Date.now() })) } catch {}
}

// ── Ordre de chacun ───────────────────────────────────────────────────────
// Un ordre jamais touché est l'ordre d'origine (« bg,twitch ») : les apps
// l'enregistraient tel quel. Il veut dire « automatique », et suit la liste.
// Quelqu'un qui choisit exactement celui-là alors que l'automatique est
// devenu autre : « mine » à la fin, une source inconnue que tout client
// ignore, dit que c'est un vrai choix.
const ORIGIN = DEFAULT_SOURCES.map((s) => s.id)
const MINE = 'mine'
const isPersonal = (id) => /^(?:custom|proxy)\d?$/.test(id)

/** Ordre enregistré `saved` → ordre à essayer. `ids` : ordre automatique ;
 *  `known(id)` : source perso réglée. Une source coupée ou inconnue est
 *  ignorée ; une nouvelle va après celle qui la précède dans `ids`, jamais
 *  devant le premier choix, et à la fin derrière des sources perso seules. */
export function completeOrder(saved, ids, known = () => false) {
  const at = saved.indexOf(ORIGIN[0])
  const auto = at >= 0 && saved[at + 1] === ORIGIN[1] && saved.filter((id) => !isPersonal(id)).length === ORIGIN.length
  const list = auto ? [...saved.slice(0, at), ...ids, ...saved.slice(at + ORIGIN.length)] : saved
  const out = list.filter((id, i) => (ids.includes(id) || (isPersonal(id) && known(id))) && list.indexOf(id) === i)
  for (const [n, id] of ids.entries()) {
    if (out.includes(id)) continue
    const before = ids.slice(0, n).reverse().find((x) => out.includes(x))
    const i = before ? out.indexOf(before) : out.findIndex((x) => ids.includes(x))
    if (i < 0) out.push(id)
    else out.splice(i + 1, 0, id)
  }
  return out
}

/** Ordre choisi → ordre à enregistrer (voir plus haut). */
export function orderToSave(order, ids) {
  const own = order.filter((id) => !isPersonal(id)).join()
  const at = order.indexOf(ids[0])
  if (own === ids.join() && order.slice(at, at + ids.length).join() === own) return [...order.slice(0, at), ...ORIGIN, ...order.slice(at + ids.length)]
  return own === ORIGIN.join() ? [...order, MINE] : order
}
