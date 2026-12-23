// ═══════════════════════════════════════════════════════════════════════════
//  Jeton de séance du proxy (« tu »).
//
//  Les liens /api/proxy?url=… du Worker et des relais vidéo portent un jeton
//  valable 24 h (`&tu=…`), délivré avec les réponses JSON des liens (direct,
//  VOD, VOD récupérée : champs `tu` et `tuExp`) ou par GET /api/token. Il ne prouve rien sur qui le porte (le site reste sans
//  compte) : il borne l'usage d'un lien dans le temps, et permet aux
//  serveurs de compter, et un jour d'écarter, les programmes extérieurs qui
//  fabriquent leurs liens à la main. Une seule clé pour le Worker et les
//  relais officiels : un jeton de l'un vaut chez les autres.
//
//  Ici :
//   - le dernier jeton reçu de chaque groupe de serveurs (ceux qui partagent
//     une clé ; `groupOf`, donné par api.js), gardé sur l'appareil ;
//   - `add` : une adresse /api/proxy d'un de nos serveurs, avec le jeton
//     valable de son groupe s'il lui en manque un, ou si le sien a expiré
//     (séance de plus de 24 h) ; jamais rien d'ajouté ailleurs (CDN, sources
//     perso, extension), ni le jeton d'un groupe chez un autre ;
//   - `ask` : GET <base>/api/token, 4 s au plus, en fond — quand aucun jeton
//     n'est connu, ou qu'il reste moins d'1 h au dernier. Une fois, puis pas
//     avant 10 min sur ce serveur (1 h après un 404 : fonction coupée, ou
//     relais encore sans clé) ;
//   - redirections : une requête de la page qui porte un jeton n'en suit
//     aucune (`tokenInit`), et un jeton arrivé d'un autre serveur n'est pas
//     gardé (`note`). Nos serveurs ne redirigent jamais /api/proxy ;
//   - sans jeton (serveur d'avant, fonction coupée) : les adresses partent
//     telles quelles, rien ne change.
//  Rien ici ne touche à la page : tools/proxy-token-check.mjs le charge dans
//  Node.
// ═══════════════════════════════════════════════════════════════════════════

/** Forme d'un jeton : opaque, jamais lu, passé tel quel. */
const TOKEN_RE = /^[A-Za-z0-9._-]{1,80}$/
/** Durée de vie d'un jeton. Comptée d'ici à sa réception, pas plus : une
 *  horloge de l'appareil en retard le garderait au-delà. */
export const TOKEN_TTL_MS = 24 * 3600_000
/** Moins que ça avant la fin du dernier jeton : un autre est demandé. */
export const RENEW_MS = 3600_000
export const ASK_TIMEOUT_MS = 4000
const ASK_AGAIN_MS = 10 * 60_000
const ASK_OFF_MS = 3600_000
/** Jetons dont on se souvient (pour reconnaître un expiré dans une adresse). */
const KNOWN_MAX = 12

/** Route du proxy (`…/api/proxy`) ? */
const isProxyPath = (u) => /\/api\/proxy$/.test(u.pathname)

/** Jeton que porte une adresse (paramètre `tu`), ou null. */
export function tokenOf(url) {
  try { return new URL(url).searchParams.get('tu') } catch { return null }
}

/** Options de fetch pour cette adresse : avec un jeton, une redirection fait
 *  échouer la requête au lieu d'emmener le jeton chez un autre serveur (une
 *  page ne peut pas lire où elle mène). Sans jeton : `init` tel quel. Pas
 *  pour le lecteur (XMLHttpRequest de hls.js, vidéo native, images) : le
 *  navigateur y suit les redirections seul. */
export function tokenInit(url, init = {}) {
  return tokenOf(url) ? { ...init, redirect: 'error' } : init
}

/** L'adresse avec ce jeton à la place du sien, ou sans jeton (`tu` null).
 *  Le reste de la requête est laissé tel quel (le paramètre `url` encodé
 *  n'est pas réécrit). */
export function withTokenParam(url, tu) {
  const hash = url.indexOf('#')
  const head = hash < 0 ? url : url.slice(0, hash)
  const tail = hash < 0 ? '' : url.slice(hash)
  const q = head.indexOf('?')
  const path = q < 0 ? head : head.slice(0, q)
  const params = q < 0 ? [] : head.slice(q + 1).split('&').filter((p) => p && !/^tu(=|$)/.test(p))
  if (tu) params.push(`tu=${encodeURIComponent(tu)}`)
  return (params.length ? `${path}?${params.join('&')}` : path) + tail
}

/**
 * @param {object} o
 * @param {(url: string) => ({ group: string, base: string } | null)} o.groupOf
 *   Groupe de serveurs (même clé) et base (`https://…`) d'une adresse de nos
 *   serveurs — une base, ou une adresse /api/proxy ; null pour toute autre.
 * @param {typeof fetch} [o.fetchImpl]
 * @param {() => number} [o.now]
 * @param {Storage | null} [o.storage]  localStorage, ou null (mémoire seule)
 */
export function createProxyTokens({ groupOf, fetchImpl = (...a) => fetch(...a), now = () => Date.now(), storage = null, storageKey = 'tu_proxy_token' } = {}) {
  /** Groupe → { tu, exp } : le jeton qui dure le plus longtemps. */
  const best = new Map()
  /** Jeton → { group, exp } : ceux vus depuis l'ouverture (et le gardé). */
  const known = new Map()
  /** Groupe → demande /api/token en cours. */
  const asking = new Map()
  /** Base → pas de nouvelle demande avant cet instant. */
  const quiet = new Map()

  function keep(group, tu, exp) {
    known.delete(tu)
    known.set(tu, { group, exp })
    while (known.size > KNOWN_MAX) known.delete(known.keys().next().value)
    const cur = best.get(group)
    if (cur && cur.tu !== tu && cur.exp >= exp) return false
    best.set(group, { tu, exp })
    return true
  }

  function save() {
    try { storage?.setItem(storageKey, JSON.stringify(Object.fromEntries(best))) } catch {}
  }

  // Jetons gardés sur l'appareil : repris s'ils sont encore valables.
  try {
    const saved = JSON.parse(storage?.getItem(storageKey) || 'null')
    for (const [group, t] of Object.entries(saved && typeof saved === 'object' ? saved : {})) {
      const exp = Number(t?.exp)
      if (typeof t?.tu === 'string' && TOKEN_RE.test(t.tu) && exp > now() && exp <= now() + TOKEN_TTL_MS) keep(group, t.tu, exp)
    }
  } catch {}

  /** Jeton valable du groupe, ou null. */
  const fresh = (group) => {
    const cur = best.get(group)
    return cur && cur.exp > now() ? cur : null
  }

  /** Réponse venue d'un serveur du groupe `at` ? `from` : l'adresse qui a
   *  vraiment répondu, redirections suivies (vide : inconnue, acceptée). */
  function sameGroup(at, from) {
    if (!from) return true
    try {
      const { origin } = new URL(from)
      return origin === new URL(at.base).origin || groupOf(origin)?.group === at.group
    } catch { return false }
  }

  /** Jeton d'une réponse JSON de `base` ({ tu, tuExp }). true s'il est pris ;
   *  jamais s'il vient d'un autre serveur, par redirection (`from`). */
  function note(base, data, from = '') {
    const at = groupOf(base)
    if (at && !sameGroup(at, from)) return false
    const tu = data?.tu
    const exp = Number(data?.tuExp)
    const t = now()
    if (!at || typeof tu !== 'string' || !TOKEN_RE.test(tu) || !Number.isFinite(exp) || exp <= t) return false
    if (keep(at.group, tu, Math.min(exp, t + TOKEN_TTL_MS))) save()
    return true
  }

  /** GET <base>/api/token en fond. Promesse : true si un jeton est arrivé. */
  function ask(base) {
    const at = groupOf(base)
    if (!at) return Promise.resolve(false)
    if (asking.has(at.group)) return asking.get(at.group)
    if ((quiet.get(at.base) || 0) > now()) return Promise.resolve(false)
    quiet.set(at.base, now() + ASK_AGAIN_MS)
    // Délai écrit à la main : AbortSignal.timeout manque au moteur des TV LG
    // de 2023.
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), ASK_TIMEOUT_MS)
    const p = (async () => {
      try {
        const res = await fetchImpl(`${at.base}/api/token`, { cache: 'no-store', redirect: 'error', signal: ctrl.signal })
        if (res.status === 404) quiet.set(at.base, now() + ASK_OFF_MS)
        if (!res.ok) return false
        return note(at.base, await res.json())
      } catch {
        return false
      } finally {
        clearTimeout(timer)
        asking.delete(at.group)
      }
    })()
    asking.set(at.group, p)
    return p
  }

  /** Adresse prête à partir : voir l'en-tête. Toute autre adresse : telle
   *  quelle. Ne fait jamais attendre (une demande part en fond s'il le faut). */
  function add(url) {
    if (typeof url !== 'string' || !url.includes('/api/proxy')) return url
    let u
    try { u = new URL(url) } catch { return url }
    if (!isProxyPath(u)) return url
    const at = groupOf(url)
    if (!at) return url
    const t = now()
    const cur = fresh(at.group)
    const has = u.searchParams.get('tu')
    const info = has ? known.get(has) : null
    // Jeton inconnu d'ici (recopié par le serveur dans une playlist) : tel quel.
    if (has && !info) return url
    if (cur && cur.exp - t < RENEW_MS) ask(at.base)
    if (has && info.group === at.group && info.exp > t) return url
    if (!cur) {
      ask(at.base)
      // Jeton d'un autre groupe (Worker personnel ↔ serveurs officiels) :
      // retiré, jamais envoyé à un serveur qui ne l'a pas délivré. Expiré,
      // sans rien de plus frais : laissé.
      return has && info.group !== at.group ? withTokenParam(url, null) : url
    }
    return has === cur.tu ? url : withTokenParam(url, cur.tu)
  }

  /** Adresse /api/proxy de `base` pour `target`, avec le jeton s'il est connu. */
  const link = (base, target, isVod = false) => add(`${base}/api/proxy?url=${encodeURIComponent(target)}&isVod=${isVod}`)

  /** Jeton valable du groupe de `base` ; demandé (4 s au plus) s'il n'y en a
   *  aucun. null sans jeton. Pour ce qui peut attendre un peu (pas la
   *  lecture elle-même). */
  async function ready(base) {
    const at = groupOf(base)
    if (!at) return null
    const cur = fresh(at.group)
    if (cur) {
      if (cur.exp - now() < RENEW_MS) ask(at.base)
      return cur.tu
    }
    await ask(at.base)
    return fresh(at.group)?.tu ?? null
  }

  /** Jeton refusé par un serveur (403 « Token required », en-tête
   *  X-TU-Token) pour cette adresse : celui qu'elle portait n'est plus
   *  renvoyé (remplacé dès qu'un autre arrive), un autre est demandé. */
  function refused(url) {
    const at = groupOf(url)
    if (!at) return
    const has = tokenOf(url)
    if (has) {
      known.set(has, { group: at.group, exp: 0 })
      if (best.get(at.group)?.tu === has) { best.delete(at.group); save() }
    }
    ask(at.base)
  }

  /** Jeton valable du groupe de `base` (sans rien demander), ou null. */
  const current = (base) => {
    const at = groupOf(base)
    return at ? fresh(at.group)?.tu ?? null : null
  }

  return { note, ask, add, link, ready, refused, current }
}
