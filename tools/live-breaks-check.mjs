// Vérifications des pauses pub d'un direct passées sur une autre source ou
// sur le flux autoplay (public/assets/js/adbackup.js), et de la lecture du
// vrai format du son d'un segment (player.js, tsAudioFormatOf), sans réseau :
// horloge, lecteur et playlists simulés.
// Lancer : node tools/live-breaks-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'

// player.js lit quelques objets du navigateur à son chargement.
const store = { getItem: () => null, setItem() {}, removeItem() {} }
globalThis.window ??= globalThis
globalThis.localStorage ??= store
globalThis.sessionStorage ??= store
globalThis.location ??= { hostname: 'localhost', search: '', href: 'http://localhost/', origin: 'http://localhost' }
globalThis.document ??= { createElement: () => ({ canPlayType: () => '', style: {} }), documentElement: { lang: 'fr', classList: { add() {}, remove() {}, contains: () => false } },
  addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], visibilityState: 'visible' }
globalThis.addEventListener ??= () => {}
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} })

const { AdBackup } = await import('../public/assets/js/adbackup.js')

// ── Horloge, lecteur et playlists simulés ────────────────────────────────
const set = (name, source) => ({ links: { Auto: `${name}/auto`, '720p60': `${name}/720`, '360p': `${name}/360` },
  variants: { '720p60': { h: 720 }, '360p': { h: 360 } }, source })
const auto = () => ({ links: { Auto: 'auto/auto', '360p': 'auto/360' }, variants: { '360p': { h: 360 } } })

function bench({ alternate = true } = {}) {
  const t = { now: 1_000_000, timers: [], ads: {}, log: [], searches: 0, source: 'bg' }
  const iso = (ms) => new Date(ms).toISOString()
  /** Playlist d'une source : 10 segments de 2 s, pub cousue jusqu'à `ads[nom]`. */
  const playlist = async (url) => {
    const end = t.ads[url.split('/')[0]]
    if (end === null) return null
    const head = end > t.now ? `#EXT-X-DATERANGE:ID="x",CLASS="twitch-stitched-ad",START-DATE="${iso(t.now - 20_000)}",END-DATE="${iso(end)}"\n` : ''
    return `#EXTM3U\n${head}#EXT-X-PROGRAM-DATE-TIME:${iso(t.now - 20_000)}\n${'#EXTINF:2.000,live\nhttps://x/s.ts\n'.repeat(10)}`
  }
  const main = set('main', 'bg')
  const player = {
    links: main.links, quality: '720p60', video: { paused: false }, left: 0,
    adBreakLeft() { return this.left },
    forgetAdBreaks() { if (this.left) { this.left = 0; b.onAdState(0) } },
    swapLinks(links, _v, { quality = null } = {}) {
      this.links = links
      if (quality && links[quality]) this.quality = quality
      else if (!links[this.quality]) this.quality = '360p'
      t.log.push(`joue ${links.Auto.split('/')[0]} ${this.quality}`)
    },
  }
  const b = new AdBackup({
    player, main: () => main, enabled: () => true, playlist, t: (k) => k,
    fetchAlternate: async () => { t.searches++; return alternate ? set('alt', 'twitch') : null },
    fetchBackup: async () => auto(),
    onSource: (id) => { t.source = id },
    now: () => t.now,
    setTimeout: (fn, ms) => { const id = { fn, at: t.now + ms }; t.timers.push(id); return id },
    clearTimeout: (id) => { t.timers = t.timers.filter((x) => x !== id) },
  })
  const settle = async () => { for (let i = 0; i < 40; i++) await Promise.resolve() }
  /** Bandeau de pause pub ouvert par le lecteur, `left` secondes. */
  t.ad = async (left) => { player.left = left; b.onAdState(left); await settle() }
  t.end = async () => { player.left = 0; b.onAdState(0); await settle() }
  /** Avance l'horloge, minuteries comprises. */
  t.wait = async (ms) => {
    const end = t.now + ms
    for (;;) {
      const next = t.timers.filter((x) => x.at <= end).sort((x, y) => x.at - y.at)[0]
      if (!next) break
      t.timers = t.timers.filter((x) => x !== next)
      t.now = Math.max(t.now, next.at)
      next.fn()
      await settle()
    }
    t.now = end
  }
  return { t, b, player, playing: () => player.links.Auto.split('/')[0] }
}

test('pub sur la source habituelle : l\'autre source, puis retour dans la qualité d\'avant', async () => {
  const { t, playing, player } = bench()
  t.ads.main = t.now + 30_000
  await t.ad(30)
  assert.equal(playing(), 'alt')
  assert.equal(t.source, 'twitch')
  await t.wait(60_000)
  assert.equal(playing(), 'main')
  assert.equal(player.quality, '720p60')
  assert.equal(t.source, 'bg')
})

test('pub partout au début : la recherche reprend tant que la pause dure', async () => {
  const { t, playing } = bench()
  t.ads.main = t.now + 600_000
  t.ads.alt = t.now + 600_000
  t.ads.auto = t.now + 25_000
  await t.ad(30)
  assert.equal(playing(), 'main')
  await t.wait(19_000)
  assert.equal(t.searches, 1)
  await t.wait(45_000)
  assert.equal(playing(), 'auto', 'flux autoplay redevenu sans pub, trouvé à un essai suivant')
})

test('les recherches s\'espacent, et s\'arrêtent avec la pause', async () => {
  const { t, playing } = bench()
  for (const k of ['main', 'alt', 'auto']) t.ads[k] = t.now + 3_600_000
  await t.ad(30)
  await t.wait(10 * 60_000)
  assert.ok(t.searches >= 9 && t.searches <= 12, `${t.searches} recherches en 10 min`)
  await t.end()
  const n = t.searches
  await t.wait(10 * 60_000)
  assert.equal(t.searches, n)
  assert.equal(playing(), 'main')
})

test('pub sur le flux de secours : la source habituelle si elle n\'en a plus', async () => {
  const { t, playing } = bench()
  t.ads.main = t.now + 20_000
  t.ads.alt = t.now + 600_000
  await t.ad(120)
  assert.equal(playing(), 'auto')
  await t.wait(45_000)
  await t.ad(30)
  assert.equal(playing(), 'main')
})

test('pub sur le flux de secours et la source habituelle : l\'autre flux de secours', async () => {
  const { t, playing, player } = bench()
  t.ads.main = t.now + 600_000
  t.ads.alt = t.now + 10_000
  await t.ad(60)
  assert.equal(playing(), 'auto')
  assert.equal(player.quality, '360p')
  await t.wait(40_000)
  t.ads.auto = t.now + 600_000
  await t.ad(30)
  assert.equal(playing(), 'alt')
  assert.equal(player.quality, '720p60', 'qualité d\'avant retrouvée sur l\'autre source')
})

test('pubs répétées après le retour : séjours plus longs, jamais abandonné', async () => {
  const { t, playing } = bench()
  let swaps = 0
  for (let i = 0; i < 6; i++) {
    t.ads.main = t.now + 15_000
    await t.ad(15)
    if (playing() !== 'alt') await t.wait(21_000)
    assert.equal(playing(), 'alt', `pause n° ${i + 1}`)
    swaps++
    const from = t.now
    while (playing() === 'alt' && t.now - from < 6 * 60_000) await t.wait(1000)
    assert.equal(playing(), 'main')
    const stay = t.now - from
    assert.ok(stay >= Math.min(i * 60_000, 300_000), `séjour n° ${i + 1} : ${stay / 1000} s`)
    await t.wait(5000)
  }
  assert.equal(swaps, 6)
})

test('flux de secours arrêté : la source habituelle reprend ; sinon, rien', async () => {
  const { t, b, playing } = bench()
  assert.equal(b.onFatal(), false)
  t.ads.main = t.now + 30_000
  await t.ad(30)
  assert.equal(playing(), 'alt')
  assert.equal(b.onFatal(), true)
  assert.equal(playing(), 'main')
})

test('en pause : rien ne relance la lecture, le retour attend la reprise', async () => {
  const { t, b, player, playing } = bench()
  t.ads.main = t.now + 20_000
  await t.ad(20)
  player.video.paused = true
  await t.wait(5 * 60_000)
  assert.equal(playing(), 'alt')
  player.video.paused = false
  b.onPlay()
  await t.wait(5000)
  assert.equal(playing(), 'main')
})

test('lecture fermée : plus aucune minuterie', async () => {
  const { t, b } = bench()
  for (const k of ['main', 'alt', 'auto']) t.ads[k] = t.now + 600_000
  await t.ad(30)
  b.destroy()
  assert.equal(t.timers.length, 0)
})

// ── Format du son d'un segment ───────────────────────────────────────────
const { tsAudioFormatOf } = await import('../public/assets/js/player.js')
const RATES = [96000, 88200, 64000, 48000, 44100, 32000]
/** Segment TS : des paquets vidéo, puis des trames AAC (contenu quelconque). */
function ts(rate, channels, { garbage = 0, frames = 12 } = {}) {
  const i = RATES.indexOf(rate)
  const es = Array.from({ length: garbage }, (_, k) => (k % 7 === 3 ? 0xff : k % 7 === 4 ? 0xf1 : 0x55))
  for (let f = 0; f < frames; f++) {
    const n = 200 + f
    es.push(0xff, 0xf1, (1 << 6) | (i << 2) | (channels >> 2), ((channels & 3) << 6) | (n >> 11), (n >> 3) & 255, ((n & 7) << 5) | 0x1f, 0xfc, ...Array(n - 7).fill(0x21))
  }
  const out = []
  const packets = (pid, pes) => {
    for (let first = true; pes.length; first = false) {
      const n = Math.min(184, pes.length)
      const h = [0x47, (first ? 0x40 : 0) | (pid >> 8), pid & 255, n < 184 ? 0x30 : 0x10]
      const pad = 184 - n
      out.push(...h, ...(pad === 1 ? [0] : pad ? [pad - 1, 0, ...Array(pad - 2).fill(255)] : []), ...pes.slice(0, n))
      pes = pes.slice(n)
    }
  }
  packets(0x100, [0, 0, 1, 0xe0, 0, 0, 0x80, 0x80, 5, 0x21, 0, 1, 0, 1, ...Array(900).fill(0x33)])
  packets(0x101, [0, 0, 1, 0xc0, 0, 0, 0x80, 0x80, 5, 0x21, 0, 1, 0, 1, ...es])
  return new Uint8Array(out)
}

test('format du son lu dans les trames d\'un segment TS', () => {
  assert.deepEqual(tsAudioFormatOf(ts(48000, 2)), { rate: 48000, channels: 2 })
  assert.deepEqual(tsAudioFormatOf(ts(44100, 2).buffer), { rate: 44100, channels: 2 })
  assert.deepEqual(tsAudioFormatOf(ts(44100, 1)), { rate: 44100, channels: 1 })
})

test('faux en-tête avant la première trame : écarté', () => {
  assert.deepEqual(tsAudioFormatOf(ts(48000, 2, { garbage: 150 })), { rate: 48000, channels: 2 })
})

test('fMP4, segment vide ou sans son : aucun format', () => {
  assert.equal(tsAudioFormatOf(new Uint8Array(1000)), null)
  assert.equal(tsAudioFormatOf(null), null)
  assert.equal(tsAudioFormatOf(ts(48000, 2, { frames: 0 }).slice(0, 188 * 5)), null)
})
