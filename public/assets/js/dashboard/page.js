// ═══════════════════════════════════════════════════════════════════════════
//  Tableau de bord du propriétaire (/dashboard).
//
//  Deux sources, rien d'autre (ni bibliothèque, ni service tiers) :
//   - /api/admin/dashboard : les relais minute par minute (docker/minutes.mjs),
//     les heures, et ce qui s'est passé ; réservé au compte du propriétaire,
//     jeton Twitch vérifié par le Worker ;
//   - /api/stats : les mêmes chiffres que la page publique /stats.
//  En français seulement : une seule personne l'ouvre.
//  Heures et jours : history.js ; sources du direct : sources.js ; utilisation
//  extérieure du proxy (jeton de séance) : outside.js ; couleurs, réglages et cartes : base.js.
// ═══════════════════════════════════════════════════════════════════════════
import { C, DAY, DEVICES, HOUR, LIMIT, MIN, RAMP, RAMP_AD, RELAYS, add, card, data, dec, dec1, hourAt, hourKey, keep, mbit, midnight, ms, num, pc, redraw, seg, st, ui, ymd } from './base.js'
import { createBus, dayName, h, heatmap, hm, meter, spark, timeChart, tipOff } from './charts.js'
import { daySection, hourSection } from './history.js'
import { sourcesSection } from './sources.js'
import { clientHours, outsideSection, WHY } from './outside.js'

const CFG = window.TU_CONFIG ?? {}
const BASE = CFG.apiUrl === 'same-origin' ? location.origin : (CFG.apiUrl || 'https://test2.kurzmathis4.workers.dev')
const app = document.getElementById('app')
const minutes = new Map()     // « relais|heure » → colonnes de 60 minutes

let token = null
try { token = localStorage.getItem('twitch_token') } catch {}
/** Appel du Worker ; avec `body`, en POST (sources.js). */
async function api(path, body) {
  const r = await fetch(BASE + path, { cache: 'no-store', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}) })
  if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status, body: await r.json().catch(() => null) })
  return r.json()
}

/** Période affichée, et les heures UTC entières qui la contiennent. */
function period() {
  const now = Date.now()
  if (st.day) {
    const a = new Date(`${st.day}T00:00:00`).getTime()
    const b = Math.min(midnight(a + 30 * HOUR), now)
    return { a, b, from: hourKey(a), to: hourKey(b - 1) }
  }
  const b = Math.floor(now / MIN) * MIN, a = b - st.span * HOUR
  return { a, b, from: hourKey(a), to: hourKey(b - 1) }
}

/** `all` : toute la période ; sinon les deux dernières heures (le reste est
 *  déjà là). `days` : heures et jours passés compris. */
async function load({ days = 0, all = false } = {}) {
  const p = period(), whole = all || Boolean(st.day)
  const from = whole ? p.from : hourKey(Math.max(hourAt(p.from), Date.now() - HOUR))
  try {
    const d = await api(`/api/admin/dashboard?from=${from}&to=${p.to}&days=${days}`)
    data.ok = true
    for (const m of d.minutes) minutes.set(`${m.src}|${m.h}`, m.v)
    // Clients du proxy et mode du jeton : absents d'un Worker d'avant.
    for (const c of d.clients || []) clientHours.set(`${c.src}|${c.h}`, { dev: c.dev, list: c.list })
    if (d.token) data.token = d.token
    if (days) Object.assign(data, { hourly: d.hourly, active: d.active })
    data.relays = d.relays
    data.events = whole ? d.events : [...d.events, ...data.events.filter((e) => e.at < hourAt(d.from))]
    data.at = d.generatedAt
  } catch (e) {
    if (e.status === 401 || e.status === 403) throw e
    // 404 : Worker d'avant cette page. Panne passagère : on garde ce qu'on a.
    if (data.ok === null || e.status === 404) data.ok = false
  }
}
async function loadStats(fresh = false) {
  try { data.stats = await api(`/api/stats${fresh ? '?fresh=1' : ''}`); data.at ||= Date.now() } catch {}
}

// ── Minutes de la période ─────────────────────────────────────────────────
const sources = () => (st.relay in RELAYS ? [st.relay] : Object.keys(RELAYS))
/** Mesure `f` d'un relais sur la période (null : pas de mesure). */
function column(src, f, p = period()) {
  const out = []
  for (let t = hourAt(p.from); t <= hourAt(p.to); t += HOUR) {
    const c = minutes.get(`${src}|${hourKey(t)}`)?.[f]
    for (let i = 0; i < 60; i++) out.push(c?.[i] ?? null)
  }
  return out
}
/** Plusieurs relais réunis : somme, null seulement si aucun n'a mesuré. */
function total(f, srcs = sources(), p = period()) {
  const all = srcs.map((x) => column(x, f, p))
  return all[0].map((_, i) => (all.every((c) => c[i] == null) ? null : add(all.map((c) => c[i]))))
}
/** Part des spectateurs d'un direct qui sont dans une pub, en %. Rien à moins
 *  de 3 spectateurs : une seule personne ferait 50 ou 100 %. */
function adShare(srcs = sources(), p = period()) {
  const live = total('live', srcs, p)
  return total('ad', srcs, p).map((v, i) => (v == null || !(live[i] >= 3) ? null : (v / live[i]) * 100))
}

/** Vagues de pubs : au moins 3 minutes de suite à 10 % ou plus. */
function waves() {
  const p = period(), t0 = hourAt(p.from), out = []
  for (const src of Object.keys(RELAYS)) {
    const share = adShare([src], p)
    let from = -1, max = 0
    for (let i = 0; i <= share.length; i++) {
      if (share[i] >= 10) {
        if (from < 0) { from = i; max = 0 }
        max = Math.max(max, share[i])
      } else if (from >= 0) {
        if (i - from >= 3) out.push({ at: t0 + from * MIN, type: 'ads', text: `${RELAYS[src]}, de ${hm(t0 + from * MIN)} à ${hm(t0 + i * MIN)} (${i - from} min), jusqu’à ${pc(max)} des spectateurs` })
        from = -1
      }
    }
  }
  return out
}

// ── Maintenant ────────────────────────────────────────────────────────────
function tiles() {
  const p = { from: hourKey(Date.now() - 2 * HOUR), to: hourKey(Date.now()) }
  const srcs = Object.keys(RELAYS)
  const tile = (lab, val, unit, note, extra) => h('div', { class: 'tile' }, h('div', { class: 'lab' }, lab),
    h('div', { class: 'val' }, val, unit && h('small', {}, ` ${unit}`)), h('div', { class: 'dl' }, note), extra)
  const out = []
  if (data.ok) {
    const v = total('v', srcs, p), share = adShare(srcs, p), kb = total('kb', srcs, p), open = column('moldova', 'open', p)
    let i = v.length - 1
    while (i > 0 && v[i] == null) i--
    const hour = (c) => c.slice(Math.max(0, i - 59), i + 1)
    const known = hour(share).filter((x) => x != null)
    const diff = v[i - 60] == null || v[i] == null ? null : v[i] - v[i - 60]
    out.push(
      tile('Spectateurs sur les relais', v[i] == null ? '—' : num(v[i]), '', diff == null ? 'sur la dernière minute' : `${diff > 0 ? '▲ +' : diff < 0 ? '▼ −' : '= '}${num(Math.abs(diff))} en une heure`, spark(hour(v), C.one)),
      tile('Dans une pub', share[i] == null ? '—' : dec1(share[i]), '%', known.length ? `moyenne sur 1 h : ${pc(add(known) / known.length)}` : '', spark(hour(share), C.ad)),
      tile('Débit envoyé', kb[i] == null ? '—' : dec(mbit(kb[i])), 'Mbit/s', `${dec(add(hour(kb)) / 1048576)} Go sur 1 h`, spark(hour(kb), C.one)),
    )
    const n = add(open.slice(-60))
    out.push(tile('Directs ouverts cette heure', num(n), `/ ${LIMIT}`, 'par le relais de Moldavie', meter(n, LIMIT, ['loin de la limite', 'proche de la limite', 'au-dessus : pubs probables'])))
  }
  if (data.stats) {
    const s = data.stats, days = s.activeDaily || [], before = days.at(-2)?.total
    out.push(
      tile('Personnes aujourd’hui', num(s.today), '', before ? `${num(before)} hier, journée entière` : '', spark(days.slice(-14, -1).map((d) => d.total), C.one)),
      tile('Nouvelles aujourd’hui', num(s.todayNew), '', `${num(s.weekNew)} en 7 jours`, spark((s.daily || []).slice(-14, -1).map((d) => d.newIos + d.newWeb + d.newTv + d.newAndroid), C.one)),
    )
  }
  return h('div', { class: 'tiles' }, out)
}

// ── Minute par minute ─────────────────────────────────────────────────────
/** Outils des graphiques des minutes de la période, partagés par les
 *  sections (même zoom, même curseur) : minuteSection, outside.js. */
function minuteKit() {
  const p = period(), t0 = hourAt(p.from), N = (hourAt(p.to) - t0) / MIN + 60
  const view = st.view || [Math.max(0, Math.round((p.a - t0) / MIN)), Math.min(N, Math.ceil((p.b - t0) / MIN))]
  const bus = createBus(), srcs = sources(), several = srcs.length > 1
  const zoom = (a, b) => { st.view = [a, Math.min(N, b)]; render() }
  const per = (f, map = (v) => v) => srcs.map((x) => ({ name: RELAYS[x], color: C[x], data: column(x, f, p).map((v) => (v == null ? null : map(v))) }))

  const rowsOf = (series, fmt) => () => {
    const rows = []
    for (let i = view[1] - 1; i >= view[0] && rows.length < 1500; i--) {
      if (series.some((x) => x.data[i] != null)) rows.push([`${dayName(t0 + i * MIN)} ${hm(t0 + i * MIN)}`, ...series.map((x) => (x.data[i] == null ? '—' : fmt(x.data[i])))])
    }
    return { head: ['Minute', ...series.map((x) => x.name)], rows }
  }
  const chart = ({ id, size, title, sub, series, ...o }) => card({
    id, size, title, sub, rows: rowsOf(series, o.fmt), line: !['stack', 'cols'].includes(o.kind),
    legend: series.length > 1 ? series.map((x) => [x.name, x.color]) : null,
    draw(el) {
      const { size: grouped } = timeChart(el, { t0, view, bus, onZoom: zoom, how: 'mean', label: title, series, ...o })
      const note = el.parentElement.querySelector('.sub')
      if (note) note.textContent = `${sub}${grouped > 1 ? ` · un point = ${grouped} min` : ''}`
    },
  })
  return { p, t0, N, view, bus, srcs, several, zoom, per, rowsOf, chart }
}
function minuteSection(kit) {
  const { p, t0, N, view, srcs, several, zoom, per, rowsOf, chart } = kit

  const marks = [...data.events, ...waves()].filter((e) => ['relay', 'error', 'ads'].includes(e.type))
    .map((e) => ({ at: e.at, label: `${KINDS[e.type][0]} : ${line(e)}`, color: KINDS[e.type][1] }))
  const devices = DEVICES.map(([f, name]) => ({ name, color: C[f], data: total(f) })).filter((x) => x.data.some((v) => v))
  const wait = several ? per('p50') : [
    { name: 'La moitié attend moins de', color: C[srcs[0]], data: column(srcs[0], 'p50', p) },
    { name: '95 % attendent moins de', color: C.other, data: column(srcs[0], 'p95', p) }]

  const GRID = {
    v: ['Spectateurs', () => total('v'), num, RAMP], ad: ['Dans une pub', () => adShare(), pc, RAMP_AD],
    kb: ['Débit', () => total('kb').map((v) => (v == null ? null : mbit(v))), (v) => `${dec(v)} Mbit/s`, RAMP], req: ['Requêtes', () => total('req'), num, RAMP],
  }
  const [gName, gGet, gFmt, gRamp] = GRID[st.minute] || GRID.v, values = gGet()
  const hours = Array.from({ length: N / 60 }, (_, i) => t0 + (N / 60 - 1 - i) * HOUR)

  const lineOr = (k) => (several ? 'line' : k)
  return [
    h('div', { class: 'filters' },
      seg('Période', [[1, '1 h'], [6, '6 h'], [24, '24 h'], [48, '48 h']], st.day ? null : st.span, (v) => { st.span = v; st.day = null; st.view = null; reload() }),
      h('div', { class: 'day' }, h('button', { class: 'btn', type: 'button', 'aria-label': 'Jour précédent', onclick: () => shiftDay(-1) }, '‹'),
        h('input', { type: 'date', 'aria-label': 'Choisir un jour', value: st.day || '', min: ymd(Date.now() - 29 * DAY), max: ymd(Date.now()), onchange: (e) => { st.day = e.target.value || null; st.view = null; reload() } }),
        h('button', { class: 'btn', type: 'button', 'aria-label': 'Jour suivant', disabled: !st.day || st.day >= ymd(Date.now()), onclick: () => shiftDay(1) }, '›')),
      seg('Relais', [['all', 'Les deux'], ...Object.entries(RELAYS)], st.relay, (v) => { st.relay = v; render() }),
      st.view && h('button', { class: 'btn', type: 'button', onclick: () => { st.view = null; render() } }, `✕ Zoom ${hm(t0 + view[0] * MIN)} à ${hm(t0 + view[1] * MIN)}`),
      h('span', { class: 'muted hint' }, 'Glisse la souris sur un graphique pour zoomer')),
    h('div', { class: 'grid' },
      chart({ id: 'm-v', size: 'c12', title: 'Spectateurs', sub: 'Personnes dont la vidéo passe par un relais ; pastilles : pubs, redémarrages, erreurs', series: per('v'), kind: lineOr('area'), fmt: dec, axis: num, height: 270, marks, min: 4 }),
      chart({ id: 'm-ad', size: 'c6', title: 'Spectateurs dans une pub', sub: 'En % des spectateurs d’un direct, dès qu’ils sont 3', series: srcs.map((x) => ({ name: RELAYS[x], color: several ? C[x] : C.ad, data: adShare([x]) })), kind: lineOr('area'), fmt: pc, min: 10 }),
      chart({ id: 'm-dev', size: 'c6', title: 'Par appareil', sub: 'Les couches s’additionnent', series: devices.length ? devices : [{ name: 'Site', color: C.web, data: total('web') }], kind: 'stack', fmt: dec, axis: num, min: 4 }),
      chart({ id: 'm-kb', size: 'c4', title: 'Débit envoyé', sub: 'Mbit/s, avant compression', series: per('kb', mbit), kind: lineOr('area'), fmt: (v) => `${dec(v)} Mbit/s`, axis: dec, height: 170 }),
      chart({ id: 'm-wait', size: 'c4', title: 'Attente de Twitch', sub: several ? 'Temps médian pour une playlist, en ms' : 'Temps pour une playlist, en ms', series: wait, kind: lineOr('band'), fmt: ms, axis: num, height: 170, min: 100 }),
      chart({ id: 'm-err', size: 'c4', title: 'Erreurs', sub: 'Réponses ratées', series: [{ name: 'Pannes (5xx)', color: C.ad, data: total('e5') }, { name: 'Refus (4xx)', color: C.android, data: total('e4') }], kind: 'cols', how: 'sum', fmt: num, height: 170, min: 4 }),
      chart({ id: 'm-type', size: 'c4', title: 'Directs et VODs', sub: 'Spectateurs de chaque sorte', series: [{ name: 'Directs', color: C.one, data: total('live') }, { name: 'VODs', color: C.ios, data: total('vod') }], kind: 'line', fmt: dec, axis: num, height: 170, min: 4 }),
      chart({ id: 'm-open', size: 'c4', title: 'Directs demandés en Moldavie', sub: 'Ouverts chez Twitch, ou partagés', series: [{ name: 'Ouverts', color: C.moldova, data: column('moldova', 'open', p) }, { name: 'Partagés', color: C.other, data: column('moldova', 'share', p) }], kind: 'cols', how: 'sum', fmt: num, height: 170, min: 4 }),
      chart({ id: 'm-cpu', size: 'c4', title: 'Processeur des relais', sub: 'En % d’un cœur', series: per('cpu'), kind: 'line', fmt: pc, height: 170, min: 10 }),
      card({ id: 'm-grid', size: 'c12', title: 'Chaque minute en une case', sub: 'Une ligne par heure, une colonne par minute. Clique une case pour zoomer sur son heure.',
        tools: seg('Mesure', Object.entries(GRID).map(([k, x]) => [k, x[0]]), st.minute, (v) => { st.minute = v; render() }),
        draw: (el) => heatmap(el, {
          rows: hours.map((t) => `${new Date(t).toLocaleDateString('fr-FR', { weekday: 'short' })} ${new Date(t).getHours()} h`), cols: Array.from({ length: 60 }, (_, i) => `${i}`),
          tickEvery: 5, left: 74, cell: hours.length > 30 ? 12 : 16, gap: 1.5, get: (r, c) => values[(hours[r] - t0) / MIN + c], fmt: gFmt, ramp: gRamp, name: gName.toLowerCase(), label: gName,
          titleOf: (r, c) => `${dayName(hours[r])} · ${hm(hours[r] + c * MIN)}`, onPick: (r) => zoom((hours[r] - t0) / MIN, (hours[r] - t0) / MIN + 60),
        }),
        rows: rowsOf([{ name: gName, data: values }], gFmt) })),
  ]
}
function shiftDay(n) {
  const t = new Date(`${st.day || ymd(Date.now())}T12:00:00`).getTime() + n * DAY
  if (t > midnight(Date.now()) + DAY || t < Date.now() - 30 * DAY) return
  st.day = ymd(t); st.view = null
  reload()
}
/** Montre l'instant `t` et la demi-heure autour. */
async function goTo(t) {
  let p = period()
  if (t < p.a || t > p.b) { st.day = ymd(t); st.view = null; await reload(); p = period() }
  const i = Math.round((t - hourAt(p.from)) / MIN)
  st.view = [Math.max(0, i - 30), Math.min((hourAt(p.to) - hourAt(p.from)) / MIN + 60, i + 30)]
  render()
  document.getElementById('minute')?.scrollIntoView({ block: 'start' })
}

// ── Ce qui s'est passé ────────────────────────────────────────────────────
const KINDS = { ads: ['Vague de pubs', C.ad], error: ['Erreur du Worker', C.warn], relay: ['Relais démarré', C.paris], report: ['Retour reçu', C.one], admin: ['Action d’admin', C.tv],
  outside: ['Client extérieur', C.ios], loop: ['Boucle (playlist morte)', C.other] }
const REPORT = { bug: 'Bug', idea: 'Idée' }
const line = (e) => (e.type === 'relay' ? `${RELAYS[e.src] || e.src}${e.version ? `, version ${e.version}` : ''}`
  : e.type === 'report' ? `${REPORT[e.kind] || 'Message'} (${e.platform} ${e.version}) : ${e.text}`
  : e.type === 'outside' || e.type === 'loop' ? `${RELAYS[e.src] || e.src} : ${e.text}${e.why?.length ? ` (${e.why.map((w) => WHY[w] || w).join(', ')})` : ''}` : e.text)
function feed() {
  const p = period()
  const all = [...data.events, ...waves()].filter((e) => e.at >= p.a && e.at < p.b + MIN).sort((a, b) => b.at - a.at)
  const kinds = Object.keys(KINDS).filter((k) => all.some((e) => e.type === k))
  const shown = kinds.includes(st.feed) ? all.filter((e) => e.type === st.feed) : all
  return h('section', { class: 'card c12' },
    h('header', {}, h('div', {}, h('h3', {}, 'Ce qui s’est passé'), h('p', { class: 'sub' }, 'Pendant la période choisie plus haut. Clique une ligne pour voir les minutes autour.'))),
    kinds.length > 1 && h('div', { class: 'tools' }, seg('Type', [['all', `Tout (${all.length})`], ...kinds.map((k) => [k, `${KINDS[k][0]} (${all.filter((e) => e.type === k).length})`])], kinds.includes(st.feed) ? st.feed : 'all', (v) => { st.feed = v; render() })),
    shown.length ? h('div', { class: 'feed' }, shown.map((e) => h('button', { class: 'ev', type: 'button', onclick: () => goTo(e.at) },
      h('time', {}, `${dayName(e.at)} ${hm(e.at)}`), h('span', { class: 'k' }, h('i', { style: { background: KINDS[e.type][1] } }), KINDS[e.type][0]), h('span', { class: 'x' }, line(e)))))
      : h('p', { class: 'none' }, 'Rien pendant cette période.'))
}

// ── Affichage ─────────────────────────────────────────────────────────────
const ago = (t) => { const m = (Date.now() - t) / MIN; return m < 60 ? `${Math.max(1, Math.round(m))} min` : m < 2880 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} jours` }
function render() {
  keep()
  tipOff()
  redraw.length = 0
  const y = scrollY
  const chips = data.ok && Object.entries(RELAYS).map(([k, name]) => {
    const r = data.relays[k]
    return h('span', { class: 'chip' }, h('span', { class: r?.ok ? 'ok' : 'ko' }, r?.ok ? '●' : '▲'), h('b', {}, name),
      h('span', { class: 'muted' }, r?.ok ? `démarré il y a ${ago(r.boot)}` : r?.error === 'HTTP 404' ? 'à mettre à jour' : r?.error || 'sans réponse'))
  })
  app.replaceChildren(...[
    h('div', { class: 'head' }, h('h1', {}, 'Tableau de bord'), chips, h('span', { class: 'grow' }),
      h('span', { class: 'muted' }, data.at ? `Mis à jour à ${hm(data.at)}` : ''), h('button', { class: 'btn', type: 'button', onclick: () => reload(true) }, 'Actualiser'), data.ok && h('a', { href: '#outside' }, 'Extérieur'), h('a', { href: '#sources' }, 'Sources'), h('a', { href: '/stats' }, 'Page publique')),
    data.ok === false && h('p', { class: 'banner' }, 'Le minute par minute n’est pas encore là : il commence quand le Worker et les relais sont mis à jour. Les graphiques par jour marchent déjà.'),
    tiles(),
    ...(data.ok ? (() => {
      const kit = minuteKit()
      return [
        h('h2', { id: 'minute' }, 'Minute par minute'),
        // Dans leur propre bloc : la barre de filtres collante s'arrête avec lui.
        h('div', {}, minuteSection(kit), h('div', { class: 'grid', style: { 'margin-top': '12px' } }, feed())),
        h('p', { class: 'sub', style: { 'margin-top': '10px' } }, 'Compte ce qui passe par les relais : les VODs et les directs du site, et la source Moldavie dans les apps. Un direct que l’app lit toute seule chez Twitch n’y est pas.'),
        h('h2', { id: 'outside' }, 'Utilisation extérieure'),
        outsideSection({ kit, total, api, rerender: render }),
      ]
    })() : []),
    h('h2', {}, 'Heure par heure'), hourSection(),
    ...(data.stats ? [h('h2', {}, 'Jour par jour'), ...daySection()] : []),
    h('h2', { id: 'sources' }, 'Sources du direct'), sourcesSection(api),
  ].flat().filter(Boolean))
  for (const f of redraw) f()
  scrollTo(0, y)
}

async function reload(fresh = false) {
  app.classList.add('busy')
  try {
    await Promise.all([load({ all: true, days: fresh || !data.hourly.length ? 30 : 0 }), fresh && loadStats(true)])
  } catch (e) { return gate(e.status) } finally { app.classList.remove('busy') }
  render()
}
function gate(status) {
  const other = status === 403
  app.replaceChildren(h('div', { class: 'gate' }, h('h1', {}, other ? 'Réservé au propriétaire' : 'Connecte-toi d’abord'),
    h('p', { class: 'muted' }, other ? 'Ce compte Twitch n’ouvre pas cette page.' : 'Connecte-toi avec ton compte Twitch sur le site, puis reviens ici.'),
    h('p', { style: { 'margin-top': '16px' } }, h('a', { href: '/' }, 'Aller sur le site'))))
}

async function start() {
  if (!token) return gate(401)
  try {
    const me = await api('/api/admin/me')
    if (!me.admin) return gate(me.login ? 403 : 401)
    await Promise.all([load({ all: true, days: 30 }), loadStats()])
  } catch (e) {
    if (e.status === 401 || e.status === 403) return gate(e.status)
    return app.replaceChildren(h('p', { class: 'none' }, 'Le Worker ne répond pas. Réessaie dans un instant.'))
  }
  render()
  let width = innerWidth, timer = null
  addEventListener('resize', () => {
    if (innerWidth === width) return
    width = innerWidth
    clearTimeout(timer)
    timer = setTimeout(() => redraw.forEach((f) => f()), 120)
  })
  // Chaque minute tant que la page est visible ; pas pendant un zoom ni sur un
  // jour passé. Les heures et les jours : toutes les 10 minutes.
  let n = 0
  setInterval(async () => {
    if (document.hidden || st.view || (st.day && st.day !== ymd(Date.now()))) return
    const slow = ++n % 10 === 0
    try { await Promise.all([load({ days: slow ? 30 : 0 }), slow && loadStats()]) } catch { return }
    // Pas sous la souris de quelqu'un qui lit une valeur.
    if (!app.querySelector('.plot:hover, .feed:hover, input:focus, select:focus')) render()
  }, MIN)
}
Object.assign(ui, { render, goTo })
start()
