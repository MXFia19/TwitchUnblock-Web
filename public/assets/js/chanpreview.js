// ═══════════════════════════════════════════════════════════════════════════
//  Aperçu du direct sur la page d'une chaîne (fb_mxui8m4x) : le direct muet
//  par-dessus la miniature, comme sur Twitch, en 360p environ, par les
//  sources habituelles (api.getLive). Un clic l'ouvre en grand (data-live de
//  la boîte, comme la miniature avant). Rien sous un lecteur ouvert (même
//  réduit), onglet caché ou miniature hors de l'écran ; réglage « Aperçu du
//  direct sur la page d'une chaîne » (prefs.channelPreview). Même idée que
//  l'app iPhone et Android.
// ═══════════════════════════════════════════════════════════════════════════
import * as api from './api.js'
import { t } from './i18n.js'
import { failedProxy, heightOf, liveRequestUrl, loadHls } from './player.js'
import { store } from './store.js'

/** Aperçu en cours : { login, box, video, io, visible, hls, playing, failed, token }. */
let cur = null
/** Adresses déjà trouvées (5 min) : revenir sur la page ne relance pas
 *  toutes les sources du direct. */
const found = new Map()
let watching = false
/** Relais en panne : le principal, puis son secours. */
const MAX_REROUTES = 2

const enabled = () => store.prefs.channelPreview !== false
/** Aucun lecteur : #watch reste caché tant qu'aucun n'est ouvert. */
const noPlayer = () => document.getElementById('watch')?.hidden !== false

function allowed(c) {
  return c === cur && c.box.isConnected && c.visible && !document.hidden && noPlayer() && enabled()
}

/** La boîte de la miniature vient d'être dessinée (renderChannel). */
export function startChannelPreview(box, login) {
  stopChannelPreview()
  if (!box || !login) return
  const video = box.querySelector('video')
  if (!video) return
  const c = { login: login.toLowerCase(), box, video, io: null, visible: false, hls: null, playing: false, failed: false, reroutes: 0, token: 0 }
  cur = c
  watchOnce()
  const sound = box.querySelector('.hero-sound')
  sound?.addEventListener('click', (e) => {
    // La boîte ouvre le direct (data-live) : pas ce bouton.
    e.stopPropagation()
    e.preventDefault()
    video.muted = !video.muted
    paintSound(c)
  })
  c.io = new IntersectionObserver((entries) => {
    c.visible = entries.some((e) => e.isIntersecting)
    update()
  })
  c.io.observe(box)
}

/** Page quittée ou redessinée : plus rien ne joue. */
export function stopChannelPreview() {
  const c = cur
  cur = null
  if (!c) return
  c.io?.disconnect()
  halt(c)
}

/** Réglage changé, lecteur ouvert ou fermé, onglet caché ou revenu. */
export function update() {
  const c = cur
  if (!c) return
  if (!c.box.isConnected) return stopChannelPreview()
  if (allowed(c)) {
    // Pas de direct trouvé, ou panne : pas de nouvel essai avant la
    // prochaine ouverture de la page (sinon un getLive à chaque défilement).
    if (!c.playing && !c.failed) play(c)
  } else if (c.playing) {
    halt(c)
  }
}

function watchOnce() {
  if (watching) return
  watching = true
  document.addEventListener('visibilitychange', update)
  const w = document.getElementById('watch')
  if (w) new MutationObserver(update).observe(w, { attributes: true, attributeFilter: ['hidden'] })
}

async function play(c) {
  c.playing = true
  const token = ++c.token
  const live = (c2) => c2 === cur && c2.token === token && c2.playing
  const url = await previewUrl(c.login)
  if (!live(c)) return
  if (!url) {
    // Pas de direct trouvé : la miniature reste.
    c.playing = false
    c.failed = true
    c.token++
    return
  }
  const Hls = await loadHls()
  if (!live(c)) return
  const v = c.video
  v.muted = true
  v.onplaying = () => {
    if (c !== cur) return
    c.box.classList.add('previewing')
    paintSound(c)
  }
  if (Hls?.isSupported()) {
    const hls = new Hls({
      xhrSetup: (xhr, reqUrl) => {
        const fixed = liveRequestUrl(reqUrl, url)
        if (fixed !== reqUrl) xhr.open('GET', fixed, true)
      },
      capLevelToPlayerSize: true,
      liveSyncDuration: 4,
      liveMaxLatencyDuration: 14,
      maxBufferLength: 8,
      backBufferLength: 0,
    })
    c.hls = hls
    hls.on(Hls.Events.ERROR, (_e, data) => {
      if (!data.fatal || c !== cur) return
      halt(c)
      // Relais en panne : par un autre chemin, comme le lecteur. Toute autre
      // panne : la miniature revient, sans relance (simple aperçu).
      const down = navigator.onLine !== false ? failedProxy(data) : null
      if (down && c.reroutes < MAX_REROUTES && api.markWorkerDown(down)) {
        c.reroutes++
        found.delete(c.login)
        update()
      } else c.failed = true
    })
    hls.on(Hls.Events.MANIFEST_PARSED, () => { v.play().catch(() => {}) })
    hls.loadSource(url)
    hls.attachMedia(v)
  } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
    v.onerror = () => { if (c === cur) { c.failed = true; halt(c) } }
    v.src = url
    v.play().catch(() => {})
  }
}

function halt(c) {
  c.playing = false
  c.token++
  c.hls?.destroy()
  c.hls = null
  const v = c.video
  v.onplaying = null
  v.onerror = null
  v.pause()
  v.removeAttribute('src')
  v.load()
  c.box.classList.remove('previewing')
}

function paintSound(c) {
  const b = c.box.querySelector('.hero-sound')
  if (!b) return
  b.hidden = false
  b.classList.toggle('on', !c.video.muted)
  b.setAttribute('aria-pressed', String(!c.video.muted))
  b.setAttribute('aria-label', t(c.video.muted ? 'unmute' : 'mute'))
}

/** Lien du direct le plus proche de 360p (jamais « Auto » ni le son seul). */
async function previewUrl(login) {
  const known = found.get(login)
  if (known && Date.now() - known.at < 5 * 60_000) return known.url
  const res = await api.getLive(login).catch(() => null)
  const links = res?.links
  if (!links) return null
  const keys = Object.keys(links).filter((k) => heightOf(k, res.variants) > 0)
  keys.sort((a, b) => Math.abs(heightOf(a, res.variants) - 360) - Math.abs(heightOf(b, res.variants) - 360))
  const url = links[keys[0]] ?? null
  if (url) found.set(login, { url, at: Date.now() })
  return url
}
