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
import { createLiveShare, liveSignature, HOT_MS, IDLE_MS, MAX_LIVES, SHARE_MS, STUCK_MS, WAY_DOWN_MS, WAY_FAILS } from '../docker/live-share.mjs'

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

/** Serveur à deux adresses : `by[0]` (IPv4) et `by[1]` (IPv6), chacune avec
 *  ses lectures et ses pannes. */
function bench2(opts = {}) {
  const t = { now: 1_000_000_000_000, down: 0, by: [{ reads: [], status: 200, fail: false }, { reads: [], status: 200, fail: false }] }
  const way = (w) => async (url) => {
    w.reads.push(String(url))
    await new Promise((r) => setTimeout(r, 1))
    if (w.fail) throw new Error('réseau')
    return new Response(w.status === 200 ? `#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:${Math.floor(t.now / 2000)}\n#EXTINF:2.000,live\nhttps://x.ttvnw.net/a.ts` : '', { status: w.status })
  }
  return { t, live: createLiveShare(t.by.map(way), { now: () => t.now, onWayDown: () => { t.down++ }, ...opts }) }
}
const open = async (live, n) => { const out = []; for (let i = 0; i < n; i++) out.push(firstUrl(await live.share(`c${i}`, master(`c${i}`)))); return out }

test('deux adresses : chaînes réparties, chacune toujours lue par la même', async () => {
  const { t, live } = bench2()
  const urls = await open(live, 40)
  for (let k = 0; k < 3; k++) { t.now += 2000; for (const u of urls) await live.fetch(u) }
  const [a, b] = t.by.map((w) => new Set(w.reads))
  assert.equal(a.size + b.size, 40)
  assert.ok(Math.abs(a.size - b.size) <= 2, `${a.size} et ${b.size}`)
  assert.equal([...a].filter((u) => b.has(u)).length, 0)
  const s = live.stats()
  assert.equal(s.hour.opened, 40)
  assert.equal(s.ways[0].hour.opened + s.ways[1].hour.opened, 40)
  assert.equal(s.ways[0].hour.reads + s.ways[1].hour.reads, 120)
  assert.deepEqual(s.ways.map((w) => w.up), [true, true])
})

test('deux adresses : une grosse chaîne compte, les suivantes vont à l’autre', async () => {
  const { t, live } = bench2()
  const [big] = await open(live, 1)
  for (let i = 0; i < 200; i++) { t.now += HOT_MS + 1; await live.fetch(big) }
  for (let i = 0; i < 8; i++) {
    const u = firstUrl(await live.share(`petite${i}`, master(`petite${i}`)))
    await live.fetch(u)
  }
  assert.ok(new Set(t.by[1].reads).size >= 6)
})

test('deux adresses : trop vieille, l’ouverture garde son adresse pour ceux qui la lisent', async () => {
  const { t, live } = bench2()
  const [, u] = await open(live, 2)
  for (let i = 0; i < 61; i++) { t.now += 60_000; await live.fetch(u) }
  assert.notEqual(firstUrl(await live.share('c1', master('c1'))), u)
  const before = t.by[1].reads.length
  t.now += 2000
  await Promise.all([live.fetch(u), live.fetch(u)])
  assert.equal(t.by[1].reads.length, before + 1)
  assert.equal(t.by[0].reads.length, 0)
})

test('deux adresses : la deuxième en panne, lecture refaite par la première sans erreur, puis retour', async () => {
  for (const breakIt of [(w) => { w.fail = true }, (w) => { w.status = 403 }, (w) => { w.status = 500 }]) {
    const { t, live } = bench2()
    const urls = await open(live, 12)
    breakIt(t.by[1])
    for (const u of urls) assert.equal((await live.fetch(u)).status, 200)
    assert.equal(t.down, 1)
    assert.equal(t.by[1].reads.length, WAY_FAILS)
    assert.equal(live.stats().ways[1].up, false)
    // Mise de côté : plus rien n'y passe, nouvelles chaînes comprises.
    for (let i = 0; i < 6; i++) await live.fetch(firstUrl(await live.share(`n${i}`, master(`n${i}`))))
    assert.equal(t.by[1].reads.length, WAY_FAILS)
    // Revenue : ses directs d'avant la reprennent.
    t.by[1].fail = false
    t.by[1].status = 200
    t.now += WAY_DOWN_MS + 1
    for (const u of urls) assert.equal((await live.fetch(u)).status, 200)
    assert.ok(t.by[1].reads.length >= WAY_FAILS + 5)
    assert.equal(live.stats().ways[1].up, true)
  }
})

test('deux adresses : direct fini ou panne de Twitch partout, jamais mis sur le compte de l’adresse', async () => {
  const { t, live } = bench2()
  const [, u] = await open(live, 2)
  t.by[0].status = t.by[1].status = 404
  assert.equal((await live.fetch(u)).status, 404)
  assert.equal(t.down, 0)
  t.by[0].status = t.by[1].status = 200
  assert.notEqual(firstUrl(await live.share('c1', master('c1'))), u)
  const two = bench2()
  const urls = await open(two.live, 8)
  two.t.by[0].fail = two.t.by[1].fail = true
  for (const x of urls) await assert.rejects(two.live.fetch(x))
  assert.equal(two.t.down, 0)
})

test('deux adresses : directs ouverts avant un redémarrage, répartis et comptés ; VODs et une seule adresse, comme avant', async () => {
  const { t, live } = bench2()
  const old = Array.from({ length: 20 }, (_, i) => `https://euc12.playlist.ttvnw.net/v1/playlist/vieux${i}.m3u8`)
  for (let k = 0; k < 3; k++) { t.now += 2000; for (const u of old) assert.equal((await live.fetch(u)).status, 200) }
  const [a, b] = t.by.map((w) => new Set(w.reads))
  assert.deepEqual([a.size, b.size], [10, 10])
  const s = live.stats()
  assert.deepEqual(s.ways.map((w) => w.hour.reads), [30, 30])
  assert.equal(s.hour.opened, 0)
  assert.equal(live.loginOf(old[0]), null)
  await live.fetch('https://d2nvs31859zcd8.cloudfront.net/x/chunked/index-dvr.m3u8')
  assert.equal(t.by[0].reads.length, 31)
  assert.equal(live.stats().ways[0].hour.reads, 30)
  const one = bench()
  await Promise.all([one.live.fetch(old[0]), one.live.fetch(old[0])])
  assert.equal(one.t.reads.length, 2)
})

test('deux adresses : heure suivante, compteurs rangés ; pubs comptées par adresse', async () => {
  const { t, live } = bench2({ isAd: () => true })
  const urls = await open(live, 4)
  for (const u of urls) await live.fetch(u)
  t.now += 3_600_000
  const s = live.stats()
  assert.deepEqual(s.ways.map((w) => w.hour), [{ opened: 0, reads: 0, ads: 0 }, { opened: 0, reads: 0, ads: 0 }])
  assert.equal(s.ways.reduce((n, w) => n + w.last.ads, 0), 4)
  assert.equal(s.ways.reduce((n, w) => n + w.last.opened, 0), 4)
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
  assert.match(relay, /LIVE_SOURCE \? createLiveShare\(TWO_WAYS \? \[proxyFetch, .*IPV6\)\] : proxyFetch, \{[^}]*\}\) : null/)
  assert.match(relay, /TWO_WAYS = LIVE_SOURCE && /)
  assert.match(readFileSync(new URL('Dockerfile', ROOT), 'utf8'), /COPY docker\/live-share\.mjs \.\/live-share\.mjs/)
  assert.ok(fileURLToPath(ROOT))
})
