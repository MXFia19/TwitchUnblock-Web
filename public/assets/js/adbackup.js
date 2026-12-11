// Pauses pub d'un direct : le flux autoplay de Twitch le temps de la pause.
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

import { EDGE_WINDOW, edgeAdWait } from './hq.js'

const RETRY_MS = 20_000          // une recherche toutes les 20 s au plus
const QUICK_AD_MS = 30_000       // pub revenue moins de 30 s après un retour
const MAX_CHECKS = 20            // vérifications du retour, puis retour quand même
const UNREADABLE_MS = 5000       // bord de la source habituelle illisible : nouvel essai
const READ_TIMEOUT_MS = 4000     // playlist lue pour une vérification

/** Texte d'une playlist, `timeoutMs` au plus ; null sinon. Délai écrit à la
 *  main : AbortSignal.timeout manque au moteur des TV LG de 2023. */
export async function fetchPlaylist(url, timeoutMs = READ_TIMEOUT_MS) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const r = await fetch(url, { cache: 'no-store', signal: ctrl.signal })
    return r.ok ? await r.text() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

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
   * @param {() => {links: object, variants?: object}} o.main  source habituelle du moment
   * @param {() => Promise<{links: object, variants?: object}|null>} o.fetchBackup  flux autoplay
   * @param {() => boolean} o.enabled  réglage « Pendant les pubs : direct en 360p »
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
    /** Sur le flux autoplay : { auto, quality } (son lien « Auto », la
     *  qualité d'avant). */
    this.current = null
    this.breakLeft = 0
    this.busy = false
    this.off = false
    this.lastTry = 0
    this.lastReturn = 0
    this.quickAds = 0
    this.checks = 0
    this.timer = null
    this.waitingPlay = false
    this.destroyed = false
  }

  /** Le lecteur joue-t-il le flux autoplay ? Une source changée ailleurs
   *  (main.js, menu du lecteur) l'a remplacé : plus rien à faire. Le lecteur
   *  filtre sa copie des liens (qualités écartées), pas leurs adresses. */
  get onBackup() {
    if (!this.current) return false
    if (this.o.player.links?.Auto === this.current.auto) return true
    this.forget()
    return false
  }

  /** Bandeau de pause pub du lecteur ouvert (`left` : secondes restantes) ou
   *  refermé (0). */
  onAdState(left) {
    if (this.destroyed) return
    if (this.onBackup) return
    this.breakLeft = left > 0 ? left : 0
    if (left > 0) this.start(left)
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
    if (this.busy || this.off || this.current || !this.o.enabled()) return
    // En pause : la bascule relancerait la lecture ; la reprise s'en charge.
    if (p.video?.paused) return
    const now = this.clock()
    if (this.lastTry && now - this.lastTry < RETRY_MS) return
    this.busy = true
    this.lastTry = now
    const main = this.o.main()
    let set = null
    let wait = null
    try {
      set = await this.o.fetchBackup()
      const url = set && edgeLink(set)
      if (url && !this.destroyed) wait = edgeAdWait(await this.playlist(url), EDGE_WINDOW)
    } catch {
      set = null
    } finally {
      this.busy = false
    }
    if (this.destroyed) return
    if (!set || wait === null) return this.o.log?.('Pause pub : flux autoplay injoignable, pub gardée')
    if (wait > 0) return this.o.log?.('Pause pub : pub aussi sur le flux autoplay, pub gardée')
    // Pause finie pendant la recherche, ou lecture changée entre-temps
    // (autre source, qualités supérieures, pause).
    if (!this.breakLeft || this.current || p.video?.paused || this.o.main().links !== main.links || !this.o.enabled()) return
    // Pub revenue moins de 30 s après un retour : la pause n'était pas finie,
    // ou Twitch en remet. Deux fois de suite : plus de flux autoplay pour ce
    // direct (chaque bascule recharge l'image).
    if (this.lastReturn && this.clock() - this.lastReturn < QUICK_AD_MS) {
      if (++this.quickAds >= 2) {
        this.off = true
        return this.o.log?.('Pause pub : pubs répétées après le retour, plus de flux autoplay pour ce direct')
      }
    } else this.quickAds = 0
    const quality = p.quality
    const remaining = this.breakLeft || left
    // Bandeau refermé d'abord (il rappelle onAdState(0) aussitôt), puis le
    // flux autoplay ; `current` seulement après, sinon onBackup, qui compare
    // au lien « Auto » du lecteur, croirait la bascule déjà défaite.
    p.forgetAdBreaks?.()
    p.swapLinks(set.links, set.variants)
    this.current = { auto: set.links.Auto, quality }
    this.checks = 0
    this.waitingPlay = false
    this.o.notify?.(this.o.t('hq_ad_fallback', { q: this.label() }), 'hq_ad_fallback')
    this.o.log?.(`Pause pub : flux autoplay de Twitch (${this.label()}, ${remaining} s)`)
    this.schedule((remaining + 2) * 1000)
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
    this.o.notify?.(this.o.t('hq_ad_back', { q: this.label() }), 'hq_ad_back')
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

  /** Qualité jouée, pour les avis (« 360p », « 1080p60 »). */
  label() {
    const key = this.o.player.quality
    return this.o.qualityText ? this.o.qualityText(key) : String(key ?? '')
  }

  /** Autre lecture, ou fermeture : plus de bascule ni de retour prévu. */
  destroy() {
    this.destroyed = true
    this.forget()
  }
}
