// Pauses pub d'un direct : l'autre source, sinon le flux autoplay de Twitch,
// le temps de la pause.
//
// D'abord l'autre source du direct (Twitch officiel par le Worker, ou le
// relais de Sofia si c'est déjà Twitch officiel), dans toutes ses qualités :
// Twitch coud ses pubs par séance, et une pause sur une source manque souvent
// à l'autre (fb_mxj2xmid). Gardée seulement si le bord de sa playlist est
// sans pub ; sinon le flux autoplay, comme avant.
//
// Le lecteur d'aperçu de Twitch (« autoplay », celui qui démarre seul dans
// ses listes : platform « android », sans Device-ID) ne va pas au-delà de
// 360p, mais Twitch n'y coud presque jamais de pub : mesuré les 08 et 09/12,
// il était sans pub pendant 301 des 304 pubs d'un jeton « embed » ouvert en
// même temps (nuit) et 125 sur 125 (après-midi). Pendant une pause pub de la
// source habituelle, le lecteur passe dessus comme pour un changement de
// qualité, puis revient dans la qualité d'avant quand le bord de la source
// habituelle est de nouveau sans pub. S'il a une pub lui aussi, rien ne
// change (bandeau et son coupé, comme sans ce réglage). Même mécanique que
// l'app iPhone (MainTabView, startAdBackup) et que les qualités supérieures
// (hq.js), qui ont leur propre bascule et passent avant : main.js ne donne
// les pauses à ce contrôleur que sans elles.
//
// Aux heures chargées, Twitch enchaîne les pubs jusqu'à l'heure pile, et le
// flux de secours peut en avoir une aussi. Une seule recherche par pause ne
// suffisait pas : le compte à rebours arrivait à zéro, une autre pub suivait,
// et l'écran de pub restait là (fb_mxnthmqi). La recherche reprend donc tant
// que la pause dure, et une pub sur le flux de secours en fait chercher un
// autre : la source habituelle d'abord, puis celui qui n'est pas joué.

import { EDGE_WINDOW, edgeAdWait } from './hq.js'
import { tokenInit } from './proxytoken.js'

const RETRY_MS = 20_000          // une recherche toutes les 20 s au plus
const RETRY_MAX_MS = 60_000      //   puis 40 s, puis une par minute, tant que la pause dure
const QUICK_AD_MS = 30_000       // pub revenue moins de 30 s après un retour :
const STAY_MS = 60_000           //   une minute de plus sur le secours à chaque fois
const STAY_MAX_MS = 5 * 60_000   //   (5 au plus), pour ne pas faire des allers-retours
const MAX_CHECKS = 20            // vérifications du retour, puis retour quand même
const UNREADABLE_MS = 5000       // bord de la source habituelle illisible : nouvel essai
const READ_TIMEOUT_MS = 4000     // playlist lue pour une vérification

/** Texte d'une playlist, `timeoutMs` au plus ; null sinon. Délai écrit à la
 *  main : AbortSignal.timeout manque au moteur des TV LG de 2023. */
export async function fetchPlaylist(url, timeoutMs = READ_TIMEOUT_MS) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, tokenInit(url, { cache: 'no-store', signal: ctrl.signal }))
    return r.ok ? await r.text() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Une adresse qui reconnaît un jeu de liens dans la copie du lecteur :
 *  « Auto » s'il y est (le Worker ne le donne pas toujours), sinon la
 *  première. Le lecteur filtre sa copie (qualités écartées), pas les adresses. */
const marker = (links) => links?.Auto ?? Object.values(links ?? {})[0] ?? null

/** Adresse de la meilleure variante vidéo d'un jeu de liens (pour lire le
 *  bord : les pubs cousues sont les mêmes dans toutes), `prefer` d'abord. */
export function edgeLink(set, prefer = null) {
  const links = set?.links ?? {}
  if (prefer && prefer !== 'Auto' && prefer !== 'audio_only' && links[prefer]) return links[prefer]
  const vids = Object.keys(links).filter((k) => k !== 'Auto' && k !== 'audio_only')
  vids.sort((a, b) => (set.variants?.[b]?.h || 0) - (set.variants?.[a]?.h || 0))
  return vids.length ? links[vids[0]] : null
}

/**
 * Un direct : ses pauses pub passées sur le flux autoplay (un objet par
 * lecture, state.watch.adBackup dans main.js).
 */
export class AdBackup {
  /**
   * @param {object} o
   * @param {object} o.player  swapLinks, forgetAdBreaks, adBreakLeft, quality, links, video
   * @param {() => {links: object, variants?: object, source?: string}} o.main  source habituelle du moment
   * @param {() => Promise<{links: object, variants?: object, source?: string}|null>} [o.fetchAlternate]  autre source
   * @param {() => Promise<{links: object, variants?: object}|null>} o.fetchBackup  flux autoplay
   * @param {() => boolean} o.enabled  réglage « Pendant les pubs : autre source ou 360p »
   * @param {(id: string|null) => void} [o.onSource]  source lue (statistiques des pubs)
   * @param {(id: string) => string} [o.sourceText]  nom d'une source, pour les avis
   * @param {(url: string) => Promise<string|null>} [o.playlist]
   * @param {(text: string, key: string) => void} [o.notify]
   * @param {(key: string, params?: object) => string} o.t
   * @param {(key: string) => string} [o.qualityText]
   * @param {(text: string) => void} [o.log]  journal
   */
  constructor(o) {
    this.o = o
    this.setT = o.setTimeout ?? ((fn, ms) => setTimeout(fn, ms))
    this.clearT = o.clearTimeout ?? ((id) => clearTimeout(id))
    this.clock = o.now ?? (() => Date.now())
    this.playlist = o.playlist ?? fetchPlaylist
    /** Sur l'autre source ou le flux autoplay : { auto, quality, alt }
     *  (une de ses adresses, la qualité d'avant, l'autre source ou null). */
    this.current = null
    this.breakLeft = 0
    this.busy = false
    this.lastTry = 0
    this.lastBackupTry = 0
    this.misses = 0
    this.searchTimer = null
    this.lastReturn = 0
    this.quickAds = 0
    this.checks = 0
    this.timer = null
    this.waitingPlay = false
    this.destroyed = false
  }

  /** Le lecteur joue-t-il l'autre source ou le flux autoplay ? Une source
   *  changée ailleurs (main.js, menu du lecteur) l'a remplacé : plus rien à
   *  faire. */
  get onBackup() {
    if (!this.current) return false
    if (Object.values(this.o.player.links ?? {}).includes(this.current.auto)) return true
    this.forget()
    return false
  }

  /** Bandeau de pause pub du lecteur ouvert (`left` : secondes restantes) ou
   *  refermé (0). */
  onAdState(left) {
    if (this.destroyed) return
    if (this.onBackup) {
      if (left > 0) this.adOnBackup(left)
      return
    }
    this.breakLeft = left > 0 ? left : 0
    if (left > 0) this.start(left)
    else {
      this.misses = 0
      this.clearSearch()
    }
  }

  /** L'autre source du direct, si le bord de sa playlist est sans pub :
   *  { links, variants, source, alt } ; null sinon. */
  async cleanAlternate() {
    const other = this.o.fetchAlternate ? await this.o.fetchAlternate().catch(() => null) : null
    const url = other && edgeLink(other, this.current?.quality ?? this.o.player.quality)
    if (!url || this.destroyed) return null
    const w = edgeAdWait(await this.playlist(url), EDGE_WINDOW)
    if (w === 0) return { ...other, alt: other.source || 'twitch' }
    this.o.log?.(w === null ? 'Pause pub : autre source injoignable' : 'Pause pub : pub aussi sur l\'autre source')
    return null
  }

  /** Le flux autoplay (360p au plus), si le bord de sa playlist est sans pub. */
  async cleanAutoplay() {
    const set = await this.o.fetchBackup()
    const url = set && edgeLink(set)
    if (this.destroyed) return null
    const w = url ? edgeAdWait(await this.playlist(url), EDGE_WINDOW) : null
    if (w === 0) return { ...set, alt: null }
    this.o.log?.(w === null ? 'Pause pub : flux autoplay injoignable' : 'Pause pub : pub aussi sur le flux autoplay')
    return null
  }

  /** Lecture reprise : vérifications du retour, ou recherche restée en
   *  attente d'une pause arrivée pendant la pause. */
  onPlay() {
    if (this.destroyed) return
    if (this.onBackup) {
      if (this.waitingPlay) {
        this.waitingPlay = false
        this.schedule(1000)
      }
      return
    }
    const left = this.o.player.adBreakLeft?.() ?? 0
    if (left > 0) this.onAdState(left)
  }

  async start(left) {
    const p = this.o.player
    if (this.busy || this.current || !this.o.enabled()) return
    // En pause : la bascule relancerait la lecture ; la reprise s'en charge.
    if (p.video?.paused) return
    const now = this.clock()
    if (this.lastTry && now - this.lastTry < RETRY_MS) return this.searchLater(RETRY_MS - (now - this.lastTry))
    this.busy = true
    this.lastTry = now
    const main = this.o.main()
    let set = null
    try {
      // L'autre source, dans la qualité jouée ; sinon le flux autoplay.
      set = await this.cleanAlternate()
      if (!set && !this.destroyed) set = await this.cleanAutoplay()
    } catch {
      set = null
    } finally {
      this.busy = false
    }
    if (this.destroyed) return
    if (!set) return this.searchLater()
    // Pause finie pendant la recherche, ou lecture changée entre-temps
    // (autre source, qualités supérieures, pause).
    if (!this.breakLeft || this.current || p.video?.paused || this.o.main().links !== main.links || !this.o.enabled()) return
    // Pub revenue moins de 30 s après un retour : la pause n'était pas finie,
    // ou Twitch en remet. Le retour suivant attend plus longtemps (play) :
    // chaque bascule recharge l'image. Avant, la deuxième fois coupait le
    // secours jusqu'à la fin du direct, et l'écran de pub restait.
    this.quickAds = this.lastReturn && this.clock() - this.lastReturn < QUICK_AD_MS ? this.quickAds + 1 : 0
    const quality = p.quality
    const remaining = this.breakLeft || left
    this.misses = 0
    this.play(set, quality, remaining)
  }

  /** Rien sans pub pour l'instant : nouvel essai si la pause dure encore. Le
   *  lecteur n'annonce une pause qu'à son ouverture ; des pubs enchaînées la
   *  prolongent sans le redire. */
  searchLater(wait = 0) {
    this.clearSearch()
    const ms = wait || Math.min(RETRY_MS * 2 ** this.misses++, RETRY_MAX_MS)
    this.o.log?.(`Pause pub : pub gardée, nouvelle recherche dans ${Math.ceil(ms / 1000)} s si elle dure`)
    this.searchTimer = this.setT(() => {
      this.searchTimer = null
      if (this.destroyed || this.onBackup) return
      const left = this.o.player.adBreakLeft?.() ?? 0
      if (left > 0) this.onAdState(left)
    }, ms)
  }

  clearSearch() {
    if (this.searchTimer !== null) this.clearT(this.searchTimer)
    this.searchTimer = null
  }

  /** Passage au flux sans pub `set` (cleanAlternate, cleanAutoplay) ;
   *  `quality` : celle à retrouver au retour. */
  play(set, quality, remaining) {
    const p = this.o.player
    const { alt } = set
    // Bandeau refermé d'abord (il rappelle onAdState(0) aussitôt), puis
    // l'autre source ou le flux autoplay ; `current` seulement après, sinon
    // onBackup, qui cherche son adresse dans les liens du lecteur, croirait la
    // bascule déjà défaite. L'autre source garde la qualité jouée (swapLinks).
    this.forget()
    p.forgetAdBreaks?.()
    p.swapLinks(set.links, set.variants, alt ? { quality } : {})
    this.current = { auto: marker(set.links), quality, alt }
    this.checks = 0
    if (alt) {
      this.o.onSource?.(alt)
      this.o.notify?.(this.o.t('ad_alt_on', { s: this.sourceLabel(alt) }), 'ad_alt_on')
      this.o.log?.(`Pause pub : autre source (${alt}, ${this.label()}, ${remaining} s)`)
    } else {
      this.o.onSource?.(this.o.main().source ?? null)
      this.o.notify?.(this.o.t('hq_ad_fallback', { q: this.label() }), 'hq_ad_fallback')
      this.o.log?.(`Pause pub : flux autoplay de Twitch (${this.label()}, ${remaining} s)`)
    }
    this.schedule(Math.max((remaining + 2) * 1000, Math.min(this.quickAds * STAY_MS, STAY_MAX_MS)))
  }

  /** Pub sur le flux de secours lui-même : la source habituelle si elle n'en
   *  a plus, sinon l'autre flux de secours. Rien sans pub : elle reste, et le
   *  retour est vérifié à sa fin. */
  async adOnBackup(left) {
    const cur = this.current
    const p = this.o.player
    if (this.busy || p.video?.paused) return
    this.busy = true
    let back = false
    let next = null
    try {
      const url = edgeLink(this.o.main(), cur.quality)
      back = Boolean(url) && edgeAdWait(await this.playlist(url), EDGE_WINDOW) === 0
      const now = this.clock()
      if (!back && this.current === cur && now - this.lastBackupTry >= RETRY_MS) {
        this.lastBackupTry = now
        next = cur.alt ? await this.cleanAutoplay() : await this.cleanAlternate()
      }
    } catch {
      next = null
    } finally {
      this.busy = false
    }
    if (this.destroyed || this.current !== cur || !this.onBackup) return
    if (p.video?.paused) {
      this.waitingPlay = true
      return
    }
    this.o.log?.(`Pause pub : pub sur le flux de secours aussi (${left} s)`)
    if (back) return this.backToMain()
    if (next && this.o.enabled()) return this.play(next, cur.quality, left)
    this.schedule((left + 1) * 1000)
  }

  /** Le flux de secours ne répond plus, ou n'avance plus : la source
   *  habituelle reprend. false si c'est elle qui est jouée. */
  onFatal() {
    if (this.destroyed || !this.onBackup) return false
    this.o.log?.('Pause pub : flux de secours arrêté')
    this.backToMain()
    return true
  }

  schedule(ms) {
    this.clearTimer()
    this.timer = this.setT(() => {
      this.timer = null
      this.checkReturn()
    }, Math.max(0, ms))
  }

  clearTimer() {
    if (this.timer !== null) this.clearT(this.timer)
    this.timer = null
  }

  /** Retour à la source habituelle ? Pas tant que le bord de sa playlist est
   *  en pub (pause pas finie, ou une autre annoncée) ; vingt vérifications au
   *  plus, puis retour quand même : la pub restante y est couverte par le
   *  bandeau, comme sans ce réglage. En pause : plus de vérification, elles
   *  reprennent avec la lecture. */
  async checkReturn() {
    if (this.destroyed || !this.onBackup) return
    const p = this.o.player
    if (p.video?.paused) {
      this.waitingPlay = true
      return
    }
    if (++this.checks > MAX_CHECKS) {
      this.o.log?.(`Pause pub : pub toujours là après ${MAX_CHECKS} vérifications, retour à la source d'avant`)
      return this.backToMain()
    }
    const url = edgeLink(this.o.main(), this.current.quality)
    const wait = url ? edgeAdWait(await this.playlist(url), EDGE_WINDOW) : null
    if (this.destroyed || !this.onBackup) return
    if (p.video?.paused) {
      this.waitingPlay = true
      return
    }
    if (wait === null) return this.schedule(UNREADABLE_MS)
    // Pub aussi sur le flux de secours : l'autre, s'il n'en a pas.
    const left = wait > 0 ? p.adBreakLeft?.() ?? 0 : 0
    if (left > 0) return this.adOnBackup(left)
    if (wait > 0) return this.schedule(Math.min(wait + 1, 30) * 1000)
    this.backToMain()
  }

  /** Fin de la pause pub : la source habituelle, dans la qualité d'avant. */
  backToMain() {
    const back = this.current
    if (!back) return
    this.forget()
    this.lastReturn = this.clock()
    const main = this.o.main()
    const p = this.o.player
    p.forgetAdBreaks?.()
    p.swapLinks(main.links, main.variants, { quality: back.quality })
    if (back.alt) {
      this.o.onSource?.(main.source ?? null)
      if (main.source) this.o.notify?.(this.o.t('ad_alt_back', { s: this.sourceLabel(main.source) }), 'ad_alt_back')
    } else this.o.notify?.(this.o.t('hq_ad_back', { q: this.label() }), 'hq_ad_back')
    this.o.log?.('Pause pub : fin, retour à la source d\'avant')
  }

  /** Source choisie ailleurs pendant la pause (menu du lecteur) : plus de
   *  retour prévu. Rend la qualité d'avant la pause, ou null. */
  drop() {
    const q = this.current?.quality ?? null
    this.forget()
    return q
  }

  forget() {
    this.clearTimer()
    this.current = null
    this.waitingPlay = false
  }

  /** Nom d'une source pour les avis, sans sa précision entre parenthèses
   *  (« Twitch officiel », pas « Twitch officiel (pubs) »). */
  sourceLabel(id) {
    const name = this.o.sourceText ? this.o.sourceText(id) : String(id)
    return name.replace(/\s*\([^)]*\)$/, '')
  }

  /** Qualité jouée, pour les avis (« 360p », « 1080p60 »). */
  label() {
    const key = this.o.player.quality
    return this.o.qualityText ? this.o.qualityText(key) : String(key ?? '')
  }

  /** Autre lecture, ou fermeture : plus de bascule ni de retour prévu. */
  destroy() {
    this.destroyed = true
    this.clearSearch()
    this.forget()
  }
}
