// ═══════════════════════════════════════════════════════════════════════════
//  Une ouverture de direct partagée entre les spectateurs d'une chaîne
//  (relay.mjs, LIVE_SOURCE=twitch).
//
//  Twitch tient un compteur par adresse qui lit les playlists des directs, et
//  le remet à zéro à chaque heure pile : passé un seuil, l'écran « Commercial
//  break in progress » arrive sur une partie des directs, jusqu'à l'heure
//  suivante. Le 16/12/2026, avec des ouvertures neuves à la chaîne : 280 à
//  420. La nuit suivante, avec de vrais spectateurs : dès 77 à 127 ouvertures,
//  après 4 300 à 5 000 minutes regardées dans l'heure — les lectures comptent
//  donc peut-être aussi. Demander un jeton ou une liste maîtresse sans lire ses
//  playlists ne compte pas.
//  Un relais ouvrait un direct par spectateur ; il en ouvre maintenant un par
//  chaîne, relu par tous. Et un serveur qui a deux adresses (IPv4 et IPv6,
//  LIVE_IPV6 de relay.mjs) répartit les chaînes entre les deux (« voies ») :
//  chaque compteur monte deux fois moins vite.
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
/** Deuxième adresse qui échoue là où la première répond, WAY_FAILS fois de
 *  suite : mise de côté ce temps-là, ses directs sont lus par la première. */
export const WAY_FAILS = 3
export const WAY_DOWN_MS = 5 * 60_000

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

/** Playlist d'un direct chez Twitch (une VOD vient d'un autre hôte). */
const LIVE_PLAYLIST = /^https:\/\/[a-z0-9.-]+\.ttvnw\.net\/v1\/playlist\//i

const noWay = () => ({ opened: 0, reads: 0, ads: 0 })

/** `upstream` : fetch vers Twitch (relay.mjs, proxyFetch), ou la liste de
 *  ceux des adresses du serveur, la plus sûre en premier ; `onCount` : prévenu
 *  de chaque ouverture (« opened ») ou partage (« shared ») ; `onWayDown` :
 *  d'une adresse mise de côté ; `isAd` : playlist qui finit dans une pub
 *  (minutes.mjs, adAtEnd), pour le compte par adresse de /health. */
export function createLiveShare(upstream, { now = Date.now, onCount = null, onWayDown = null, isAd = null } = {}) {
  const lives = new Map()   // chaîne → ouverture donnée aux nouveaux venus
  const all = new Set()     // toutes, celles qui ne sont plus données comprises
  const owner = new Map()   // adresse (liste maîtresse ou playlist) → ouverture
  // Par adresse du serveur, cette heure-ci et la précédente : directs ouverts,
  // playlists lues chez Twitch, et celles qui finissaient dans une pub.
  const ways = [upstream].flat().map((fetch) => ({ fetch, fails: 0, downUntil: 0, hour: noWay(), last: noWay() }))
  const first = ways[0]
  // Ouvertures données à un spectateur, par heure UTC (/health).
  let hour = { at: 0, opened: 0, shared: 0 }
  let last = { opened: 0, shared: 0 }

  /** Heure entamée : compteurs rangés, comme ceux de Twitch. */
  function roll() {
    const h = Math.floor(now() / 3_600_000)
    if (hour.at === h) return
    const next = hour.at === h - 1
    last = next ? { opened: hour.opened, shared: hour.shared } : { opened: 0, shared: 0 }
    hour = { at: h, opened: 0, shared: 0 }
    for (const w of ways) { w.last = next ? w.hour : noWay(); w.hour = noWay() }
  }

  function count(what, way = first) {
    roll()
    hour[what]++
    if (what === 'opened') way.hour.opened++
    onCount?.(what)
  }

  /** Adresse d'une nouvelle ouverture : celle qui en a le moins fait cette
   *  heure-ci, ouvertures et lectures comptant autant. */
  function pickWay() {
    const up = ways.filter((w) => w === first || now() >= w.downUntil)
    if (up.length === 1) return first
    roll()
    const sum = (k) => up.reduce((n, w) => n + w.hour[k], 0) || 1
    const opened = sum('opened'), reads = sum('reads')
    const load = (w) => w.hour.opened / opened + w.hour.reads / reads
    return up.reduce((a, b) => (load(b) < load(a) ? b : a))
  }

  /** Plus donnée aux nouveaux venus ; ceux qui la lisent continuent, par la
   *  même adresse. */
  function retire(e) {
    if (lives.get(e.login) === e) lives.delete(e.login)
  }

  function drop(e) {
    retire(e)
    all.delete(e)
    for (const u of e.urls) if (owner.get(u) === e) owner.delete(u)
  }

  /** Ouvertures trop vieilles (ou remplacées) que plus personne ne lit, puis
   *  le surplus. */
  function sweep() {
    for (const e of all) {
      if (now() - e.read > IDLE_MS && (now() - e.at > SHARE_MS || lives.get(e.login) !== e)) drop(e)
    }
    if (all.size < MAX_LIVES) return
    const old = [...all].sort((a, b) => a.read - b.read)
    for (const e of old.slice(0, all.size - MAX_LIVES + 1)) drop(e)
  }

  async function readBy(way, url, init) {
    roll()
    way.hour.reads++
    const r = await way.fetch(url, init)
    const text = await r.text()
    if (isAd?.(text)) way.hour.ads++
    return { status: r.status, ok: r.ok, headers: [...r.headers], text }
  }

  /** Playlist lue par l'adresse de son ouverture. Un échec de la deuxième est
   *  refait par la première, sans que le spectateur le voie : si elle répond,
   *  c'est l'adresse qui est en cause, pas le direct. Plusieurs de suite :
   *  l'adresse est mise de côté, ou ce seul direct quand les autres y passent
   *  encore. */
  async function load(e, url, init) {
    const way = e.way
    if (way === first || now() < way.downUntil) return readBy(first, url, init)
    const r = await readBy(way, url, init).catch(() => null)
    if (r?.ok) { way.fails = e.fails = 0; return r }
    const again = await readBy(first, url, init)
    if (!again.ok) return again
    if (++e.fails >= WAY_FAILS && e.way === way) { e.way = first; first.hour.opened++ }
    if (++way.fails >= WAY_FAILS) {
      if (now() >= way.downUntil) onWayDown?.(ways.indexOf(way))
      way.fails = 0
      way.downUntil = now() + WAY_DOWN_MS
    }
    return again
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
        const r = await load(e, url, init)
        const { text } = r
        if (r.status >= 400 && r.status < 500 && r.status !== 429) drop(e)
        else if (r.ok) {
          const seq = /#EXT-X-MEDIA-SEQUENCE:(\d+)/.exec(text)?.[1] ?? ''
          const s = e.seq.get(url)
          if (!s || s.seq !== seq) e.seq.set(url, { seq, at: now() })
          if (text.includes('#EXT-X-ENDLIST') || (s && s.seq === seq && now() - s.at > STUCK_MS)) drop(e)
        }
        return r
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
    if (cur) retire(cur)
    sweep()
    const fresh = {
      login, sign, master: { text: master.text, url: master.url }, at: now(), read: now(),
      urls: [master.url, ...urls], probe: urls.at(-1), headers: master.headers || {},
      hot: new Map(), seq: new Map(), check: null, way: pickWay(), fails: 0,
    }
    lives.set(login, fresh)
    all.add(fresh)
    for (const u of fresh.urls) owner.set(u, fresh)
    count('opened', fresh.way)
    return fresh.master
  }

  /** Direct ouvert avant un redémarrage du relais, encore regardé : réparti
   *  lui aussi. Sans cela, tous restaient sur la première adresse, sans être
   *  comptés. */
  function adopt(url) {
    if (ways.length < 2 || !LIVE_PLAYLIST.test(url)) return null
    sweep()
    const e = {
      login: null, sign: null, master: { text: '', url: null }, at: now(), read: now(), urls: [url],
      hot: new Map(), seq: new Map(), check: null, way: pickWay(), fails: 0,
    }
    e.way.hour.opened++
    all.add(e)
    owner.set(url, e)
    return e
  }

  /** fetch() du proxy : les adresses d'une ouverture partagée passent par
   *  elle, toutes les autres telles quelles. */
  async function shareFetch(input, init = {}) {
    const url = String(input)
    const e = owner.get(url) ?? adopt(url)
    if (!e || (init.method && init.method !== 'GET') || new Headers(init.headers).has('range')) return first.fetch(input, init)
    if (url === e.master.url) {
      return new Response(e.master.text, { status: 200, headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-cache, no-store' } })
    }
    const r = await read(e, url, init)
    return new Response([204, 205, 304].includes(r.status) ? null : r.text, { status: r.status, headers: r.headers })
  }

  const stats = () => {
    roll()
    const one = (w) => ({
      up: w === first || now() >= w.downUntil, lives: [...all].filter((e) => e.way === w && now() - e.read <= IDLE_MS).length,
      hour: { ...w.hour }, last: { ...w.last },
    })
    return {
      lives: lives.size, hour: { opened: hour.opened, shared: hour.shared }, last: { ...last },
      ...(ways.length > 1 ? { ways: ways.map(one) } : {}),
    }
  }
  /** Chaîne d'une adresse de playlist connue, pour en compter le nombre. */
  const loginOf = (url) => owner.get(url)?.login ?? null
  return { share, fetch: shareFetch, stats, loginOf }
}
