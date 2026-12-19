// ── Pubs cousues dans les VODs ──────────────────────────────────────────
// Dans certains pays (Japon, fb_mxsa8iie du 18/12), Twitch coud des pubs
// dans la playlist d'une VOD, comme dans un direct : segments titrés
// « Amazon… », ou couverts par une DATERANGE de classe « twitch-stitched-ad »
// (ID « stitched-ad-… »). Depuis la France on n'en voit aucune. Ces segments
// sont retirés pour de bon, avec leurs balises propres (durée, plage
// d'octets, date…), leurs DATERANGE, et un EXT-X-MAP ou EXT-X-KEY qui ne
// sert qu'à eux ; deux EXT-X-DISCONTINUITY qui se suivent n'en font plus
// qu'une. Les minutes de la VOD (chat, chapitres, reprise) restent donc
// justes. Même règle que l'app iPhone (TwitchAdPlaylist.removingAds) et
// Android (VodAds) : à garder pareilles.

const AD_CLASS = 'twitch-stitched-ad'
const MAX_AD = 200 // s : une pause plus longue n'est pas crue
const PER_SEGMENT = ['#EXTINF:', '#EXT-X-BYTERANGE:', '#EXT-X-PROGRAM-DATE-TIME:', '#EXT-X-GAP', '#EXT-X-BITRATE:']

const isAd = (cls, id) => cls === AD_CLASS || Boolean(id?.startsWith('stitched-ad-'))

/** Valeur d'un attribut d'une balise (guillemets retirés) ; les virgules
 *  entre guillemets ne coupent pas. */
export function tagAttribute(line, name) {
  const colon = line.indexOf(':')
  if (colon < 0) return null
  const fields = []
  let quoted = false
  let cur = ''
  for (const ch of line.slice(colon + 1)) {
    if (ch === '"') quoted = !quoted
    if (ch === ',' && !quoted) { fields.push(cur); cur = '' } else cur += ch
  }
  fields.push(cur)
  if (quoted) return null
  const f = fields.find((x) => x.startsWith(name + '='))
  if (f == null) return null
  let v = f.slice(name.length + 1)
  if (v.startsWith('"')) v = v.slice(1, -1)
  return v
}

const num = (v) => {
  if (v == null || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : null
}
const date = (v) => {
  if (!v) return null
  const t = Date.parse(v)
  return Number.isFinite(t) ? t : null
}

/** Segments de la playlist ({ line, duration, start, title, ad }) et lignes. */
export function vodAdSegments(text) {
  const lines = String(text).split('\n').map((l) => l.trim())
  // Les DATERANGE peuvent suivre leurs segments, ou répartir début et fin
  // sur deux balises du même ID : toutes lues d'abord.
  const attrs = new Map()
  for (const l of lines) {
    if (!l.startsWith('#EXT-X-DATERANGE:')) continue
    const id = tagAttribute(l, 'ID')
    if (id == null) continue
    const a = attrs.get(id) ?? {}
    for (const k of ['CLASS', 'START-DATE', 'END-DATE', 'DURATION', 'PLANNED-DURATION', 'END-ON-NEXT']) {
      const v = tagAttribute(l, k)
      if (v != null) a[k] = v
    }
    attrs.set(id, a)
  }
  const ranges = []
  for (const [id, a] of attrs) {
    if (!isAd(a.CLASS, id)) continue
    const start = date(a['START-DATE'])
    if (start == null) continue
    let following = null
    if (a['END-ON-NEXT'] === 'YES') {
      if (!a.CLASS || a.DURATION != null || a['END-DATE'] != null) continue
      for (const b of attrs.values()) {
        const s = b.CLASS === a.CLASS ? date(b['START-DATE']) : null
        if (s != null && s > start && (following == null || s < following)) following = s
      }
    }
    const duration = num(a.DURATION) ?? num(a['PLANNED-DURATION'])
    const end = following ?? date(a['END-DATE']) ?? start + (duration ?? MAX_AD) * 1000
    const capped = Math.min(end, start + MAX_AD * 1000)
    if (capped > start) ranges.push({ start, end: capped })
  }

  const segs = []
  let next = null
  let duration = null
  let title = ''
  let epoch = 0
  lines.forEach((l, i) => {
    if (l === '#EXT-X-DISCONTINUITY') {
      epoch = segs.length
    } else if (l.startsWith('#EXT-X-PROGRAM-DATE-TIME:')) {
      next = date(l.slice('#EXT-X-PROGRAM-DATE-TIME:'.length))
      // Première date après des segments : remontée en arrière, jamais
      // au-delà d'une rupture.
      if (next != null) {
        let cursor = next
        for (let k = segs.length - 1; k >= epoch; k--) {
          if (segs[k].start != null) break
          cursor -= segs[k].duration * 1000
          segs[k].start = cursor
        }
      }
    } else if (l.startsWith('#EXTINF:')) {
      const body = l.slice(8)
      const comma = body.indexOf(',')
      duration = num(comma < 0 ? body : body.slice(0, comma))
      title = comma < 0 ? '' : body.slice(comma + 1)
    } else if (l && !l.startsWith('#') && duration != null) {
      segs.push({ line: i, duration, start: next, title, ad: false })
      if (next != null) next += duration * 1000
      duration = null
      title = ''
    }
  })
  for (const s of segs) {
    const end = s.start == null ? null : s.start + s.duration * 1000
    s.ad = s.title.includes('Amazon')
      || (s.start != null && ranges.some((r) => s.start < r.end && end > r.start))
  }
  return { lines, segments: segs }
}

/** Playlist sans ses segments de pub ({ text, removed }), ou null : aucune
 *  pub, ou rien que des pubs (jamais une playlist vide). */
export function removeVodAds(text) {
  if (typeof text !== 'string' || !text.includes('#EXTINF')) return null
  // Rien qui ressemble à une pub : la playlist reste telle quelle, sans être
  // relue en entier (une VOD de 8 h en fait des milliers de lignes).
  if (!text.includes(AD_CLASS) && !text.includes('stitched-ad-') && !text.includes('Amazon')) return null
  const { lines, segments } = vodAdSegments(text)
  const ads = new Set(segments.filter((s) => s.ad).map((s) => s.line))
  if (!ads.size || ads.size >= segments.length) return null
  const drop = new Set()
  let previous = -1
  for (const s of segments) {
    if (ads.has(s.line)) {
      drop.add(s.line)
      for (let i = previous + 1; i < s.line; i++) {
        if (PER_SEGMENT.some((p) => lines[i].startsWith(p))) drop.add(i)
      }
    }
    previous = s.line
  }
  lines.forEach((l, i) => {
    if (l.startsWith('#EXT-X-DATERANGE:') && isAd(tagAttribute(l, 'CLASS'), tagAttribute(l, 'ID'))) drop.add(i)
  })
  for (const tag of ['#EXT-X-MAP:', '#EXT-X-KEY:']) {
    const at = []
    lines.forEach((l, i) => { if (l.startsWith(tag)) at.push(i) })
    at.forEach((start, n) => {
      const end = n + 1 < at.length ? at[n + 1] : lines.length
      const scoped = segments.filter((s) => s.line > start && s.line < end)
      if (scoped.length && scoped.every((s) => ads.has(s.line))) drop.add(start)
    })
  }
  const out = []
  lines.forEach((l, i) => {
    if (drop.has(i)) return
    if (l === '#EXT-X-DISCONTINUITY' && out[out.length - 1] === '#EXT-X-DISCONTINUITY') return
    out.push(l)
  })
  return { text: out.join('\n'), removed: ads.size }
}
