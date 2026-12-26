// ═══════════════════════════════════════════════════════════════════════════
//  Données locales d'une adresse officielle du site à l'autre.
//
//  Le site a deux adresses depuis le 15/12/2026 : son nom de domaine
//  (twitchunblock.tech) et twitchunblock-web.pages.dev, qui reste en service
//  pour de bon (le jour où le domaine expire, on y revient). Le navigateur
//  range le stockage local par adresse : chaînes suivies, réglages,
//  progression et connexion Twitch ne suivent pas seuls de l'une à l'autre.
//
//  Le transfert passe par une fenêtre ouverte sur l'autre adresse
//  (move.html, move-page.js) et postMessage, jamais par l'adresse de la page :
//  rien n'arrive dans l'historique ni chez un serveur. Une fenêtre ouverte par
//  le site est une page de premier plan : elle lit et écrit le vrai stockage
//  de son adresse (un cadre caché, lui, n'aurait qu'un stockage cloisonné).
//
//    pull()  : depuis cette page, récupérer les données de l'autre adresse
//              (Réglages → Données) ;
//    push()  : envoyer les données de cette page à l'autre adresse, puis y
//              aller (bouton « Aller sur … avec mes données »).
//
//  Chaque message porte un jeton tiré au hasard pour cet échange, et n'est
//  accepté que de l'autre adresse officielle et de la fenêtre ouverte : une
//  page tierce ne peut ni lire ces données ni en glisser.
// ═══════════════════════════════════════════════════════════════════════════

/** Les deux adresses officielles du site. */
export const SITES = ['https://twitchunblock.tech', 'https://twitchunblock-web.pages.dev']

/** Clés propres à un appareil, un réseau ou une adresse : pas recopiées. */
export const SKIP_KEYS = new Set([
  'tu_worker_down', 'tu_relay_slow', 'tu_quota_pause', 'tu_segment_proxy', 'tu_probe',
  'tu_oauth_state', 'tu_force_verify', 'tu_errlog', 'tu_journal', 'tu_alive',
  // Jeton de séance du proxy (proxytoken.js) : propre à cet appareil.
  'tu_proxy_token',
  // Compte Kick : son jeton ne sert qu'une fois, deux adresses se le prendraient.
  'unblock.kick',
  // Dernières relectures du compte : elles parlent des données d'ici.
  'tu_sync_pulled', 'tu_prefs_pulled',
])
const KEY_RE = /^[A-Za-z0-9_.:-]{1,100}$/
/** Taille maximale reçue (caractères) : le stockage local tient ~5 Mo. */
const MAX_CHARS = 4_500_000
const WAIT_MS = 60_000

/** Origines de développement : deux serveurs locaux (ports différents) se
 *  répondent, pour essayer le transfert sans le site en ligne. */
const isLocal = (o) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(o)

/** L'autre adresse officielle, ou null (copie de test, auto-hébergement). En
 *  local, l'adresse rangée dans `tu_move_dev_other`. */
export function otherSite(origin = location.origin) {
  if (origin === SITES[0]) return SITES[1]
  if (origin === SITES[1]) return SITES[0]
  if (isLocal(origin)) {
    const o = localStorage.getItem('tu_move_dev_other')
    return o && isLocal(o) && o !== origin ? o : null
  }
  return null
}

/** Adresse que move-page.js accepte comme correspondante de `origin`. */
export function partnerOk(origin, partner) {
  if (SITES.includes(origin)) return SITES.includes(partner) && partner !== origin
  return isLocal(origin) && isLocal(partner) && partner !== origin
}

/** Jeton de l'échange : 24 caractères tirés au hasard. */
function nonce() {
  const b = crypto.getRandomValues(new Uint8Array(18))
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_')
}
export const NONCE_RE = /^[A-Za-z0-9_-]{24}$/

/** Ce que ce navigateur garde pour cette adresse, sans SKIP_KEYS. */
export function collect(storage = localStorage) {
  const items = {}
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k && KEY_RE.test(k) && !SKIP_KEYS.has(k) && k !== 'tu_move_dev_other') items[k] = storage.getItem(k)
  }
  return items
}

/** Données reçues, validées : un objet de chaînes, clés sûres, taille bornée.
 *  null si quelque chose ne va pas (rien n'est écrit à moitié). */
export function clean(items) {
  if (!items || typeof items !== 'object' || Array.isArray(items)) return null
  const out = {}
  let size = 0
  for (const k of Object.keys(items)) {
    const v = items[k]
    if (!KEY_RE.test(k) || SKIP_KEYS.has(k) || typeof v !== 'string') continue
    size += k.length + v.length
    if (size > MAX_CHARS) return null
    out[k] = v
  }
  return out
}

/** Écrit les données reçues : les clés présentes remplacent celles de cette
 *  adresse, les autres restent. Nombre de clés écrites. */
export function apply(items, storage = localStorage) {
  const ok = clean(items)
  if (!ok) throw new Error('bad')
  let n = 0
  for (const [k, v] of Object.entries(ok)) {
    storage.setItem(k, v)
    n++
  }
  // Le compte est relu et fusionné à la prochaine ouverture.
  storage.removeItem('tu_sync_pulled')
  storage.removeItem('tu_prefs_pulled')
  return n
}

/** Fenêtre de l'autre adresse, ouverte pendant un clic (sinon bloquée). */
function openPartner(other, mode, n) {
  const side = mode === 'send' ? 'to' : 'from'
  const url = `${other}/move?mode=${mode}&${side}=${encodeURIComponent(location.origin)}&n=${n}`
  const w = window.open(url, 'tu-move', 'popup,width=460,height=360')
  if (!w) throw new Error('blocked')
  return w
}

/** Messages de la fenêtre `w` (autre adresse, ce jeton), jusqu'à `done`. */
function listen(w, other, n, onMessage) {
  return new Promise((resolve, reject) => {
    const stop = (fn, v) => {
      clearTimeout(timer)
      clearInterval(closed)
      window.removeEventListener('message', on)
      fn(v)
    }
    const timer = setTimeout(() => stop(reject, new Error('timeout')), WAIT_MS)
    // Fenêtre fermée avant la fin : rien n'arrivera plus.
    const closed = setInterval(() => { if (w.closed) stop(reject, new Error('closed')) }, 500)
    function on(e) {
      if (e.origin !== other || e.source !== w) return
      const d = e.data
      if (!d || d.tuMove !== 1 || d.n !== n) return
      try {
        const r = onMessage(d)
        if (r !== undefined) stop(resolve, r)
      } catch (err) { stop(reject, err) }
    }
    window.addEventListener('message', on)
  })
}

/** Récupère les données de l'autre adresse dans celle-ci. Nombre de clés. */
export async function pull() {
  const other = otherSite()
  if (!other) throw new Error('none')
  const n = nonce()
  const w = openPartner(other, 'send', n)
  return listen(w, other, n, (d) => {
    if (d.kind !== 'items') return undefined
    const count = apply(d.items)
    // Le site rechargé ensuite : ce qu'il enregistre en quittant la page
    // (synchro en attente, main.js) ne doit pas recouvrir ce qui vient
    // d'arriver. Écouteur ajouté après les siens : il passe en dernier.
    window.addEventListener('pagehide', () => { try { apply(d.items) } catch {} }, { once: true })
    try { w.close() } catch {}
    return count
  })
}

/** Envoie les données de cette page à l'autre adresse. Résout quand elles y
 *  sont écrites, avec l'adresse où aller. */
export async function push() {
  const other = otherSite()
  if (!other) throw new Error('none')
  const n = nonce()
  const w = openPartner(other, 'receive', n)
  return listen(w, other, n, (d) => {
    if (d.kind === 'ready') {
      w.postMessage({ tuMove: 1, n, kind: 'items', items: collect() }, other)
      return undefined
    }
    if (d.kind === 'done') return { count: Number(d.count) || 0, url: other + '/' }
    if (d.kind === 'error') throw new Error('refused')
    return undefined
  })
}
