// Vérifications du retrait des pubs cousues dans les VODs (vodads.js), sans
// réseau ni navigateur : mêmes playlists d'essai que les tests de l'app
// iPhone (Tests/LivePlaylistTests.swift, partie « VOD »), et branchement du
// chargeur dans le lecteur (player.js) pour les VODs seulement.
// Lancer : node tools/vod-ads-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { removeVodAds, vodAdSegments, tagAttribute } from '../public/assets/js/vodads.js'

const ROOT = new URL('../', import.meta.url)
const read = (path) => readFileSync(new URL(path, ROOT), 'utf8')

const header = '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-TARGETDURATION:6\n#EXT-X-MEDIA-SEQUENCE:100\n'
const ad = '#EXT-X-DATERANGE:ID="break-1",CLASS="twitch-stitched-ad",START-DATE="2026-11-06T12:00:02Z",DURATION=4'
const media = [
  '#EXT-X-PROGRAM-DATE-TIME:2026-11-06T12:00:00Z',
  '#EXT-X-MAP:URI="init-live.mp4"',
  '#EXTINF:2,live',
  'live-100.mp4',
  '#EXT-X-DISCONTINUITY',
  '#EXT-X-MAP:URI="init-ad.mp4"',
  '#EXTINF:2,',
  'ad-101.mp4',
  '#EXTINF:2,',
  'ad-102.mp4',
  '#EXT-X-DISCONTINUITY',
  '#EXT-X-MAP:URI="init-live-2.mp4"',
  '#EXTINF:2,live',
  'live-103.mp4',
].join('\n') + '\n'
const titles = (text) => vodAdSegments(text).segments.map((s) => s.title)

test('segments de pub retirés, avec leurs balises', () => {
  const r = removeVodAds(header + ad + '\n' + media + '#EXT-X-ENDLIST\n')
  assert.ok(r)
  assert.equal(r.removed, 2)
  const clean = r.text
  assert.deepEqual(titles(clean), ['live', 'live'])
  assert.ok(!clean.includes('ad-101') && !clean.includes('ad-102'), 'aucune adresse de pub')
  assert.ok(!clean.includes('init-ad.mp4'), 'init qui ne sert qu’aux pubs retiré')
  assert.ok(clean.includes('init-live.mp4') && clean.includes('init-live-2.mp4'), 'init du contenu gardés')
  assert.ok(!clean.includes('twitch-stitched-ad'), 'DATERANGE de pub retirée')
  assert.ok(!clean.includes('#EXT-X-DISCONTINUITY\n#EXT-X-DISCONTINUITY'), 'ruptures fusionnées')
  assert.ok(clean.includes('#EXT-X-ENDLIST') && clean.includes('#EXT-X-MEDIA-SEQUENCE:100'), 'en-tête et fin gardés')
  assert.equal(removeVodAds(clean), null, 'plus rien à retirer')
})

test('playlist sans pub laissée telle quelle', () => {
  assert.equal(removeVodAds(header + '#EXTINF:2,live\nlive.ts\n#EXT-X-ENDLIST\n'), null)
  assert.equal(removeVodAds('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nchunked/index-dvr.m3u8\n'), null, 'liste des qualités')
  assert.equal(removeVodAds(null), null)
})

test('pré-roll titré sans date retiré', () => {
  const titled = header + '#EXTINF:2,Amazon|123\npre-1.ts\n#EXT-X-DISCONTINUITY\n#EXTINF:2,\nvod-1.ts\n#EXTINF:2,\nvod-2.ts\n#EXT-X-ENDLIST\n'
  const r = removeVodAds(titled)
  assert.equal(vodAdSegments(r.text).segments.length, 2)
  assert.ok(!r.text.startsWith('#EXT-X-DISCONTINUITY'))
})

test('jamais une playlist sans segment', () => {
  assert.equal(removeVodAds(header + '#EXTINF:2,Amazon\nonly-ad.ts\n'), null)
})

test('ID stitched-ad-… et END-ON-NEXT reconnus', () => {
  const p = header
    + '#EXT-X-DATERANGE:ID="stitched-ad-1",CLASS="other",START-DATE="2026-11-06T12:00:02Z",DURATION=2\n'
    + '#EXT-X-PROGRAM-DATE-TIME:2026-11-06T12:00:00Z\n#EXTINF:2,\na.ts\n#EXTINF:2,\nb.ts\n#EXTINF:2,\nc.ts\n#EXT-X-ENDLIST\n'
  assert.deepEqual(removeVodAds(p).text.match(/^[abc]\.ts$/gm), ['a.ts', 'c.ts'])
  const next = header
    + '#EXT-X-DATERANGE:ID="x1",CLASS="twitch-stitched-ad",START-DATE="2026-11-06T12:00:02Z",END-ON-NEXT=YES\n'
    + '#EXT-X-DATERANGE:ID="x2",CLASS="twitch-stitched-ad",START-DATE="2026-11-06T12:00:04Z",DURATION=0.5\n'
    + '#EXT-X-PROGRAM-DATE-TIME:2026-11-06T12:00:00Z\n#EXTINF:2,\na.ts\n#EXTINF:2,\nb.ts\n#EXTINF:2,\nc.ts\n#EXTINF:2,\nd.ts\n#EXT-X-ENDLIST\n'
  assert.deepEqual(removeVodAds(next).text.match(/^[abcd]\.ts$/gm), ['a.ts', 'd.ts'])
})

test('virgule entre guillemets', () => {
  assert.equal(tagAttribute('#EXT-X-DATERANGE:ID="a,b",CLASS="twitch-stitched-ad"', 'CLASS'), 'twitch-stitched-ad')
  assert.equal(tagAttribute('#EXT-X-DATERANGE:ID="a,b', 'ID'), null)
})

test('branché dans le lecteur pour les VODs seulement', () => {
  const player = read('public/assets/js/player.js')
  assert.match(player, /import \{ removeVodAds \} from '\.\/vodads\.js'/)
  assert.match(player, /this\.kind === 'vod' \? \{ pLoader: vodAdsPlaylistLoader\(Hls, this\) \}/)
})
