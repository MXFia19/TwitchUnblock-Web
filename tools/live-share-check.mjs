// Vérifications du partage d'un direct entre les spectateurs d'une chaîne
// (docker/live-share.mjs, relais avec LIVE_SOURCE=twitch), sans réseau :
// horloge et Twitch simulés, avec le vrai worker.js pour le parcours complet
// (get-live, liste « Auto », playlists).
// Lancer : node tools/live-share-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createLiveShare, liveSignature, HOT_MS, IDLE_MS, MAX_LIVES, SHARE_MS, STUCK_MS } from '../docker/live-share.mjs'

const ROOT = new URL('../', import.meta.url)
const dir = mkdtempSync(join(tmpdir(), 'live-share-'))
copyFileSync(new URL('worker.js', ROOT), join(dir, 'worker.mjs'))
const worker = (await import(pathToFileURL(join(dir, 'worker.mjs')))).default
rmSync(dir, { recursive: true, force: true })

const NAMES = ['chunked', '720p60', '160p30', 'audio_only']
let session = 0
/** Liste maîtresse d'usher (v1), une ouverture neuve à chaque appel. */
function master(login, { id = '111', names = NAMES } = {}) {
  const n = ++session
  return {
    url: `https://usher.ttvnw.net/api/channel/hls/${login}.m3u8?token=t${n}`,
    text: ['#EXTM3U', `#EXT-X-TWITCH-INFO:NODE="x",BROADCAST-ID="${id}",STREAM-TIME="${n}",USER-COUNTRY="MD"`,
      ...names.flatMap((v) => [`#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="${v}",NAME="${v}",AUTOSELECT=YES,DEFAULT=YES`,
        `#EXT-X-STREAM-INF:BANDWIDTH=${1000 + n},RESOLUTION=1280x720,CODECS="avc1.4D401F,mp4a.40.2",VIDEO="${v}",FRAME-RATE=60.000`,
        `https://euc12.playlist.ttvnw.net/v1/playlist/s${n}-${v}.m3u8`])].join('\n'),
  }
}
const firstUrl = (m) => m.text.split('\n').find((l) => l.startsWith('https://'))

/** Horloge et Twitch simulés ; `reads` : adresses vraiment lues. */
function bench() {
  const t = { now: 1_000_000_000_000, reads: [], status: 200, seq: null, end: false, fail: false }
  const upstream = async (url) => {
    t.reads.push(String(url))
    await new Promise((r) => setTimeout(r, 1))
    if (t.fail) throw new Error('réseau')
    const seq = t.seq ?? Math.floor(t.now / 2000)
    return new Response(t.status === 200 ? `#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:${seq}\n#EXTINF:2.000,live\nhttps://x.ttvnw.net/${seq}.ts${t.end ? '\n#EXT-X-ENDLIST' : ''}` : '',
      { status: t.status, headers: { 'Content-Type': 'application/vnd.apple.mpegurl' } })
  }
  return { t, live: createLiveShare(upstream, { now: () => t.now }) }
}

test('signature : diffusion et qualités, v1 et v2, jamais le débit ; rien sans numéro de diffusion', () => {
  assert.equal(liveSignature(master('a').text), liveSignature(master('a').text))
  assert.notEqual(liveSignature(master('a').text), liveSignature(master('a', { id: '222' }).text))
  assert.notEqual(liveSignature(master('a').text), liveSignature(master('a', { names: NAMES.slice(0, 2) }).text))
  const v2 = '#EXTM3U\n#EXT-X-SESSION-DATA:DATA-ID="BROADCAST-ID",VALUE="9"\n#EXT-X-STREAM-INF:BANDWIDTH=1,STABLE-VARIANT-ID="720p60",IVS-NAME="x"\nhttps://x'
  assert.equal(liveSignature(v2), '9 720p60')
  assert.equal(liveSignature('#EXTM3U\n#EXT-X-STREAM-INF:VIDEO="a"\nhttps://x'), null)
})

test('50 spectateurs d’une chaîne : une seule ouverture ; une autre chaîne a la sienne', async () => {
  const { live } = bench()
  const got = await Promise.all(Array.from({ length: 50 }, () => live.share('chaine', master('chaine'))))
  assert.equal(new Set(got.map((m) => m.url)).size, 1)
  assert.notEqual((await live.share('autre', master('autre'))).url, got[0].url)
  assert.deepEqual(live.stats(), { lives: 2, hour: { opened: 2, shared: 49 }, last: { opened: 0, shared: 0 } })
})

test('nouvelle diffusion ou nouvelles qualités : ouverture neuve, puis partagée', async () => {
  const { live } = bench()
  const a = await live.share('chaine', master('chaine'))
  const b = await live.share('chaine', master('chaine', { id: '222' }))
  assert.notEqual(a.url, b.url)
  const c = await live.share('chaine', master('chaine', { id: '222', names: [...NAMES, '480p30'] }))
  assert.notEqual(b.url, c.url)
  assert.equal((await live.share('chaine', master('chaine', { id: '222', names: [...NAMES, '480p30'] }))).url, c.url)
})

test('sans numéro de diffusion : rien n’est partagé', async () => {
  const { live } = bench()
  const bare = () => { const m = master('chaine'); m.text = m.text.replace(/BROADCAST-ID="\d+",/, ''); return m }
  assert.notEqual((await live.share('chaine', bare())).url, (await live.share('chaine', bare())).url)
  assert.equal(live.stats().hour.opened, 2)
})

test('liste maîtresse partagée servie de mémoire, jamais redemandée à Twitch', async () => {
  const { t, live } = bench()
  const m = await live.share('chaine', master('chaine'))
  const r = await live.fetch(m.url, { headers: {} })
  assert.equal(await r.text(), m.text)
  assert.match(r.headers.get('content-type'), /mpegurl/)
  assert.equal(t.reads.length, 0)
})

test('playlist : une lecture pour tous ceux qui la demandent ensemble, une neuve après HOT_MS', async () => {
  const { t, live } = bench()
  const u = firstUrl(await live.share('chaine', master('chaine')))
  const texts = await Promise.all(Array.from({ length: 20 }, async () => (await live.fetch(u)).text()))
  assert.equal(new Set(texts).size, 1)
  assert.equal(t.reads.length, 1)
  t.now += HOT_MS + 1
  await live.fetch(u)
  assert.equal(t.reads.length, 2)
})

test('HEAD, plage d’octets et adresses inconnues : telles quelles', async () => {
  const { t, live } = bench()
  const u = firstUrl(await live.share('chaine', master('chaine')))
  await live.fetch(u, { method: 'HEAD' })
  await live.fetch(u, { headers: { Range: 'bytes=0-1' } })
  await live.fetch('https://vod.ttvnw.net/a.ts')
  await live.fetch('https://vod.ttvnw.net/a.ts')
  assert.equal(t.reads.length, 4)
})

test('direct fini, adresse refusée ou playlist figée : ouverture abandonnée', async () => {
  for (const breakIt of [(t) => { t.end = true }, (t) => { t.status = 404 }, (t) => { t.status = 403 }]) {
    const { t, live } = bench()
    const m = await live.share('chaine', master('chaine'))
    breakIt(t)
    const r = await live.fetch(firstUrl(m))
    assert.equal(r.status, t.status)
    assert.notEqual((await live.share('chaine', master('chaine'))).url, m.url)
  }
  const { t, live } = bench()
  const m = await live.share('chaine', master('chaine'))
  t.seq = 5
  await live.fetch(firstUrl(m))
  t.now += STUCK_MS - 1000
  await live.fetch(firstUrl(m))
  assert.equal((await live.share('chaine', master('chaine'))).url, m.url)
  t.now += 2000
  await live.fetch(firstUrl(m))
  assert.notEqual((await live.share('chaine', master('chaine'))).url, m.url)
})

test('panne passagère de Twitch (500, 429, réseau) : ouverture gardée, erreur jamais gardée', async () => {
  const { t, live } = bench()
  const m = await live.share('chaine', master('chaine'))
  t.status = 500
  assert.equal((await live.fetch(firstUrl(m))).status, 500)
  t.now += HOT_MS + 1
  t.status = 200
  t.fail = true
  await assert.rejects(Promise.all([live.fetch(firstUrl(m)), live.fetch(firstUrl(m))]))
  t.fail = false
  assert.equal((await live.fetch(firstUrl(m))).status, 200)
  assert.equal((await live.share('chaine', master('chaine'))).url, m.url)
})

test('inactive : relue avant d’être donnée ; encore bonne ou remplacée, une seule fois pour tous', async () => {
  const { t, live } = bench()
  const m = await live.share('chaine', master('chaine'))
  t.now += IDLE_MS + 1
  const same = await Promise.all(Array.from({ length: 10 }, () => live.share('chaine', master('chaine'))))
  assert.deepEqual([...new Set(same.map((x) => x.url))], [m.url])
  assert.equal(t.reads.length, 1)
  t.now += IDLE_MS + 1
  t.status = 404
  const next = await Promise.all(Array.from({ length: 10 }, () => live.share('chaine', master('chaine'))))
  assert.equal(new Set(next.map((x) => x.url)).size, 1)
  assert.notEqual(next[0].url, m.url)
  assert.equal(t.reads.length, 2)
})

test('trop vieille : plus donnée aux nouveaux, encore lisible par les anciens', async () => {
  const { t, live } = bench()
  const m = await live.share('chaine', master('chaine'))
  for (let i = 0; i < 61; i++) { t.now += 60_000; await live.fetch(firstUrl(m)) }
  assert.ok(61 * 60_000 > SHARE_MS)
  assert.notEqual((await live.share('chaine', master('chaine'))).url, m.url)
  assert.equal((await live.fetch(firstUrl(m))).status, 200)
})

test('compteur par heure UTC, et nombre d’ouvertures gardées borné', async () => {
  const { t, live } = bench()
  await live.share('chaine', master('chaine'))
  t.now += 3_600_000
  assert.deepEqual(live.stats(), { lives: 1, hour: { opened: 0, shared: 0 }, last: { opened: 1, shared: 0 } })
  t.now += 7_200_000
  assert.deepEqual(live.stats().last, { opened: 0, shared: 0 })
  for (let i = 0; i < MAX_LIVES + 50; i++) await live.share(`c${i}`, master(`c${i}`))
  assert.ok(live.stats().lives <= MAX_LIVES)
})

test('parcours complet avec worker.js : 50 spectateurs, liens, Auto et playlists sur la même ouverture', async () => {
  const { t, live } = bench()
  let title = 'Titre 1'
  const real = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const u = new URL(String(input))
    if (u.hostname === 'gql.twitch.tv') {
      const q = JSON.parse(init.body).query
      return Response.json({ data: q.includes('PlaybackAccessToken') ? { streamPlaybackAccessToken: { value: '{}', signature: 's' } }
        : { user: { profileImageURL: 'a', broadcastSettings: { title, game: { displayName: 'Jeu' } } } } })
    }
    assert.equal(u.hostname, 'usher.ttvnw.net')
    const m = master('chaine')
    return Object.defineProperty(new Response(m.text), 'url', { value: m.url })
  }
  try {
    const ctx = { waitUntil() {}, passThroughOnException() {} }
    const env = { PROXY_FETCH: live.fetch, SHARE_LIVE: live.share }
    const ask = async (e) => (await worker.fetch(new Request('https://bg.test/api/get-live?name=Chaine&source=twitch&only=1'), e, ctx)).json()
    const all = await Promise.all(Array.from({ length: 50 }, () => ask(env)))
    assert.equal(new Set(all.map((x) => JSON.stringify(x.links))).size, 1)
    assert.equal(all[0].source, 'twitch')
    title = 'Titre 2'
    assert.equal((await ask(env)).title, 'Titre 2')
    // « Auto » : même ouverture que les autres qualités.
    const auto = await (await worker.fetch(new Request(all[0].links.Auto), env, ctx)).text()
    const inAuto = auto.split('\n').filter((l) => l.startsWith('https://bg.test/api/proxy'))
    for (const [k, v] of Object.entries(all[0].links)) if (k !== 'Auto') assert.ok(inAuto.includes(v), k)
    assert.equal(t.reads.length, 0)
    const media = await worker.fetch(new Request(inAuto[0]), env, ctx)
    assert.match(await media.text(), /#EXTINF:2\.000,live\nhttps:\/\/x\.ttvnw\.net\//)
    assert.equal(t.reads.length, 1)
    // Sans relais (Cloudflare) : comme avant, une ouverture par demande.
    const plain = await Promise.all([ask({}), ask({})])
    assert.notEqual(plain[0].links.Auto, plain[1].links.Auto)
  } finally { globalThis.fetch = real }
})

test('relais et image : module copié, et seulement avec LIVE_SOURCE=twitch', () => {
  const relay = readFileSync(new URL('docker/relay.mjs', ROOT), 'utf8')
  assert.match(relay, /LIVE_SOURCE \? createLiveShare\(proxyFetch, .*\) : null/)
  assert.match(readFileSync(new URL('Dockerfile', ROOT), 'utf8'), /COPY docker\/live-share\.mjs \.\/live-share\.mjs/)
  assert.ok(fileURLToPath(ROOT))
})
