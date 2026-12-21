// ═══════════════════════════════════════════════════════════════════════════
//  Liste maîtresse du secours des VODs (worker.js : backupMasterLink,
//  handleVodMaster).
//
//  Une VOD sans liste d'usher (réservée aux abonnés : usher répond 403) passe
//  par le secours, qui trouve les playlists par qualité sur le CDN. « Auto »
//  y était la meilleure qualité seule — souvent l'original en 1440p, que le
//  lecteur ne pouvait pas quitter quand le débit ne suivait pas. Vérifié ici :
//  Auto devient une liste maîtresse des qualités H.264 trouvées, écrite par
//  /api/vod-master, dont les paramètres sont contrôlés.
//
//  Lancer : node tools/vod-master-check.mjs (Node 22.13 ou plus). Réseau
//  simulé : rien ne part chez Twitch.
// ═══════════════════════════════════════════════════════════════════════════
import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = new URL('..', import.meta.url)
const dir = mkdtempSync(join(tmpdir(), 'tu-vodmaster-'))
copyFileSync(new URL('worker.js', ROOT), join(dir, 'worker.mjs'))
const worker = (await import(pathToFileURL(join(dir, 'worker.mjs')).href)).default

const CDN = 'https://d3vd9lfkzbru3h.cloudfront.net'
const HASH = 'abc123def_chan_318716547811_1797789402'
const VOD = '2964189313'
let found = new Set()   // qualités présentes sur le CDN simulé

const realFetch = globalThis.fetch
globalThis.fetch = async (input, init = {}) => {
  const u = String(input?.url ?? input)
  if (u.startsWith('https://gql.twitch.tv/')) {
    return Response.json({ data: {
      videoPlaybackAccessToken: { value: '{"chansub":{"restricted_bitrates":["1080p60"]}}', signature: 'sig' },
      video: { seekPreviewsURL: `${CDN}/${HASH}/storyboards/${VOD}-info.json` },
    } })
  }
  if (u.startsWith('https://usher.ttvnw.net/')) return new Response('[]', { status: 403 })
  if (u.startsWith(`${CDN}/${HASH}/`)) {
    const [q, name] = u.slice(`${CDN}/${HASH}/`.length).split('/')
    const ok = found.has(q) && name === 'index-dvr.m3u8'
    if ((init.method || 'GET') === 'HEAD') return new Response(null, { status: ok ? 200 : 404 })
    return ok ? new Response('#EXTM3U\n#EXT-X-TARGETDURATION:10\n', { headers: { 'Content-Type': 'application/vnd.apple.mpegurl' } }) : new Response(null, { status: 404 })
  }
  if (u.includes('.cloudfront.net/') || u.includes('twitch.tv')) return new Response(null, { status: 404 })
  return realFetch(input, init)
}
after(() => { globalThis.fetch = realFetch; try { rmSync(dir, { recursive: true, force: true }) } catch {} })

const ctx = { waitUntil() {}, passThroughOnException() {} }
const ask = (path, init) => worker.fetch(new Request(`https://w.test${path}`, init), {}, ctx)
const links = async () => (await (await ask(`/api/get-m3u8?id=${VOD}&proxy=true`)).json())

test('secours : Auto devient une liste maîtresse des qualités H.264', async () => {
  found = new Set(['chunked', '1080p60', '720p60', '480p30', '360p30', '160p30', 'audio_only'])
  const j = await links()
  assert.equal(j.info, 'Backup')
  assert.notEqual(j.links.Auto, j.links.Source)
  const a = new URL(j.links.Auto)
  assert.equal(a.origin + a.pathname, 'https://w.test/api/vod-master')
  assert.equal(a.searchParams.get('id'), VOD)
  assert.equal(a.searchParams.get('root'), `${CDN}/${HASH}`)
  assert.equal(a.searchParams.get('name'), 'index-dvr.m3u8')
  assert.equal(a.searchParams.get('q'), '1080p60,720p60,480p30,360p30,160p30')
  // Les qualités fixes restent là, l'original aussi.
  assert.match(decodeURIComponent(j.links.Source), /\/chunked\/index-dvr\.m3u8/)
  assert.match(decodeURIComponent(j.links['720p60']), /\/720p60\/index-dvr\.m3u8/)
})

test('/api/vod-master : une variante par qualité, du plus haut au plus bas, par le proxy', async () => {
  found = new Set(['chunked', '1080p60', '720p60', '480p30', '360p30', '160p30'])
  const r = await ask(new URL((await links()).links.Auto).pathname + new URL((await links()).links.Auto).search)
  assert.equal(r.status, 200)
  assert.match(r.headers.get('content-type'), /mpegurl/)
  assert.equal(r.headers.get('access-control-allow-origin'), '*')
  const text = await r.text()
  assert.ok(text.startsWith('#EXTM3U\n'))
  const inf = text.split('\n').filter((l) => l.startsWith('#EXT-X-STREAM-INF:'))
  const uris = text.split('\n').filter((l) => l.startsWith('https://'))
  assert.equal(inf.length, 5)
  assert.equal(uris.length, 5)
  const bws = inf.map((l) => Number(/BANDWIDTH=(\d+)/.exec(l)[1]))
  assert.deepEqual([...bws].sort((x, y) => y - x), bws)
  assert.match(inf[0], /RESOLUTION=1920x1080,FRAME-RATE=60\.000/)
  for (const [i, q] of ['1080p60', '720p60', '480p30', '360p30', '160p30'].entries()) {
    const u = new URL(uris[i])
    assert.equal(u.origin + u.pathname, 'https://w.test/api/proxy')
    assert.equal(u.searchParams.get('url'), `${CDN}/${HASH}/${q}/index-dvr.m3u8`)
    assert.equal(u.searchParams.get('isVod'), 'true')
    assert.equal(u.searchParams.get('tu'), null)   // aucun jeton donné
  }
})

test('moins de 2 qualités H.264 : Auto reste la meilleure qualité, comme avant', async () => {
  found = new Set(['chunked', '720p60', 'audio_only'])
  const j = await links()
  assert.equal(j.links.Auto, j.links.Source)
})

test('/api/vod-master : paramètres contrôlés', async () => {
  const base = `id=${VOD}&name=index-dvr.m3u8&q=720p60`
  const root = encodeURIComponent(`${CDN}/${HASH}`)
  assert.equal((await ask(`/api/vod-master?${base}&root=${root}`)).status, 200)
  for (const bad of [
    `id=${VOD}&name=index-dvr.m3u8&q=720p60&root=${encodeURIComponent(`${CDN}/${HASH}/../x`)}`,   // chemin glissé
    `id=${VOD}&name=index-dvr.m3u8&q=chunked&root=${root}`,                                     // pas l'original
    `id=${VOD}&name=index-dvr.m3u8&q=&root=${root}`,
    `id=${VOD}&name=..%2Fx.m3u8&q=720p60&root=${root}`,
    `id=abc&name=index-dvr.m3u8&q=720p60&root=${root}`,
    `id=${VOD}&name=highlight-1.m3u8&q=720p60&root=${root}`,                                     // highlight d'une autre vidéo
    `id=${VOD}&name=index-dvr.m3u8&q=720p60&root=${encodeURIComponent('http://d3vd9lfkzbru3h.cloudfront.net/x')}`,
  ]) assert.equal((await ask(`/api/vod-master?${bad}`)).status, 400, bad)
  // Hôte hors liste : refusé comme par /api/proxy.
  assert.equal((await ask(`/api/vod-master?${base}&root=${encodeURIComponent('https://example.com/x')}`)).status, 403)
  assert.equal((await ask(`/api/vod-master?${base}&root=${root}`, { method: 'POST' })).status, 405)
  const h = await ask(`/api/vod-master?id=${VOD}&name=highlight-${VOD}.m3u8&q=720p60&root=${root}`)
  assert.equal(h.status, 200)
  assert.match(await h.text(), /highlight-2964189313\.m3u8/)
})
