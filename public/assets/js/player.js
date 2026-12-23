// ═══════════════════════════════════════════════════════════════════════════
//  Lecteur vidéo maison.
//
//  Remplace Plyr. Celui-ci posait ses propres commandes et son propre plein
//  écran par-dessus la vidéo : impossible d'y loger le chat proprement, et
//  sur iPhone son plein écran basculait sur le lecteur natif d'Apple, chat
//  perdu. Ici les commandes sont les nôtres, le plein écran englobe la vidéo
//  ET le chat, et la logique reprend celle du lecteur immersif de l'app.
// ═══════════════════════════════════════════════════════════════════════════

import { lang, sourceName, t } from './i18n.js'
import { API_URL, RELAY_BASE, WORKER_BASES, directUrl, paintStoryboard, fixProxiedUrl, linkMoved, liveSourceOrder, playbackBase, proxyBaseOf, proxyLink, proxyTokenRefused, relayHosts, relaysBlocked, tokenInit, vpsRelayOf, withProxyToken } from './api.js'
import { probeVodSilence, silenceTargets } from './silence.js'
import { SlowRelayWatch, fragTiming } from './slowrelay.js'
import { $, esc, formatClock, icon, isIOS, toast } from './util.js'
import { logError } from './errlog.js'
import { describeRequest, isDetailed, step as journalStep, trace } from './journal.js'
import { isHqUrl } from './hq.js'
import { removeVodAds } from './vodads.js'

// Mêmes vitesses que dans l'app. Pas au-delà de 2× : Twitch ne publie pas
// de playlist I-frame, et le débit double déjà à 2×.
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2]
/** Espace tenu au-delà, sur une VOD qui joue : 2× tant qu'il l'est. */
const SPACE_HOLD_MS = 350
/** Appui long sur l'image (doigt, souris) au-delà : 2× tant qu'il dure. */
const POINTER_HOLD_MS = 450
/** Onglet caché depuis, réglage « Économiser les données en arrière-plan » :
 *  la plus basse qualité vidéo (un aller-retour d'onglet ne change rien). */
const BG_SAVER_MS = 10_000
const HIDE_AFTER = 2800
// Empreinte du fichier attendu (identique sur les deux CDN) : un CDN
// compromis ne peut pas substituer son propre script.
// hls.js 1.5.20, la dernière de la série 1.5 (même interface que la 1.5.17
// d'avant) : depuis la 1.5.18, un arrêt demandé par ManagedMediaSource
// (« endstreaming ») suspend seulement le chargement des segments — la 1.5.17
// arrêtait tout (requête abandonnée, démultiplexeur détruit puis recréé).
const HLS_INTEGRITY = 'sha384-V5ruNBgmYcC3SJRUQeNykAAAgde5gOFq/Hu0CZj7bygDP0yRIhkvX8+w0u/7mRvr'
// La copie du site d'abord (public/assets/vendor, même fichier, même
// empreinte) : chez certains (réseau d'école, filtre, extension), les deux
// CDN étaient bloqués, plus aucun direct ne se lisait hors de Safari — le
// HLS natif que Firefox annonce ne lit pas Twitch. Les CDN restent en secours.
const HLS_SOURCES = [
  '/assets/vendor/hls.min.js',
  'https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/hls.js/1.5.20/hls.min.js',
]

// ── Segments par le relais du Worker (secours) ──────────────────────────
// Les segments d'un direct partent normalement en direct vers le CDN de
// Twitch (moins de requêtes sur le Worker). Chez certains (Firefox avec la
// protection renforcée, extensions, réseaux filtrés), ces requêtes
// n'aboutissent jamais : on bascule alors sur le relais, et on s'en souvient
// une semaine sur cet appareil.
// Un seul raté suffisait (Wi-Fi qui décroche, mise en veille…) : l'appareil
// passait ensuite une semaine sur le relais alors que le CDN répondait. Il
// en faut maintenant trois de suite, appareil en ligne, sans un segment reçu
// entre deux. Et sur le relais, le CDN est retenté en douce (une requête
// HEAD, toutes les 10 min au plus) : s'il répond, retour au direct.
const SEG_PROXY_KEY = 'tu_segment_proxy'
const SEG_PROXY_DAYS = 7
const SEG_PROXY_FAILS = 3
const SEG_RECHECK_MS = 10 * 60 * 1000
/** Sonde « VOD sans son chez Twitch » (silence.js) : lancée un peu après le
 *  départ, pour ne pas ralentir les premiers segments. */
const SILENCE_PROBE_MS = 4000
/** Segments des directs par le relais sur cet appareil (CDN bloqué) ? Les
 *  qualités supérieures ne s'y lancent pas (main.js) : leurs segments ne
 *  passent jamais par nos serveurs. */
export function segmentProxyOn() {
  try { return Number(localStorage.getItem(SEG_PROXY_KEY) || 0) > Date.now() } catch { return false }
}
function enableSegmentProxy() {
  try { localStorage.setItem(SEG_PROXY_KEY, String(Date.now() + SEG_PROXY_DAYS * 86400000)) } catch {}
}
/** « Réessayer sans le relais » (menu de qualité) : l'appareil retente le
 *  CDN ; trois ratés de suite le remettent sur le relais. */
export function clearSegmentProxy() {
  try { localStorage.removeItem(SEG_PROXY_KEY) } catch {}
}
let directRecheckAt = 0
/** Sur le relais : le CDN répond-il de nouveau ? HEAD sur le segment demandé
 *  (requête simple : pas de contrôle préalable CORS, rien de téléchargé). */
function recheckDirect(url) {
  if (Date.now() - directRecheckAt < SEG_RECHECK_MS) return
  directRecheckAt = Date.now()
  fetch(url, { method: 'HEAD', cache: 'no-store' }).then((r) => {
    if (!r.ok) return
    try { localStorage.removeItem(SEG_PROXY_KEY) } catch {}
    console.info('[TwitchUnblock] Le CDN de Twitch répond : segments de nouveau en direct.')
  }).catch(() => {})
}
/** Segment de direct servi en direct par le CDN (pas déjà relayé). */
function isDirectSegment(u) {
  try {
    const h = new URL(u).hostname
    return !WORKER_BASES.some((b) => new URL(b).hostname === h) && /(^|\.)(ttvnw\.net|twitchcdn\.net)$/.test(h) && !/(^|\.)playlist\.ttvnw\.net$/.test(h)
  } catch { return false }
}

/** Segment de direct jamais arrivé du CDN (code 0 : bloqué avant
 *  d'atteindre Twitch), appareil en ligne : au troisième de suite (compté
 *  dans `counter.directFails`, que FRAG_LOADED remet à zéro), les prochains
 *  passent par le relais du Worker. `true` quand la bascule vient de se
 *  faire. Sert aussi aux tuiles du multi-live, qui ne l'activaient jamais :
 *  chez qui le CDN est bloqué, toutes finissaient « Hors ligne ». */
export function noteDirectSegmentError(Hls, data, counter) {
  // Un délai dépassé (réseau lent) n'est pas un blocage : il comptait, et
  // l'avis « Firefox / bloqueur de pubs » venait à tort.
  if (segmentProxyOn() || data.type !== Hls.ErrorTypes.NETWORK_ERROR || !/^frag/i.test(data.details || '')
      || data.details === (Hls.ErrorDetails?.FRAG_LOAD_TIMEOUT ?? 'fragLoadTimeOut')
      || data.response?.code || !isDirectSegment(data.frag?.url || data.url || '') || navigator.onLine === false) return false
  counter.directFails = (counter.directFails || 0) + 1
  if (counter.directFails < SEG_PROXY_FAILS) return false
  counter.directFails = 0
  enableSegmentProxy()
  console.info('[TwitchUnblock] Segments directs bloqués : passage par le relais.')
  // Ce qui bloque d'habitude ces requêtes dans ce navigateur, et comment les
  // laisser passer (une fois par bascule : le relais est ensuite retenu).
  toast(`${t('relay_on')} ${t(blockHintKey())}`, 'info', 12000)
  return true
}

/** Ce qui bloque d'habitude les serveurs vidéo de Twitch dans ce
 *  navigateur : la protection renforcée de Firefox, les Shields de Brave,
 *  sinon un bloqueur de pubs ou le réseau. Clé de l'avis à montrer. */
export function blockHintKey() {
  if (/\bFirefox\//.test(navigator.userAgent || '')) return 'relay_hint_firefox'
  if (navigator.brave) return 'relay_hint_brave'
  return 'relay_hint_blocker'
}

/** Erreur réseau de hls.js due au relais ou au Worker qui sert la vidéo :
 *  son adresse, sinon null. Worker : seulement une requête restée sans
 *  réponse (code 0 — quota du jour atteint : la page d'erreur de Cloudflare
 *  n'a pas d'en-tête CORS). Relais du VPS : aussi un refus (403, 429 :
 *  Twitch peut limiter son adresse IP) ou une panne (5xx) — mais plus un
 *  segment ou une playlist introuvable (404, 410 : direct fini, segment
 *  purgé), qui l'écartait 30 min pour toutes les vidéos alors qu'un autre
 *  relais ne le trouverait pas davantage. Le relais de Sofia (VODs sorties
 *  d'un relais principal trop lent) suit les mêmes règles que le relais du
 *  VPS. Sert aussi aux tuiles du multi-live. */
export function failedProxy(data) {
  const url = data?.frag?.url || data?.context?.url || data?.url || ''
  const base = proxyBaseOf(url) ?? vpsRelayOf(url)
  if (!base) return null
  const code = data.response?.code || 0
  if (!code) return base
  // 403 « Token required » (jeton du proxy absent, refusé ou expiré, en-tête
  // X-TU-Token) : le serveur répond, ce n'est pas une panne. Un autre jeton
  // est demandé ; la relance de la requête le prendra (xhrSetup).
  if (code === 403 && tokenRefusal(data)) {
    proxyTokenRefused(url)
    return null
  }
  return vpsRelayOf(base) && (code === 403 || code === 429 || code >= 500) ? base : null
}

/** Refus du jeton du proxy (403 avec l'en-tête X-TU-Token : none, bad,
 *  expired) dans une erreur de hls.js ? */
function tokenRefusal(data) {
  try { return Boolean(data?.networkDetails?.getResponseHeader?.('X-TU-Token')) } catch { return false }
}

/** Adresse à demander pour une requête de lecture : adresses relatives du
 *  proxy corrigées, segments par le relais si le direct n'aboutit pas, et
 *  jeton du proxy (`tu`) ajouté aux adresses de nos serveurs qui n'en ont
 *  pas, ou remplacé s'il a expiré (séance de plus de 24 h). Sert aussi aux
 *  tuiles du multi-live et aux aperçus. */
export function liveRequestUrl(reqUrl, playlistUrl) {
  let fixed = fixProxiedUrl(reqUrl, playlistUrl)
  // Le relais qui a servi ces liens : celui du VPS, le Worker principal, ou
  // un secours si le quota du principal est atteint.
  if (segmentProxyOn() && isDirectSegment(fixed)) {
    recheckDirect(fixed)
    // Playlist du relais de Sofia (source « bg ») : proxyBaseOf ne le connaît
    // pas, et ses segments partaient par le Worker principal — une requête
    // de son quota par segment, et un débit plus faible. Ils passent par le
    // relais principal (ou son secours s'il est en panne), comme ceux des
    // autres sources.
    const base = proxyBaseOf(playlistUrl) ?? (vpsRelayOf(playlistUrl) ? playbackBase() : API_URL)
    fixed = proxyLink(base, fixed)
  }
  return withProxyToken(fixed)
}

// ── Son des passages coupés ─────────────────────────────────────────────
// Twitch coupe le son des passages avec de la musique protégée : la playlist
// pointe alors vers « N-muted.ts » (« N-muted.mp4 » pour les VODs en fMP4).
// Un jour ou deux après la diffusion, l'original « N.ts », avec le son, est
// pourtant encore servi par le CDN.
// Ce chargeur le demande d'abord et ne retombe sur la version muette que
// s'il est refusé. Après trois refus sans un seul succès dans une qualité
// (VOD trop ancienne : originaux effacés), il n'essaie plus dans celle-là —
// le CDN garde parfois l'original en « source » mais plus en 160p.
function unmuteLoader(Hls, player) {
  const Base = Hls.DefaultConfig.loader
  return class UnmuteLoader extends Base {
    constructor(config) {
      super(config)
      this.hlsConfig = config
    }

    load(context, config, callbacks) {
      const all = player.unmute
      const level = context.frag?.level ?? -1
      const u = all ? (all[level] ??= { ok: 0, fails: 0, off: false }) : null
      if (!u || u.off || !/-muted\.(ts|mp4)/.test(context.url)) return super.load(context, config, callbacks)
      const inner = new Base(this.hlsConfig)
      this.inner = inner
      const fallback = () => {
        inner.destroy()
        this.inner = null
        if (++u.fails >= 3 && !u.ok) u.off = true
        super.load(context, config, callbacks)
      }
      inner.load({ ...context, url: context.url.replace(/-muted\.(ts|mp4)/, '.$1') }, config, {
        ...callbacks,
        onSuccess: (response, stats, ctx, details) => {
          // Mesures de débit du segment réellement chargé : hls.js les lit
          // sur ce chargeur-ci.
          Object.assign(this.stats, stats)
          u.ok++
          player.markUnmuted(context.frag)
          callbacks.onSuccess(response, this.stats, context, details)
        },
        onError: () => fallback(),
        onTimeout: () => fallback(),
      })
    }

    abort() { this.inner?.abort(); super.abort() }
    destroy() { this.inner?.destroy(); this.inner = null; super.destroy() }
  }
}

// ── Direct au plus près ─────────────────────────────────────────────────
// Twitch ajoute à chaque playlist de direct les deux prochains segments
// (« EXT-X-TWITCH-PREFETCH ») : celui qui est en train d'être produit et le
// suivant. Son lecteur s'en sert ; hls.js ne les connaît pas, et n'apprenait
// l'existence d'un segment qu'à la relecture suivante de la liste. Changés en
// segments ordinaires, ils sont demandés aussitôt : la réponse arrive dès que
// le segment est fini. On peut alors se tenir juste derrière le dernier
// segment complet (LIVE_BEHIND_COMPLETE) au lieu de 4 s (LIVE_BEHIND_PLAIN).
// Seulement pour une qualité fixe : en « Auto », ces segments arrivent au
// rythme de l'encodeur, et hls.js en concluait que la connexion ne valait
// que le débit de la qualité jouée — il descendait palier par palier jusqu'en
// 360p sans jamais remonter (essai du 14/10, caedrel : 1080p → 360p en 74 s).
// En « Auto », les 4 s ne s'appliquent pas telles quelles : hls.js ne vise
// jamais plus près que bord − durée cible déclarée (6 s chez Twitch, borne de
// liveSyncPosition). Le retard affiché y tourne autour de 6 à 7 s : la marge
// d'un segment, qui évite les calages.
const LIVE_BEHIND_COMPLETE = 2.5
const LIVE_BEHIND_PLAIN = 4
const PREFETCH_TAG = '#EXT-X-TWITCH-PREFETCH:'
// Plancher : le retard affiché (heure − horodatage de l'image, liveDelay) ne
// passe jamais sous 4 s — en dessous, la lecture cale (retour
// d'utilisateurs). Ce retard, c'est notre distance au dernier segment
// complet plus le délai de Twitch avant de publier un segment, qui change
// d'une chaîne à l'autre : la cible de hls.js est relevée d'autant
// (holdLiveFloor), et un passage sous le seuil recule (une fois par minute
// au plus).
const MIN_LIVE_DELAY = 4
// Marges en plus de la cible (Player.extraBehind). Réglage « Faible latence »
// coupé : la stabilité d'abord, environ 10 s de retard (Twitch en latence
// normale). Playlists par le relais ou un Worker : chaque relecture fait un
// aller-retour de plus, le lecteur apprend les segments plus tard et le
// tampon tombait à 1 s, d'où des saccades (fb_mvo6n4t5). Segments par le
// proxy aussi (après des ratés du CDN) : encore un peu plus.
const LIVE_RELAXED_EXTRA = 6
const LIVE_PROXY_EXTRA = 2
const LIVE_SEGMENT_PROXY_EXTRA = 2
// Direct lu par la VOD en cours d'enregistrement (main.js, archiveLiveLinks :
// chaîne en 1440p sans autre qualité, ou 1440p demandé sans compte) : ses
// segments durent 10 s et n'arrivent qu'une fois finis, 2 s environ après
// (mesuré le 23/12/2026). À 4 s du bord, le tampon se vidait avant le suivant :
// la cible recule de 14 s, soit ~20 à 30 s de retard sur le direct en tout.
const LIVE_ARCHIVE_EXTRA = 14
// Direct rechargé (Player.carryLive) : ce qui serait rejoué en dessous de
// LIVE_CARRY_MIN passe inaperçu ; au-delà de LIVE_CARRY_MAX, les heures des
// deux sources ne concordent sans doute pas : rien n'est sauté.
const LIVE_CARRY_MIN = 0.25
const LIVE_CARRY_MAX = 4
/** Adresse d'un direct lu par la VOD en cours : une playlist de VOD
 *  (`isVod=true` du proxy), que les liens d'un vrai direct n'ont jamais. */
export const isArchiveLiveUrl = (u) => typeof u === 'string' && /[?&]isVod=true(&|$)/.test(u)
// Minuteur de veille (menu du lecteur), en minutes ; 0 : coupé.
const SLEEP_CHOICES = [0, 15, 30, 60, 90]

// ── Compresseur audio (retour fb_mvziarku) ──────────────────────────────────
// Comme celui de FrankerFaceZ, et avec ses réglages : les pics de son rabotés,
// les passages calmes remontés (gain automatique du DynamicsCompressorNode).
// Le son de la vidéo passe alors par Web Audio, et ce lien ne se défait plus :
// coupé, il va tout droit à la sortie. Pas sur iPhone ni iPad : Safari y lit
// parfois le HLS lui-même (le son sortirait muet du graphe) et suspend Web
// Audio en arrière-plan, écran verrouillé compris.
export const canCompress = !isIOS && typeof window.AudioContext === 'function'
let audioCtx = null
let audioWaking = null

/** Web Audio ne démarre qu'après un geste sur la page (clic, touche) : la
 *  promesse se résout une fois le contexte en marche. D'ici là, le son ne
 *  passe pas par lui — il serait muet. */
function wakeAudio() {
  audioWaking ??= new Promise((resolve) => {
    const kinds = ['pointerdown', 'keydown']
    const tryResume = () => {
      audioCtx.resume().then(() => {
        for (const k of kinds) window.removeEventListener(k, tryResume, true)
        audioWaking = null
        resolve()
      }, () => {})
    }
    for (const k of kinds) window.addEventListener(k, tryResume, true)
    tryResume()
  })
  return audioWaking
}
// Rattrapage du direct : jamais en changeant la vitesse — hls.js passait à
// ×1,05-×1,1 plusieurs fois par minute, et le son finissait décalé de
// l'image jusqu'au prochain saut (+10 s ou Direct, retours du 14/10). On
// saute à la place : une fois au démarrage s'il a été lent (dans ce qui est
// déjà chargé), puis seulement si le retard dépasse la cible de LIVE_DRIFT
// pendant LIVE_DRIFT_MS, une fois toutes les LIVE_JUMP_GAP_MS au plus, et
// jamais après un recul voulu (−10 s : holdingBehind).
const LIVE_REALIGN = 2
const LIVE_REALIGN_MS = 10_000
const LIVE_DRIFT = 5
const LIVE_DRIFT_MS = 4000
const LIVE_JUMP_GAP_MS = 30_000
const LIVE_FLOOR_SEEK_MS = 60_000

// ── Erreurs réseau fatales ──────────────────────────────────────────────
// hls.js ne réessaie pas un 4xx : relancer aussitôt redemandait la même
// adresse plusieurs fois par seconde, sans fin (direct terminé, segment
// purgé), sur le quota du Worker. Trois relances espacées (2, 4 puis 8 s),
// remises à zéro dès qu'un segment arrive, puis l'erreur. Une VOD saute un
// segment introuvable (404) au lieu de le redemander — au plus
// MAX_SKIPPED_FRAGS de suite — et s'arrête là si ce sont ses derniers
// (quand la lecture y arrive ; un saut dedans retombe sur l'erreur).
const NET_RETRIES = 3
const MAX_SKIPPED_FRAGS = 30

// ── Erreurs fatales et image figée ──────────────────────────────────────
// Erreur média fatale (tampon refusé, image illisible) : réparée d'abord
// sur place (recoverMediaError). Revenue moins de MEDIA_FIX_MS après — la
// réparation tournait alors en boucle, image figée —, ou erreur d'un autre
// type (démultiplexage, exception interne : c'était aussitôt « lecture
// arrêtée »), l'instance de hls.js est détruite et une nouvelle repart de la
// même adresse (rebuild). De même pour un direct calé depuis
// STALL_REBUILD_MS sans aucune erreur alors que sa playlist avance encore
// (sinon, c'est la chaîne qui s'est arrêtée : voir LIVE_HALT_MS). Au plus
// MAX_REBUILDS fois en REBUILD_WINDOW_MS, puis l'erreur.
const MEDIA_FIX_MS = 30_000
const STALL_REBUILD_MS = 30_000
const MAX_REBUILDS = 3
const REBUILD_WINDOW_MS = 5 * 60_000
// VOD figée (watchVod) : position immobile alors que la lecture est
// demandée — saut en attente compris —, page affichée, appareil en ligne, et
// plus aucun octet reçu depuis VOD_STALL_MS : relais muet en plein segment,
// tampon de Safari arrêté, reprise jamais partie après un rechargement
// (fb_mwnriow1 : « elle s'arrête au hasard, et rechargée, elle tourne sans
// fin »). Le guet des directs (watchStall) ne la voyait pas : sans erreur de
// hls.js, la roue tournait sans fin. Nouvelle instance à la même position
// (rebuild), puis l'erreur après MAX_REBUILDS. Un réseau lent qui reçoit
// encore n'est pas relancé : il recommencerait le même segment.
const VOD_STALL_MS = 25_000
const VOD_WATCH_MS = 5_000

/** Erreur média fatale : se répare-t-elle encore sur place ? Non si la
 *  dernière réparation de `state` (le lecteur, une tuile du multi-live) a
 *  moins de MEDIA_FIX_MS. L'essai est noté. */
export function mediaFixAllowed(state) {
  const now = Date.now()
  if (now - (state.mediaFixAt || 0) < MEDIA_FIX_MS) return false
  state.mediaFixAt = now
  return true
}

/** Réparation sur place (recoverMediaError) : hls.js détache puis rattache
 *  la vidéo. Elle s'y retrouvait en pause — sans événement « pause », l'image
 *  restait figée — et une VOD repartait de la position de départ de sa
 *  configuration (le début, ou le lien ?t=) : elle reprend à `at` (VOD ;
 *  -1, un direct, repart d'où il en était), et la lecture en cours continue. */
export function recoverMedia(hls, video, at = -1) {
  const playing = !video.paused
  if (at >= 0) hls.config.startPosition = at
  hls.recoverMediaError()
  if (playing) video.play().catch(() => {})
}

// ── Coupure côté chaîne ─────────────────────────────────────────────────
// Encodeur du streamer figé ou en reconnexion : Twitch ne publie plus de
// segments, sans annoncer la fin du direct, et hls.js relit toutes les 3 s
// la même playlist. L'image cale au bout de ce qui est chargé ; une
// nouvelle instance (rebuild) ne faisait que rejouer la même fin — trois
// relances, puis l'erreur au bout de 2 min environ, là où le direct allait
// reprendre. Le guet du calage regarde donc la playlist (noteLivePlaylist) :
// relue il y a moins de LIVE_HALT_MS, mais sans rien de nouveau depuis au
// moins autant, ou terminée (EXT-X-ENDLIST), c'est la chaîne qui s'est
// arrêtée (liveHalted). Le lecteur attend sous la roue : la lecture repart
// d'elle-même avec les prochains segments, et la fin du direct vient de
// Twitch (liveEnded, main.js). Image figée sous une playlist qui avance
// (un segment toutes les 2 s), ou playlist plus relue du tout (hls.js
// bloqué) : c'est le lecteur, il repart.
const LIVE_HALT_MS = 15_000

/** Playlist d'un direct relue par hls.js (LEVEL_UPDATED) : retient dans
 *  `state.livePlaylist` l'heure de cette lecture et celle où elle a avancé
 *  pour la dernière fois — premier segment (EXT-X-MEDIA-SEQUENCE) changé,
 *  segment de plus à la fin, ou autre qualité (« Auto ») —, et la dernière
 *  coupure de la chaîne finie (`halt`, voir liveStallWait). `true` si elle
 *  a avancé. */
export function noteLivePlaylist(state, data, now = Date.now()) {
  const d = data?.details
  if (!d) return false
  const prev = state.livePlaylist
  const moved = !prev || data.level !== prev.level || d.startSN !== prev.startSN || d.endSN > prev.endSN
  state.livePlaylist = {
    level: data.level,
    startSN: d.startSN,
    // Le plus loin vu : des segments annoncés d'avance (withPrefetch) qui
    // disparaissent puis reviennent ne sont pas nouveaux.
    endSN: moved ? d.endSN : Math.max(prev.endSN, d.endSN),
    readAt: now,
    movedAt: moved ? now : prev.movedAt,
    // Avancée qui met fin à une coupure (liveHalted, lu avant cette mise à
    // jour) : la chaîne s'était arrêtée à sa dernière avancée.
    halt: moved && liveHalted(state, now) ? { from: prev.movedAt, to: now } : prev?.halt,
    ended: d.live === false,
  }
  return moved
}

/** Direct calé : la chaîne a-t-elle cessé d'envoyer des segments (voir
 *  LIVE_HALT_MS) ? */
export function liveHalted(state, now = Date.now()) {
  const p = state.livePlaylist
  if (!p) return false
  return p.ended || (now - p.readAt < LIVE_HALT_MS && now - p.movedAt >= LIVE_HALT_MS)
}

/** Direct calé depuis `state.stalledAt` : temps pendant lequel la chaîne,
 *  elle, a continué d'avancer (ms) — l'attente, moins la coupure en cours
 *  (liveHalted, comptée depuis la dernière avancée) et la dernière finie
 *  (`livePlaylist.halt`). Pendant une coupure, plus rien n'est filmé : le
 *  retard sur le direct ne grandit pas (chatDelay). */
export function liveStallWait(state, now = Date.now()) {
  const since = state.stalledAt
  const p = state.livePlaylist
  let wait = now - since
  if (p?.halt) wait -= Math.max(0, p.halt.to - Math.max(since, p.halt.from))
  if (liveHalted(state, now)) wait -= now - Math.max(since, p.movedAt)
  return Math.max(0, wait)
}

// ── Mémoire tampon de hls.js ────────────────────────────────────────────
// Par défaut, hls.js garde derrière la lecture tout ce qu'il a chargé
// (backBufferLength infini) et charge d'avance jusqu'à 60 Mo (maxBufferSize),
// sur 600 s au plus (maxMaxBufferLength). Le lecteur gardait 90 s derrière
// lui, direct compris : sur iPad (Safari 26, ManagedMediaSource), un direct
// en 1080p faisait planter la page toutes les 20 min environ — mémoire
// épuisée, selon toute vraisemblance — et ne repartait qu'après avoir fermé
// Safari (retour du 20/10). En direct, Twitch ne garde que 28 s (14 segments
// de 2 s) : on ne peut pas reculer plus loin, rien ne sert d'en garder plus.
// Sur iPad et iPhone, tout est plus court encore ; les tuiles du multi-live
// (`tile`) ont leurs propres bornes. Les métadonnées des segments et de la
// playlist (ID3, emsg, DATERANGE) ne deviennent plus des repères de piste de
// texte que rien ne lit : les pauses pub sont lues dans la playlist
// (readAdBreaks).
//
// VOD et direct : tampon tenu par hls.js (MediaSource) partout où le
// navigateur l'a, Safari sur Mac et iPad compris, et plus par Safari
// lui-même (ManagedMediaSource, « MMS ») : celui-ci demande d'arrêter de
// charger à 30 s d'avance (« endstreaming ») et de reprendre sous 10 s
// (« startstreaming »), et hls.js 1.5.17 arrêtait alors tout (stopLoad) —
// requête en cours abandonnée, démultiplexeur détruit puis recréé, guet des
// trous et des calages suspendu —, toutes les 20 s environ d'une VOD (une
// longue VOD finissait par saccader dans Safari sur Mac, retour du 22/10).
// Et Safari 27 n'envoie plus « startstreaming » après un saut (WebKit
// 321919) : la VOD restait figée. hls.js préfère d'ailleurs MediaSource
// depuis sa 1.6.19. Les directs y passent aussi : sur iPad, un long direct
// en MMS faisait toujours planter Safari au bout de quelques minutes malgré
// les tampons bornés (retour du 22/10, 2026.10.20d), au point de devoir
// quitter Safari pour qu'il reparte. L'iPhone n'a que ManagedMediaSource
// (garde-fou : guardManagedMediaSource).
const MB = 1000 * 1000
export function bufferConfig(kind, { tile = false, lean = isIOS } = {}) {
  const base = { enableID3MetadataCues: false, enableEmsgMetadataCues: false, enableDateRangeMetadataCues: false,
    preferManagedMediaSource: false }
  if (tile) return { ...base, backBufferLength: 10, maxBufferLength: 12, maxMaxBufferLength: 30, maxBufferSize: (lean ? 10 : 20) * MB }
  if (kind === 'live') {
    return lean
      ? { ...base, backBufferLength: 10, maxBufferLength: 15, maxMaxBufferLength: 30, maxBufferSize: 20 * MB }
      : { ...base, backBufferLength: 30, maxBufferLength: 30, maxMaxBufferLength: 60 }
  }
  return lean
    ? { ...base, backBufferLength: 20, maxBufferLength: 30, maxMaxBufferLength: 60, maxBufferSize: 30 * MB }
    : { ...base, backBufferLength: 90, maxBufferLength: 30, maxMaxBufferLength: 120 }
}

/** hls.js (1.5) prend-il ManagedMediaSource avec cette configuration ? Oui
 *  s'il le préfère et que le navigateur l'a, ou s'il n'y a que lui : avec
 *  bufferConfig (qui ne le préfère plus), seulement sur iPhone. */
export function usesManagedMediaSource(config) {
  if (typeof window === 'undefined' || !window.ManagedMediaSource) return false
  return config?.preferManagedMediaSource !== false || !window.MediaSource
}

/** ManagedMediaSource (iPhone) : à chaque « endstreaming », hls.js suspend
 *  le chargement des segments (la 1.5.17 arrêtait tout, voir plus haut) et
 *  ne le reprend qu'au « startstreaming ». Safari 27 ne l'envoie plus quand
 *  on saute hors de ce qui est chargé (WebKit 321919) : l'image restait
 *  figée. Comme hls.js 1.6.19 : pas d'arrêt pendant un saut, et un saut
 *  pendant l'arrêt fait repartir le chargement — après le « seeking » de
 *  hls.js lui-même, qui retient la position. Et comme lui, une reprise sans
 *  arrêt avant ne fait rien (la 1.5.17 relançait tout : startLoad, requête
 *  en cours abandonnée). `note(nom)` compte les arrêts (« mmsPause ») et les
 *  reprises au saut (« mmsSeek ») pour la santé de la lecture. */
export function guardManagedMediaSource(Hls, hls, video, note = () => {}) {
  const pause = hls.pauseBuffering?.bind(hls)
  const resume = hls.resumeBuffering?.bind(hls)
  if (!pause || !resume) return
  let paused = false
  let timer = 0
  hls.pauseBuffering = () => {
    if (video.seeking) return
    paused = true
    note('mmsPause')
    pause()
  }
  hls.resumeBuffering = () => {
    if (!paused) return
    paused = false
    resume()
  }
  // Vidéo rattachée (réparation sur place) : hls.js repart de lui-même
  // (startLoad), mais depuis la 1.5.18 un arrêt en cours y survit (chargement
  // des segments toujours suspendu), et la reprise de la nouvelle source
  // serait ignorée ici : on le lève.
  hls.on(Hls.Events.MEDIA_ATTACHED, () => {
    if (!paused) return
    paused = false
    resume()
  })
  const onSeeking = () => {
    if (!paused) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (!paused) return
      note('mmsSeek')
      hls.resumeBuffering()
    }, 0)
  }
  video.addEventListener('seeking', onSeeking)
  hls.once(Hls.Events.DESTROYING, () => {
    clearTimeout(timer)
    video.removeEventListener('seeking', onSeeking)
  })
}

// ── Santé de la lecture (diagnostic) ────────────────────────────────────
// « Au bout d'un moment, la VOD saccade » ne laissait aucune trace : le
// journal des erreurs (errlog.js, joint aux signalements) ne gardait que les
// erreurs fatales. Chaque vidéo compte maintenant ses décrochages (lecture
// qui attend des données, hors démarrage et sauts) et leur durée, les images
// perdues (getVideoPlaybackQuality), ce que hls.js règle seul (erreurs non
// fatales : calage, trou sauté, coup de pouce, tampon plein, segment
// réessayé…), les réparations du lecteur et les arrêts de ManagedMediaSource.
// Toutes les minutes de lecture, une minute anormale (HEALTH_BAD) écrit une
// ligne au journal : 5 minutes d'écart au moins, 6 lignes par vidéo au plus,
// plus une à l'ouverture d'un signalement (flushHealth). Rien de personnel :
// ni adresse, ni chaîne, ni identifiant.
const HEALTH_WINDOW_MS = 60_000
const HEALTH_LOG_GAP_MS = 5 * 60_000
const HEALTH_LOG_MAX = 6
// Erreurs non fatales de hls.js comptées, par nom (`details`) ; les autres
// vont dans « autre ». Libellés au singulier et au pluriel.
const HLS_ISSUES = {
  bufferStalledError: ['calage', 'calages'], bufferNudgeOnStall: ['coup de pouce', 'coups de pouce'],
  bufferSeekOverHole: ['trou sauté', 'trous sautés'], bufferFullError: ['tampon plein', 'tampons pleins'],
  bufferAppendError: ['ajout refusé', 'ajouts refusés'], fragLoadError: ['segment réessayé', 'segments réessayés'],
  fragLoadTimeOut: ['segment lent', 'segments lents'], levelLoadError: ['playlist réessayée', 'playlists réessayées'],
  levelLoadTimeOut: ['playlist lente', 'playlists lentes'], otherIssue: ['autre', 'autres'],
}
// Réparations du lecteur : sur place (recoverMediaError), nouvelle instance
// (rebuild), nouvel essai après une erreur réseau (retryLoad), autre relais
// ou Worker (swapLinks), segment introuvable sauté (skipMissingFrag),
// qualité au codec illisible écartée (dropUnplayable).
const HEALTH_FIXES = {
  recover: ['sur place', 'sur place'], rebuild: ['relance', 'relances'], retry: ['nouvel essai', 'nouveaux essais'],
  swap: ['autre relais', 'autres relais'], missing: ['segment absent', 'segments absents'],
  audio: ['son remis à neuf', 'sons remis à neuf'], codec: ['qualité illisible écartée', 'qualités illisibles écartées'],
}
// Codec que ce navigateur ne décode pas : hls.js ne peut pas créer le tampon
// (bufferAddCodecError, puis bufferIncompatibleCodecsError, fatale). C'est la
// qualité d'origine en HEVC (ou AV1) d'une VOD lue par le secours du Worker,
// sans liste maîtresse pour annoncer son codec — hls.js écarte sinon ces
// qualités de lui-même (fb_mvu7bpp7 : Brave, VOD de locklear).
const CODEC_ADD_ERROR = 'bufferAddCodecError'
const CODEC_FATAL_ERROR = 'bufferIncompatibleCodecsError'
/** « 1 coup de pouce », « 3 trous sautés ». */
const counted = (n, [one, many]) => `${n} ${n > 1 ? many : one}`
// Minute anormale : 2 décrochages ou 3 s d'attente, 2 % d'images perdues
// (30 au moins), un trou ou un tampon plein que hls.js a dû régler, ou une
// réparation.
const HEALTH_BAD = { stalls: 2, stallMs: 3000, dropRatio: 0.02, dropMin: 30,
  issues: ['bufferNudgeOnStall', 'bufferSeekOverHole', 'bufferFullError', 'bufferAppendError'] }

/** Compteurs d'une vidéo (voir plus haut), d'une source à l'autre. */
export class PlaybackHealth {
  /** `video` : ses compteurs d'images (vidéo d'avant) servent de départ. */
  constructor(now = Date.now(), video = null) {
    this.c = {}
    this.stallFrom = 0
    // Images : cumulées, et derniers relevés du navigateur (remis à zéro à
    // chaque nouvelle source).
    const q = video?.getVideoPlaybackQuality?.()
    this.frames = { total: 0, dropped: 0, seenTotal: q?.totalVideoFrames || 0, seenDropped: q?.droppedVideoFrames || 0 }
    const start = { at: now, c: {}, total: 0, dropped: 0 }
    this.mark = start     // dernière ligne écrite (ou début)
    this.minute = start   // début de la minute examinée
    this.bad = false      // minute anormale pas encore écrite
    this.logged = 0
    this.loggedAt = 0
  }

  add(name, n = 1) { this.c[name] = (this.c[name] || 0) + n }

  /** Erreur non fatale de hls.js. */
  hlsIssue(details) { this.add(details in HLS_ISSUES ? details : 'otherIssue') }

  stallStart(now = Date.now()) {
    if (this.stallFrom) return
    this.stallFrom = now
    this.add('stalls')
  }

  stallEnd(now = Date.now()) {
    if (!this.stallFrom) return
    this.add('stallMs', Math.max(0, now - this.stallFrom))
    this.stallFrom = 0
  }

  /** Relevé des images de la vidéo. Les compteurs du navigateur repartent
   *  de zéro avec chaque source : un relevé plus bas qu'avant en est une. */
  readFrames(video) {
    const q = video?.getVideoPlaybackQuality?.()
    if (!q) return
    const f = this.frames
    const total = q.totalVideoFrames || 0
    const dropped = q.droppedVideoFrames || 0
    if (total < f.seenTotal || dropped < f.seenDropped) f.seenTotal = f.seenDropped = 0
    f.total += total - f.seenTotal
    f.dropped += dropped - f.seenDropped
    f.seenTotal = total
    f.seenDropped = dropped
  }

  /** Nouvelle source (attach) : dernier relevé de l'ancienne, puis les
   *  compteurs du navigateur repartent de zéro. */
  newSource(video, now = Date.now()) {
    this.readFrames(video)
    this.frames.seenTotal = this.frames.seenDropped = 0
    this.stallEnd(now)
  }

  /** État cumulé à `now`, décrochage en cours compris. */
  snapshot(now) {
    const c = { ...this.c }
    if (this.stallFrom) c.stallMs = (c.stallMs || 0) + Math.max(0, now - this.stallFrom)
    return { at: now, c, total: this.frames.total, dropped: this.frames.dropped }
  }

  /** Écart entre deux états. */
  static diff(from, to) {
    const c = {}
    for (const k of Object.keys(to.c)) {
      const d = to.c[k] - (from.c[k] || 0)
      if (d > 0) c[k] = d
    }
    return { ms: to.at - from.at, c, total: to.total - from.total, dropped: to.dropped - from.dropped }
  }

  static isBad(d) {
    const c = d.c
    return (c.stalls || 0) >= HEALTH_BAD.stalls || (c.stallMs || 0) >= HEALTH_BAD.stallMs
      || (d.dropped >= HEALTH_BAD.dropMin && d.dropped >= HEALTH_BAD.dropRatio * d.total)
      || HEALTH_BAD.issues.some((k) => c[k] > 0) || Object.keys(HEALTH_FIXES).some((k) => c[k] > 0)
  }

  /** Appelé pendant la lecture (timeupdate) : examine chaque minute, et rend
   *  l'écart depuis la dernière ligne quand une ligne est à écrire (sinon
   *  null). `force` (signalement) : l'écart tout de suite, sans compter
   *  parmi les lignes ni changer l'examen des minutes. */
  check(now, video, { force = false } = {}) {
    if (!force && now - this.minute.at < HEALTH_WINDOW_MS) return null
    this.readFrames(video)
    const snap = this.snapshot(now)
    if (!force) {
      if (PlaybackHealth.isBad(PlaybackHealth.diff(this.minute, snap))) this.bad = true
      this.minute = snap
      if (!this.bad || this.logged >= HEALTH_LOG_MAX || (this.loggedAt && now - this.loggedAt < HEALTH_LOG_GAP_MS)) return null
      this.logged++
      this.loggedAt = now
    }
    const d = PlaybackHealth.diff(this.mark, snap)
    this.mark = snap
    this.bad = false
    return d
  }
}

// ── Pauses pub de la chaîne ─────────────────────────────────────────────
// Pendant une pause pub (lancée par le streamer, ou pré-roll à l'ouverture),
// Twitch remplace le direct par une pub ou par son écran violet
// « Commercial break in progress », sur toutes les sources, proxys compris
// (sondes du 14/10). La playlist l'annonce par une DATERANGE de classe
// « twitch-stitched-ad » (début + durée). « twitch-maf-ad », présente dans
// toutes les séances quelques minutes après l'ouverture, est une pub dessinée
// par le lecteur de Twitch : rien ne change à l'image, elle est ignorée.
// Lue par hls.js (LEVEL_UPDATED), en qualité fixe comme en « Auto », et
// comparée à l'heure de l'image affichée (hls.playingDate) : la playlist a
// jusqu'à ~20 s d'avance sur ce qu'on voit.
const AD_CLASS = 'twitch-stitched-ad'
const AD_KEEP = 20

/** Fin (ms) de la pause pub en cours à l'instant `at` (heure de l'image), pubs
 *  enchaînées comprises (écart d'une seconde au plus) ; 0 hors pause. */
export function adBreakEnd(breaks, at) {
  const list = [...breaks]
  let end = 0
  for (const b of list) if (b.start <= at && at < b.end) end = Math.max(end, b.end)
  if (!end) return 0
  for (let grown = true; grown;) {
    grown = false
    for (const b of list) if (b.start <= end + 1000 && b.end > end) { end = b.end; grown = true }
  }
  return end
}

// ── Format du son (direct) ──────────────────────────────────────────────
// L'écran « Commercial break in progress » de Twitch n'a pas forcément le
// son de la chaîne (48 kHz contre 44,1 kHz, par exemple) : la vidéo garde le
// même tampon d'un format à l'autre, et Chrome rejouait ensuite la voix du
// streamer à la mauvaise vitesse, comme passée dans un « voice changer »
// (signalement du 25/10 sur Tumblurr, une seule chaîne). Le format de chaque
// init segment est noté (audioFormatOf) par rupture du flux (`cc` :
// EXT-X-DISCONTINUITY, autour des pauses pub ; le même d'une qualité à
// l'autre) — en TS, hls.js en fabrique un par rupture, en fMP4 c'est celui de
// l'EXT-X-MAP (sn « initSegment », vu sur mortenroyale le 26/10 ; sa rupture
// est retrouvée par initSegmentCc). Quand
// l'image passe à une autre rupture dont le son n'a pas le même format, la
// vidéo est rattachée à neuf (recoverMediaError), au plus une fois par
// AUDIO_RESET_MS. Un autre format sans rupture, c'est une autre qualité en
// « Auto » : rien, la remise à neuf ferait caler à chaque changement de débit.
const AUDIO_RESET_MS = 8_000
// Image figée juste avant une rupture dont le son a un autre format (fin de
// l'écran de pub ; signalement du 26/10 sur Tamblr : « le direct ne reprend
// pas après le compte à rebours ») : nouvelle instance au bout de
// FORMAT_STALL_MS, au lieu des STALL_REBUILD_MS d'un calage ordinaire. Elle
// repart au bord du direct, après la rupture.
const FORMAT_STALL_MS = 3_000

/** Format du son d'un init segment fMP4 (boîte « mp4a » : canaux, fréquence,
 *  et toute la boîte comme clé, configuration AAC comprise) ; null sans elle. */
export function audioFormatOf(init) {
  if (!(init instanceof Uint8Array)) return null
  for (let i = 4; i + 32 <= init.length; i++) {
    // « mp4a », précédé de la taille de la boîte.
    if (init[i] !== 0x6d || init[i + 1] !== 0x70 || init[i + 2] !== 0x34 || init[i + 3] !== 0x61) continue
    const at = i - 4
    const size = ((init[at] << 24) | (init[at + 1] << 16) | (init[at + 2] << 8) | init[at + 3]) >>> 0
    if (size < 36 || at + size > init.length) continue
    const box = init.subarray(at, at + size)
    return {
      key: Array.from(box, (b) => b.toString(16).padStart(2, '0')).join(''),
      channels: (box[24] << 8) | box[25],
      rate: (box[32] << 8) | box[33],
    }
  }
  return null
}

// Son étiqueté d'un autre format que le sien : hls.js lit le format dans la
// toute première trame d'un direct en TS, et le garde jusqu'à la prochaine
// EXT-X-DISCONTINUITY. Si le son change sans qu'elle soit annoncée, ou si
// cette première lecture s'est trompée, tout ce qui suit est lu avec le
// mauvais format : voix déformée, silences glissés dedans, jusqu'à une autre
// qualité (fb_mxkr3x8c ; reproduit le 17/12 avec un son de 440 Hz en 48 puis
// 44,1 kHz : il sort à 480 Hz). Le format réel de chaque segment est lu dans
// ses propres trames (tsAudioFormatOf) et comparé à celui qu'a retenu hls.js.
// Différent quand l'image y arrive : vidéo rattachée à neuf, ce qui le fait
// relire ; puis, si ça ne suffit pas, nouvelle instance (fixAudio).
const AUDIO_FIX_MAX = 3
const ADTS_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350]

/** Format réel du son d'un segment TS ({ rate, channels }) : en-tête ADTS de
 *  sa première trame audio, confirmé par celui de la suivante. null pour un
 *  autre conteneur (fMP4 : le format est dans son init), sans son, ou si
 *  rien de sûr n'est trouvé. */
export function tsAudioFormatOf(data) {
  const b = data instanceof Uint8Array ? data : new Uint8Array(data ?? 0)
  if (b.length < 376 || b[0] !== 0x47 || b[188] !== 0x47) return null
  const header = (a, i) => {
    if (i + 7 > a.length || a[i] !== 0xff || (a[i + 1] & 0xf6) !== 0xf0) return null
    const rate = ADTS_RATES[(a[i + 2] >> 2) & 15]
    const size = ((a[i + 3] & 3) << 11) | (a[i + 4] << 3) | (a[i + 5] >> 5)
    return rate && size > 7 ? { rate, channels: ((a[i + 2] & 1) << 2) | (a[i + 3] >> 6), size } : null
  }
  let pid = -1
  let es = []
  for (let p = 0; p + 188 <= b.length && b[p] === 0x47; p += 188) {
    const id = ((b[p + 1] & 0x1f) << 8) | b[p + 2]
    if (pid >= 0 && id !== pid) continue
    const af = (b[p + 3] >> 4) & 3
    if (!(af & 1)) continue
    let o = p + 4 + (af & 2 ? 1 + b[p + 4] : 0)
    const first = b[p + 1] & 0x40
    if (pid < 0) {
      // Début d'un paquet audio (00 00 01, flux 0xC0 à 0xDF).
      if (!first || b[o] || b[o + 1] || b[o + 2] !== 1 || (b[o + 3] & 0xe0) !== 0xc0) continue
      pid = id
    }
    if (first) o += 9 + b[o + 8]
    for (; o < p + 188; o++) es.push(b[o])
    if (es.length < 4096) continue
    break
  }
  for (let i = 0; i + 7 < es.length; i++) {
    const h = header(es, i)
    const next = h && header(es, i + h.size)
    if (next && next.rate === h.rate && next.channels === h.channels) return { rate: h.rate, channels: h.channels }
  }
  return null
}

/** Chargeur des segments d'un direct : format réel du son noté au passage
 *  (avant hls.js, qui transmet ces octets à son propre fil). */
function audioProbeLoader(Hls, player) {
  const Base = Hls.DefaultConfig.loader
  return class AudioProbeLoader extends Base {
    load(context, config, callbacks) {
      super.load(context, config, {
        ...callbacks,
        onSuccess: (response, stats, ctx, details) => {
          try { player.noteRealAudio(context.frag, response?.data) } catch {}
          callbacks.onSuccess(response, stats, ctx, details)
        },
      })
    }
  }
}

/** Rupture du flux (`cc`) à laquelle appartient un init segment. En TS, hls.js
 *  passe le segment lui-même. En fMP4, il passe le fragment de l'EXT-X-MAP,
 *  numéroté avant l'EXT-X-DISCONTINUITY qui le précède (m3u8-parser de hls.js
 *  1.5.20) : l'init de la rupture N+1 portait N, et la remise à neuf tombait
 *  au milieu de la pub au lieu de son retour. On prend le `cc` des segments
 *  qui utilisent cet init : le même objet, sinon la même adresse (le plus
 *  récent, une playlist relue a d'autres objets). NaN si aucun. */
export function initSegmentCc(levels, frag) {
  if (!frag) return NaN
  if (frag.sn !== 'initSegment') return frag.cc
  let byUrl = null
  for (const level of levels ?? []) {
    for (const f of level?.details?.fragments ?? []) {
      if (f.initSegment === frag) return f.cc
      if (frag.relurl && f.initSegment?.relurl === frag.relurl) byUrl = f
    }
  }
  return byUrl ? byUrl.cc : NaN
}

/** Segment d'une qualité (hls.js garde le même objet, mais pas toujours). */
const segKey = (frag) => (frag ? `${frag.level}:${frag.sn}` : '')

/** « 44,1 kHz stéréo », pour le journal. */
const audioLabel = (f) => `${(f.rate / 1000).toLocaleString('fr-FR')} kHz ${f.channels === 1 ? 'mono' : f.channels === 2 ? 'stéréo' : `${f.channels} canaux`}`

/** Passages d'une VOD en fMP4 listés « N-unmuted.mp4 » : contrairement à
 *  « N-unmuted.ts » (refusé par le CDN), ce fichier a le son d'origine
 *  (sondé sur 19 VODs). Twitch les compte pourtant parmi les passages coupés
 *  (muteInfo) : on ne les annonce pas comme muets. */
export function soundSpansOf(fragments) {
  const spans = []
  for (const f of fragments ?? []) {
    if (!/-unmuted\.mp4/.test(f?.relurl || f?.url || '') || !Number.isFinite(f.start)) continue
    const end = f.start + (f.duration || 0)
    const last = spans[spans.length - 1]
    if (last && f.start <= last.end + 0.1) last.end = Math.max(last.end, end)
    else spans.push({ start: f.start, end })
  }
  return spans
}

function prefetchPlaylistLoader(Hls, player) {
  const Base = Hls.DefaultConfig.loader
  return class PrefetchLoader extends Base {
    load(context, config, callbacks) {
      super.load(context, config, {
        ...callbacks,
        onSuccess: (response, stats, ctx, details) => {
          if (typeof response?.data === 'string' && response.data.includes(PREFETCH_TAG)) {
            response.data = player.withPrefetch(response.data)
          }
          callbacks.onSuccess(response, stats, ctx, details)
        },
      })
    }
  }
}

// VOD : pubs cousues dans la playlist (certains pays) retirées avant hls.js
// (vodads.js). Une ligne au journal par VOD, pas une par relecture.
function vodAdsPlaylistLoader(Hls, player) {
  const Base = Hls.DefaultConfig.loader
  return class VodAdsLoader extends Base {
    load(context, config, callbacks) {
      super.load(context, config, {
        ...callbacks,
        onSuccess: (response, stats, ctx, details) => {
          const clean = typeof response?.data === 'string' ? removeVodAds(response.data) : null
          if (clean) {
            response.data = clean.text
            if (!player.vodAdsLogged) {
              player.vodAdsLogged = true
              logError('lecteur', `VOD : ${clean.removed} segments de pub retirés`)
            }
          }
          callbacks.onSuccess(response, stats, ctx, details)
        },
      })
    }
  }
}

// ── Qualités supérieures : playlists du flux du compte ───────────────────
// Adresses « tuhq:// » (hq.js) : la playlist vient de l'extension
// TwitchUnblock Connect (hq.master, hq.playlist), jamais du réseau — Twitch
// refuse ses playlists à une page d'une autre origine. Les segments partent
// en direct vers le CDN, comme pour les autres sources. `prefetch` (qualité
// fixe) : segments annoncés d'avance, comme prefetchPlaylistLoader.
function hqPlaylistLoader(Hls, player, prefetch) {
  const Base = Hls.DefaultConfig.loader
  return class HqLoader extends Base {
    load(context, config, callbacks) {
      if (!isHqUrl(context.url)) {
        if (!prefetch) return super.load(context, config, callbacks)
        return super.load(context, config, {
          ...callbacks,
          onSuccess: (response, stats, ctx, details) => {
            if (typeof response?.data === 'string' && response.data.includes(PREFETCH_TAG)) response.data = player.withPrefetch(response.data)
            callbacks.onSuccess(response, stats, ctx, details)
          },
        })
      }
      const stats = this.stats
      stats.loading.start = performance.now()
      const job = { context, callbacks, done: false, timer: 0 }
      this.hqJob = job
      const finish = (fn) => {
        if (job.done || this.hqJob !== job) return
        job.done = true
        clearTimeout(job.timer)
        fn()
      }
      job.timer = setTimeout(() => finish(() => callbacks.onTimeout(stats, context, null)), config.timeout || 20_000)
      Promise.resolve().then(() => player.o.hqText(context.url)).then((text) => finish(() => {
        let data = String(text)
        if (prefetch && data.includes(PREFETCH_TAG)) data = player.withPrefetch(data)
        const now = performance.now()
        stats.loading.first = Math.max(now, stats.loading.start)
        stats.loading.end = stats.loading.first
        stats.loaded = stats.total = data.length
        callbacks.onSuccess({ url: context.url, data, code: 200 }, stats, context, null)
      }), (err) => finish(() => {
        stats.loading.end = performance.now()
        // Direct fini (offline) : un 404, comme Twitch ; sinon une erreur réseau.
        callbacks.onError({ code: err?.code === 'offline' ? 404 : 0, text: String(err?.code || err?.message || 'hq') }, context, null, stats)
      }))
    }

    abort() {
      const job = this.hqJob
      if (!job) return super.abort()
      if (job.done) return
      job.done = true
      clearTimeout(job.timer)
      this.stats.aborted = true
      job.callbacks.onAbort?.(this.stats, job.context, null)
    }

    destroy() {
      const job = this.hqJob
      if (job) {
        job.done = true
        clearTimeout(job.timer)
      }
      this.hqJob = null
      super.destroy()
    }
  }
}

let hlsPromise = null
/** Charge hls.js, avec un second CDN si le premier ne répond pas : sans lui,
 *  rien ne se lit hors de Safari. Appelé au démarrage pour être prêt au
 *  premier clic. Si les deux échouent (réseau coupé au chargement), le
 *  prochain appel réessaie — l'échec restait toute la séance, plus aucune
 *  vidéo jusqu'au rechargement de la page. */
export function loadHls() {
  if (window.Hls) return Promise.resolve(window.Hls)
  hlsPromise ??= new Promise((resolve) => {
    const done = (Hls) => {
      if (!Hls) {
        hlsPromise = null
        // Visible dans les signalements : sans hls.js, rien ne se lit hors de Safari.
        logError('lecteur', 'hls.js : aucune des copies ne s\'est chargée (site, jsDelivr, cdnjs)')
      }
      resolve(Hls)
    }
    const next = (i) => {
      if (window.Hls) return done(window.Hls)
      if (i >= HLS_SOURCES.length) return done(null)
      const s = document.createElement('script')
      s.src = HLS_SOURCES[i]
      s.integrity = HLS_INTEGRITY
      s.crossOrigin = 'anonymous'
      s.async = true
      s.onload = () => done(window.Hls ?? null)
      s.onerror = () => { s.remove(); next(i + 1) }
      document.head.appendChild(s)
    }
    next(0)
  })
  return hlsPromise
}

// ── Qualités ─────────────────────────────────────────────────────────────
const isAutoKey = (k) => String(k).toLowerCase() === 'auto'
const isSourceKey = (k) => /source|chunked/i.test(k)
const isAudioKey = (k) => /audio/i.test(k)
// Paliers standards, pour deviner la hauteur d'une « Source » sans info.
const HEIGHTS = [160, 360, 480, 720, 1080, 1440, 2160]

/** Hauteur d'une qualité : celle que donne le Worker (`variants`, worker.js
 *  variantInfo), sinon celle du nom (« 720p60 », « 1920x1080 »). « Source »
 *  ne dit pas la sienne (1080p60, 720p60, 936p…) : sans info, le palier
 *  standard au-dessus de la meilleure qualité transcodée (1080 s'il y a une
 *  720p, 720 si la meilleure est en 480p), 1080 s'il n'y en a aucune.
 *  Audio seul : 0. */
export function heightOf(key, variants, keys = []) {
  const known = variants?.[key]?.h
  if (known > 0) return known
  const s = String(key)
  if (isAudioKey(s) || isAutoKey(s)) return 0
  const m = s.match(/(\d+)p/i) || s.match(/\d+x(\d+)/)
  if (m) return Number(m[1])
  if (!isSourceKey(s)) return 0
  const best = Math.max(0, ...keys.filter((k) => !isSourceKey(k)).map((k) => heightOf(k, variants)))
  return best ? (HEIGHTS.find((h) => h > best) ?? best) : 1080
}

/** Cadence (i/s) : celle du Worker, sinon celle du nom (« 720p60 »),
 *  30 pour un nom sans cadence ; 0 si rien ne la dit (Source). */
function fpsOf(key, variants) {
  const known = variants?.[key]?.fps
  if (known > 0) return known
  const m = String(key).match(/\d+p(\d+)?/i)
  return m ? Number(m[1] || 30) : 0
}

/** Auto d'abord, puis de la plus haute à la plus basse (la plus fluide
 *  d'abord à hauteur égale, Source en tête d'une égalité), l'audio seul en
 *  dernier. Sans `variants`, Source reste en tête des vidéos. */
export function sortQualities(keys, variants) {
  const score = (k) => {
    if (isAutoKey(k)) return 1e9
    if (isAudioKey(k)) return -1
    return heightOf(k, variants, keys) * 1000 + fpsOf(k, variants) * 2 + (isSourceKey(k) ? 1 : 0)
  }
  return [...keys].sort((a, b) => score(b) - score(a))
}

/** Valeurs du réglage « Qualité préférée » (prefs.qualityPref), les mêmes
 *  que dans la sauvegarde de l'app iOS. Une autre hauteur (« 1440 », prise
 *  dans le lecteur) reste valable. */
export const QUALITY_PREFS = ['auto', 'source', '1080', '720', '480', '360', '160', 'audio']
export const validQualityPref = (v) => typeof v === 'string' && (QUALITY_PREFS.includes(v) || /^[1-9]\d{1,3}$/.test(v))

/** Qualité à lancer selon la préférence. Une valeur inconnue vaut « auto ».
 *  auto : « Auto » s'il existe, sinon comme source. source : Source, sinon
 *  la vidéo la plus haute. audio : l'audio seul, sinon la vidéo la plus
 *  basse. Une hauteur : la même (la plus fluide), sinon la plus proche en
 *  dessous, sinon la plus basse au-dessus. */
export function pickQuality(keys, pref, variants) {
  if (!keys.length) return null
  const p = validQualityPref(pref) ? pref : 'auto'
  const video = sortQualities(keys, variants).filter((k) => !isAutoKey(k) && !isAudioKey(k))
  const auto = keys.find(isAutoKey)
  const fallback = auto ?? keys[0]
  if (p === 'auto' && auto) return auto
  if (p === 'auto' || p === 'source') return keys.find(isSourceKey) ?? video[0] ?? fallback
  if (p === 'audio') return keys.find(isAudioKey) ?? video[video.length - 1] ?? fallback
  const want = Number(p)
  const h = (k) => heightOf(k, variants, keys)
  return video.find((k) => h(k) === want) ?? video.find((k) => h(k) < want) ?? video[video.length - 1] ?? fallback
}

/** Préférence que retient un choix fait dans le lecteur : « 720p60 » → '720'. */
export function prefFromKey(key, variants, keys) {
  if (isAutoKey(key)) return 'auto'
  if (isSourceKey(key)) return 'source'
  if (isAudioKey(key)) return 'audio'
  const h = heightOf(key, variants, keys)
  return h > 0 ? String(h) : 'auto'
}

/** Nom brut d'une qualité. Il sert aussi aux noms des fichiers téléchargés
 *  (download.js) : jamais traduit — le nettoyage du nom efface le cyrillique. */
export function qualityLabel(k) {
  const s = String(k)
  if (s.toLowerCase() === 'chunked') return 'Source'
  if (s.toLowerCase() === 'audio_only') return 'Audio'
  return s.replace(/^(\d+p)30$/, '$1')
}

/** Libellé affiché (menu, bouton, feuilles) : « Audio seul » traduit. */
export function qualityText(k) {
  if (isAudioKey(k)) return t('q_audio')
  if (isAutoKey(k)) return t('auto')
  return qualityLabel(k)
}

// ── Vitesse ──────────────────────────────────────────────────────────────
/** Vitesse retenue pour les VODs (prefs.vodSpeed, même nom que dans la
 *  sauvegarde iOS) ; 1 si elle n'est pas dans la liste (sauvegarde importée,
 *  qui ne contrôle que le type). */
export const validSpeed = (v) => (SPEEDS.includes(Number(v)) ? Number(v) : 1)

/** Vitesse écrite dans la langue du site : « 1,5× » en français, « 1.5× » en anglais. */
const speedText = (s) => `${s.toLocaleString(lang())}×`

export class Player {
  /**
   * @param {HTMLElement} root
   * @param {object} o
   * @param {HTMLElement} o.fullscreenTarget  élément mis en plein écran (vidéo + chat)
   * @param {(t: number, duration: number) => void} o.onTime
   * @param {() => void} o.onToggleChat
   * @param {() => boolean} o.isChatOpen
   * @param {object} o.prefs
   * @param {() => void} o.savePrefs
   * Qualités supérieures (hq.js, par main.js) :
   * @param {(url: string) => Promise<string>} [o.hqText]  playlist d'une adresse tuhq://
   * @param {() => boolean} [o.onHalted]  plus aucun segment nouveau : true si une autre source reprend
   * @param {(left: number) => void} [o.onAdState]  bandeau de pause pub ouvert (secondes restantes) ou fermé (0)
   * @param {() => boolean} [o.onFatal]  erreur fatale du flux du compte : true si la source habituelle reprend
   * @param {(bad: string, next: string) => void} [o.onUnplayable]  qualité écartée pour son codec, et celle qui la remplace
   * @param {(m: object) => void} [o.onSlowRelay]  VOD : relais principal trop lent (mesure de slowrelay.js) ; moveRelay fait passer la suite ailleurs
   */
  constructor(root, o) {
    this.root = root
    this.o = o
    this.hls = null
    this.links = {}
    this.kind = 'vod'
    this.quality = null
    // Hauteur, cadence et débit de chaque qualité (Worker), si connus.
    this.variants = {}
    // La vitesse choisie est retenue d'une VOD à l'autre (pas pour un clip).
    this.keepSpeed = false
    this.speedNotice = false
    // Source qui sert le direct en cours (« as », « al », « eu », « twitch »).
    this.liveSource = null
    // Pauses pub annoncées par la playlist du direct (id → { start, end },
    // en ms), celle qu'on affiche, celles déjà comptées, et le son coupé
    // par nous (rétabli à la fin).
    this.adBreaks = new Map()
    this.adBreak = null
    this.adSeen = []
    this.adMuted = false
    this.adKeepSound = false
    this.adTimer = null
    // Format du son du direct : par rupture du flux (cc → format), celui qui
    // joue, dernière remise à neuf (voir AUDIO_RESET_MS).
    this.audioFormats = new Map()
    this.audioPlaying = null
    this.audioResetAt = 0
    // Passages « -unmuted.mp4 » de la VOD : le son y est (soundSpansOf).
    this.soundSpans = []
    // Santé de la lecture de la vidéo en cours (PlaybackHealth).
    this.health = null
    this.hideTimer = null
    this.lastTap = 0
    this.tapTimer = null
    this.dragging = false
    this.build()
  }

  build() {
    this.root.classList.add('player')
    this.root.tabIndex = 0
    this.root.innerHTML = `
      <video playsinline webkit-playsinline autopictureinpicture preload="auto"></video>
      <div class="p-spinner" hidden><span></span></div>
      <div class="p-flash" aria-hidden="true"></div>
      <button class="p-unmute" type="button" hidden>${icon('mute', 16)}<span></span></button>
      <div class="p-mutednote" hidden>${icon('mute', 15)}<span class="p-mutednote-text"></span><button type="button" class="p-mutednote-skip">${icon('skipForward', 13)}<span></span></button></div>
      <div class="p-adbreak" hidden role="status"><b class="p-adbreak-title"></b><span class="p-adbreak-sub" aria-live="off"></span><span class="p-adbreak-hint"></span></div>
      <div class="p-ui">
        <div class="p-shade"></div>
        <div class="p-top" hidden>
          <img class="p-top-avatar" alt="" hidden>
          <div class="p-top-text"><div class="p-top-line"><b class="p-top-name"></b><span class="p-top-title"></span></div><span class="p-top-game"></span></div>
        </div>
        <button class="p-big" type="button" aria-label="play">${icon('play', 30)}</button>
        <div class="p-bottom">
          <div class="p-progress" hidden>
            <div class="p-track"><div class="p-buffer"></div><div class="p-played"></div></div>
            <div class="p-knob"></div>
            <div class="p-thumb" hidden aria-hidden="true"></div>
            <div class="p-tip" hidden></div>
          </div>
          <div class="p-bar">
            <button class="p-btn p-play" type="button">${icon('play', 22)}</button>
            <button class="p-btn p-back" type="button" data-i18n-title="back10">${icon('back10', 20)}<b>10</b></button>
            <button class="p-btn p-fwd" type="button" data-i18n-title="fwd10">${icon('fwd10', 20)}<b>10</b></button>
            <div class="p-volume">
              <button class="p-btn p-mute" type="button">${icon('volume', 21)}</button>
              <input class="p-vol" type="range" min="0" max="1" step="0.05" aria-label="volume">
              <span class="p-vol-val" aria-hidden="true"></span>
            </div>
            <span class="p-time vod-only"></span>
            <button class="p-live live-only" type="button"><span class="dot"></span><span class="p-live-text"></span></button>
            <button class="p-latency live-only" type="button" data-i18n-title="go_live"></button>
            <button class="p-live p-back-live vod-only behind" type="button" hidden><span class="dot"></span><span class="p-back-live-text"></span></button>
            <button class="p-btn p-chapters vod-only" type="button" hidden data-i18n-title="chapters">${icon('list', 18)}<span class="p-chap-label"></span>${icon('chevronUp', 14)}</button>
            <span class="p-spacer"></span>
            <button class="p-btn p-quality" type="button" data-i18n-title="quality">${icon('settings', 20)}<span class="p-q-label"></span><span class="p-q-speed"></span></button>
            <button class="p-btn p-chat" type="button" data-i18n-title="chat">${icon('chat', 20)}</button>
            <button class="p-btn p-pip" type="button" data-i18n-title="pip">${icon('pip', 20)}</button>
            <button class="p-btn p-theatre" type="button" data-i18n-title="theatre">${icon('theatre', 20)}</button>
            <button class="p-btn p-fs" type="button" data-i18n-title="fullscreen">${icon('maximize', 20)}</button>
          </div>
        </div>
      </div>
      <div class="p-menu" hidden role="menu"></div>`

    const q = (s) => $(s, this.root)
    this.video = q('video')
    this.el = {
      spinner: q('.p-spinner'), flash: q('.p-flash'), unmute: q('.p-unmute'),
      ui: q('.p-ui'), big: q('.p-big'), progress: q('.p-progress'), buffer: q('.p-buffer'),
      played: q('.p-played'), knob: q('.p-knob'), tip: q('.p-tip'), thumb: q('.p-thumb'),
      play: q('.p-play'), back: q('.p-back'), fwd: q('.p-fwd'), mute: q('.p-mute'), vol: q('.p-vol'), volVal: q('.p-vol-val'),
      time: q('.p-time'), live: q('.p-live'), liveText: q('.p-live-text'), latency: q('.p-latency'),
      backLive: q('.p-back-live'),
      quality: q('.p-quality'), qLabel: q('.p-q-label'), qSpeed: q('.p-q-speed'), chat: q('.p-chat'), pip: q('.p-pip'), fs: q('.p-fs'), theatre: q('.p-theatre'), chapBtn: q('.p-chapters'), chapLabel: q('.p-chap-label'),
      menu: q('.p-menu'), mutedNote: q('.p-mutednote'), mutedText: q('.p-mutednote-text'), mutedSkip: q('.p-mutednote-skip'),
      ad: q('.p-adbreak'), adTitle: q('.p-adbreak-title'), adSub: q('.p-adbreak-sub'), adHint: q('.p-adbreak-hint'),
      top: q('.p-top'), topAvatar: q('.p-top-avatar'), topName: q('.p-top-name'), topGame: q('.p-top-game'), topTitle: q('.p-top-title'),
    }
    // Avatar en échec : masqué, et pas réaffiché à la relecture suivante.
    this.el.topAvatar.addEventListener('error', () => {
      this.el.topAvatar.hidden = true
      this.el.topAvatar.dataset.failed = this.el.topAvatar.getAttribute('src') || ''
    })
    // Chaîne et titre en haut de l'image (plein écran, mode théâtre : voir
    // setHeading) : sa hauteur, lue ici, fait descendre les avis du haut
    // (« Activer le son », pause pub, son coupé) tant que les commandes sont
    // visibles. Masqué ailleurs, il mesure 0.
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(() => this.root.style.setProperty('--p-top-h', `${this.el.top.offsetHeight}px`)).observe(this.el.top)
    }

    const v = this.video
    const p = this.o.prefs
    v.volume = p.volume ?? 1
    v.muted = Boolean(p.muted)
    this.el.vol.value = String(v.muted ? 0 : v.volume)

    // ── Vidéo ────────────────────────────────────────────────────────────
    // Journal détaillé : ce que dit l'élément vidéo (attente, reprise, saut,
    // vitesse, taille de l'image, erreurs), rien réglage coupé.
    for (const name of ['waiting', 'playing', 'pause', 'seeking', 'seeked', 'stalled', 'ratechange', 'emptied', 'ended', 'resize', 'error']) {
      v.addEventListener(name, () => {
        if (!isDetailed()) return
        const at = Number.isFinite(v.currentTime) ? v.currentTime.toFixed(1) : '?'
        let ahead = 0
        try {
          for (let i = 0; i < v.buffered.length; i++) {
            if (v.buffered.start(i) <= v.currentTime + 0.2 && v.buffered.end(i) > v.currentTime) ahead = v.buffered.end(i) - v.currentTime
          }
        } catch { /* tampon illisible */ }
        const extra = name === 'resize' ? ` · ${v.videoWidth}×${v.videoHeight}` : name === 'ratechange' ? ` · ${v.playbackRate}×`
          : name === 'error' ? ` · code ${v.error?.code ?? '?'}` : ''
        trace('lecteur', `Vidéo : ${name}`, `${this.kind || '?'} · à ${at} s · tampon ${ahead.toFixed(1)} s${extra}`)
      })
    }
    v.addEventListener('play', () => this.syncPlay())
    v.addEventListener('pause', () => { this.stalledAt = 0; this.health?.stallEnd(); this.syncPlay(); this.showUI(); this.o.onPause?.() })
    v.addEventListener('waiting', () => {
      this.el.spinner.hidden = false
      this.passHole()
      // Direct qui cale : l'image s'arrête, pas le direct (voir chatDelay).
      if (this.kind === 'live' && !v.paused && !v.seeking && !this.stalledAt) {
        this.stalledAt = Date.now()
        this.stallPos = v.currentTime
        if (this.hls) { this.watchStall(); this.watchFormatStall() }
      }
      this.noteStall()
    })
    // Premier placement (départ demandé, ou saut fait pendant le chargement)
    // ou lecture partie : la position de la vidéo fait foi dès lors (resumeAt).
    v.addEventListener('seeking', () => { this.startPos = 0; this.passHole() })
    v.addEventListener('seeked', () => { this.seekedAt = Date.now() })
    v.addEventListener('playing', () => {
      this.startPos = 0
      this.el.spinner.hidden = true
      this.scheduleHide()
      // Fin d'un décrochage, ou première image de la source (santé).
      this.playedSinceAttach = true
      this.holdPaused = false
      this.health?.stallEnd()
    })
    v.addEventListener('canplay', () => { this.el.spinner.hidden = true })
    v.addEventListener('timeupdate', () => this.onTime())
    v.addEventListener('progress', () => this.drawBuffer())
    v.addEventListener('durationchange', () => this.onTime())
    v.addEventListener('volumechange', () => this.syncVolume())
    v.addEventListener('ratechange', () => this.onRateChange())
    v.addEventListener('error', () => this.onMediaError())
    // Vitesse retenue annoncée au démarrage d'une VOD : sinon une vitesse
    // choisie une fois s'appliquait aux VODs suivantes sans aucun signe.
    v.addEventListener('playing', () => {
      if (!this.speedNotice) return
      this.speedNotice = false
      if (this.kind === 'vod' && v.playbackRate !== 1) this.flash(speedText(v.playbackRate))
    })
    v.addEventListener('enterpictureinpicture', () => this.root.classList.add('in-pip'))
    v.addEventListener('leavepictureinpicture', () => this.root.classList.remove('in-pip'))
    v.addEventListener('webkitpresentationmodechanged', () => {
      this.root.classList.toggle('in-pip', v.webkitPresentationMode === 'picture-in-picture')
    })

    // ── Commandes ────────────────────────────────────────────────────────
    const on = (el, fn) => el.addEventListener('click', (e) => { e.stopPropagation(); fn(e); this.showUI() })
    on(this.el.big, () => this.togglePlay())
    on(this.el.play, () => this.togglePlay())
    on(this.el.back, () => this.seekBy(-10))
    on(this.el.fwd, () => this.seekBy(10))
    on(this.el.mute, () => this.toggleMute())
    on(this.el.live, () => this.goLive())
    on(this.el.backLive, () => this.backToLive?.())
    // La latence aussi : un clic ramène au bord du direct, sans recharger.
    on(this.el.latency, () => this.goLive())
    on(this.el.quality, () => this.toggleMenu())
    on(this.el.chapBtn, () => this.toggleChapters())
    this.video.addEventListener('timeupdate', () => this.updateChapterLabel())
    on(this.el.chat, () => this.o.onToggleChat())
    on(this.el.pip, () => this.togglePiP())
    on(this.el.fs, () => this.toggleFullscreen())
    on(this.el.theatre, () => this.o.onTheatre?.())
    on(this.el.unmute, () => { this.video.muted = false; this.el.unmute.hidden = true })
    on(this.el.mutedSkip, () => {
      // Avis « VOD sans son » : la croix le ferme pour cette VOD.
      if (this.el.mutedNote.dataset.mode === 'silent') {
        this.silentNoteClosed = true
        this.updateMutedNote(this.video.currentTime)
        return
      }
      const r = this.mutedAt(this.video.currentTime)
      if (r) this.video.currentTime = Math.min(r.end + 0.5, Number.isFinite(this.video.duration) ? this.video.duration - 1 : r.end + 0.5)
    })
    this.el.mutedNote.addEventListener('click', (e) => e.stopPropagation())
    this.el.vol.addEventListener('input', (e) => {
      e.stopPropagation()
      v.volume = Number(this.el.vol.value)
      v.muted = v.volume === 0
      this.showVolumeValue()
    })
    this.el.vol.addEventListener('click', (e) => e.stopPropagation())
    this.el.menu.addEventListener('click', (e) => this.onMenuClick(e))

    if (!document.pictureInPictureEnabled && !v.webkitSupportsPresentationMode) this.el.pip.hidden = true

    // ── Barre de progression ─────────────────────────────────────────────
    const prog = this.el.progress
    prog.addEventListener('pointerdown', (e) => {
      e.stopPropagation()
      this.dragging = true
      this.root.classList.add('scrubbing')
      prog.setPointerCapture(e.pointerId)
      this.scrubTo(e)
    })
    prog.addEventListener('pointermove', (e) => {
      this.hoverTip(e)
      if (this.dragging) this.scrubTo(e)
    })
    prog.addEventListener('pointerleave', () => { if (!this.dragging) this.hideTip() })
    const end = (e) => {
      if (!this.dragging) return
      this.dragging = false
      this.root.classList.remove('scrubbing')
      this.hideTip()
      const target = this.positionFrom(e)
      if (target === null) return
      if (this.kind === 'live') this.rewindLiveTo(this.liveElapsed() - target)
      else this.video.currentTime = target
    }
    prog.addEventListener('pointerup', end)
    prog.addEventListener('pointercancel', end)
    prog.addEventListener('click', (e) => e.stopPropagation())

    // ── Affichage des commandes, gestes ──────────────────────────────────
    this.root.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') this.showUI() })
    this.root.addEventListener('mouseleave', () => this.scheduleHide(600))
    this.root.addEventListener('click', (e) => this.onSurfaceClick(e))
    // Appui long sur l'image d'une VOD qui joue : 2× le temps de l'appui,
    // comme Espace tenu (onSurfaceDown). Relâché n'importe où : sur la page.
    this.root.addEventListener('pointerdown', (e) => this.onSurfaceDown(e))
    this.root.addEventListener('pointermove', (e) => this.onSurfaceMove(e))
    window.addEventListener('pointerup', (e) => this.onSurfaceUp(e), true)
    window.addEventListener('pointercancel', (e) => this.onSurfaceUp(e), true)
    // Menu du navigateur à l'appui long (Android) : pas pendant cet appui.
    this.root.addEventListener('contextmenu', (e) => { if (this.spaceHold?.pointer != null) e.preventDefault() })
    this.root.addEventListener('dblclick', (e) => {
      if (e.target.closest('.p-bottom, .p-menu, .p-big')) return
      if (matchMedia('(pointer: fine)').matches) this.toggleFullscreen()
    })
    // Raccourcis sur toute la page (plus seulement lecteur sélectionné), tant
    // que le lecteur est affiché en grand et qu'on n'écrit pas.
    document.addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return
      if (this.o.keysActive ? this.o.keysActive() : this.root.contains(document.activeElement)) this.onKey(e)
    })
    // Espace maintenu sur une VOD (onKey) : relâché, ou fenêtre quittée
    // pendant l'appui (le relâchement n'arriverait jamais).
    document.addEventListener('keyup', (e) => { if (e.key === ' ' && this.spaceHold?.pointer == null) this.endSpaceHold(true) })
    window.addEventListener('blur', () => this.endSpaceHold(false))
    // Onglet caché ou revenu : qualité minimale, puis celle d'avant (onVisibility).
    document.addEventListener('visibilitychange', () => this.onVisibility())

    document.addEventListener('fullscreenchange', () => this.syncFullscreen())
    document.addEventListener('webkitfullscreenchange', () => this.syncFullscreen())

    this.syncVolume()
    this.syncPlay()
  }

  // ── Chargement ─────────────────────────────────────────────────────────
  /**
   * @param {object} o
   * @param {Record<string,string>} o.links  qualité → URL
   * @param {Record<string,{h:number,fps:number,bw:number}>} [o.variants]  qualité → infos (Worker)
   * @param {'live'|'vod'} o.kind
   * @param {number} [o.startAt]
   * @param {boolean} [o.clip]  clip : 1× au départ, vitesse non retenue
   */
  load({ links, variants, kind, startAt = 0, clip = false }) {
    this.links = links
    this.unplayable = new Set()
    // Qualité baissée pour l'onglet caché : celle de la vidéo d'avant. Encore
    // caché (VOD suivante lancée seule) : de nouveau baissée dans 10 s.
    this.bgQuality = null
    clearTimeout(this.bgTimer)
    if (document.hidden && this.o.prefs.bgDataSaver) this.bgTimer = setTimeout(() => this.lowerForBackground(), BG_SAVER_MS)
    this.variants = variants && typeof variants === 'object' ? variants : {}
    this.kind = kind
    this.vodAdsLogged = false
    this.keepSpeed = kind === 'vod' && !clip
    this.liveSource = null
    this.qualityNote = null
    this.delayNoted = false
    this.root.dataset.kind = kind
    this.el.progress.hidden = kind !== 'vod'
    this.liveTimeline = null
    this.root.classList.remove('live-timeline')
    this.backToLive = null
    this.el.backLive.hidden = true
    this.setChapters([])
    this.setStoryboard(null)
    // Heure réelle : celle de la VOD d'avant oubliée (setBroadcastStart).
    this.broadcastStart = null
    this.soundSpans = []
    // Passages rétablis (unmuteLoader) : ceux de la vidéo d'avant oubliés
    // ici, plus dans setMuted — appelé après load(), quand la liste des
    // passages coupés arrive, il effaçait ceux déjà rétablis entre-temps
    // (barre orange et avis « son coupé » à tort).
    this.unmutedSpans = []
    this.unmutedToldAt = 0
    // VOD sans son chez Twitch : sondée pour chaque VOD (pas les clips).
    this.silentVod = false
    this.silentNoteClosed = false
    // Jeton de la vidéo : comparer `this.links` perdait le verdict dès que les
    // liens étaient recréés (autre Worker, qualité écartée) pour la même VOD.
    const loadToken = (this.loadToken = (this.loadToken ?? 0) + 1)
    clearTimeout(this.silenceTimer)
    if (kind === 'vod' && !clip) this.silenceTimer = setTimeout(() => this.probeSilence(this.links, loadToken), SILENCE_PROBE_MS)
    this.setMuted([])
    // Nouvelle vidéo : pauses pub de la précédente oubliées, son rétabli.
    this.endAdBreak()
    this.adBreaks.clear()
    this.adSeen = []
    // Relances après une erreur fatale (rebuild) : comptées par vidéo.
    this.rebuilds = []
    this.mediaFixAt = 0
    // Santé de la lecture : par vidéo, d'une source à l'autre.
    this.health = new PlaybackHealth(Date.now(), this.video)
    // Rempli tout de suite : sinon la pastille du direct restait vide tant
    // que la vidéo n'avait pas démarré.
    this.el.liveText.textContent = t('live_now')
    this.el.live.classList.remove('behind')
    this.el.latency.textContent = ''
    // Vitesse retenue pour une VOD, 1× en direct et pour un clip. Réglée
    // aussi en defaultPlaybackRate : chaque nouvelle source (qualité, autre
    // Worker) remet playbackRate à cette valeur — la vitesse retombait à 1×,
    // et une VOD accélérée débordait sur le direct suivant.
    const rate = this.keepSpeed ? validSpeed(this.o.prefs.vodSpeed) : 1
    this.video.defaultPlaybackRate = rate
    this.video.playbackRate = rate
    this.speedNotice = this.keepSpeed && rate !== 1
    // Qualité préférée (réglages), ou la plus proche qui existe.
    this.quality = pickQuality(Object.keys(links), this.o.prefs.qualityPref, this.variants)
    // Auto, et un original au-dessus de 1080p repris sur le CDN (worker.js,
    // cdnOriginal ; déjà écarté s'il n'est pas décodé : api.js) : la liste
    // adaptative d'usher ne le contient pas. On part dessus, et Auto reprend
    // s'il ne suit pas (autoOriginalStall).
    this.autoOriginal = kind === 'vod' && isAutoKey(this.quality) && Boolean(links.Source)
      && links.Source !== links.Auto && this.variants.Source?.h > 1080
    this.autoStalls = []
    if (this.autoOriginal) this.quality = 'Source'
    this.updateQualityLabel()
    // Autre direct ou autre vidéo : rien à reprendre de la précédente (carryLive).
    this.freshLoad = true
    this.attach(links[this.quality], startAt)
    this.applyCompressor()
    this.showUI()
  }

  /** Compresseur audio branché ou non, selon le réglage. */
  applyCompressor() {
    const on = canCompress && Boolean(this.o.prefs.audioCompressor)
    if (!this.audioGraph) {
      if (!on) return
      audioCtx ??= new AudioContext()
      if (audioCtx.state !== 'running') { wakeAudio().then(() => this.applyCompressor()); return }
      const comp = audioCtx.createDynamicsCompressor()
      comp.threshold.value = -50
      comp.knee.value = 40
      comp.ratio.value = 12
      comp.attack.value = 0
      comp.release.value = 0.25
      comp.connect(audioCtx.destination)
      this.audioGraph = { src: audioCtx.createMediaElementSource(this.video), comp, on: null }
    }
    const g = this.audioGraph
    if (g.on === on) return
    g.src.disconnect()
    g.src.connect(on ? g.comp : audioCtx.destination)
    g.on = on
  }

  setCompressor(on) {
    this.o.prefs.audioCompressor = on
    this.o.savePrefs()
    this.applyCompressor()
    // Clip déjà lancé depuis son CDN sans CORS : relancé (voir attach), sinon
    // le compresseur le rend muet.
    const v = this.video, src = v.currentSrc
    if (on && canCompress && /\.mp4(\?|$)/i.test(src) && !src.includes('/api/proxy?') && v.crossOrigin !== 'anonymous') this.attach(src)
  }

  async attach(url, startAt = 0, { keepPaused = false } = {}) {
    const v = this.video
    // Avant tout : un attach() précédent encore en attente n'ira pas plus loin.
    const token = (this.attachToken = (this.attachToken ?? 0) + 1)
    // Même VOD rechargée alors qu'elle était en pause (pausedForReattach) :
    // elle y reste, jusqu'à la prochaine lecture.
    this.holdPaused = keepPaused
    // Santé : images de l'ancienne source relevées avant qu'elle parte ; le
    // démarrage de la nouvelle n'est pas un décrochage.
    this.health?.newSource(v)
    this.playedSinceAttach = false
    // Même direct rechargé (qualité, source, pause pub, Worker, relance) :
    // l'heure de la dernière image montrée, avant que l'ancienne instance
    // parte (carryLive). Pas pour un nouveau direct (load), ni en pause.
    this.shownUntil = this.kind === 'live' && !this.freshLoad && !v.paused ? this.hls?.playingDate?.getTime?.() || null : null
    this.freshLoad = false
    this.destroyHls()
    this.el.spinner.hidden = false
    // Bascule d'un relais à l'autre sans nouvelle instance (moveRelay) :
    // propre à l'instance détruite. La nouvelle part des nouveaux liens.
    this.relayMove = null
    if (!url) return
    // Erreurs réseau de suite (relances), segments introuvables sautés et
    // trous qu'ils laissent (skipMissingFrag).
    this.netFails = 0
    this.skippedFrags = 0
    this.holes = []
    this.pendingHole = null
    // Départ demandé (lien ?t=, reprise), gardé jusqu'à ce que la vidéo s'y
    // place : rien n'étant chargé, elle reste à 0 jusque-là (resumeAt).
    this.startPos = this.kind === 'vod' && startAt > 1 ? startAt : 0
    // Essais de son d'origine sur les passages coupés : remis à zéro à chaque
    // source (une VOD récente peut suivre une ancienne).
    this.unmute = this.kind === 'vod' ? {} : null
    // Durée des segments annoncés d'avance dans la dernière playlist lue.
    this.prefetchAhead = 0
    // État du direct remis à zéro à chaque source (qualité, chaîne, Worker) :
    // la cible d'une chaîne débordait sur la suivante, et n'était pas
    // réappliquée au nouvel objet hls.
    this.behindTarget = undefined
    this.stalledAt = 0
    // Avancée de la playlist (noteLivePlaylist) : propre à chaque instance.
    this.livePlaylist = null
    this.floorCheckAt = 0
    this.floorSeekAt = 0
    this.holdingBehind = false
    this.aligned = false
    this.alignFrom = 0
    this.driftSince = 0
    this.lastRealign = 0

    const start = () => {
      if (token !== this.attachToken) return   // vidéo remplacée entre-temps
      if (startAt > 1 && this.kind === 'vod') {
        try { v.currentTime = startAt } catch {}
      }
      if (!keepPaused) this.tryPlay()
    }

    // Clip : un simple MP4, lu tel quel. Avec le compresseur, le son passe
    // par Web Audio, qui rend du silence pour un fichier d'une autre origine
    // sans CORS : lu en « anonymous ». Le CDN des clips de décembre 2026
    // (CloudFront) répond avec CORS, il est lu directement ; l'ancien
    // (twitchcdn.net) non : en cas d'échec, le clip passe par le relais
    // (/api/proxy, en-tête CORS).
    if (/\.mp4(\?|$)/i.test(url)) {
      const compress = canCompress && Boolean(this.o.prefs.audioCompressor)
      // Adresse du relais faite au moment de s'en servir : le jeton du proxy,
      // demandé en fond s'il manquait, a pu arriver entre-temps.
      const relay = () => proxyLink(playbackBase(), url, true)
      if (compress) v.crossOrigin = 'anonymous'
      else v.removeAttribute('crossorigin')
      let host = ''
      try { host = new URL(url).hostname } catch {}
      const direct = !compress || !/(^|\.)twitchcdn\.net$/i.test(host)
      v.src = direct ? url : relay()
      if (compress && direct) {
        // Refus CORS (ou CDN inconnu) : erreur 4 dès le chargement → relais.
        v.addEventListener('error', () => {
          if (token !== this.attachToken || v.src !== url) return
          v.src = relay()
          v.load()
        }, { once: true })
      }
      v.addEventListener('loadedmetadata', start, { once: true })
      v.load()
      return
    }
    // Directs et VODs : sans « crossorigin » (le HLS natif de Safari lit des
    // adresses sans CORS), même après un clip passé par le relais.
    v.removeAttribute('crossorigin')

    // hls.js dès qu'il est utilisable — iPhone compris depuis iOS 17.1 —,
    // comme l'ancienne version du site : lui seul permet de corriger à la
    // volée les adresses que le Worker ne réécrit pas (voir fixProxiedUrl).
    // Le HLS natif ne sert qu'en dernier recours.
    const native = Boolean(v.canPlayType('application/vnd.apple.mpegurl'))
    const Hls = await loadHls()
    if (token !== this.attachToken) return

    // Flux du compte en qualités supérieures (hq.js) : ses playlists par
    // l'extension, ses segments jamais par nos relais.
    const hqSource = isHqUrl(url)
    if (Hls?.isSupported()) {
      // « Auto » : la liste maîtresse, hls.js choisit le débit (worker.js).
      const master = String(this.quality).toLowerCase() === 'auto'
      const hls = new Hls({
        // Rouvrir la requête avec l'adresse corrigée : c'est le point
        // d'accroche que hls.js offre pour réécrire une URL avant envoi.
        // Pas pour le flux du compte : ses adresses de segments sont
        // absolues, et ne partent pas au relais même si le CDN y est passé.
        // Après une bascule vers un autre relais (moveRelay), ses requêtes
        // y partent : segments et playlists encore notés avec l'ancien.
        ...(hqSource ? {} : {
          xhrSetup: (xhr, reqUrl) => {
            let fixed = liveRequestUrl(reqUrl, url)
            const mv = this.relayMove
            if (mv?.token === token) fixed = linkMoved(fixed, mv.from, mv.to)
            if (fixed !== reqUrl) xhr.open('GET', fixed, true)
            // Octets reçus : une VOD immobile qui reçoit encore n'est pas
            // figée, juste lente (watchVod).
            xhr.addEventListener('progress', () => { this.bytesAt = Date.now() })
          },
        }),
        // Tampons bornés, en direct surtout (voir bufferConfig).
        ...bufferConfig(this.kind),
        // Distance au bord du direct, en secondes. Twitch déclare des
        // segments de 6 s (EXT-X-TARGETDURATION) qui en durent 2 : compté en
        // segments (liveSyncDurationCount: 3), le lecteur se tenait à 18 s du
        // bord — environ 20 s de retard, contre 3 à 4 s une fois avancé à la
        // main. 4 s, c'est deux vrais segments d'avance : bas sans caler.
        // Quand Twitch annonce ses prochains segments (fast_bread) et que la
        // qualité est fixe, la cible passe à LIVE_BEHIND_COMPLETE derrière le
        // dernier segment complet (withPrefetch).
        liveSyncDuration: LIVE_BEHIND_PLAIN + this.extraBehind(),
        // Une VOD part du début (ou de la reprise) même si sa playlist n'a
        // pas de fin déclarée : sinon hls.js la prend pour un direct et part
        // du bord (VOD reconstruite encore en cours d'écriture, par exemple).
        startPosition: this.kind === 'vod' ? (startAt > 1 ? startAt : 0) : -1,
        // VOD : passages coupés rétablis quand le CDN a encore l'original.
        // Direct : format réel du son de chaque segment (tsAudioFormatOf).
        ...(this.kind === 'vod' ? { fLoader: unmuteLoader(Hls, this) }
          : this.kind === 'live' ? { fLoader: audioProbeLoader(Hls, this) } : {}),
        // Direct en qualité fixe : segments annoncés d'avance par Twitch
        // (voir plus haut). Pas de maxLiveSyncPlaybackRate : à 1 (valeur par
        // défaut), hls.js ne touche plus à la vitesse ; le retard se rattrape
        // par des sauts (holdLiveFloor, alignLive). Flux du compte : ses
        // playlists, « Auto » compris, par l'extension (hqPlaylistLoader).
        // VOD : pubs cousues retirées (vodAdsPlaylistLoader).
        ...(hqSource ? { pLoader: hqPlaylistLoader(Hls, this, this.kind === 'live' && !master) }
          : this.kind === 'live' && !master ? { pLoader: prefetchPlaylistLoader(Hls, this) }
          : this.kind === 'vod' ? { pLoader: vodAdsPlaylistLoader(Hls, this) } : {}),
      })
      this.hls = hls
      this.directFails = 0
      // Nouvelle instance, nouveau tampon : le format du son repart de zéro.
      this.audioFormats = new Map()
      this.audioPlaying = null
      this.realAudio = new Map()
      this.audioInit = null
      this.badAudio = new Set()
      // iPhone (il n'a que ManagedMediaSource) : arrêts de Safari tenus en bride.
      if (usesManagedMediaSource(hls.config)) guardManagedMediaSource(Hls, hls, v, (name) => this.health?.add(name))
      // Étapes notées (journal détaillé, et dernière étape d'une « Page
      // bloquée »), comme les apps.
      journalStep('lecteur', 'Chargement : nouvelle instance hls.js', `${this.kind} · ${hqSource ? 'flux du compte' : describeRequest(url)}${master ? ' · Auto' : ''}`)
      hls.loadSource(url)
      hls.attachMedia(v)
      if (this.kind === 'vod' && !hqSource) this.watchVod(token)
      if (this.kind === 'live') this.carryLive(token)
      if (isDetailed()) this.traceHls(Hls, hls, token)
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // « Auto » démarrait toujours en 480p30 ou en dessous (hls.js écarte
        // les niveaux à 60 i/s au premier choix) : départ au plus haut niveau
        // jusqu'à 720p. L'adaptation au débit reste active ensuite. hls.js ne
        // monte jamais vers une cadence plus basse : pas de départ en 720p60
        // quand la Source est en 1080p50 ou 1080p30, elle deviendrait
        // inaccessible (essai sur nico_la).
        if (master) {
          const lv = hls.levels || []
          const fps = (l) => l.frameRate || 0
          let best = -1
          lv.forEach((l, i) => {
            if (!(l.height > 0) || l.height > 720) return
            if (lv.some((o) => o.height > l.height && fps(o) > 0 && fps(o) < fps(l))) return
            if (best < 0 || l.height > lv[best].height || (l.height === lv[best].height && l.bitrate > lv[best].bitrate)) best = i
          })
          if (best >= 0) hls.startLevel = best
        }
        // VOD en pause rechargée (qualité, relais, Worker) : elle reste en
        // pause — la lecture repartait toute seule.
        if (!keepPaused) this.tryPlay()
      })
      // Débit du relais principal pendant une VOD (noteRelaySpeed), guetté
      // par instance.
      const slowWatch = new SlowRelayWatch()
      hls.on(Hls.Events.FRAG_LOADED, (_e, d) => {
        this.directFails = 0
        this.netFails = 0
        this.skippedFrags = 0
        if (token === this.attachToken && !hqSource) this.noteRelaySpeed(slowWatch, d?.frag, token)
      })
      // Chaque playlist lue (niveau joué, « Auto » compris) : pauses pub
      // annoncées et avancée d'un direct, passages « -unmuted.mp4 » d'une VOD.
      hls.on(Hls.Events.LEVEL_UPDATED, (_e, d) => {
        if (token !== this.attachToken) return
        if (this.kind !== 'live') { this.readSoundSpans(d.details); return }
        this.readAdBreaks(d.details)
        // Nouveaux segments après une coupure de la chaîne : le guet reprend,
        // l'image a STALL_REBUILD_MS pour repartir avec eux (voir
        // LIVE_HALT_MS).
        if (noteLivePlaylist(this, d) && this.streamWait) {
          console.info('[TwitchUnblock] Direct : la chaîne envoie de nouveau des segments.')
          this.streamWait = false
          if (this.stalledAt) this.watchStall()
        }
      })
      // En « Auto » (playlist maître), hls.js choisit le débit : on affiche
      // lequel, sinon on ne sait jamais ce qu'on regarde vraiment.
      hls.on(Hls.Events.LEVEL_SWITCHED, (_e, d) => {
        const h = hls.levels?.[d.level]?.height
        this.autoLevel = h ? `${h}p` : ''
        this.updateQualityLabel()
      })
      // Format du son d'un direct : noté à chaque init segment, comparé quand
      // l'image change de segment (voir AUDIO_RESET_MS).
      hls.on(Hls.Events.FRAG_PARSING_INIT_SEGMENT, (_e, d) => {
        if (token === this.attachToken && this.kind === 'live') this.noteAudioFormat(hls, d)
      })
      hls.on(Hls.Events.FRAG_PARSED, (_e, d) => {
        if (token === this.attachToken && this.kind === 'live') this.compareAudio(d?.frag)
      })
      hls.on(Hls.Events.FRAG_CHANGED, (_e, d) => {
        if (token !== this.attachToken || this.kind !== 'live') return
        if (this.badAudio.has(segKey(d?.frag))) this.fixAudio(hls, d.frag, token)
        else this.checkAudioFormat(hls, d?.frag)
      })
      hls.on(Hls.Events.ERROR, (_e, data) => {
        // Segments jamais arrivés (code 0 : bloqués avant d'atteindre
        // Twitch), trois de suite et appareil en ligne : les prochaines
        // tentatives passent par le relais du Worker. Pas ceux du flux du
        // compte, qui ne passent jamais par nos relais.
        if (!hqSource && noteDirectSegmentError(Hls, data, this) && data.fatal) { hls.startLoad(); return }
        if (token !== this.attachToken) return
        // Réglée par hls.js lui-même : comptée (santé de la lecture), rien
        // d'autre. Un tampon refusé pour son codec est retenu pour la suite.
        if (!data.fatal) {
          if (data.details === CODEC_ADD_ERROR) this.codecRefused = token
          this.health?.hlsIssue(data.details)
          return
        }
        logError('lecteur', `hls.js ${data.type} · ${data.details}${data.response?.code ? ` · HTTP ${data.response.code}` : ''}`)
        // Flux du compte : la source habituelle reprend aussitôt (main.js,
        // hq.js), hors de l'événement de hls.js, sans relances sur ce flux.
        if (hqSource && this.o.onFatal) {
          hls.stopLoad()
          setTimeout(() => { if (token === this.attachToken && !this.o.onFatal()) this.rebuild(token) }, 0)
          return
        }
        // Codec illisible dans ce navigateur : ni la réparation ni une relance
        // n'y changent rien (quatre essais, puis l'arrêt). Qualité suivante.
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && (data.details === CODEC_FATAL_ERROR || this.codecRefused === token)) {
          hls.stopLoad()
          setTimeout(() => { if (token === this.attachToken && !this.dropUnplayable()) this.rebuild(token) }, 0)
          return
        }
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          // Worker hors service en pleine lecture (quota du jour atteint), ou
          // relais du VPS en panne (failedProxy) : plutôt que de relancer
          // sans fin le même, main.js passe à un autre. Après moveRelay, une
          // adresse notée avec l'ancien relais a été demandée au nouveau :
          // c'est lui qui ne répond pas.
          let down = navigator.onLine !== false ? failedProxy(data) : null
          const mv = this.relayMove
          if (down && mv?.token === token && down === mv.from) down = mv.to
          if (down && this.o.onWorkerDown?.(down)) return
          if (this.skipMissingFrag(hls, data)) return
          return this.retryLoad(hls, token)
        }
        // Réparée sur place une fois ; revenue aussitôt, ou d'un autre type :
        // nouvelle instance (voir MEDIA_FIX_MS).
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && mediaFixAllowed(this)) {
          this.health?.add('recover')
          // Tampon neuf : il prend le format du son qui arrive.
          this.audioPlaying = null
          recoverMedia(hls, v, this.kind === 'vod' ? this.resumeAt() : -1)
        } else this.rebuild(token)
      })
    } else if (hqSource && this.o.onFatal) {
      // Flux du compte sans hls.js : rien pour le lire, la source habituelle reprend.
      setTimeout(() => { if (token === this.attachToken && !this.o.onFatal()) this.o.onError?.() }, 0)
    } else if (native && !hqSource) {
      // Safari (iPhone surtout) : HLS natif.
      v.src = url
      v.addEventListener('loadedmetadata', start, { once: true })
      v.load()
    } else {
      this.el.spinner.hidden = true
      this.o.onError?.()
    }
  }

  /** Lecture automatique : avec le son si le navigateur l'accepte, sinon en
   *  muet avec une pastille pour le remettre — comme sur Twitch. Ce muet-là
   *  n'est pas un choix : il n'est pas retenu (autoMuted, syncVolume) — les
   *  visites suivantes démarraient en muet, sans pastille. */
  async tryPlay() {
    try {
      await this.video.play()
    } catch (err) {
      if (err?.name !== 'NotAllowedError') return
      if (!this.video.muted) { this.autoMuted = true; this.video.muted = true }
      try {
        await this.video.play()
        $('span', this.el.unmute).textContent = t('unmute')
        this.el.unmute.hidden = false
      } catch { this.syncPlay() }
    }
  }

  /** Erreur réseau fatale (voir NET_RETRIES) : relance espacée, puis
   *  l'erreur. Appareil hors ligne : on attend le retour du réseau, sans
   *  compter d'essai. */
  retryLoad(hls, token) {
    this.clearRetry()
    const again = () => {
      this.clearRetry()
      if (token !== this.attachToken || this.hls !== hls) return
      // Playlist jamais lue (le relais ou le Worker ne répondait pas dès le
      // départ) : startLoad n'y fait rien — ni requête ni nouvelle erreur, la
      // roue tournait sans fin. On la redemande.
      if (!hls.levels?.length && hls.url) hls.loadSource(hls.url)
      else hls.startLoad()
    }
    if (navigator.onLine === false) {
      this.onlineWait = again
      window.addEventListener('online', again, { once: true })
      return
    }
    if (++this.netFails > NET_RETRIES) {
      console.info('[TwitchUnblock] Lecture : erreur réseau persistante, abandon.')
      this.stop()
      this.el.spinner.hidden = true
      this.o.onError?.()
      return
    }
    this.health?.add('retry')
    this.retryTimer = setTimeout(again, 1000 * 2 ** this.netFails)
  }

  clearRetry() {
    clearTimeout(this.retryTimer)
    this.retryTimer = null
    if (this.onlineWait) { window.removeEventListener('online', this.onlineWait); this.onlineWait = null }
  }

  /** Erreur fatale que hls.js ne répare pas, ou direct figé (watchStall) :
   *  l'instance est détruite et une nouvelle repart de la même adresse — à
   *  la même position pour une VOD, au bord pour un direct. Au-delà de
   *  MAX_REBUILDS en REBUILD_WINDOW_MS, l'erreur. */
  rebuild(token) {
    // Relance déjà prévue : elle ne compte qu'une fois. L'ancienne instance
    // signale parfois d'autres erreurs fatales d'ici là ; trois d'un coup
    // affichaient l'erreur, et la relance repartait derrière.
    if (token !== this.attachToken || this.rebuildTimer) return
    const now = Date.now()
    this.rebuilds = (this.rebuilds ?? []).filter((at) => now - at < REBUILD_WINDOW_MS)
    if (this.rebuilds.length >= MAX_REBUILDS) {
      this.stop()
      this.el.spinner.hidden = true
      this.o.onError?.()
      return
    }
    this.rebuilds.push(now)
    this.health?.add('rebuild')
    console.info('[TwitchUnblock] Lecture bloquée : nouvelle instance de hls.js.')
    this.el.spinner.hidden = false
    // Hors de l'événement d'erreur : hls.js n'est pas détruit pendant qu'il
    // le diffuse encore à ses propres contrôleurs.
    this.rebuildTimer = setTimeout(() => {
      this.rebuildTimer = null
      if (token === this.attachToken) this.attach(this.links[this.quality], this.kind === 'vod' ? this.resumeAt() : 0, { keepPaused: this.pausedForReattach() })
    }, 1000)
  }

  /** Direct calé (« waiting ») : toujours au même point STALL_REBUILD_MS
   *  plus tard, page affichée et appareil en ligne, il repart sur une
   *  nouvelle instance (rebuild) — sans erreur de hls.js, l'image restait
   *  figée jusqu'au rechargement. Sauf si la playlist n'avance plus : la
   *  chaîne ne publie plus rien, le lecteur attend ses prochains segments,
   *  sans minuteur (streamWait, voir LIVE_HALT_MS). */
  watchStall() {
    clearTimeout(this.stallTimer)
    this.streamWait = false
    const token = this.attachToken
    this.stallTimer = setTimeout(() => {
      const v = this.video
      if (token !== this.attachToken || !this.hls || !this.stalledAt || v.paused || v.currentTime !== this.stallPos) return
      if (document.hidden || navigator.onLine === false) { this.watchStall(); return }
      if (liveHalted(this)) {
        if (this.o.onHalted?.()) return
        console.info('[TwitchUnblock] Direct : plus aucun segment nouveau (coupure de la chaîne), attente.')
        this.streamWait = true
        return
      }
      this.rebuild(token)
    }, STALL_REBUILD_MS)
  }

  /** VOD figée (voir VOD_STALL_MS) : guet toutes les VOD_WATCH_MS, propre à
   *  chaque instance de hls.js (une relance en démarre un nouveau). */
  watchVod(token) {
    clearInterval(this.vodTimer)
    let pos = -1
    let since = Date.now()
    this.bytesAt = since
    this.vodTimer = setInterval(() => {
      const v = this.video
      if (token !== this.attachToken || !this.hls) { clearInterval(this.vodTimer); return }
      const now = Date.now()
      // À la fin (« ended » ne vient pas toujours, la vidéo s'arrête parfois
      // juste avant), il n'y a plus rien à attendre.
      const atEnd = v.ended || (Number.isFinite(v.duration) && v.duration - v.currentTime < 2)
      if (v.paused || atEnd || document.hidden || navigator.onLine === false || this.rebuildTimer) { pos = -1; since = now; return }
      if (v.currentTime !== pos) { pos = v.currentTime; since = now; return }
      if (now - since < VOD_STALL_MS || now - (this.bytesAt || 0) < VOD_STALL_MS) return
      since = now
      logError('lecteur', `VOD figée à ${formatClock(v.currentTime)}${v.seeking ? ' (saut en attente)' : ''} : plus rien reçu depuis ${VOD_STALL_MS / 1000} s, relance`)
      this.rebuild(token)
    }, VOD_WATCH_MS)
  }

  /** VOD : segment introuvable (404, 410 — purgé, VOD reconstruite). Plutôt
   *  que de le redemander, hls.js repart après lui quand la lecture y arrive
   *  (passHole) : ce qui est déjà chargé avant lui se lit. `false` si ce
   *  n'est pas le cas, ou après MAX_SKIPPED_FRAGS trous de suite. */
  skipMissingFrag(hls, data) {
    const f = data.frag
    const code = data.response?.code
    if (this.kind !== 'vod' || !f || !/^frag/i.test(data.details || '') || (code !== 404 && code !== 410)) return false
    if (!Number.isFinite(f.start) || !(f.duration > 0) || ++this.skippedFrags > MAX_SKIPPED_FRAGS) return false
    const hole = { start: f.start, end: f.start + f.duration + 0.05 }
    const d = this.video.duration
    if (Number.isFinite(d) && hole.end >= d - 0.5) {
      // Fin de la VOD introuvable (derniers segments purgés) : elle s'arrête
      // là. Le navigateur apprend que rien ne viendra après ce qui est
      // chargé (fin de flux, comme après le dernier segment d'une VOD
      // entière) : la lecture va jusqu'au trou, puis la vidéo se termine et
      // « Tout lire » passe à la suivante. Avant : trois relances, puis
      // « VOD indisponible » avant même d'arriver au trou, et jamais de fin.
      const eos = window.Hls?.Events?.BUFFER_EOS
      if (!eos) return false
      // Début de la partie manquante : les trous déjà sautés qui mènent à
      // ce dernier segment en font partie.
      let gap = f.start
      for (let moved = true; moved;) {
        moved = false
        for (const x of this.holes) if (x.start < gap && Math.abs(x.end - gap) < 0.5) { gap = x.start; moved = true }
      }
      // Seulement si la lecture y arrive par ce qui est chargé : la fin de
      // flux fixe la durée à la fin de ce qui est chargé. Arrivé dans la
      // partie manquante par un saut (barre, +10 s, lien ?t=), la VOD se
      // terminait à 1:36 au lieu de 4:10:42 (longueur sauvegardée fausse),
      // ou, rien n'étant chargé, la roue tournait sans fin. Là : l'ancien
      // chemin, relances puis « VOD indisponible ».
      if (!this.loadedUpTo(gap)) return false
      console.info(`[TwitchUnblock] VOD : fin introuvable à partir de ${formatClock(gap)}, la vidéo s'arrête là.`)
      this.pendingHole = { start: gap, end: hole.end, final: true }
      this.health?.add('missing')
      hls.trigger(eos, {})
      return true
    }
    console.info(`[TwitchUnblock] VOD : segment introuvable à ${formatClock(f.start)}, sauté.`)
    this.health?.add('missing')
    if (!this.holes.some((x) => x.start === hole.start)) this.holes.push(hole)
    this.pendingHole = hole
    this.passHole()
    return true
  }

  /** Ce qui est chargé mène-t-il sans coupure (moins d'une demi-seconde) de
   *  la position de lecture jusqu'à `to` ? Une position déjà au-delà compte
   *  si la lecture y est arrivée par là (passée d'un trou au suivant). */
  loadedUpTo(to) {
    const b = this.video.buffered
    const t = this.resumeAt()
    let end = null
    for (let i = 0; i < b.length; i++) {
      if (b.start(i) - 0.5 <= t || (end !== null && b.start(i) - end < 0.5)) end = b.end(i)
      else break
    }
    return end !== null && Math.abs(end - to) < 0.5
  }

  /** Après un segment introuvable (hls.js arrêté) : dès que la lecture
   *  arrive au trou — ou va ailleurs que dans ce qui est chargé —, elle
   *  passe au-delà des trous connus et le chargement reprend de là (hls.js
   *  repart toujours de la position de la vidéo). */
  passHole() {
    const h = this.pendingHole
    if (!h || !this.hls) return
    const v = this.video
    const t0 = v.currentTime
    const b = v.buffered
    let buffered = false
    for (let i = 0; i < b.length; i++) if (b.start(i) - 0.1 <= t0 && t0 < b.end(i) - 0.1) buffered = true
    if (t0 < h.start - 0.5 && buffered) return
    // Fin introuvable atteinte : la vidéo se termine d'elle-même (fin de
    // flux). Seul un retour hors de ce qui est chargé relance le chargement.
    if (h.final && t0 >= h.start - 0.5) return
    this.pendingHole = null
    let to = t0
    for (let moved = true; moved;) {
      moved = false
      for (const x of this.holes) if (to >= x.start - 0.5 && to < x.end) { to = x.end; moved = true }
    }
    if (to !== t0) v.currentTime = to
    this.hls.startLoad(to)
  }

  /** Clip MP4 et HLS natif (Safari sans MSE) : un 403, un 404 ou un relais
   *  en panne laissaient la roue tourner sans fin — hls.js, lui, a ses
   *  propres erreurs (Hls.Events.ERROR). En HLS natif, un échec réseau peut
   *  venir du relais ou du Worker qui sert la vidéo : on passe à un autre,
   *  comme avec hls.js. */
  onMediaError() {
    const v = this.video
    if (this.hls || !v.currentSrc || v.currentSrc.startsWith('blob:')) return
    logError('lecteur', `vidéo : erreur ${v.error?.code ?? '?'} ${v.error?.message || ''}`)
    this.el.spinner.hidden = true
    const down = v.error?.code === 2 /* MEDIA_ERR_NETWORK */ && navigator.onLine !== false
      ? proxyBaseOf(v.currentSrc) ?? vpsRelayOf(v.currentSrc) : null
    if (down && this.o.onWorkerDown?.(down)) return
    this.o.onError?.()
  }

  /** Plus rien à charger (direct terminé) : hls.js arrête ses requêtes — il
   *  relisait sans fin la playlist d'un direct fini. L'image reste, en
   *  pause. */
  stop() {
    this.clearRetry()
    // Relance prévue (rebuild) et guet d'un calage annulés : le lecteur ne
    // repart pas derrière l'écran d'erreur ou de fin du direct.
    this.clearRebuild()
    this.hls?.stopLoad()
    this.video.pause()
  }

  clearRebuild() {
    clearTimeout(this.stallTimer)
    clearInterval(this.vodTimer)
    clearTimeout(this.formatStallTimer)
    clearTimeout(this.rebuildTimer)
    this.rebuildTimer = null
    // Attente d'une coupure de la chaîne abandonnée aussi : les prochains
    // segments ne relancent plus le guet.
    this.streamWait = false
  }

  destroyHls() {
    this.clearRetry()
    this.clearRebuild()
    if (this.hls) { this.hls.destroy(); this.hls = null }
    // Niveau d'Auto inconnu jusqu'au prochain LEVEL_SWITCHED : le bouton
    // ne garde pas celui de la source précédente.
    if (this.autoLevel) { this.autoLevel = ''; this.updateQualityLabel() }
  }

  destroy() {
    // Un attach() encore en attente (chargement de hls.js) ne démarre plus :
    // la vidéo pouvait partir après la fermeture, son en arrière-plan.
    this.attachToken = (this.attachToken ?? 0) + 1
    // Sonde de silence annulée (requêtes et ligne de journal après fermeture).
    this.loadToken = (this.loadToken ?? 0) + 1
    clearTimeout(this.silenceTimer)
    clearTimeout(this.volValTimer)
    this.destroyHls()
    this.health = null
    this.endAdBreak()
    this.adBreaks.clear()
    this.video.pause()
    this.video.removeAttribute('src')
    this.video.load()
    this.closeMenu()
    if (document.pictureInPictureElement === this.video) document.exitPictureInPicture().catch(() => {})
  }

  /** Mêmes vidéos, servies par un autre Worker (quota du premier atteint) :
   *  on garde la qualité, la position et les chapitres — `load` repartait
   *  de zéro. `quality` : celle à reprendre si elle y est (retour d'une
   *  pause pub passée sur le flux autoplay, adbackup.js : sans elle, le
   *  direct restait en 360p, qualité que la source habituelle a aussi). */
  swapLinks(links, variants = this.variants, { quality = null } = {}) {
    // Sans les qualités déjà écartées pour leur codec (dropUnplayable).
    this.links = Object.fromEntries(Object.entries(links).filter(([k]) => !this.unplayable?.has(k)))
    links = this.links
    this.variants = variants && typeof variants === 'object' ? variants : {}
    if (quality && links[quality]) this.quality = quality
    else if (!links[this.quality]) this.quality = pickQuality(Object.keys(links), this.o.prefs.qualityPref, this.variants)
    this.health?.add('swap')
    this.updateQualityLabel()
    this.attach(links[this.quality], this.kind === 'vod' ? this.resumeAt() : 0, { keepPaused: this.pausedForReattach() })
  }

  /** Journal détaillé : ce que dit hls.js de cette instance (branché à sa
   *  création, réglage actif) — qualités de la liste, playlists lues (durée
   *  de chargement, segments), niveau joué, segments lents (plus longs à
   *  charger que leur durée, une ligne par 10 s au plus), erreurs qu'il règle
   *  lui-même. Serveur seul pour les adresses (describeRequest). */
  traceHls(Hls, hls, token) {
    const mine = () => token === this.attachToken
    const level = (i) => {
      const l = hls.levels?.[i]
      return l ? `${l.height || '?'}p${l.frameRate ? Math.round(l.frameRate) : ''} · ${(l.bitrate / 1e6).toFixed(1)} Mb/s` : '?'
    }
    hls.on(Hls.Events.MANIFEST_PARSED, (_e, d) => {
      if (mine()) trace('lecteur', 'Liste maîtresse lue', `${d?.levels?.length ?? 0} qualité(s) · ${(d?.levels || []).map((l) => `${l.height || '?'}p`).join(', ')}`)
    })
    hls.on(Hls.Events.LEVEL_LOADED, (_e, d) => {
      if (!mine()) return
      const st = d?.stats
      const ms = st?.loading ? Math.round((st.loading.end || 0) - (st.loading.start || 0)) : null
      trace('lecteur', 'Playlist lue', `${level(d?.level)} · ${d?.details?.fragments?.length ?? '?'} segments${d?.details?.live ? ' · direct' : ''}${ms != null ? ` · ${ms} ms` : ''}`)
    })
    hls.on(Hls.Events.LEVEL_SWITCHING, (_e, d) => {
      if (mine()) trace('lecteur', 'Changement de qualité (hls.js)', level(d?.level))
    })
    let slowAt = 0
    hls.on(Hls.Events.FRAG_LOADED, (_e, d) => {
      if (!mine()) return
      const st = d?.frag?.stats
      const ms = st?.loading ? (st.loading.end || 0) - (st.loading.start || 0) : 0
      const dur = (d?.frag?.duration || 0) * 1000
      if (!dur || ms <= dur || Date.now() - slowAt < 10_000) return
      slowAt = Date.now()
      trace('lecteur', 'Segment lent', `${Math.round(ms)} ms pour ${(dur / 1000).toFixed(1)} s · ${describeRequest(d?.frag?.url || '')}`)
    })
    hls.on(Hls.Events.ERROR, (_e, data) => {
      if (mine() && !data?.fatal) trace('lecteur', 'Erreur réglée par hls.js', `${data?.type} · ${data?.details}${data?.response?.code ? ` · HTTP ${data.response.code}` : ''}`)
    })
  }

  /** Segment chargé (FRAG_LOADED) : pendant une VOD servie par le relais
   *  principal, son temps de chargement face à sa durée (slowrelay.js). Deux
   *  de suite plus lents que leur durée : onSlowRelay (main.js), qui le note
   *  au journal — la VOD reste sur le relais depuis le 19/11. Plus rien
   *  après une bascule (moveRelay) : les segments partent alors ailleurs, et
   *  une lenteur de Sofia ou d'un Worker ne déclenche rien. */
  noteRelaySpeed(watch, frag, token) {
    if (!this.o.onSlowRelay) return
    const timing = fragTiming(frag)
    if (!timing) return
    const moved = this.relayMove?.token === token
    const m = watch.note({ ...timing, vod: this.kind === 'vod', relay: !moved && proxyBaseOf(frag.url) === RELAY_BASE })
    if (m) this.o.onSlowRelay(m)
  }

  /** Même vidéo par un autre relais (`from` → `to`), sans nouvelle instance
   *  de hls.js. Plus appelée depuis le 19/11 (la bascule « relais lent →
   *  Sofia » est retirée, api.js), gardée pour un futur relais dédié aux
   *  VODs : ce qui est
   *  chargé reste dans le tampon et la lecture continue, les requêtes
   *  suivantes de cette instance partent vers `to` (xhrSetup) — segments, et
   *  playlists des autres qualités d'« Auto ». Les relances, changements de
   *  qualité et téléchargements prennent les nouveaux liens. Au moment où
   *  le guet se prononce (FRAG_LOADED), le segment suivant n'est pas encore
   *  demandé : rien à interrompre. Sans hls.js (HLS natif), ou si la qualité
   *  jouée manque aux nouveaux liens : swapLinks, hors de l'événement de
   *  hls.js qui a pu mener ici (il ne se détruit pas pendant qu'il le
   *  diffuse, voir rebuild). */
  moveRelay(links, from, to) {
    const kept = Object.fromEntries(Object.entries(links ?? {}).filter(([k]) => !this.unplayable?.has(k)))
    if (!this.hls || !from || !to || !kept[this.quality]) {
      const token = this.attachToken
      setTimeout(() => { if (token === this.attachToken) this.swapLinks(links) }, 0)
      return
    }
    this.links = kept
    this.relayMove = { token: this.attachToken, from, to }
    this.health?.add('swap')
  }

  /** Qualité que ce navigateur ne décode pas (voir CODEC_FATAL_ERROR) :
   *  retirée du menu pour cette vidéo, avec celles qui servent la même
   *  playlist (« Auto » du secours des VODs = Source), et lecture reprise au
   *  même instant à la qualité préférée parmi les autres. La préférence
   *  n'est pas touchée : ce n'est pas un choix. false s'il n'en reste aucune. */
  dropUnplayable() {
    const bad = this.quality
    const url = this.links[bad]
    const keep = Object.fromEntries(Object.entries(this.links).filter(([k, u]) => k !== bad && u !== url))
    const next = pickQuality(Object.keys(keep), this.o.prefs.qualityPref, this.variants)
    if (!next) return false
    this.unplayable ??= new Set()
    for (const k of Object.keys(this.links)) if (!(k in keep)) this.unplayable.add(k)
    console.info(`[TwitchUnblock] ${qualityLabel(bad)} : codec que ce navigateur ne lit pas, ${qualityLabel(next)} à la place.`)
    this.links = keep
    this.quality = next
    this.health?.add('codec')
    this.updateQualityLabel()
    this.o.onUnplayable?.(qualityText(bad), qualityText(next))
    this.attach(keep[next], this.kind === 'vod' ? this.resumeAt() : 0, { keepPaused: this.pausedForReattach() })
    return true
  }

  /** Position à reprendre sur une autre source (relais, Worker, qualité) :
   *  celle de la vidéo, ou le départ demandé (lien ?t=, reprise) tant
   *  qu'elle ne s'y est pas encore placée — un relais qui lâchait au
   *  démarrage faisait repartir du début. */
  resumeAt() {
    return this.startPos || this.video.currentTime
  }

  /** Qualité choisie dans le menu : elle devient la qualité préférée
   *  (en hauteur : « 720p60 » → 720p, valable sur toutes les chaînes). */
  /** Ligne « Revenir en 1440p » du menu des qualités (hq.js, offerBack) :
   *  `{ owner, q, go }`, ou null. */
  setHqBack(offer) {
    this.hqBack = offer || null
  }

  setQuality(key) {
    if (!this.links[key] || key === this.quality) return
    this.autoOriginal = false
    const at = this.resumeAt()
    const keepPaused = this.pausedForReattach()
    this.quality = key
    this.o.prefs.qualityPref = prefFromKey(key, this.variants, Object.keys(this.links))
    this.o.savePrefs()
    this.updateQualityLabel()
    // Pause gardée par attach : l'écouteur « playing » qui remettait en pause
    // pouvait rester en attente et arrêter plus tard une autre vidéo.
    this.attach(this.links[key], this.kind === 'vod' ? at : 0, { keepPaused })
    // Choisie à la main : c'est elle qui reviendra, pas celle d'avant l'onglet caché.
    this.bgQuality = null
  }

  /** Onglet caché, réglage « Économiser les données en arrière-plan »
   *  (suggestion de chippooo, 28/11) : au bout de BG_SAVER_MS, la plus basse
   *  qualité vidéo, sans toucher à la qualité préférée. Revenu : celle
   *  d'avant, tout de suite. */
  onVisibility() {
    clearTimeout(this.bgTimer)
    if (document.hidden) {
      if (this.o.prefs.bgDataSaver) this.bgTimer = setTimeout(() => this.lowerForBackground(), BG_SAVER_MS)
      return
    }
    const back = this.bgQuality
    this.bgQuality = null
    if (back && this.links?.[back] && back !== this.quality) this.switchQualityQuietly(back)
  }

  /** Rien en pause, en son seul (moins que la plus basse vidéo), ni en
   *  image dans l'image, où la vidéo se voit encore. Réglage « Son seul »
   *  (bgAudioOnly) : la variante audio_only plutôt que la plus basse vidéo,
   *  dont le son est bien moins bon (carte de chippooo) ; la plus basse
   *  vidéo si la source n'a pas de son seul. */
  lowerForBackground() {
    if (!document.hidden || !this.links || !this.quality || this.video.paused) return
    if (isAudioKey(this.quality) || document.pictureInPictureElement === this.video
        || this.video.webkitPresentationMode === 'picture-in-picture') return
    const usable = Object.keys(this.links).filter((k) => !isAutoKey(k) && !this.unplayable?.has(k))
    const audio = this.o.prefs.bgAudioOnly ? usable.find(isAudioKey) : null
    const keys = sortQualities(usable.filter((k) => !isAudioKey(k)), this.variants)
    const target = audio ?? keys[keys.length - 1]
    if (!target || target === this.quality) return
    this.bgQuality = this.quality
    this.switchQualityQuietly(target)
  }

  /** Autre qualité sans en faire la préférée (setQuality la retient). */
  switchQualityQuietly(key) {
    const at = this.resumeAt()
    const keepPaused = this.pausedForReattach()
    this.quality = key
    this.updateQualityLabel()
    this.attach(this.links[key], this.kind === 'vod' ? at : 0, { keepPaused })
  }

  /** VOD mise en pause (déjà lue sur cette source, ou gardée en pause au
   *  rechargement précédent) : à garder telle quelle sur la prochaine source.
   *  Lu avant attach(), qui vide la vidéo (elle passe alors en pause). Pas
   *  avant la première image : une source remplacée au démarrage doit partir. */
  pausedForReattach() {
    return this.kind === 'vod' && this.video.paused && Boolean(this.playedSinceAttach || this.holdPaused)
  }

  /** Bouton ⚙ : la qualité (« Auto · 360p » : ce que joue Auto), et la
   *  vitesse d'une VOD quand elle n'est pas normale (« 720p · 1,5× »). La
   *  vitesse a sa propre case : sur téléphone, la qualité est masquée faute
   *  de place, mais la vitesse reste visible (styles.css). */
  updateQualityLabel() {
    const r = this.video.playbackRate
    this.el.qLabel.textContent = this.quality ? this.menuLabel(this.quality) : ''
    this.el.qSpeed.textContent = this.kind === 'vod' && r !== 1 ? speedText(r) : ''
  }

  // ── Vitesse (VODs et clips ; jamais en direct) ─────────────────────────
  setSpeed(s) {
    if (this.kind !== 'vod' || !SPEEDS.includes(s)) return
    const v = this.video
    v.defaultPlaybackRate = s
    v.playbackRate = s
    if (this.keepSpeed && this.o.prefs.vodSpeed !== s) { this.o.prefs.vodSpeed = s; this.o.savePrefs() }
    this.updateQualityLabel()
    this.flash(speedText(s))
  }

  /** Raccourcis < et > : vitesse précédente ou suivante. */
  stepSpeed(d) {
    const i = SPEEDS.indexOf(validSpeed(this.video.playbackRate))
    this.setSpeed(SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + d))])
  }

  /** Espace tenu sur une VOD qui joue (onKey) : 2× jusqu'au relâchement,
   *  comme sur YouTube (fb_mwwbx3nx). La vitesse d'avant n'est pas
   *  remplacée dans les réglages : onRateChange ignore l'appui. */
  startSpaceHold() {
    const h = this.spaceHold
    if (!h || this.kind !== 'vod') return
    // Appui au doigt sur une vidéo mise en pause entre-temps : rien.
    if (h.pointer != null && this.video.paused) { this.spaceHold = null; return }
    h.active = true
    h.rate = this.video.playbackRate
    this.video.playbackRate = 2
    this.root.classList.add('speed-hold')
    this.updateQualityLabel()
    this.flash(speedText(2))
    // Au doigt : l'image reste dégagée (« 2× » en haut, styles.css).
    if (h.pointer == null) this.showUI()
  }

  /** Appui long sur l'image (doigt, souris) d'une VOD qui joue : 2× tant
   *  qu'il dure, comme Espace tenu (fb_mx2aancv, comme l'app). Pas sur les
   *  commandes ni le menu ; un doigt qui bouge avant (défilement, glissé)
   *  l'annule. Le clic qui le suit ne met pas en pause (onSurfaceClick). */
  onSurfaceDown(e) {
    if (!e.isPrimary || e.button !== 0 || this.spaceHold || this.kind !== 'vod' || this.video.paused) return
    if (!this.el.menu.hidden) return
    if (e.target.closest('.p-bottom, .p-menu, .p-big, .p-unmute, .p-mutednote, .p-top, button, input, a')) return
    this.spaceHold = {
      timer: setTimeout(() => this.startSpaceHold(), POINTER_HOLD_MS),
      active: false, rate: 1, pointer: e.pointerId, x: e.clientX, y: e.clientY,
    }
  }

  onSurfaceMove(e) {
    const h = this.spaceHold
    if (!h || h.active || h.pointer !== e.pointerId) return
    if (Math.hypot(e.clientX - h.x, e.clientY - h.y) > 10) {
      clearTimeout(h.timer)
      this.spaceHold = null
    }
  }

  onSurfaceUp(e) {
    const h = this.spaceHold
    if (!h || h.pointer == null || h.pointer !== e.pointerId) return
    if (h.active) this.holdClickUntil = Date.now() + 400
    this.endSpaceHold(false)
  }

  /** Espace relâché (`up`), ou fenêtre quittée pendant l'appui : la vitesse
   *  d'avant revient. Appui court : lecture / pause, comme avant. */
  endSpaceHold(up) {
    const h = this.spaceHold
    if (!h) return
    this.spaceHold = null
    clearTimeout(h.timer)
    if (h.active) {
      this.video.playbackRate = h.rate
      this.root.classList.remove('speed-hold')
      this.updateQualityLabel()
      this.flash(speedText(h.rate))
    } else if (up) {
      this.togglePlay()
      this.showUI()
    }
  }

  /** Vitesse changée hors de notre menu — plein écran natif de l'iPhone, qui
   *  a le sien : gardée au changement de qualité et retenue comme si elle
   *  venait du menu. En direct, rien (la vitesse y reste à 1×). */
  onRateChange() {
    if (this.kind !== 'vod') return
    // 2× le temps qu'Espace est tenu (startSpaceHold) : rien n'est retenu.
    if (this.spaceHold?.active) { this.updateQualityLabel(); return }
    const v = this.video
    const r = v.playbackRate
    if (SPEEDS.includes(r)) {
      if (v.defaultPlaybackRate !== r) v.defaultPlaybackRate = r
      if (this.keepSpeed && this.o.prefs.vodSpeed !== r) { this.o.prefs.vodSpeed = r; this.o.savePrefs() }
    }
    this.updateQualityLabel()
  }

  /** Source qui sert le direct, affichée dans le menu ⚙. */
  setLiveSource(id) { this.liveSource = id || null }

  /** Chaîne et titre côte à côte en haut de l'image, le jeu dessous, avec
   *  les commandes : en plein écran et en mode théâtre, l'en-tête et les
   *  infos sous le lecteur ne se voient plus (styles.css). Repris à chaque
   *  relecture des infos du direct (titre changé en cours de route). */
  setHeading({ name = '', title = '', game = '', avatar = '' } = {}) {
    const { top, topAvatar, topName, topGame, topTitle } = this.el
    topName.textContent = name
    topGame.textContent = game
    topGame.hidden = !game
    topTitle.textContent = title
    topTitle.hidden = !title
    if (avatar && topAvatar.dataset.failed !== avatar) {
      if (topAvatar.getAttribute('src') !== avatar) topAvatar.src = avatar
      topAvatar.hidden = false
    } else topAvatar.hidden = true
    top.hidden = !name && !title
  }

  /** Résumé technique joint aux signalements (main.js, feedbackInfo) :
   *  moteur (celui que hls.js utilise vraiment), qualité, source du direct,
   *  vitesse, retard, et la santé de la lecture de cette vidéo (healthBrief). */
  debugInfo() {
    const v = this.video
    const engine = this.hls ? `hls.js ${window.Hls?.version ?? '?'} ${this.engineName()}` : this.engineName()
    const q = this.quality ? `${this.quality}${this.autoLevel ? `/${this.autoLevel}` : ''}` : null
    const lat = this.kind === 'live' ? this.liveDelay() : 0
    const chDelay = this.kind === 'live' ? this.channelDelay() : 0
    return [engine, q, this.kind === 'live' && this.liveSource ? `src ${this.liveSource}` : null,
      `rate ${v.playbackRate}`, lat > 0 ? `delay ${lat.toFixed(1)}s` : null, chDelay ? `channel delay ${chDelay}s` : null,
      this.kind === 'live' && this.audioInit ? `audio ${this.audioInit.rate / 1000}k/${this.audioInit.channels}` : null,
      this.audioGraph?.on ? 'compressor' : null,
      this.adBreak ? 'ad break' : null, this.healthBrief()].filter(Boolean).join(' · ')
  }

  // ── Santé de la lecture (voir PlaybackHealth) ─────────────────────────
  /** Moteur de lecture : ManagedMediaSource ou MediaSource sous hls.js,
   *  sinon le fichier MP4 d'un clip ou le HLS natif. */
  engineName() {
    if (this.hls) return usesManagedMediaSource(this.hls.config) ? 'MMS' : 'MSE'
    return /\.mp4(\?|$)/i.test(this.video.currentSrc || '') ? 'mp4' : 'native'
  }

  /** Qui relaie la vidéo : le relais du VPS ou un Worker (rien de plus). Le
   *  relais de Sofia n'en est pas : la marge du direct (extraBehind) ne
   *  change pas pour la source « bg ». Pour le journal, voir relayName. */
  proxyName() {
    const base = proxyBaseOf(this.links?.[this.quality] || '')
    if (!base) return null
    return base === RELAY_BASE ? 'relais' : base === API_URL ? 'Worker' : 'autre Worker'
  }

  /** proxyName, relais de Sofia compris (lignes du journal). */
  relayName() {
    return this.proxyName() ?? (vpsRelayOf(this.links?.[this.quality] || '') ? 'relais de Sofia' : null)
  }

  /** Tampon autour de la lecture : avance et retard (s) dans la plage où
   *  elle se trouve, et nombre de plages. */
  bufferState() {
    const v = this.video
    const b = v.buffered
    const t = v.currentTime
    let ahead = 0
    let behind = 0
    for (let i = 0; i < b.length; i++) {
      if (b.start(i) - 0.1 <= t && t <= b.end(i) + 0.1) {
        ahead = Math.max(0, b.end(i) - t)
        behind = Math.max(0, t - b.start(i))
      }
    }
    return { ahead, behind, ranges: b.length }
  }

  /** « waiting » pendant la lecture : un décrochage — sauf au démarrage
   *  d'une source, pendant un saut ou dans la seconde qui suit, et en fin de
   *  vidéo. Fini à « playing » ou à la pause. */
  noteStall() {
    const v = this.video
    if (!this.health || !this.playedSinceAttach || v.paused || v.seeking || v.ended) return
    if (Date.now() - (this.seekedAt || 0) < 1000) return
    this.health.stallStart()
    this.autoOriginalStall()
  }

  /** Original pris par Auto (load) qui cale : au deuxième décrochage en une
   *  minute, la liste adaptative d'usher (Auto) reprend pour cette vidéo,
   *  avec un avis. La préférence reste Auto. */
  autoOriginalStall(now = Date.now()) {
    if (!this.autoOriginal || !isSourceKey(this.quality) || !this.links?.Auto) return
    this.autoStalls = (this.autoStalls || []).filter((at) => now - at < 60_000).concat(now)
    if (this.autoStalls.length < 2) return
    this.autoOriginal = false
    this.autoStalls = []
    toast(t('q_auto_original_slow'), 'info', 6000)
    this.switchQualityQuietly('Auto')
  }

  /** Pendant la lecture (timeupdate) : une minute anormale écrit une ligne
   *  au journal des erreurs (PlaybackHealth.check). */
  watchHealth() {
    const d = this.health?.check(Date.now(), this.video)
    if (d) logError('lecteur', this.healthLine(d))
  }

  /** Signalement en cours : l'état depuis la dernière ligne, écrit au
   *  journal quoi qu'il en soit (main.js, openFeedback). */
  flushHealth() {
    if (!this.health || (!this.hls && !this.video.currentSrc)) return
    logError('lecteur', this.healthLine(this.health.check(Date.now(), this.video, { force: true }), true))
  }

  /** Ligne du journal : où (direct ou VOD, moteur, qualité, relais,
   *  position, durée couverte), puis les décrochages, les images perdues,
   *  le tampon, le débit mesuré face à celui de la qualité, les arrêts de
   *  ManagedMediaSource, les réparations et ce que hls.js a réglé seul. Le
   *  journal coupe à 300 caractères : les listes, de longueur variable,
   *  passent en dernier (placés après elles, les arrêts MMS — ce que la
   *  ligne doit dire sur iPhone — tombaient d'une minute chargée). */
  healthLine(d, forced = false) {
    const c = d.c
    const b = this.bufferState()
    const mbps = (bps) => (bps / 1e6).toFixed(1)
    const level = this.hls?.levels?.[this.hls.currentLevel]
    const rate = level?.realBitrate || level?.bitrate || this.variants?.[this.quality]?.bw || 0
    const bw = this.hls?.bandwidthEstimate
    const list = (labels) => Object.entries(labels).filter(([k]) => c[k] > 0).map(([k, label]) => counted(c[k], label)).join(', ')
    const fixes = list(HEALTH_FIXES)
    const issues = list(HLS_ISSUES)
    const where = [this.kind, this.engineName(), this.quality ? qualityLabel(this.quality) : null, this.relayName()].filter(Boolean).join(' ')
    const head = `santé${forced ? ' (signalement)' : ''} ${where} à ${formatClock(this.video.currentTime || 0)}, ${Math.max(1, Math.round(d.ms / 60_000))} min`
    const parts = [
      `${c.stalls || 0} décrochage${c.stalls > 1 ? 's' : ''}${c.stalls ? ` (${((c.stallMs || 0) / 1000).toFixed(1)} s)` : ''}`,
      d.total > 0 ? `${((100 * d.dropped) / d.total).toFixed(1)} % d'images perdues (${d.dropped}/${d.total})` : null,
      `tampon +${b.ahead.toFixed(0)}/-${b.behind.toFixed(0)} s${b.ranges > 1 ? ` (${b.ranges} plages)` : ''}`,
      bw > 0 ? `débit ${mbps(bw)}${rate > 0 ? ` pour ${mbps(rate)}` : ''} Mb/s` : null,
      c.mmsPause || c.mmsSeek
        ? `MMS : ${counted(c.mmsPause || 0, ['arrêt', 'arrêts'])}${c.mmsSeek ? `, ${counted(c.mmsSeek, ['reprise au saut', 'reprises au saut'])}` : ''}` : null,
      fixes ? `réparations : ${fixes}` : null,
      issues ? `hls.js : ${issues}` : null,
    ]
    return `${head} : ${parts.filter(Boolean).join(' · ')}`
  }

  /** Santé de la vidéo, cumulée, pour debugInfo : décrochages, images
   *  perdues, tampon, réparations, arrêts de ManagedMediaSource. */
  healthBrief() {
    const h = this.health
    if (!h) return null
    h.readFrames(this.video)
    const s = h.snapshot(Date.now())
    const c = s.c
    const b = this.bufferState()
    const fixes = Object.keys(HEALTH_FIXES).reduce((n, k) => n + (c[k] || 0), 0)
    return [`stalls ${c.stalls || 0}${c.stalls ? ` (${Math.round((c.stallMs || 0) / 1000)}s)` : ''}`,
      s.total > 0 ? `drops ${((100 * s.dropped) / s.total).toFixed(1)}%` : null,
      `buf +${Math.round(b.ahead)}/-${Math.round(b.behind)}s`, fixes ? `fixes ${fixes}` : null,
      c.mmsPause ? `mms ${c.mmsPause}` : null].filter(Boolean).join(' · ')
  }

  /** Libellé dans le menu et sur le bouton : « Auto · 720p » une fois le
   *  débit connu. */
  menuLabel(k) {
    const base = qualityText(k)
    if (k.toLowerCase() === 'auto' && k === this.quality && this.autoLevel) return `${base} · ${this.autoLevel}`
    // Original au-dessus de 1080p (VOD reprise sur le CDN, worker.js
    // cdnOriginal) : sa hauteur, sinon rien ne le distingue d'une Source en 1080p.
    const v = isSourceKey(k) && !/\d+p/i.test(k) ? this.variants?.[k] : null
    return v?.h > 1080 ? `${v.h}p${v.fps >= 50 ? Math.round(v.fps) : ''} (${base})` : base
  }

  // ── Lecture ────────────────────────────────────────────────────────────
  togglePlay() {
    if (this.video.paused) this.tryPlay()
    else this.video.pause()
  }

  seekBy(delta) {
    const v = this.video
    if (this.kind === 'live') {
      // Direct : dans la fenêtre que garde Twitch (~30 s), comme dans le
      // lecteur incrusté (PiP) — avancer rapproche du direct.
      if (!v.seekable.length) return
      const start = v.seekable.start(0)
      // Bord sans les segments annoncés d'avance : ils ne sont pas encore là.
      // Avancer s'arrête au plancher du retard (MIN_LIVE_DELAY).
      const end = v.seekable.end(v.seekable.length - 1) - (this.prefetchAhead || 0)
      // Plus loin que ce que garde le direct, VOD enregistrée : on y passe.
      if (delta < 0 && this.liveTimeline && v.currentTime + delta < start - 0.5) {
        this.rewindLiveTo(this.liveDelay() - delta)
        this.flash(`${delta} s`)
        return
      }
      const ceiling = end - Math.max(1.5, this.behindTarget ?? this.minBehind())
      const to = Math.max(start, Math.min(ceiling, v.currentTime + delta))
      v.currentTime = to
      // Recul voulu : plus aucun saut automatique vers le direct (il annulait
      // le −10 s). Revenu près du bord en avançant : on suit de nouveau.
      this.aligned = true
      if (delta < 0) this.holdingBehind = true
      else if (ceiling - to <= 3) this.holdingBehind = false
    } else {
      const d = Number.isFinite(v.duration) ? v.duration : Infinity
      v.currentTime = Math.max(0, Math.min(d - 1, v.currentTime + delta))
    }
    this.flash(delta > 0 ? `+${delta} s` : `${delta} s`)
  }

  /**
   * Retard réel de l'image sur le direct, en secondes : l'heure à laquelle
   * l'image affichée a été filmée (EXT-X-PROGRAM-DATE-TIME, inscrite par
   * Twitch à la réception) comparée à maintenant. C'est ce qui sépare le
   * chat — en temps réel — de ce qu'on voit, encodage compris ; la seule
   * distance au bord de la playlist (`hls.latency`) en oubliait une part.
   */
  liveDelay() {
    if (this.kind !== 'live') return 0
    let playing = null
    const pd = this.hls?.playingDate
    if (pd instanceof Date && Number.isFinite(pd.getTime())) playing = pd.getTime()
    else if (typeof this.video.getStartDate === 'function') {
      // HLS natif (Safari) : date de début du flux + position.
      const start = this.video.getStartDate()?.getTime()
      if (Number.isFinite(start) && start > 0) playing = start + this.video.currentTime * 1000
    }
    let delay = playing ? (Date.now() - playing) / 1000 : this.hls?.latency
    if (!Number.isFinite(delay) || delay < 0) return 0
    return Math.min(delay, 90)
  }

  /**
   * Délai que la chaîne ajoute elle-même à sa diffusion (réglage « délai du
   * stream » du streamer, contre le stream sniping), en secondes arrondies à
   * 5 s ; 0 s'il n'y en a pas ou qu'on ne sait pas. Twitch inscrit l'heure
   * de réception de chaque segment (EXT-X-PROGRAM-DATE-TIME) mais ne le
   * publie qu'après le délai : sans délai, le dernier segment de la playlist
   * finit moins d'une seconde avant son chargement (mesuré le 21/11) ; avec,
   * il a l'âge du délai. Le champ GQL Stream.delayLengthSeconds existe mais
   * reste vide pour les spectateurs. 10 s au moins, pour qu'une horloge un
   * peu décalée ne fasse rien croire.
   */
  channelDelay() {
    if (this.kind !== 'live' || !this.hls) return 0
    const lv = this.hls.levels?.[this.hls.currentLevel] ?? this.hls.levels?.[this.hls.loadLevel]
    const det = lv?.details
    const frags = det?.fragments
    if (!det?.live || !frags?.length) return 0
    const at = det.advancedDateTime || Date.now()
    // Les segments annoncés d'avance (prefetch) n'existent pas encore :
    // seuls comptent ceux qui finissent avant le chargement de la playlist.
    let edge = 0
    for (const f of frags) {
      const end = (f.programDateTime || 0) + (f.duration || 0) * 1000
      if (f.programDateTime && end <= at + 1500 && end > edge) edge = end
    }
    if (!edge) return 0
    const age = (at - edge) / 1000
    return age >= 10 && age <= 900 ? Math.round(age / 5) * 5 : 0
  }

  /**
   * Retard à appliquer au chat : notre distance au bord du direct. Les
   * messages viennent de spectateurs qui regardent eux-mêmes près de ce
   * bord. La latence totale (liveDelay) compte en plus leur propre retard
   * et, surtout, le délai que certaines chaînes ajoutent à leur diffusion —
   * que ces spectateurs subissent aussi : le chat arrivait alors 10 s trop
   * tard, ou plus.
   */
  chatDelay() {
    if (this.kind !== 'live') return 0
    const v = this.video
    // Distance au bord de la playlist, sans les segments annoncés d'avance
    // (pas encore finis : les autres spectateurs ne les voient pas encore).
    let behind = this.hls ? this.hls.latency - (this.prefetchAhead || 0) : NaN
    // Calage en cours : l'image est figée, le direct avance. hls.js ne refait
    // sa mesure qu'à la reprise de la lecture : le temps d'attente s'y ajoute
    // d'ici là (le chat synchronisé suit ainsi le calage). Sauf pendant une
    // coupure de la chaîne (liveStallWait) : le direct n'avance pas non plus,
    // le retard reste celui d'avant. Les messages, qui arrivent toujours,
    // s'empilaient jusqu'au plafond de 60 s et sortaient d'un coup à la reprise.
    if (behind > 0 && this.stalledAt) behind += liveStallWait(this) / 1000
    // Position encore à 0 : le premier saut vers le direct n'a pas eu lieu,
    // pas de mesure (le chat aurait attendu 60 s).
    if (!(behind > 0) && v.seekable.length && v.currentTime > 0) behind = v.seekable.end(v.seekable.length - 1) - (this.prefetchAhead || 0) - v.currentTime
    if (!Number.isFinite(behind) || behind < 0) return 0
    return Math.min(behind, 60)
  }

  goLive() {
    const v = this.video
    // liveSyncPosition suit la cible relevée par holdLiveFloor.
    if (this.hls?.liveSyncPosition) v.currentTime = this.hls.liveSyncPosition
    else if (v.seekable.length) v.currentTime = Math.max(0, v.seekable.end(v.seekable.length - 1) - MIN_LIVE_DELAY - 2)
    this.holdingBehind = false
    this.aligned = true
    this.driftSince = 0
    this.lastRealign = Date.now()
    if (v.paused) this.tryPlay()
  }

  /** Distance minimale au dernier segment complet : plus courte quand les
   *  segments annoncés d'avance sont demandés (qualité fixe). En « Auto »,
   *  hls.js vise de toute façon bord − 6 s au plus près (voir plus haut) :
   *  les 4 s ne bornent alors que l'avance à la main (+10 s). */
  minBehind() {
    return (this.prefetchAhead ? LIVE_BEHIND_COMPLETE : LIVE_BEHIND_PLAIN) + this.extraBehind()
  }

  /** Marge en plus de la cible : voir LIVE_RELAXED_EXTRA. */
  extraBehind() {
    const archive = this.kind === 'live' && isArchiveLiveUrl(this.links?.[this.quality]) ? LIVE_ARCHIVE_EXTRA : 0
    if (this.o.prefs?.lowLatency === false) return Math.max(LIVE_RELAXED_EXTRA, archive)
    return archive + (this.proxyName() ? LIVE_PROXY_EXTRA : 0) + (segmentProxyOn() ? LIVE_SEGMENT_PROXY_EXTRA : 0)
  }

  /** Retard sur la position visée par hls.js (cible relevée comprise), en
   *  secondes ; NaN tant qu'elle n'est pas connue. */
  liveLag() {
    const sync = this.hls?.liveSyncPosition
    return Number.isFinite(sync) ? sync - this.video.currentTime : NaN
  }

  /** Direct rechargé (autre qualité, autre source, retour après une pause
   *  pub, relance) : la nouvelle instance part à sa propre distance du bord,
   *  souvent plus loin que l'ancienne (4,2 s → 6 s mesurés au passage de
   *  720p60 à 1080p60, le 23/12/2026). Quand la bascule est plus courte que
   *  l'écart, la fin de ce qu'on venait de voir repassait : « la vidéo
   *  recharge et rejoue la dernière seconde » (fb_mxxwoio7). À la première
   *  image, un saut en avant dans ce qui est déjà chargé reprend juste après
   *  la dernière image montrée (heure de Twitch, EXT-X-PROGRAM-DATE-TIME).
   *  Rien au-delà de LIVE_CARRY_MAX (heures qui ne concordent pas d'une
   *  source à l'autre) ni hors du tampon. */
  carryLive(token) {
    const want = this.shownUntil
    if (!want) return
    const v = this.video
    v.addEventListener('playing', () => {
      if (token !== this.attachToken || this.kind !== 'live') return
      const pd = this.hls?.playingDate?.getTime?.()
      if (!Number.isFinite(pd)) return
      const gap = (want - pd) / 1000
      if (!(gap > LIVE_CARRY_MIN) || gap > LIVE_CARRY_MAX) return
      const to = v.currentTime + gap
      const b = v.buffered
      let ok = false
      for (let i = 0; i < b.length; i++) if (b.start(i) - 0.1 <= v.currentTime && to < b.end(i) - 0.5) ok = true
      if (!ok) return
      console.info(`[TwitchUnblock] Direct rechargé : ${gap.toFixed(1)} s déjà vues sautées.`)
      v.currentTime = to
      this.lastRealign = Date.now()
    }, { once: true })
  }

  /** Recalage unique au démarrage d'un direct : s'il a été lent, un saut vers
   *  la cible dans ce qui est déjà chargé (sans nouveau téléchargement, donc
   *  sans calage). Rien après LIVE_REALIGN_MS : la dérive prend le relais. */
  alignLive() {
    const v = this.video
    if (this.aligned || !this.hls || v.paused) return
    const now = Date.now()
    this.alignFrom ||= now
    const sync = this.hls.liveSyncPosition
    // Plage chargée où se trouve la lecture : avant le premier saut de
    // hls.js vers le direct, la position vaut encore 0, hors de tout tampon.
    const b = v.buffered
    let range = -1
    for (let i = 0; i < b.length; i++) if (b.start(i) - 0.1 <= v.currentTime && v.currentTime < b.end(i)) range = i
    if (range >= 0 && this.liveLag() > LIVE_REALIGN && b.end(range) - 0.5 > sync) {
      console.info(`[TwitchUnblock] Direct : recalage de ${this.liveLag().toFixed(1)} s au démarrage.`)
      v.currentTime = sync
      this.aligned = true
      this.lastRealign = now
    } else if (now - this.alignFrom > LIVE_REALIGN_MS) this.aligned = true
  }

  /** Tient le retard affiché au-dessus de MIN_LIVE_DELAY (voir plus haut) et
   *  rattrape une dérive par un saut, toutes les 2 s pendant la lecture d'un
   *  direct. */
  holdLiveFloor() {
    const v = this.video
    if (this.kind !== 'live' || !this.hls || v.paused) return
    const now = Date.now()
    if (now - (this.floorCheckAt || 0) < 2000) return
    // Pas de contrôle depuis un moment (pause, onglet en veille) : la dérive
    // se compte de nouveau depuis la reprise.
    if (now - (this.floorCheckAt || 0) > 4000) this.driftSince = 0
    this.floorCheckAt = now

    // Dérive : trop loin de la cible pendant LIVE_DRIFT_MS → retour au
    // direct, sauf après un recul voulu. Une pause longue y revient aussi.
    const lag = this.liveLag()
    // Revenu près de la cible sans Direct ni +10 s (hls.js recale lui-même
    // une lecture sortie de la fenêtre du direct) : le recul voulu est fini,
    // sinon plus aucune dérive n'était rattrapée de la séance.
    if (this.holdingBehind && lag < 3) this.holdingBehind = false
    if (this.holdingBehind || !(lag > LIVE_DRIFT)) this.driftSince = 0
    else {
      this.driftSince ||= now
      if (now - this.driftSince >= LIVE_DRIFT_MS && now - (this.lastRealign || 0) > LIVE_JUMP_GAP_MS) {
        console.info(`[TwitchUnblock] Direct : dérive de ${lag.toFixed(1)} s, retour au direct.`)
        this.goLive()
        return
      }
    }

    const total = this.liveDelay()
    const behind = this.chatDelay()
    if (!(total > 0) || !(behind > 0)) return
    // Retard total plus court que la distance au bord : impossible, c'est
    // l'horloge de l'appareil qui retarde. Plancher sans objet (il reculait
    // l'image en boucle toutes les 8 à 15 s).
    if (total < behind - 0.5) return
    // Délai de publication de Twitch = retard total − distance au bord.
    const publish = Math.max(0, total - behind)
    const min = this.minBehind()
    const want = Math.min(8 + this.extraBehind(), Math.max(min, MIN_LIVE_DELAY + 0.5 - publish))
    if (Math.abs(want - (this.behindTarget ?? min)) > 0.4) {
      this.behindTarget = want
      this.hls.config.liveSyncDuration = (this.prefetchAhead || 0) + want
    }
    // Déjà sous le seuil : on recule tout de suite (une fois par minute).
    if (total < MIN_LIVE_DELAY - 0.2 && now - (this.floorSeekAt || 0) > LIVE_FLOOR_SEEK_MS) {
      this.floorSeekAt = now
      v.currentTime = Math.max(0, v.currentTime - (MIN_LIVE_DELAY + 0.5 - total))
    }
  }

  toggleMute() {
    const v = this.video
    if (v.muted || v.volume === 0) {
      v.muted = false
      if (v.volume === 0) v.volume = 0.5
    } else v.muted = true
    this.el.unmute.hidden = true
  }

  // Valeur du volume (0 à 100) au-dessus du curseur pendant qu'on le bouge,
  // partie 1 s après le dernier mouvement.
  showVolumeValue() {
    const vol = this.el.vol, out = this.el.volVal
    if (!out) return
    const f = Number(vol.value)
    out.textContent = String(Math.round(f * 100))
    // Centre du bouton du curseur (environ 14 px de large).
    const thumb = 14
    out.style.left = `${vol.offsetLeft + thumb / 2 + f * Math.max(0, vol.offsetWidth - thumb)}px`
    out.classList.add('show')
    clearTimeout(this.volValTimer)
    this.volValTimer = setTimeout(() => out.classList.remove('show'), 1000)
  }

  flash(text) {
    const f = this.el.flash
    f.textContent = text
    f.classList.remove('show')
    void f.offsetWidth
    f.classList.add('show')
  }

  // ── Synchronisation de l'affichage ─────────────────────────────────────
  syncPlay() {
    const paused = this.video.paused
    this.root.classList.toggle('paused', paused)
    const ic = icon(paused ? 'play' : 'pause', 22)
    this.el.play.innerHTML = ic
    this.el.play.title = t(paused ? 'play' : 'pause')
    this.el.big.innerHTML = icon(paused ? 'play' : 'pause', 30)
  }

  syncVolume() {
    const v = this.video
    const muted = v.muted || v.volume === 0
    this.el.mute.innerHTML = icon(muted ? 'mute' : 'volume', 21)
    this.el.mute.title = t(muted ? 'unmute' : 'mute')
    if (document.activeElement !== this.el.vol) this.el.vol.value = String(muted ? 0 : v.volume)
    this.el.vol.style.setProperty('--fill', `${(muted ? 0 : v.volume) * 100}%`)
    // Lecteurs d'écran : « 50 % » plutôt que « 0,5 ».
    this.el.vol.setAttribute('aria-valuetext', `${Math.round((muted ? 0 : v.volume) * 100)} %`)
    // Son remis pendant une pause pub : choix respecté jusqu'à sa fin.
    if (this.adMuted && !v.muted) { this.adMuted = false; this.adKeepSound = true }
    // Son remis, d'où que ce soit (pastille, curseur, flèche Haut, M) : le
    // muet de la lecture automatique est fini, la pastille s'en va — elle
    // restait affichée.
    if (!v.muted) this.autoMuted = false
    if (!muted) this.el.unmute.hidden = true
    this.o.prefs.volume = v.volume
    // Le son coupé par une pause pub ou par le refus de la lecture
    // automatique n'est pas un choix : pas retenu.
    this.o.prefs.muted = this.adMuted || this.autoMuted ? false : v.muted
    this.o.savePrefs()
  }

  onTime() {
    const v = this.video
    const cur = v.currentTime
    // La lecture a repris après un calage : la mesure de hls.js le compte.
    if (this.stalledAt && cur !== this.stallPos) this.stalledAt = 0
    if (this.kind === 'vod') {
      const d = v.duration
      // Pendant un glissement, la barre et le compteur suivent le doigt
      // (scrubTo) : les réécrire ici avec la position courante effaçait
      // aussitôt l'instant visé.
      if (!this.dragging) {
        if (Number.isFinite(d) && d > 0) {
          this.el.time.textContent = `${formatClock(cur)} / ${formatClock(d)}${this.clockSuffix(cur)}`
          this.drawPosition(cur / d)
        } else this.el.time.textContent = formatClock(cur)
      }
    } else {
      // Direct : à quelle distance du bord est-on ?
      let behind = 0
      if (this.hls?.liveSyncPosition) behind = this.hls.liveSyncPosition - cur
      else if (v.seekable.length) behind = v.seekable.end(v.seekable.length - 1) - cur - 6
      const atEdge = behind < 8
      this.el.live.classList.toggle('behind', !atEdge)
      this.el.liveText.textContent = atEdge ? t('live_now') : `${t('live_now')} −${formatClock(behind)}`
      this.el.live.title = atEdge ? '' : t('go_live')
      const lat = this.liveDelay()
      this.el.latency.textContent = lat > 0 ? `${lat.toFixed(1)} s` : ''
      // Délai mis par la chaîne : dans l'infobulle du retard, et dit une
      // fois par chaîne (main.js, onChannelDelay).
      const chDelay = this.channelDelay()
      const latTitle = chDelay ? `${t('go_live')} · ${t('channel_delay_note', { s: chDelay })}` : t('go_live')
      if (this.el.latency.title !== latTitle) this.el.latency.title = latTitle
      if (chDelay && !this.delayNoted) {
        this.delayNoted = true
        this.o.onChannelDelay?.(chDelay)
      }
      if (this.liveTimeline && !this.dragging) {
        const total = this.liveElapsed()
        this.drawPosition((total - lat) / total)
      }
      this.alignLive()
      this.holdLiveFloor()
      this.checkAdBreak()
    }
    if (this.kind === 'vod') {
      this.updateMutedNote(cur)
      if (this.pendingHole) this.passHole()
    }
    this.watchHealth()
    this.o.onTime?.(cur, v.duration)
  }

  /** Playlist de direct : segments annoncés d'avance changés en segments
   *  ordinaires, et cible de retard ajustée à ce qu'ils ajoutent au bord. */
  withPrefetch(text) {
    const lines = text.split('\n')
    const durs = lines.filter((l) => l.startsWith('#EXTINF:')).map((l) => parseFloat(l.slice(8))).filter((d) => d > 0)
    const dur = durs.length ? durs[durs.length - 1] : 2
    let added = 0
    const out = lines.map((l) => {
      if (!l.startsWith(PREFETCH_TAG)) return l
      added++
      return `#EXTINF:${dur.toFixed(3)},live\n${l.slice(PREFETCH_TAG.length).trim()}`
    })
    const ahead = added * dur
    if (ahead !== this.prefetchAhead && this.hls) {
      this.prefetchAhead = ahead
      // Cible comptée depuis le bord annoncé, segments d'avance compris
      // (relevée par holdLiveFloor si le retard affiché passait sous 4 s).
      this.hls.config.liveSyncDuration = ahead + (this.behindTarget ?? this.minBehind())
    }
    return out.join('\n')
  }

  // ── Pauses pub (direct) ────────────────────────────────────────────────
  /** Pauses pub annoncées par la playlist (voir AD_CLASS) : les AD_KEEP plus
   *  récentes gardées, sans dépendre de l'horloge de l'appareil. */
  readAdBreaks(details) {
    for (const r of Object.values(details?.dateRanges ?? {})) {
      if (r?.class !== AD_CLASS) continue
      const start = r.startDate?.getTime()
      const end = r.endDate?.getTime()
      if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue
      // Type de pause pour /stats : PREROLL (pub de Twitch à l'ouverture),
      // MIDROLL (pause de la chaîne, lancée par le streamer ou son planning).
      // Absent du flux du compte (l'extension retire les attributs de Twitch).
      const rt = String(r.attr?.['X-TV-TWITCH-AD-ROLL-TYPE'] ?? '').toUpperCase()
      const roll = rt === 'PREROLL' ? 'pre' : rt === 'MIDROLL' ? 'mid' : (this.adBreaks.get(r.id)?.roll ?? '')
      this.adBreaks.delete(r.id)
      this.adBreaks.set(r.id, { start, end, roll })
    }
    while (this.adBreaks.size > AD_KEEP) this.adBreaks.delete(this.adBreaks.keys().next().value)
    this.checkAdBreak()
  }

  /** Bandeau et son selon l'heure de l'image affichée. Appelé à chaque
   *  timeupdate d'un direct et à chaque playlist lue. */
  checkAdBreak() {
    if (this.kind !== 'live') { this.endAdBreak(); return }
    if (!this.adBreaks.size && !this.adBreak) return
    const pd = this.hls?.playingDate
    const at = pd instanceof Date ? pd.getTime() : NaN
    // Heure de l'image inconnue (nouvelle source en cours de chargement) :
    // rien ne change, le minuteur de secours referme le bandeau.
    if (!Number.isFinite(at)) return
    // Pendant une pause : un trou de moins d'une seconde entre deux pubs ne
    // la referme pas (le son revenait un instant).
    const end = adBreakEnd(this.adBreaks.values(), at) || (this.adBreak ? adBreakEnd(this.adBreaks.values(), at + 1000) : 0)
    if (!end) { this.endAdBreak(); return }
    const v = this.video
    if (!this.adBreak) {
      // Comptée une fois (/stats), même si le bandeau se rouvre (pause,
      // autre qualité, autre Worker) pendant la même pause pub.
      let seen = this.adSeen.find((s) => s.start <= end && at <= s.end + 1000)
      if (!seen) {
        seen = { start: at, end }
        this.adSeen.push(seen)
        if (this.adSeen.length > AD_KEEP) this.adSeen.shift()
        // Avec la source du direct (proxys à part du compte et de Twitch
        // officiel dans /stats) et le type de la première pub du bloc.
        let first = null
        for (const b of this.adBreaks.values()) {
          if (b.start <= at + 1000 && at < b.end && (!first || b.start < first.start)) first = b
        }
        this.o.onAdBreak?.({ source: this.liveSource, roll: first?.roll ?? '' })
      }
      this.adBreak = { end, seen }
      console.info(`[TwitchUnblock] Direct : pause pub de la chaîne, ${Math.round((end - at) / 1000)} s.`)
      this.el.adTitle.textContent = t('ad_break_title')
      this.el.adHint.textContent = t('ad_break_site_hint')
      this.el.ad.hidden = false
      // Son coupé seulement s'il ne l'était pas déjà ; rétabli à la fin.
      if (!this.adKeepSound && !v.muted) { this.adMuted = true; v.muted = true }
      // Qualités supérieures (hq.js) : une pause sur le flux du compte fait
      // passer sur la source sans pub. Hors de l'événement de hls.js (qui
      // appelle ici), et si le bandeau est toujours là.
      setTimeout(() => { if (this.adBreak) this.o.onAdState?.(this.adBreakLeft()) }, 0)
    }
    // Une pub de plus enchaînée : fin repoussée, y compris pour le compte
    // (un bandeau rouvert dans la partie ajoutée n'est pas recompté).
    this.adBreak.end = end
    this.adBreak.seen.end = Math.max(this.adBreak.seen.end, end)
    const sub = t('ad_break_sub', { n: Math.max(1, Math.ceil((end - at) / 1000)) })
    if (this.el.adSub.textContent !== sub) this.el.adSub.textContent = sub
    // Secours : plus rien n'arrive (ni image ni playlist : flux arrêté,
    // onglet en veille) → bandeau fermé et son rétabli 5 s après la fin
    // prévue ; s'il reste de la pause à la reprise, il se rouvre. En pause,
    // la playlist continue d'arriver : l'image reste sur la pub, le bandeau
    // aussi.
    clearTimeout(this.adTimer)
    this.adTimer = setTimeout(() => this.endAdBreak(), end - at + 5000)
  }

  endAdBreak() {
    clearTimeout(this.adTimer)
    this.adTimer = null
    if (!this.adBreak) return
    this.adBreak = null
    this.adKeepSound = false
    this.el.ad.hidden = true
    if (this.adMuted) {
      this.adMuted = false
      this.video.muted = false
    }
    this.o.onAdState?.(0)
  }

  /** Secondes qui restent à la pause pub affichée (0 hors pause). */
  adBreakLeft() {
    if (!this.adBreak) return 0
    const pd = this.hls?.playingDate
    const at = pd instanceof Date ? pd.getTime() : NaN
    return Number.isFinite(at) ? Math.max(1, Math.ceil((this.adBreak.end - at) / 1000)) : 1
  }

  /** Autre flux du même direct (qualités supérieures ↔ source habituelle,
   *  hq.js) : ses pauses pub ne sont pas forcément celles-ci. Bandeau fermé,
   *  son rétabli ; celles déjà comptées le restent (adSeen). */
  forgetAdBreaks() {
    this.endAdBreak()
    this.adBreaks.clear()
  }

  // ── Format du son (direct) ─────────────────────────────────────────────
  /** Init segment produit par hls.js : son format, noté pour sa rupture du
   *  flux (voir AUDIO_RESET_MS et initSegmentCc). */
  noteAudioFormat(hls, d) {
    const tracks = d?.tracks || {}
    const fmt = audioFormatOf(tracks.audio?.initSegment || tracks.audiovideo?.initSegment)
    const cc = initSegmentCc(hls.levels, d?.frag)
    if (fmt) this.audioInit = fmt
    if (!fmt || !Number.isFinite(cc)) return
    this.audioFormats.set(cc, { cc, ...fmt })
    // Les ruptures passées depuis longtemps ne servent plus.
    while (this.audioFormats.size > 8) this.audioFormats.delete(this.audioFormats.keys().next().value)
    // Init de la rupture suivante arrivé pendant un calage : le garde-fou des
    // 3 s s'arme maintenant (il ne regardait qu'au premier « waiting »).
    if (this.stalledAt) this.watchFormatStall()
  }

  /** Segment chargé : format réel de son son, lu dans ses trames. */
  noteRealAudio(frag, data) {
    if (!frag || frag.sn === 'initSegment') return
    const fmt = tsAudioFormatOf(data)
    if (!fmt) return
    this.realAudio.set(segKey(frag), fmt)
    while (this.realAudio.size > 40) this.realAudio.delete(this.realAudio.keys().next().value)
  }

  /** Segment passé par hls.js : le format qu'il a retenu (dernier init) est-il
   *  bien celui de ce segment ? */
  compareAudio(frag) {
    const key = segKey(frag)
    const real = this.realAudio?.get(key)
    const said = this.audioInit
    if (!real || !said) return
    // Canaux à 0 : décrits dans la trame elle-même, rien à comparer. La boîte
    // « mp4a » n'a que 16 bits pour la fréquence (96 kHz y déborde).
    if ((real.rate & 0xffff) === said.rate && (!real.channels || real.channels === said.channels)) { this.badAudio.delete(key); return }
    this.badAudio.add(key)
    while (this.badAudio.size > 40) this.badAudio.delete(this.badAudio.values().next().value)
  }

  /** L'image arrive sur un segment lu avec le mauvais format de son (voir
   *  AUDIO_FIX_MAX) : vidéo rattachée à neuf, puis nouvelle instance si le
   *  défaut revient aussitôt. Trois fois en REBUILD_WINDOW_MS au plus. */
  fixAudio(hls, frag, token) {
    const now = Date.now()
    if (now - this.audioResetAt < AUDIO_RESET_MS) return
    this.audioFixes = (this.audioFixes ?? []).filter((at) => now - at < REBUILD_WINDOW_MS)
    if (this.audioFixes.length >= AUDIO_FIX_MAX) return
    const again = now - (this.audioFixes[this.audioFixes.length - 1] ?? 0) < MEDIA_FIX_MS
    this.audioFixes.push(now)
    this.audioResetAt = now
    this.health?.add('audio')
    logError('lecteur', `son du direct : lu comme ${audioLabel(this.audioInit)} au lieu de ${audioLabel(this.realAudio.get(segKey(frag)))}, ${again ? 'nouvelle instance' : 'lecteur remis à neuf'}`)
    this.badAudio.clear()
    this.audioPlaying = null
    setTimeout(() => {
      if (this.hls !== hls || token !== this.attachToken) return
      if (again) this.attach(this.links[this.quality], 0, { keepPaused: this.pausedForReattach() })
      else recoverMedia(hls, this.video, -1)
    }, 400)
  }

  /** L'image passe au segment `frag` : d'une autre rupture du flux, avec un
   *  autre format de son que celui qui jouait, la vidéo est rattachée à neuf
   *  un peu après le début du segment (le lecteur repart bien dans celui-ci,
   *  pas dans le précédent). */
  checkAudioFormat(hls, frag) {
    if (!Number.isFinite(frag?.cc)) return
    const fmt = this.audioFormats.get(frag.cc)
    if (!fmt) return
    const was = this.audioPlaying
    this.audioPlaying = fmt
    if (!was || was.cc === fmt.cc || was.key === fmt.key) return
    const now = Date.now()
    if (now - this.audioResetAt < AUDIO_RESET_MS) return
    this.audioResetAt = now
    this.health?.add('audio')
    logError('lecteur', `son du direct : ${audioLabel(was)} → ${audioLabel(fmt)}, lecteur remis à neuf`)
    setTimeout(() => { if (this.hls === hls) recoverMedia(hls, this.video, -1) }, 400)
  }

  /** Format du son qui attend après la rupture en cours, s'il diffère de
   *  celui qui joue (fin d'un écran de pub) ; null sinon. */
  audioFormatAhead() {
    const now = this.audioPlaying
    if (!now) return null
    for (const f of this.audioFormats.values()) if (f.cc > now.cc && f.key !== now.key) return f
    return null
  }

  /** Direct calé (« waiting ») avant une rupture dont le son change de
   *  format : nouvelle instance au bout de FORMAT_STALL_MS si l'image n'a pas
   *  bougé (le cas général : watchStall). */
  watchFormatStall() {
    const ahead = this.audioFormatAhead()
    if (!ahead) return
    clearTimeout(this.formatStallTimer)
    const token = this.attachToken
    const was = this.audioPlaying
    this.formatStallTimer = setTimeout(() => {
      const v = this.video
      if (token !== this.attachToken || !this.hls || !this.stalledAt || v.paused || v.currentTime !== this.stallPos) return
      if (document.hidden || navigator.onLine === false) return
      this.health?.add('audio')
      logError('lecteur', `son du direct : image figée avant ${audioLabel(ahead)} (après ${audioLabel(was)}), relance`)
      this.rebuild(token)
    }, FORMAT_STALL_MS)
  }

  // ── Passages coupés ────────────────────────────────────────────────────
  /** Playlist de VOD lue : passages « -unmuted.mp4 », qui ont le son. */
  readSoundSpans(details) {
    const spans = soundSpansOf(details?.fragments)
    if (JSON.stringify(spans) === JSON.stringify(this.soundSpans)) return
    this.soundSpans = spans
    this.drawMuted()
    this.updateMutedNote(this.video.currentTime)
  }

  /** Passages au son coupé par Twitch : en orange sur la barre, et un avis
   *  (avec « Passer ») pendant qu'on les regarde. Ceux dont le son a pu être
   *  rétabli (unmuteLoader) sont retirés. */
  setMuted(list) {
    this.muted = (list ?? []).map((r) => ({ start: r.start, end: r.end }))
    this.drawMuted()
    this.updateMutedNote(this.video.currentTime)
    if (!this.mutedDurHooked) {
      this.mutedDurHooked = true
      this.video.addEventListener('durationchange', () => this.drawMuted())
    }
  }

  /** Passages encore muets : les coupés, moins ce qui a été rétabli et ce
   *  qui a le son d'origine (« -unmuted.mp4 »). */
  remainingMuted() {
    let out = this.muted ?? []
    for (const s of [...(this.unmutedSpans ?? []), ...(this.soundSpans ?? [])]) {
      out = out.flatMap((r) => {
        if (s.end <= r.start || s.start >= r.end) return [r]
        const parts = []
        if (s.start > r.start + 0.5) parts.push({ start: r.start, end: s.start })
        if (s.end < r.end - 0.5) parts.push({ start: s.end, end: r.end })
        return parts
      })
    }
    return out
  }

  mutedAt(t0) {
    return this.remainingMuted().find((r) => t0 >= r.start && t0 < r.end) ?? null
  }

  /** Segment au son rétabli : fusionné avec les passages rétablis qu'il
   *  touche. Une entrée par segment s'ajoutait sans fin (des milliers sur
   *  une longue VOD), et chaque timeupdate les reparcourait toutes
   *  (updateMutedNote → remainingMuted). */
  markUnmuted(frag) {
    if (!frag || !Number.isFinite(frag.start)) return
    const span = { start: frag.start, end: frag.start + (frag.duration || 0) }
    this.unmutedSpans = (this.unmutedSpans ?? []).filter((s) => {
      if (s.end < span.start - 0.1 || s.start > span.end + 0.1) return true
      span.start = Math.min(span.start, s.start)
      span.end = Math.max(span.end, s.end)
      return false
    })
    this.unmutedSpans.push(span)
    this.drawMuted()
    // Dit une fois (par minute au plus) que le son est revenu.
    if (Date.now() - (this.unmutedToldAt || 0) > 60000) {
      this.unmutedToldAt = Date.now()
      this.flash(t('vod_unmuted'))
    }
  }

  drawMuted() {
    const track = this.el.progress.querySelector('.p-track')
    for (const n of track.querySelectorAll('.p-mutedseg')) n.remove()
    const d = this.video.duration
    if (!Number.isFinite(d) || d <= 0) return
    for (const r of this.remainingMuted()) {
      const seg = document.createElement('i')
      seg.className = 'p-mutedseg'
      seg.style.left = `${(r.start / d) * 100}%`
      seg.style.width = `${Math.max(0.2, ((Math.min(r.end, d) - r.start) / d) * 100)}%`
      track.appendChild(seg)
    }
  }

  /** Avis du haut : VOD sans son chez Twitch (jusqu'à la croix), sinon
   *  passage coupé en cours (avec « Passer »). */
  updateMutedNote(cur) {
    const silent = this.kind === 'vod' && this.silentVod && !this.silentNoteClosed
    const r = !silent && this.kind === 'vod' ? this.mutedAt(cur) : null
    const mode = silent ? 'silent' : r ? 'muted' : ''
    const note = this.el.mutedNote
    if (!mode) { note.hidden = true; note.dataset.mode = ''; return }
    if (note.hidden || note.dataset.mode !== mode) {
      note.dataset.mode = mode
      this.el.mutedText.textContent = t(silent ? 'vod_no_sound' : 'vod_muted_here')
      note.title = silent ? t('vod_no_sound_hint') : ''
      this.el.mutedSkip.innerHTML = silent ? icon('x', 13) : `${icon('skipForward', 13)}<span></span>`
      if (!silent) $('span', this.el.mutedSkip).textContent = t('vod_muted_skip')
      this.el.mutedSkip.setAttribute('aria-label', t(silent ? 'close' : 'vod_muted_skip'))
      note.hidden = false
    }
  }

  /** VOD dont la piste audio est vide chez Twitch (silence.js) : dit par
   *  l'avis du haut plutôt que de laisser croire à une panne. Sondée par le
   *  relais qui sert la vidéo : le CDN n'autorise que twitch.tv à le lire
   *  depuis une page. */
  async probeSilence(links, token) {
    const link = Object.values(links ?? {}).find((l) => typeof l === 'string' && silenceTargets(directUrl(l)).length)
    if (!link) return
    const base = proxyBaseOf(link) ?? vpsRelayOf(link)
    const wrap = (u) => (base ? proxyLink(base, u, true) : u)
    const verdict = await probeVodSilence({ raw: directUrl(link), wrap, fetchImpl: (u, init) => fetch(u, tokenInit(u, init)) }).catch(() => 'unknown')
    if (token !== this.loadToken || verdict !== 'silent') return
    this.silentVod = true
    logError('lecteur', 'VOD sans son chez Twitch : piste audio vide (silence à 10, 50 et 90 %)')
    this.updateMutedNote(this.video.currentTime)
  }

  drawPosition(ratio) {
    const r = Math.max(0, Math.min(1, ratio))
    this.el.played.style.width = `${r * 100}%`
    this.el.knob.style.left = `${r * 100}%`
  }

  drawBuffer() {
    const v = this.video
    if (this.kind !== 'vod' || !v.buffered.length || !Number.isFinite(v.duration)) return
    let end = 0
    for (let i = 0; i < v.buffered.length; i++) {
      if (v.buffered.start(i) <= v.currentTime + 1) end = Math.max(end, v.buffered.end(i))
    }
    this.el.buffer.style.width = `${(end / v.duration) * 100}%`
  }

  positionFrom(e) {
    const d = this.kind === 'live' ? (this.liveTimeline ? this.liveElapsed() : NaN) : this.video.duration
    if (!Number.isFinite(d) || d <= 0) return null
    const rect = this.el.progress.getBoundingClientRect()
    const r = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    return r * d
  }

  /** Direct dont Twitch enregistre la VOD : la barre de progression couvre
   *  toute la diffusion, du début à maintenant. Reculer au-delà de ce que
   *  garde le direct (~30 s) passe à la VOD, à cet instant :
   *  `onRewind(behind)` (secondes de retard sur le temps réel) rend vrai
   *  s'il s'en charge — comme le retour en arrière de Twitch Turbo, et l'app
   *  iPhone. null : pas de VOD, la barre reste cachée. */
  setLiveTimeline(timeline) {
    this.liveTimeline = this.kind === 'live' && timeline?.startedAt > 0 ? timeline : null
    this.el.progress.hidden = this.kind !== 'vod' && !this.liveTimeline
    this.root.classList.toggle('live-timeline', Boolean(this.liveTimeline))
  }

  /** Durée de la diffusion jusqu'à maintenant, en secondes. */
  liveElapsed() {
    return Math.max(1, (Date.now() - (this.liveTimeline?.startedAt || Date.now())) / 1000)
  }

  /** Retard le plus grand que permet le direct : le début de ce qu'il garde. */
  liveMaxBehind() {
    const v = this.video
    const back = v.seekable.length ? Math.max(0, v.currentTime - v.seekable.start(0)) : 0
    return this.liveDelay() + back
  }

  /** Être `behind` secondes derrière le temps réel : dans ce que garde le
   *  direct, sinon par la VOD (onRewind) ; près du bord, le direct. */
  rewindLiveTo(behind) {
    const v = this.video
    const delay = this.liveDelay()
    if (behind <= delay + 3) { this.goLive(); return }
    if (behind <= this.liveMaxBehind() + 0.5) {
      const floor = v.seekable.length ? v.seekable.start(0) : 0
      v.currentTime = Math.max(floor, v.currentTime - (behind - delay))
      this.aligned = true
      this.holdingBehind = true
      return
    }
    if (this.liveTimeline?.onRewind?.(behind)) return
    if (v.seekable.length) { v.currentTime = v.seekable.start(0); this.aligned = true; this.holdingBehind = true }
  }

  /** VOD ouverte en reculant sur un direct : un bouton « Revenir au
   *  direct ». null : caché. */
  setBackToLive(fn) {
    this.backToLive = this.kind === 'vod' && typeof fn === 'function' ? fn : null
    this.el.backLive.hidden = !this.backToLive
    this.el.backLive.querySelector('.p-back-live-text').textContent = t('back_to_live')
  }

  /** Glissement sur la barre : curseur, infobulle ET compteur suivent le
   *  doigt. Avant, le compteur gardait la position courante : sur téléphone,
   *  où le pouce cache l'infobulle, on visait à l'aveugle. */
  scrubTo(e) {
    const target = this.positionFrom(e)
    if (target === null) return
    if (this.kind === 'live') {
      this.drawPosition(target / this.liveElapsed())
      this.hoverTip(e)
      return
    }
    this.drawPosition(target / this.video.duration)
    this.el.time.textContent = `${formatClock(target)} / ${formatClock(this.video.duration)}${this.clockSuffix(target)}`
    this.hoverTip(e)
  }

  /** Chapitres de la VOD (changements de jeu) : repères sur la barre, et
   *  nom du chapitre dans l'infobulle. */
  setChapters(list) {
    this.chapters = list ?? []
    for (const n of this.el.progress.querySelectorAll('.p-chap')) n.remove()
    this.el.chapBtn.hidden = this.chapters.length < 2
    this.el.chapLabel.textContent = ''
    this.updateChapterLabel()
    // Durée réelle de la vidéo dès qu'elle est connue : le dernier chapitre
    // d'une VOD encore en cours d'enregistrement a une durée nulle.
    const d = this.video.duration
    const total = Math.max(Number.isFinite(d) ? d : 0, ...this.chapters.map((c) => c.start + c.duration))
    if (this.chapters.length < 2 || !total) return
    if (!this.chapDurHooked) {
      this.chapDurHooked = true
      this.video.addEventListener('durationchange', () => { if (this.chapters?.length > 1) this.setChapters(this.chapters) })
    }
    for (const c of this.chapters.slice(1)) {
      if (c.start >= total - 1) continue
      const mark = document.createElement('i')
      mark.className = 'p-chap'
      mark.style.left = `${(c.start / total) * 100}%`
      this.el.progress.appendChild(mark)
    }
  }

  hoverTip(e) {
    const target = this.positionFrom(e)
    if (target === null) return
    const rect = this.el.progress.getBoundingClientRect()
    const chap = this.chapters?.length > 1 ? this.chapters.findLast((c) => c.start <= target) : null
    const time = `${formatClock(target)}${this.clockSuffix(target)}`
    this.el.tip.textContent = chap ? `${time} · ${chap.title}` : time
    this.el.tip.hidden = false
    // Bornée par sa propre largeur, mesurée une fois le texte posé : avec un
    // nom de chapitre, l'infobulle centrée sur le curseur sortait du lecteur
    // près des bords.
    const half = Math.min(this.el.tip.offsetWidth / 2, rect.width / 2)
    const x = Math.max(half, Math.min(rect.width - half, e.clientX - rect.left))
    this.el.tip.style.left = `${x}px`
    this.hoverThumb(target, e, rect)
  }

  hideTip() {
    this.el.tip.hidden = true
    this.el.thumb.hidden = true
  }

  /** Storyboard de la VOD (api.getVodStoryboard) : vignette au-dessus de
   *  l'infobulle, comme sur Twitch. null : pas de vignette (direct, VOD en
   *  cours d'enregistrement, storyboard illisible). */
  setStoryboard(sb) {
    this.storyboard = sb ?? null
    this.storyboardWarm = false
    this.el.thumb.hidden = true
  }

  hoverThumb(target, e, rect) {
    const sb = this.storyboard
    if (!sb || this.kind === 'live') { this.el.thumb.hidden = true; return }
    // Premières planches chargées d'avance au premier survol : sans ça, la
    // vignette restait noire le temps du téléchargement.
    if (!this.storyboardWarm) {
      this.storyboardWarm = true
      for (const u of sb.sheets.slice(0, 2)) new Image().src = u
    }
    // Plus petite au doigt et dans un petit lecteur (multi-vue, mini-lecteur).
    const coarse = matchMedia('(pointer: coarse)').matches
    const width = Math.round(Math.min(coarse ? 160 : 200, rect.width * 0.4))
    if (width < 80) { this.el.thumb.hidden = true; return }
    const f = paintStoryboard(this.el.thumb, sb, target, width)
    const half = f.width / 2 + 2
    const x = Math.max(half, Math.min(rect.width - half, e.clientX - rect.left))
    this.el.thumb.style.left = `${x}px`
    this.el.thumb.hidden = false
  }

  // ── Commandes visibles / masquées ──────────────────────────────────────
  showUI() {
    this.root.classList.add('ui')
    this.scheduleHide()
  }

  scheduleHide(delay = HIDE_AFTER) {
    clearTimeout(this.hideTimer)
    this.hideTimer = setTimeout(() => {
      if (this.video.paused || this.dragging || !this.el.menu.hidden) return
      // Souris sur les commandes : elles restent. Pas sur un écran tactile,
      // où le survol « colle » au dernier bouton touché (iPhone, iPad) : les
      // commandes ne se masquaient plus.
      if (matchMedia('(hover: hover)').matches && this.root.matches(':hover') && this.root.querySelector('.p-bottom:hover')) return
      this.root.classList.remove('ui')
    }, delay)
  }

  /** Toucher : un tap montre ou cache les commandes, un double-tap sur un
   *  côté avance ou recule de 10 s. Souris : un clic met en pause. */
  onSurfaceClick(e) {
    // Fin d'un appui long (2×) : pas un clic.
    if (Date.now() < (this.holdClickUntil ?? 0)) return
    if (e.target.closest('.p-bottom, .p-menu, .p-big, .p-unmute')) return
    if (!this.el.menu.hidden) { this.closeMenu(); return }
    const touch = !matchMedia('(pointer: fine)').matches
    // Le clic sur l'image peut être désactivé dans les réglages (« clickPause »).
    if (!touch) { if (this.o.prefs.clickPause !== false) this.togglePlay(); this.showUI(); return }

    const now = Date.now()
    const rect = this.root.getBoundingClientRect()
    const side = e.clientX - rect.left < rect.width / 2 ? -10 : 10
    if (now - this.lastTap < 300 && this.kind === 'vod') {
      clearTimeout(this.tapTimer)
      this.seekBy(side)
      this.lastTap = 0
      return
    }
    this.lastTap = now
    clearTimeout(this.tapTimer)
    this.tapTimer = setTimeout(() => {
      if (this.root.classList.contains('ui') && !this.video.paused) this.root.classList.remove('ui')
      else this.showUI()
    }, this.kind === 'vod' ? 260 : 0)
  }

  onKey(e) {
    if (e.target.closest('input, textarea, [contenteditable]')) return
    if (e.key === 'Escape' && !this.el.menu.hidden) { this.closeMenu(); return }
    // Espace sur une VOD qui joue : appui court, pause au relâchement ;
    // maintenu, 2× le temps de l'appui (startSpaceHold, endSpaceHold).
    if (e.key === ' ' && this.kind === 'vod' && !this.video.paused) {
      e.preventDefault()
      if (!e.repeat && !this.spaceHold) {
        this.spaceHold = { timer: setTimeout(() => this.startSpaceHold(), SPACE_HOLD_MS), active: false, rate: 1 }
      }
      return
    }
    const k = e.key.toLowerCase()
    const handled = {
      ' ': () => this.togglePlay(),
      k: () => this.togglePlay(),
      f: () => this.toggleFullscreen(),
      m: () => this.toggleMute(),
      c: () => this.o.onToggleChat(),
      t: () => this.o.onTheatre?.(),
      '?': () => this.o.onHelp?.(),
      '0': () => { if (this.kind === 'vod') this.video.currentTime = 0 },
      arrowleft: () => this.seekBy(-10),
      arrowright: () => this.seekBy(10),
      j: () => this.seekBy(-10),
      l: () => this.seekBy(10),
      // Arrondi au centième : 1 − 10 × 0,1 donnait 1,4e-16, jamais 0 (l'icône
      // restait sur « son »).
      arrowup: () => { this.video.muted = false; this.video.volume = Math.min(1, Math.round((this.video.volume + 0.1) * 100) / 100) },
      arrowdown: () => { this.video.volume = Math.max(0, Math.round((this.video.volume - 0.1) * 100) / 100) },
      // Vitesse (VOD, clip) : e.key vaut « < » et « > », AZERTY compris.
      '<': this.kind === 'vod' ? () => this.stepSpeed(-1) : null,
      '>': this.kind === 'vod' ? () => this.stepSpeed(1) : null,
    }[k]
    if (!handled) return
    e.preventDefault()
    handled()
    this.showUI()
  }

  // ── Menu qualité / vitesse ─────────────────────────────────────────────
  toggleMenu() {
    // Déjà ouvert : fermé seulement si c'est lui. La liste des chapitres
    // ouverte, ⚙ la fermait au lieu d'ouvrir le menu.
    if (!this.el.menu.hidden && this.el.menu.dataset.kind !== 'chapters') return this.closeMenu()
    const keys = sortQualities(Object.keys(this.links), this.variants)
    const rate = this.video.playbackRate
    let html = `<div class="p-menu-title">${esc(t('quality'))}</div>`
    // La chaîne diffuse plus haut que ce qui se lit ici (main.js,
    // showHqMissing) : pourquoi, puis la qualité grisée, comme twitch.tv.
    // Ou une chaîne sans autre qualité que la Source (sans ligne grisée).
    // Avant : le délai que la chaîne ajoute elle-même (channelDelay), pour
    // qu'on ne le prenne pas pour un retard de TwitchUnblock (hippxrr, 19/11).
    const chDelay = this.kind === 'live' ? this.channelDelay() : 0
    if (chDelay) html += `<div class="p-q-why">${icon('info', 15)}<div><p>${esc(t('channel_delay_note', { s: chDelay }))}</p></div></div>`
    const raw = this.kind === 'live' ? this.qualityNote : null
    // Direct par la VOD en cours (main.js, playArchiveLive) : sa phrase tant
    // qu'elle joue ; revenu au temps réel, la raison d'avant, sans le bouton
    // ni la ligne grisée (la qualité est dans la liste).
    const onArchive = isArchiveLiveUrl(this.links?.[this.quality])
    const hasArchive = Object.values(this.links || {}).some(isArchiveLiveUrl)
    const note = raw && onArchive && raw.archiveText ? { text: raw.archiveText } : raw
    if (note) {
      // Relais : retenter les serveurs de Twitch ; sinon la page des réglages.
      const act = note.action === 'relay'
        ? `<button type="button" data-relay-off="1">${esc(t('hq_why_retry_direct'))}</button>`
        : note.action
          ? `<button type="button" data-settings="${esc(note.action)}">${esc(t(note.action === 'player' ? 'hq_why_open_setting' : 'hq_why_open_connect'))}</button>`
          : ''
      // Deuxième choix : le 1440p par la VOD en cours, avec du retard
      // (main.js, playArchiveLive), là où le flux du compte manque.
      const alt = note.alt && !hasArchive ? `<button type="button" data-archive-live="1">${esc(note.alt)}</button>` : ''
      html += `<div class="p-q-why">${icon('info', 15)}<div><p>${esc(note.text)}</p>${act}${alt}</div></div>`
      if (note.label && !hasArchive) html += `<button type="button" class="p-q-off" disabled><span>${esc(note.label)}</span></button>`
    }
    // Source habituelle pendant une pause pub du flux du compte (hq.js,
    // offerBack) : sa qualité supérieure, que le menu n'a plus.
    if (this.kind === 'live' && this.hqBack) html += `<button type="button" data-hq-back="1"><span>${esc(t('hq_back_item', { q: this.hqBack.q }))}</span></button>`
    html += keys.map((k) => `<button type="button" data-q="${esc(k)}" class="${k === this.quality ? 'on' : ''}">
      <span>${esc(this.menuLabel(k))}</span>${k === this.quality ? icon('check', 16) : ''}</button>`).join('')
    // Direct : la source (proxy) qui sert le flux, et de quoi en changer.
    if (this.kind === 'live' && this.o.onSource) {
      // Dans l'ordre des réglages ; en choisir une la met en tête. Cochée :
      // celle qui sert le direct (la première de l'ordre si on l'ignore) —
      // pas toujours la première, quand un secours a pris le relais.
      const order = liveSourceOrder(this.o.prefs)
      const current = this.liveSource ?? order[0]
      html += `<div class="p-menu-title">${esc(t('live_source'))}${this.liveSource ? ` · ${esc(sourceName(this.liveSource))}` : ''}</div>`
      // Relais bloqués chez ce spectateur (api.js, relaysBlocked) : la source
      // Moldavie ne peut pas se lancer, et la vidéo passe par un Worker.
      if (relaysBlocked()) html += `<div class="p-q-why">${icon('info', 15)}<div><p>${esc(t('relays_blocked_menu', { hosts: relayHosts().join(', ') }))}</p></div></div>`
      html += order.map((id) => `<button type="button" data-src="${id}" class="${id === current ? 'on' : ''}">
        <span>${esc(sourceName(id))}</span>${id === current ? icon('check', 16) : ''}</button>`).join('')
    }
    if (this.kind === 'vod') {
      html += `<div class="p-menu-title">${esc(t('speed'))}</div><div class="p-speeds">`
      // Quatre par ligne : « 1× » plutôt que « Normale », trop large ici.
      html += SPEEDS.map((s) => `<button type="button" data-s="${s}" class="${s === rate ? 'on' : ''}"${s === 1 ? ` title="${esc(t('normal'))}"` : ''}>${speedText(s)}</button>`).join('')
      html += '</div>'
    }
    // Archive d'un direct : aller à une heure de la diffusion (« 22:15 »).
    if (this.kind === 'vod' && this.broadcastStart && this.video.duration > 0) {
      const at = new Date(this.broadcastStart + this.video.currentTime * 1000)
      const hhmm = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`
      html += `<div class="p-menu-title">${esc(t('vod_goto_time'))}</div>
        <div class="p-goto"><input type="time" class="text-input p-goto-time" value="${hhmm}" aria-label="${esc(t('vod_goto_time'))}"><button type="button" data-goto="1">${esc(t('vod_goto_btn'))}</button></div>`
    }
    if (canCompress) {
      const comp = Boolean(this.o.prefs.audioCompressor)
      html += `<div class="p-menu-title" title="${esc(t('audio_comp_sub'))}">${esc(t('audio_comp'))}</div><div class="p-speeds">`
      html += [false, true].map((on) => `<button type="button" data-comp="${on ? 1 : 0}" class="${on === comp ? 'on' : ''}">${esc(t(on ? 'comp_on' : 'comp_off'))}</button>`).join('')
      html += '</div>'
    }
    // Minuteur de veille : la lecture s'arrête, et le lecteur se ferme.
    const left = this.sleepLeft()
    html += `<div class="p-menu-title">${esc(t('sleep_timer'))}${left ? ` · ${esc(t('sleep_left', { m: left }))}` : ''}</div><div class="p-speeds">`
    html += SLEEP_CHOICES.map((m) => `<button type="button" data-sleep="${m}" class="${(m ? left && m === this.sleepMinutes : !left) ? 'on' : ''}">${m ? `${m} min` : esc(t('sleep_off'))}</button>`).join('')
    html += '</div>'
    // Réglages sans quitter la lecture (plein écran compris) : ceux du chat, ou tous.
    html += `<button type="button" class="p-menu-report" data-settings="chat">${icon('chat', 15)}<span>${esc(t('set_chat_open'))}</span></button>`
    html += `<button type="button" class="p-menu-report" data-settings="menu">${icon('settings', 15)}<span>${esc(t('set_all'))}</span></button>`
    // Un souci pendant la lecture : le signaler d'ici, avec ce qui se lit.
    html += `<button type="button" class="p-menu-report" data-report="1">${icon('bug', 15)}<span>${esc(t('report_problem'))}</span></button>`
    this.el.menu.innerHTML = html
    this.el.menu.hidden = false
    this.showUI()
  }

  /** Liste des chapitres : reste ouverte jusqu'au choix (ou un clic ailleurs). */
  toggleChapters() {
    if (!this.el.menu.hidden && this.el.menu.dataset.kind === 'chapters') return this.closeMenu()
    const cur = this.currentChapter()
    let html = `<div class="p-menu-title">${esc(t('chapters'))}</div>`
    html += this.chapters.map((c) => `<button type="button" data-c="${c.start}" class="${c === cur ? 'on' : ''}">
      <span class="p-chap-row"><b>${esc(formatClock(c.start))}</b> ${esc(c.title)}</span>${c === cur ? icon('check', 16) : ''}</button>`).join('')
    this.el.menu.innerHTML = html
    this.el.menu.dataset.kind = 'chapters'
    this.el.menu.hidden = false
    this.el.menu.querySelector('.on')?.scrollIntoView({ block: 'nearest' })
    this.showUI()
  }

  currentChapter() {
    const t0 = this.video.currentTime
    let cur = null
    for (const c of this.chapters ?? []) if (c.start <= t0 + 0.5) cur = c
    return cur
  }

  updateChapterLabel() {
    if (!(this.chapters?.length > 1)) return
    const cur = this.currentChapter()
    const label = cur?.title ?? ''
    if (this.el.chapLabel.textContent !== label) this.el.chapLabel.textContent = label
  }

  closeMenu() { this.el.menu.hidden = true; delete this.el.menu.dataset.kind; this.scheduleHide() }

  /** Qualité plus haute chez Twitch qu'ici (main.js, showHqMissing) : grisée
   *  dans le menu de qualité, avec pourquoi — { label, text, action } ou
   *  null. Oubliée au chargement suivant. */
  setQualityNote(note) { this.qualityNote = note || null }

  /** Début de la diffusion d'une archive (ms, null sinon) : l'heure réelle
   *  de chaque instant, et « Aller à une heure ». */
  setBroadcastStart(ms) {
    this.broadcastStart = this.kind === 'vod' && Number.isFinite(ms) ? ms : null
  }

  /** « · 22:15 » : l'heure réelle d'un instant d'une archive ; vide sinon. */
  clockSuffix(t0) {
    // Direct à barre (setLiveTimeline) : l'heure à laquelle ce moment a été diffusé.
    const start = this.kind === 'vod' ? this.broadcastStart : this.liveTimeline?.startedAt
    if (!start || !Number.isFinite(t0)) return ''
    return ` · ${new Date(start + Math.max(0, t0) * 1000).toLocaleTimeString(lang(), { hour: '2-digit', minute: '2-digit' })}`
  }

  /** « Aller à 22:15 » : l'instant de l'archive diffusé à cette heure-là — le
   *  lendemain si l'heure précède le début (diffusion passée minuit). */
  gotoClock(hhmm) {
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || '')
    const d = this.video.duration
    if (!m || !this.broadcastStart || !(d > 0)) return false
    const target = new Date(this.broadcastStart)
    target.setHours(Number(m[1]), Number(m[2]), 0, 0)
    let at = (target.getTime() - this.broadcastStart) / 1000
    // La minute du début : son début ; plus tôt encore : le lendemain.
    if (at < -60) at += 86_400
    at = Math.max(0, at)
    if (at > d) { this.flash(t('vod_goto_out')); return false }
    this.video.currentTime = at
    return true
  }

  /** Minuteur de veille : la lecture s'arrête au bout de `minutes` (0 :
   *  coupé), et le parent ferme le lecteur (onSleep) — plus rien ne se
   *  charge, par le relais non plus. Il continue d'une vidéo à l'autre. */
  setSleep(minutes) {
    clearTimeout(this.sleepTimer)
    this.sleepMinutes = minutes > 0 ? minutes : 0
    this.sleepUntil = this.sleepMinutes ? Date.now() + this.sleepMinutes * 60_000 : 0
    if (!this.sleepUntil) return
    this.sleepTimer = setTimeout(() => {
      this.sleepUntil = 0
      this.sleepMinutes = 0
      this.video.pause()
      this.o.onSleep?.()
    }, this.sleepMinutes * 60_000)
  }

  /** Minutes restantes du minuteur de veille (arrondies au-dessus), 0 sans. */
  sleepLeft() {
    return this.sleepUntil > Date.now() ? Math.ceil((this.sleepUntil - Date.now()) / 60_000) : 0
  }

  onMenuClick(e) {
    e.stopPropagation()
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.report) { this.closeMenu(); this.o.onReport?.(); return }
    if (b.dataset.settings) { this.closeMenu(); this.o.onSettings?.(b.dataset.settings); return }
    if (b.dataset.relayOff) { this.closeMenu(); clearSegmentProxy(); this.o.onReload?.(); return }
    if (b.dataset.archiveLive) { this.closeMenu(); this.o.onArchiveLive?.(); return }
    if (b.dataset.goto) {
      // Hors de la VOD : le menu reste ouvert, avec l'avis.
      if (!this.gotoClock(this.el.menu.querySelector('.p-goto-time')?.value)) return
      this.closeMenu()
      return
    }
    if (b.dataset.src) {
      this.closeMenu()
      // Rien à faire seulement pour celle qui sert le direct et qui est déjà
      // en tête : la préférée, choisie pendant qu'un secours la remplace, est
      // retentée (le clic était ignoré).
      const id = b.dataset.src
      if (id !== this.liveSource || id !== liveSourceOrder(this.o.prefs)[0]) this.o.onSource?.(id)
      return
    }
    if (b.dataset.hqBack) {
      const back = this.hqBack
      this.closeMenu()
      back?.go()
      return
    }
    if (b.dataset.q) this.setQuality(b.dataset.q)
    if (b.dataset.s) this.setSpeed(Number(b.dataset.s))
    if (b.dataset.sleep !== undefined) this.setSleep(Number(b.dataset.sleep))
    if (b.dataset.comp !== undefined) this.setCompressor(b.dataset.comp === '1')
    if (b.dataset.c) { this.video.currentTime = Number(b.dataset.c); this.updateChapterLabel() }
    this.closeMenu()
  }

  // ── Image dans l'image, plein écran ────────────────────────────────────
  async togglePiP() {
    const v = this.video
    try {
      if (v.webkitSupportsPresentationMode && typeof v.webkitSetPresentationMode === 'function') {
        v.webkitSetPresentationMode(v.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture')
      } else if (document.pictureInPictureElement) await document.exitPictureInPicture()
      else await v.requestPictureInPicture()
    } catch { /* refusé par le navigateur : rien à faire */ }
  }

  get isFullscreen() {
    return Boolean(document.fullscreenElement || document.webkitFullscreenElement)
  }

  async toggleFullscreen() {
    const target = this.o.fullscreenTarget
    try {
      if (this.isFullscreen) {
        await (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.())
      } else if (target.requestFullscreen) {
        await target.requestFullscreen({ navigationUI: 'hide' })
        // En paysage sur mobile, on verrouille l'orientation si on peut.
        screen.orientation?.lock?.('landscape').catch(() => {})
      } else if (target.webkitRequestFullscreen) {
        target.webkitRequestFullscreen()
      } else if (isIOS && this.video.webkitEnterFullscreen) {
        // iPhone : seul le plein écran natif de la vidéo existe — sans le chat.
        this.video.webkitEnterFullscreen()
      }
    } catch { /* refusé : on reste en fenêtre */ }
  }

  syncFullscreen() {
    const fs = this.isFullscreen
    this.el.fs.innerHTML = icon(fs ? 'minimize' : 'maximize', 20)
    this.el.fs.title = t(fs ? 'exit_fullscreen' : 'fullscreen')
    if (!fs) screen.orientation?.unlock?.()
  }

  setChatOpen(open) {
    this.el.chat.classList.toggle('on', open)
  }
}
