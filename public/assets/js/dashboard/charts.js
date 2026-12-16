// ═══════════════════════════════════════════════════════════════════════════
//  Graphiques du tableau de bord (/dashboard) : SVG fait ici, sans
//  bibliothèque. Chaque fonction vide `el` et y dessine ; les textes passent
//  par textContent (les données ne deviennent jamais du HTML).
// ═══════════════════════════════════════════════════════════════════════════

const NS = 'http://www.w3.org/2000/svg'
const put = (n, kids) => { for (const k of kids.flat(3)) if (k != null && k !== false) n.append(k) ; return n }
/** Élément HTML ; `on…` : écouteur, `style` : objet. */
export function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v)
    else if (k === 'style') for (const [p, x] of Object.entries(v)) n.style.setProperty(p, x)
    else n.setAttribute(k, v === true ? '' : v)
  }
  return put(n, kids)
}
export function s(tag, attrs = {}, ...kids) {
  const n = document.createElementNS(NS, tag)
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v)
  return put(n, kids)
}

// ── Bulle ─────────────────────────────────────────────────────────────────
let tipEl = null
export function tip(x, y, title, rows) {
  tipEl ??= document.body.appendChild(h('div', { class: 'tip', role: 'status' }))
  tipEl.replaceChildren(h('b', {}, title), ...rows.map((r) => h('div', {},
    r.color ? h('i', { style: { background: r.color } }) : null, h('em', {}, r.value), h('span', {}, r.name))))
  tipEl.hidden = false
  const w = tipEl.offsetWidth, hh = tipEl.offsetHeight
  tipEl.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, x + 16 + w > innerWidth ? x - w - 16 : x + 16))}px`
  tipEl.style.top = `${Math.max(8, Math.min(innerHeight - hh - 8, y - hh - 12 < 8 ? y + 16 : y - hh - 12))}px`
}
export const tipOff = () => { if (tipEl) tipEl.hidden = true }
/** Bulle d'une marque (barre, case, point), au pointeur comme au clavier. */
function hover(node, title, rows) {
  node.addEventListener('pointermove', (e) => tip(e.clientX, e.clientY, title, rows))
  node.addEventListener('pointerleave', tipOff)
  node.addEventListener('focus', () => { const r = node.getBoundingClientRect(); tip(r.x + r.width / 2, r.y, title, rows) })
  node.addEventListener('blur', tipOff)
  return node
}

// ── Échelles ──────────────────────────────────────────────────────────────
/** Graduations rondes de 0 à `max`. `fmt` qui arrondit (0,5 → « 1 ») : pas de
 *  demi-graduation, l'étiquette serait fausse. */
export function niceTicks(max, n = 4, fmt = null) {
  if (!(max > 0)) return [0, 1]
  const whole = fmt && fmt(0.5) === fmt(1)
  const raw = max / n, p = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((k) => k * p).find((x) => x >= raw - 1e-9 && (!whole || Number.isInteger(x))) || 1
  const out = []
  for (let v = 0; v < max + step - 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6)
  return out
}
const MIN = 60_000
const two = (n) => String(n).padStart(2, '0')
export const hm = (t) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}` }
export const dayName = (t) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })
/** Repères de temps ronds, à l'heure de l'appareil. */
function timeTicks(a, b, room) {
  const steps = [5, 10, 15, 30, 60, 120, 180, 360, 720, 1440]
  const step = (steps.find((m) => (b - a) / MIN / m <= room) || 1440) * MIN
  const off = new Date(a).getTimezoneOffset() * MIN
  const out = []
  for (let t = Math.ceil((a - off) / step) * step + off; t < b; t += step) out.push(t)
  return out
}

// ── Courbes dans le temps ─────────────────────────────────────────────────
/** Repère commun à plusieurs graphiques : le survol de l'un marque la même
 *  minute dans les autres. */
export function createBus() {
  const subs = new Set()
  return { on: (f) => (subs.add(f), () => subs.delete(f)), say: (t, from) => subs.forEach((f) => f(t, from)), clear: () => subs.clear() }
}

/** Regroupe `step` minutes ; `how` : mean, sum ou max. null : rien de connu. */
function group(data, from, to, size, how) {
  const out = []
  for (let i = from; i < to; i += size) {
    let n = 0, sum = 0, max = -Infinity
    for (let j = i; j < Math.min(to, i + size); j++) { const v = data[j]; if (v == null) continue; n++; sum += v; if (v > max) max = v }
    out.push(!n ? null : how === 'sum' ? sum : how === 'max' ? max : sum / n)
  }
  return out
}

/**
 * Série de minutes. opts : { t0, view: [a, b] (indices), series: [{ name, color,
 * data, how }], kind: 'line' | 'area' | 'stack' | 'cols' | 'band', fmt, height,
 * ref: { v, label }, marks: [{ at, label, color }], bus, onZoom(a, b), min }
 */
export function timeChart(el, o) {
  const W = Math.max(280, el.clientWidth), H = o.height || 220
  const L = 46, R = 12, T = 10, B = 24, pw = W - L - R, ph = H - T - B
  const [a, b] = o.view
  const size = [1, 2, 3, 5, 10, 15, 30].find((k) => (b - a) / k <= pw / (o.kind === 'cols' ? 4 : o.kind === 'stack' ? 3 : 1.6)) || 60
  const cols = o.series.map((x) => group(x.data, a, b, size, x.how || o.how))
  const n = Math.ceil((b - a) / size)
  const at = (i) => o.t0 + (a + i * size) * MIN
  const sums = Array.from({ length: n }, (_, i) => cols.reduce((t, c) => t + (c[i] || 0), 0))
  const top = Math.max(o.min || 0, o.ref?.v || 0, ...(o.kind === 'stack' || o.kind === 'cols' ? sums : cols.flat().map((v) => v || 0)))
  const ticks = niceTicks(top, H > 160 ? 4 : 2, o.axis || o.fmt), ymax = ticks.at(-1)
  const band = pw / n
  const X = (i) => L + (i + 0.5) * band, Y = (v) => T + ph - (v / ymax) * ph
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, tabindex: 0, role: 'img', 'aria-label': `${o.label || ''} — flèches pour lire les valeurs` })
  for (const v of ticks) {
    svg.append(s('line', { class: v ? 'grid' : 'base', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }),
      s('text', { class: 'ax', x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, (o.axis || o.fmt)(v)))
  }
  const end = o.t0 + b * MIN
  for (const t of timeTicks(at(0), end, pw / 74)) {
    const x = L + ((t - at(0)) / (end - at(0))) * pw
    if (x < L + 12 || x > W - R - 12) continue
    const midnight = hm(t) === '00:00'
    svg.append(s('text', { class: midnight ? 'ax day' : 'ax', x, y: H - 6, 'text-anchor': 'middle' }, midnight ? dayName(t) : hm(t)))
    if (midnight) svg.append(s('line', { class: 'base', x1: x, x2: x, y1: T, y2: T + ph }))
  }
  /** Morceaux sans trou : [[i, v]…]. */
  const runs = (c) => { const out = []; let cur = null; c.forEach((v, i) => { if (v == null) { cur = null; return } if (!cur) out.push(cur = []); cur.push([i, v]) }); return out }
  const path = (pts) => pts.map(([i, v], k) => `${k ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')
  if (o.kind === 'cols') {
    const bw = Math.max(1, Math.min(24, band - (band > 4 ? 2 : 0.5)))
    const acc = Array(n).fill(0)
    o.series.forEach((x, k) => cols[k].forEach((v, i) => {
      if (!v) return
      const y0 = Y(acc[i]), y1 = Y(acc[i] += v), gap = k && y0 - y1 > 3 ? 1.5 : 0
      svg.append(s('rect', { x: X(i) - bw / 2, y: y1, width: bw, height: Math.max(1, y0 - y1 - gap), fill: x.color, rx: Math.min(3, bw / 3) }))
    }))
  } else if (o.kind === 'stack') {
    const acc = Array(n).fill(0)
    o.series.forEach((x, k) => {
      const low = [...acc]
      cols[k].forEach((v, i) => { acc[i] += v || 0 })
      for (const run of runs(sums.map((_, i) => (cols.some((c) => c[i] != null) ? 1 : null)))) {
        const idx = run.map(([i]) => i)
        if (!idx.some((i) => acc[i] > low[i])) continue
        const up = idx.map((i, j) => `${j ? 'L' : 'M'}${X(i).toFixed(1)},${Y(acc[i]).toFixed(1)}`).join('')
        // Filet entre les couches, sauf sur une couche si fine qu'il la mangerait.
        const thick = idx.reduce((t, i) => t + acc[i] - low[i], 0) / idx.length / ymax * ph
        svg.append(s('path', { d: `${up}${idx.reverse().map((i) => `L${X(i).toFixed(1)},${Y(low[i]).toFixed(1)}`).join('')}Z`, fill: x.color, class: thick > 6 ? 'seg' : null }))
      }
    })
  } else {
    if (o.kind === 'band') {
      for (const run of runs(cols[0].map((v, i) => (v == null || cols[1][i] == null ? null : v)))) {
        svg.append(s('path', { d: `${path(run)}${[...run].reverse().map(([i]) => `L${X(i).toFixed(1)},${Y(cols[1][i]).toFixed(1)}`).join('')}Z`, fill: o.series[1].color, opacity: 0.14 }))
      }
    }
    o.series.forEach((x, k) => {
      for (const run of runs(cols[k])) {
        if (o.kind === 'area') svg.append(s('path', { d: `${path(run)}L${X(run.at(-1)[0]).toFixed(1)},${Y(0)}L${X(run[0][0]).toFixed(1)},${Y(0)}Z`, fill: x.color, opacity: 0.12 }))
        if (run.length === 1) svg.append(s('circle', { cx: X(run[0][0]), cy: Y(run[0][1]), r: 2, fill: x.color }))
        else svg.append(s('path', { d: path(run), fill: 'none', stroke: x.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }))
      }
    })
  }
  if (o.ref) {
    svg.append(s('line', { class: 'ref', x1: L, x2: W - R, y1: Y(o.ref.v), y2: Y(o.ref.v) }),
      s('text', { class: 'reflab', x: W - R - 4, y: Y(o.ref.v) - 6, 'text-anchor': 'end' }, o.ref.label))
  }
  for (const m of o.marks || []) {
    const i = (m.at - at(0)) / (size * MIN)
    if (i < 0 || i >= n) continue
    const x = L + i * band
    const g = s('g', { class: 'mark', tabindex: 0 }, s('line', { x1: x, x2: x, y1: T, y2: T + ph, stroke: m.color }), s('circle', { cx: x, cy: T + 2, r: 5, fill: m.color }), s('rect', { x: x - 12, y: T - 10, width: 24, height: 24, fill: 'transparent' }))
    g.addEventListener('focus', () => { const r = g.getBoundingClientRect(); tip(r.x, r.y + 20, hm(m.at), [{ name: m.label, value: '', color: m.color }]) })
    svg.append(g)
  }
  const near = (i) => (o.marks || []).filter((m) => { const k = (m.at - at(0)) / (size * MIN); return Math.abs(k - i - 0.5) * band < Math.max(9, band) })

  // Survol, clavier, sélection d'une période à la souris.
  const cross = s('line', { class: 'cross', y1: T, y2: T + ph, visibility: 'hidden' })
  const dots = o.series.map((x) => s('circle', { r: 4, fill: x.color, class: 'dot', visibility: 'hidden' }))
  const sel = s('rect', { class: 'sel', y: T, height: ph, visibility: 'hidden' })
  svg.append(sel, cross, ...dots)
  let cur = -1
  const mark = (i) => {
    cur = i
    const ok = i >= 0 && i < n
    cross.setAttribute('visibility', ok ? 'visible' : 'hidden')
    if (ok) { cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)) }
    dots.forEach((d, k) => {
      const v = ok ? cols[k][i] : null
      const show = v != null && (o.kind === 'line' || o.kind === 'area' || o.kind === 'band')
      d.setAttribute('visibility', show ? 'visible' : 'hidden')
      if (show) { d.setAttribute('cx', X(i)); d.setAttribute('cy', Y(v)) }
    })
  }
  const rows = (i) => [
    ...o.series.map((x, k) => ({ name: x.name, color: x.color, value: cols[k][i] == null ? '—' : o.fmt(cols[k][i]) })),
    ...(o.series.length > 1 && (o.kind === 'stack' || o.kind === 'cols') ? [{ name: 'total', value: o.fmt(sums[i]) }] : []),
    ...(o.ref ? [{ name: o.ref.label, value: '' }] : []),
    ...near(i).slice(0, 4).map((m) => ({ name: `${hm(m.at)} · ${m.label}`, color: m.color, value: '' })),
  ]
  const when = (i) => `${dayName(at(i))} · ${hm(at(i))}${size > 1 ? ` à ${hm(at(i) + size * MIN)}` : ''}`
  const toI = (cx) => Math.floor((cx - svg.getBoundingClientRect().x - L) / band)
  const show = (i, x, y) => { if (i < 0 || i >= n) { mark(-1); tipOff(); o.bus?.say(null, el); return } mark(i); tip(x, y, when(i), rows(i)); o.bus?.say(at(i), el) }
  let from = null
  svg.addEventListener('pointerdown', (e) => { if (o.onZoom && e.pointerType === 'mouse' && !e.button) { from = Math.max(0, Math.min(n - 1, toI(e.clientX))); svg.setPointerCapture(e.pointerId) } })
  svg.addEventListener('pointermove', (e) => {
    const i = toI(e.clientX)
    if (from != null) {
      const j = Math.max(0, Math.min(n - 1, i)), lo = Math.min(from, j), hi = Math.max(from, j)
      sel.setAttribute('x', L + lo * band); sel.setAttribute('width', (hi - lo + 1) * band); sel.setAttribute('visibility', 'visible')
    }
    show(i, e.clientX, e.clientY)
  })
  svg.addEventListener('pointerup', (e) => {
    if (from == null) return
    const j = Math.max(0, Math.min(n - 1, toI(e.clientX))), lo = Math.min(from, j), hi = Math.max(from, j)
    from = null; sel.setAttribute('visibility', 'hidden')
    if ((hi - lo + 1) * size >= 5 && hi > lo) { tipOff(); o.onZoom(a + lo * size, Math.min(b, a + (hi + 1) * size)) }
  })
  svg.addEventListener('pointerleave', () => { if (from == null) { mark(-1); tipOff(); o.bus?.say(null, el) } })
  svg.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, PageUp: -10, PageDown: 10 }[e.key]
    if (!step) return
    e.preventDefault()
    const i = Math.max(0, Math.min(n - 1, (cur < 0 ? n - 1 : cur) + step)), r = svg.getBoundingClientRect()
    show(i, r.x + X(i), r.y + T + 20)
  })
  svg.addEventListener('blur', () => { mark(-1); tipOff() })
  o.bus?.on((t, src) => { if (src !== el) mark(t == null ? -1 : Math.floor((t - at(0)) / (size * MIN))) })
  el.replaceChildren(svg)
  return { size }
}

/** Petite courbe d'une tuile : le fond en gris, la dernière heure en couleur. */
export function spark(data, color, w = 132, hh = 34) {
  const known = data.filter((v) => v != null)
  if (known.length < 2) return h('span', { class: 'nospark' })
  const max = Math.max(1e-9, ...known), X = (i) => (i / (data.length - 1)) * (w - 8) + 4, Y = (v) => hh - 4 - (v / max) * (hh - 8)
  let d = '', pen = false, last = null
  data.forEach((v, i) => { if (v == null) { pen = false; return } d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`; pen = true; last = [i, v] })
  return s('svg', { width: w, height: hh, 'aria-hidden': 'true' }, s('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
    s('circle', { cx: X(last[0]), cy: Y(last[1]), r: 3.5, fill: color, class: 'dot' }))
}

// ── Colonnes par catégorie (jours, heures) ────────────────────────────────
/** opts : { cats: [{ label, tick }], series: [{ name, color, data }], fmt,
 *  height, ref, down: [série dessinée sous la ligne], onPick(i) } */
export function columns(el, o) {
  const W = Math.max(280, el.clientWidth), H = o.height || 220, L = 46, R = 8, T = 12, B = 24
  const n = o.cats.length, pw = W - L - R, ph = H - T - B, band = pw / n, bw = Math.max(2, Math.min(24, band - 2))
  const total = (list, i) => (list || []).reduce((t, x) => t + (x.data[i] || 0), 0)
  const up = niceTicks(Math.max(o.ref?.v || 0, ...o.cats.map((_, i) => total(o.series, i))), 4, o.fmt)
  const low = o.down ? niceTicks(Math.max(...o.cats.map((_, i) => total(o.down, i))), 3, o.fmt) : [0]
  const ymax = up.at(-1), ymin = o.down ? -low.at(-1) : 0, Y = (v) => T + ((ymax - v) / (ymax - ymin)) * ph
  const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': o.label || '' })
  for (const v of [...up, ...(o.down ? low.slice(1).map((x) => -x) : [])]) {
    if (o.down && Math.abs(Y(v) - Y(0)) < 12 && v) continue
    svg.append(s('line', { class: v ? 'grid' : 'base', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), s('text', { class: 'ax', x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, o.fmt(Math.abs(v))))
  }
  const every = Math.max(1, Math.ceil(n / (pw / (o.tickRoom || 52))))
  o.cats.forEach((c, i) => {
    const x = L + (i + 0.5) * band
    const g = s('g', { class: 'col', tabindex: o.focus === false ? null : 0 })
    for (const [list, dir] of [[o.series, 1], [o.down || [], -1]]) {
      let acc = 0
      const shown = list.filter((y) => y.data[i])
      shown.forEach((y, k) => {
        const v = y.data[i], y0 = Y(dir * acc), y1 = Y(dir * (acc += v)), last = k === shown.length - 1
        const hh = Math.max(1, Math.abs(y0 - y1) - (last ? 0 : 2)), r = last ? Math.min(4, bw / 2, hh) : 0
        const topY = dir > 0 ? y0 - hh : y0, x0 = x - bw / 2, x1 = x + bw / 2
        g.append(s('path', { fill: y.color, d: dir > 0
          ? `M${x0},${y0}V${topY + r}Q${x0},${topY} ${x0 + r},${topY}H${x1 - r}Q${x1},${topY} ${x1},${topY + r}V${y0}Z`
          : `M${x0},${y0}V${y0 + hh - r}Q${x0},${y0 + hh} ${x0 + r},${y0 + hh}H${x1 - r}Q${x1},${y0 + hh} ${x1},${y0 + hh - r}V${y0}Z` }))
      })
    }
    g.append(s('rect', { x: L + i * band, y: T, width: band, height: ph, fill: 'transparent' }))
    const all = [...o.series, ...(o.down || [])]
    hover(g, c.label, [...all.map((y) => ({ name: y.name, color: y.color, value: y.data[i] == null ? '—' : o.fmt(y.data[i]) })),
      ...(o.series.length > 1 && !o.down ? [{ name: 'total', value: o.fmt(total(o.series, i)) }] : []), ...(o.ref ? [{ name: o.ref.label, value: '' }] : []), ...(c.more || [])])
    if (o.onPick) { g.classList.add('pick'); g.addEventListener('click', () => o.onPick(i)) }
    svg.append(g)
    if ((n - 1 - i) % every === 0) svg.append(s('text', { class: 'ax', x, y: H - 6, 'text-anchor': 'middle' }, c.tick ?? c.label))
  })
  if (o.ref) svg.append(s('line', { class: 'ref', x1: L, x2: W - R, y1: Y(o.ref.v), y2: Y(o.ref.v) }), s('text', { class: 'reflab', x: W - R - 4, y: Y(o.ref.v) - 6, 'text-anchor': 'end' }, o.ref.label))
  el.replaceChildren(svg)
}

// ── Grille de chaleur ─────────────────────────────────────────────────────
/** opts : { rows: [nom], cols: [nom], get(r, c), fmt, ramp, name, tickEvery,
 *  titleOf(r, c), cell, max, onPick } ; null : rien de connu (case vide). */
export function heatmap(el, o) {
  const W = Math.max(280, el.clientWidth), L = o.left || 92, T = 18, gap = o.gap ?? 2
  const cw = (W - L) / o.cols.length, ch = o.cell || 18
  const values = o.rows.map((_, r) => o.cols.map((_, c) => o.get(r, c)))
  const max = o.max || Math.max(...values.flat().map((v) => v || 0))
  const color = (v) => (v == null ? null : v <= 0 ? 'var(--zero)' : o.ramp[Math.min(o.ramp.length - 1, Math.floor((v / max) * (o.ramp.length - 1e-6)))])
  const svg = s('svg', { width: W, height: T + o.rows.length * ch, role: 'img', 'aria-label': o.label || '' })
  o.cols.forEach((c, i) => { if (i % (o.tickEvery || 1) === 0) svg.append(s('text', { class: 'ax', x: L + i * cw + cw / 2, y: 11, 'text-anchor': 'middle' }, c)) })
  o.rows.forEach((name, r) => {
    if (ch >= 12 || r % 2 === 0) svg.append(s('text', { class: 'ax', x: L - 8, y: T + r * ch + ch / 2 + 3, 'text-anchor': 'end' }, name))
    o.cols.forEach((_, c) => {
      const v = values[r][c], fill = color(v)
      const cell = s('rect', { x: L + c * cw, y: T + r * ch, width: Math.max(1, cw - gap), height: ch - gap, rx: Math.min(3, cw / 5), fill: fill || 'transparent', class: fill ? 'cell' : 'cell none' })
      hover(cell, o.titleOf(r, c), [{ name: o.name, color: fill, value: v == null ? 'pas de mesure' : o.fmt(v) }])
      if (o.onPick) { cell.classList.add('pick'); cell.addEventListener('click', () => o.onPick(r, c)) }
      svg.append(cell)
    })
  })
  el.replaceChildren(svg, h('div', { class: 'scale' }, h('span', {}, '0'), h('i', { style: { background: 'var(--zero)' } }), ...o.ramp.map((c) => h('i', { style: { background: c } })), h('span', {}, max > 0 ? o.fmt(max) : '—')))
}

// ── Barres horizontales, barre en parts, jauge, nuage de points ───────────
export function bars(el, { items, fmt, color, max }) {
  const top = max || Math.max(1e-9, ...items.map((i) => i.value))
  el.replaceChildren(h('div', { class: 'bars' }, items.map((i) => hover(h('div', { class: 'bar', tabindex: 0 },
    h('span', { class: 'nm' }, i.name), h('span', { class: 'tr' }, h('i', { style: { width: `${Math.max(i.value > 0 ? 0.6 : 0, (i.value / top) * 100)}%`, background: i.color || color } })),
    h('b', {}, fmt(i.value))), i.name, i.tip || [{ name: '', value: fmt(i.value) }]))))
}

export function parts(el, { items, fmt }) {
  const all = items.filter((i) => i.value > 0), sum = all.reduce((t, i) => t + i.value, 0)
  if (!sum) { el.replaceChildren(h('p', { class: 'none' }, 'Rien à montrer.')); return }
  el.replaceChildren(
    h('div', { class: 'parts' }, all.map((i) => {
      const p = (i.value / sum) * 100
      return hover(h('span', { tabindex: 0, style: { 'flex-grow': i.value, background: i.color } }, p > 9 ? `${Math.round(p)} %` : ''), i.name, [{ name: `${p.toFixed(1).replace('.', ',')} %`, value: fmt(i.value), color: i.color }])
    })),
    h('div', { class: 'legend' }, all.map((i) => h('span', {}, h('i', { style: { background: i.color } }), i.name))))
}

/** Jauge face à une limite : la couleur dit l'état, avec son mot à côté. */
export function meter(value, limit, words) {
  const r = value / limit, k = r >= 1 ? 2 : r >= 0.75 ? 1 : 0
  return h('div', { class: `meter m${k}` }, h('span', {}, h('i', { style: { width: `${Math.min(100, r * 100)}%` } })), h('small', {}, `${['✓', '▲', '✕'][k]} ${words[k]}`))
}

export function scatter(el, o) {
  const W = Math.max(280, el.clientWidth), H = o.height || 240, L = 46, R = 14, T = 12, B = 38, pw = W - L - R, ph = H - T - B
  const xt = niceTicks(Math.max(o.ref?.v || 0, ...o.points.map((p) => p.x)), 5, o.fx), yt = niceTicks(Math.max(1, ...o.points.map((p) => p.y)), 4)
  const X = (v) => L + (v / xt.at(-1)) * pw, Y = (v) => T + ph - (v / yt.at(-1)) * ph
  const svg = s('svg', { width: W, height: H, role: 'img', 'aria-label': o.label || '' })
  for (const v of yt) svg.append(s('line', { class: v ? 'grid' : 'base', x1: L, x2: W - R, y1: Y(v), y2: Y(v) }), s('text', { class: 'ax', x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, o.fy(v)))
  for (const v of xt) svg.append(s('text', { class: 'ax', x: X(v), y: T + ph + 16, 'text-anchor': 'middle' }, o.fx(v)))
  svg.append(s('text', { class: 'ax', x: L + pw / 2, y: H - 4, 'text-anchor': 'middle' }, o.xname))
  if (o.ref) svg.append(s('line', { class: 'ref', x1: X(o.ref.v), x2: X(o.ref.v), y1: T, y2: T + ph }), s('text', { class: 'reflab', x: X(o.ref.v) - 6, y: T + 10, 'text-anchor': 'end' }, o.ref.label))
  for (const p of o.points) {
    svg.append(hover(s('g', { tabindex: 0, class: 'pt' }, s('circle', { cx: X(p.x), cy: Y(p.y), r: 12, fill: 'transparent' }), s('circle', { cx: X(p.x), cy: Y(p.y), r: 4.5, fill: o.color, class: 'dot' })),
      p.label, [{ name: o.xname, value: o.fx(p.x) }, { name: o.yname, value: o.fy(p.y), color: o.color }]))
  }
  el.replaceChildren(svg)
}

/** Tableau des mêmes chiffres. */
export const table = (head, rows) => h('div', { class: 'tbl' }, h('table', {}, h('thead', {}, h('tr', {}, head.map((c, i) => h('th', { class: i ? 'n' : null }, c)))),
  h('tbody', {}, rows.map((r) => h('tr', {}, r.map((c, i) => h('td', { class: i ? 'n' : null }, c ?? '—')))))))
