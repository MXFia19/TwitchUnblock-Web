// ═══════════════════════════════════════════════════════════════════════════
//  Une ouverture de direct partagée entre les spectateurs d'une chaîne
//  (relay.mjs, LIVE_SOURCE=twitch).
//
//  Twitch compte les directs OUVERTS par l'adresse qui lit leurs playlists, et
//  remet à zéro à chaque heure pile (mesuré le 16/12/2026) : après 280 à 420
//  ouvertures neuves dans l'heure, l'écran « Commercial break in progress »
//  arrive sur une dizaine des 30 plus gros directs, jusqu'à l'heure suivante.
//  Relire une même ouverture ne compte pas (450 lectures, aucune pub), et
//  demander un jeton ou une liste maîtresse sans lire ses playlists non plus.
//  Un relais ouvrait un direct par spectateur ; il en ouvre maintenant un par
//  chaîne, relu par tous.
//
//  share() reçoit la liste maîtresse toute fraîche de chaque arrivée (le
//  titre, la fin du direct et les blocages par pays restent ceux du moment) et
//  rend celle de l'ouverture partagée quand c'est la même diffusion, avec les
//  mêmes qualités. fetch() sert les adresses de cette ouverture : la liste
//  maîtresse de mémoire (redemandée à Twitch, elle ouvrirait un direct de
//  plus), les playlists par Twitch, HOT_MS au plus.
// ═══════════════════════════════════════════════════════════════════════════

/** Une ouverture n'est plus donnée aux nouveaux venus passé ce temps (ceux
 *  qui la lisent déjà continuent). */
export const SHARE_MS = 60 * 60_000
/** Personne ne l'a lue depuis ce temps : elle est relue avant d'être donnée. */
export const IDLE_MS = 60_000
/** Une playlist demandée par plusieurs spectateurs en même temps n'est lue
 *  qu'une fois. Bien moins que la durée d'un segment (2 s). */
export const HOT_MS = 500
/** Playlist qui n'avance plus, alors qu'elle est lue : l'ouverture est
 *  abandonnée, la relance d'un spectateur en obtient une neuve. */
export const STUCK_MS = 20_000
/** Ouvertures gardées au plus (les plus anciennement lues partent). */
export const MAX_LIVES = 1000

/** Diffusion et qualités d'une liste maîtresse d'usher, v1 (BROADCAST-ID dans
 *  EXT-X-TWITCH-INFO) ou v2 (EXT-X-SESSION-DATA) ; null si la diffusion n'y
 *  est pas : on ne partage pas ce qu'on ne sait pas comparer. */
export function liveSignature(text) {
  const id = /[:,]BROADCAST-ID="([^"]+)"/.exec(text)?.[1]
    || /DATA-ID="BROADCAST-ID",VALUE="([^"]+)"/.exec(text)?.[1]
  if (!id) return null
  const names = String(text).split('\n').filter((l) => l.startsWith('#EXT-X-STREAM-INF'))
    .map((l) => /[:,](?:VIDEO|STABLE-VARIANT-ID)="([^"]*)"/.exec(l)?.[1] || /RESOLUTION=(\d+x\d+)/.exec(l)?.[1] || '?')
  return names.length ? `${id} ${names.sort().join(',')}` : null
}

const playlistUrls = (text) => String(text).split('\n').map((l) => l.trim()).filter((l) => l.startsWith('https://'))

/** `upstream` : fetch vers Twitch (relay.mjs, proxyFetch) ; `onCount` :
 *  prévenu de chaque ouverture (« opened ») ou partage (« shared »). */
export function createLiveShare(upstream, { now = Date.now, onCount = null } = {}) {
  const lives = new Map()   // chaîne → ouverture
  const owner = new Map()   // adresse (liste maîtresse ou playlist) → ouverture
  // Ouvertures données à un spectateur, par heure UTC (/health) : c'est ce que
  // Twitch compte, à comparer au seuil ci-dessus.
  let hour = { at: 0, opened: 0, shared: 0 }
  let last = { opened: 0, shared: 0 }

  function count(what) {
    const h = Math.floor(now() / 3_600_000)
    if (hour.at !== h) {
      last = hour.at === h - 1 ? { opened: hour.opened, shared: hour.shared } : { opened: 0, shared: 0 }
      hour = { at: h, opened: 0, shared: 0 }
    }
    if (what) { hour[what]++; onCount?.(what) }
  }

  function drop(e) {
    if (lives.get(e.login) === e) lives.delete(e.login)
    for (const u of e.urls) if (owner.get(u) === e) owner.delete(u)
  }

  /** Ouvertures trop vieilles que plus personne ne lit, puis le surplus. */
  function sweep() {
    for (const e of lives.values()) if (now() - e.at > SHARE_MS && now() - e.read > IDLE_MS) drop(e)
    if (lives.size < MAX_LIVES) return
    const old = [...lives.values()].sort((a, b) => a.read - b.read)
    for (const e of old.slice(0, lives.size - MAX_LIVES + 1)) drop(e)
  }

  /** Lecture d'une playlist de l'ouverture, une seule à la fois par adresse.
   *  Direct fini, adresse refusée ou playlist figée : ouverture abandonnée. */
  function read(e, url, init) {
    e.read = now()
    const h = e.hot.get(url)
    if (h && (h.busy || now() - h.at < HOT_MS)) return h.got
    const mine = { at: now(), busy: true, got: null }
    mine.got = (async () => {
      try {
        const r = await upstream(url, init)
        const text = await r.text()
        if (r.status >= 400 && r.status < 500 && r.status !== 429) drop(e)
        else if (r.ok) {
          const seq = /#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(text)?.[1] ?? ''
          const s = e.seq.get(url)
          if (!s || s.seq !== seq) e.seq.set(url, { seq, at: now() })
          if (text.includes('#EXT-X-ENDLIST') || (s && s.seq === seq && now() - s.at > STUCK_MS)) drop(e)
        }
        return { status: r.status, headers: [...r.headers], text }
      } catch (err) {
        // Panne du réseau : dite à tous ceux qui attendaient, jamais gardée.
        if (e.hot.get(url) === mine) e.hot.delete(url)
        throw err
      } finally { mine.busy = false }
    })()
    e.hot.set(url, mine)
    return mine.got
  }

  /** Encore bonne ? Relue avant d'être donnée si personne ne la lisait. Une
   *  vérification en cours est attendue par tous : elle compte déjà comme une
   *  lecture. */
  async function alive(e) {
    if (!e.check && now() - e.read <= IDLE_MS) return true
    e.check ??= read(e, e.probe, { headers: e.headers, redirect: 'manual' })
      .then((r) => r.status === 200, () => false).finally(() => { e.check = null })
    return (await e.check) && lives.get(e.login) === e
  }

  /** Liste maîtresse à donner pour cette chaîne : celle de l'ouverture
   *  partagée, ou `master` ({ text, url }), qui le devient. */
  async function share(login, master) {
    const sign = liveSignature(master.text)
    const urls = playlistUrls(master.text)
    if (!sign || !urls.length) { count('opened'); return master }
    const e = lives.get(login)
    if (e && e.sign === sign && now() - e.at <= SHARE_MS && await alive(e)) {
      count('shared')
      return e.master
    }
    // Remplacée pendant la vérification, par un autre spectateur arrivé en
    // même temps : la sienne sert aussi.
    const cur = lives.get(login)
    if (cur && cur !== e && cur.sign === sign) { count('shared'); return cur.master }
    if (cur) drop(cur)
    sweep()
    const fresh = {
      login, sign, master: { text: master.text, url: master.url }, at: now(), read: now(),
      urls: [master.url, ...urls], probe: urls.at(-1), headers: master.headers || {},
      hot: new Map(), seq: new Map(), check: null,
    }
    lives.set(login, fresh)
    for (const u of fresh.urls) owner.set(u, fresh)
    count('opened')
    return fresh.master
  }

  /** fetch() du proxy : les adresses d'une ouverture partagée passent par
   *  elle, toutes les autres telles quelles. */
  async function shareFetch(input, init = {}) {
    const url = String(input)
    const e = owner.get(url)
    if (!e || (init.method && init.method !== 'GET') || new Headers(init.headers).has('range')) return upstream(input, init)
    if (url === e.master.url) {
      return new Response(e.master.text, { status: 200, headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-cache, no-store' } })
    }
    const r = await read(e, url, init)
    return new Response([204, 205, 304].includes(r.status) ? null : r.text, { status: r.status, headers: r.headers })
  }

  const stats = () => {
    count()
    return { lives: lives.size, hour: { opened: hour.opened, shared: hour.shared }, last: { ...last } }
  }
  /** Chaîne d'une adresse de playlist connue, pour en compter le nombre. */
  const loginOf = (url) => owner.get(url)?.login ?? null
  return { share, fetch: shareFetch, stats, loginOf }
}
