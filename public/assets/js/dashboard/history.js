// Tableau de bord (/dashboard) : graphiques par heure et par jour. Les heures
// viennent de /api/admin/dashboard, les jours de /api/stats (page.js les charge).
import { bars, columns, dayName, h, heatmap, parts, scatter } from './charts.js'
import { C, DAY, HOUR, LIMIT, MIN, RAMP, RAMP_AD, RELAYS, add, card, data, dec, hourAt, hourKey, midnight, none, num, pc, seg, st, ui } from './base.js'

const PLATS = [['web', 'Site', C.web], ['ios', 'iPhone et iPad', C.ios], ['tvos', 'Apple TV', C.tv], ['android', 'Android', C.android]]
const SOURCES = {
  bg: 'Moldavie', twitch: 'Twitch officiel', account: 'Compte abonné', as: 'Proxy Asie', pp: 'Proxy Asie 2', al: 'Proxy Albanie', al2: 'Proxy Albanie 2',
  eu: 'Proxy Europe', eu2: 'Proxy Europe 2', custom: 'Source perso', proxy: 'Mon proxy', worker: 'Worker', other: 'Autre', unknown: 'Inconnue',
}
const GROUPS = [['bg', 'Moldavie', C.moldova], ['twitch', 'Twitch officiel', C.paris], ['px', 'Proxys publics', C.android], ['account', 'Compte abonné', C.tv], ['more', 'Relais ajoutés', C.web], ['rest', 'Autres', C.other]]
const groupOf = (src) => (['bg', 'twitch', 'account'].includes(src) ? src : ['as', 'pp', 'al', 'al2', 'eu', 'eu2'].includes(src) ? 'px' : /^x[a-z]{2}\d?$/.test(src) ? 'more' : 'rest')
const H24 = Array.from({ length: 24 }, (_, i) => i)
const localHour = (k) => new Date(hourAt(k)).getHours()

// ── Heure par heure ───────────────────────────────────────────────────────
export function hourSection() {
  const byHour = new Map()   // heure UTC → { p: { web: n… }, l: {…}, x: {…} }
  for (const [k, metric, n] of data.active) {
    const [f, plat] = metric.split('_')
    if (!byHour.has(k)) byHour.set(k, {})
    ;(byHour.get(k)[f] ??= {})[plat] = n
  }
  const first = [...byHour.keys()].sort()[0]
  const relayHours = new Map(data.hourly.map((r) => [`${r.src}|${r.h}`, r.a]))
  const adHours = new Map((data.stats?.ads?.hours || []).map((x) => [x.t, add(Object.values(x.c))]))
  const both = (k, f, how) => {
    const a = Object.keys(RELAYS).map((r) => relayHours.get(`${r}|${k}`)?.[how]?.[f]).filter((v) => v != null)
    return a.length ? add(a) : null
  }
  const device = (f) => (k) => (first && k >= first ? add(Object.values(byHour.get(k)?.[f] || {})) : null)
  const M = {
    p: ['Appareils actifs', device('p'), num, RAMP],
    l: ['Directs lancés', device('l'), num, RAMP],
    v: ['Pic sur les relais', (k) => both(k, 'v', 'm'), num, RAMP],
    a: ['Pauses pub vues', (k) => (data.stats?.ads?.since && hourAt(k) >= Date.parse(new Date().toISOString().slice(0, 10)) - 6 * DAY ? adHours.get(k) || 0 : null), num, RAMP_AD],
    s: ['% dans une pub', (k) => { const l = both(k, 'live', 's'); return l ? ((both(k, 'ad', 's') || 0) / l) * 100 : l }, pc, RAMP_AD],
  }
  // Avant la mise à jour du Worker, seules les pauses pub sont connues.
  const cur = data.ok && M[st.heat] ? st.heat : 'a'
  const [mName, mGet, mFmt, mRamp] = M[cur]
  const days = Array.from({ length: data.ok ? st.heatDays : 7 }, (_, i) => midnight(midnight(Date.now()) - i * DAY + 12 * HOUR))
  const cellAt = (r, c) => { const t = new Date(days[r]); t.setHours(c); return t.getTime() }
  const cell = (r, c) => (cellAt(r, c) > Date.now() ? null : mGet(hourKey(cellAt(r, c))))

  const last48 = Array.from({ length: 48 }, (_, i) => hourKey(Date.now() - (47 - i) * HOUR))
  const opened = last48.map((k) => relayHours.get(`moldova|${k}`)?.s?.open ?? null)
  const name48 = (k) => `${dayName(hourAt(k))} · ${localHour(k)} h`
  // Assez de mesures pour un pourcentage : une demi-heure, et du monde.
  const points = [...relayHours].filter(([k, a]) => k.startsWith('moldova|') && a.n >= 30 && a.s?.live > 30)
    .map(([k, a]) => ({ x: a.s.open || 0, y: ((a.s.ad || 0) / a.s.live) * 100, label: name48(k.slice(8)) }))
  // Moyenne de chaque heure du jour, aujourd'hui exclu (pas fini).
  const past = [...byHour].filter(([k]) => hourAt(k) < midnight(Date.now()))
  const prof = PLATS.map(([id, name, color]) => ({ name, color, data: H24.map((hr) => {
    const l = past.filter(([k]) => localHour(k) === hr)
    return l.length ? add(l.map(([, o]) => o.p?.[id])) / l.length : null
  }) }))

  return h('div', { class: 'grid' },
    card({ id: 'h-heat', size: 'c12', title: 'Les jours en cases', sub: `${mName} : une ligne par jour, une colonne par heure, à ton heure`,
      tools: [data.ok && seg('Mesure', Object.entries(M).map(([k, x]) => [k, x[0]]), cur, (v) => { st.heat = v; ui.render() }), data.ok && seg('Durée', [[7, '7 jours'], [14, '14 jours'], [30, '30 jours']], st.heatDays, (v) => { st.heatDays = v; ui.render() })],
      draw: (el) => heatmap(el, { rows: days.map(dayName), cols: H24.map((i) => `${i} h`), get: cell, fmt: mFmt, ramp: mRamp, name: mName.toLowerCase(), label: mName, cell: st.heatDays > 14 ? 16 : 22, titleOf: (r, c) => `${dayName(days[r])} · ${c} h à ${c + 1} h`, tickEvery: el.clientWidth < 700 ? 3 : 1, onPick: data.ok && ((r, c) => { if (cellAt(r, c) < Date.now()) ui.goTo(cellAt(r, c) + 30 * MIN) }) }),
      rows: () => ({ head: ['Jour', ...H24.map((i) => `${i} h`)], rows: days.map((d, r) => [dayName(d), ...H24.map((c) => { const v = cell(r, c); return v == null ? '—' : mFmt(v) })]) }) }),
    data.ok && card({ id: 'h-open', size: 'c6', title: 'Directs ouverts par heure, en Moldavie', sub: 'Au-delà de la ligne, Twitch a commencé à mettre des pubs (mesuré le 16 décembre)',
      draw: opened.some((v) => v != null) ? (el) => columns(el, { cats: last48.map((k) => ({ label: name48(k), tick: `${localHour(k)} h` })), series: [{ name: 'directs ouverts', color: C.moldova, data: opened }], fmt: num, ref: { v: LIMIT, label: `Limite observée : ${LIMIT}` }, tickRoom: 46, onPick: (i) => ui.goTo(hourAt(last48[i]) + 30 * MIN) }) : none('Les premières heures arrivent une fois le relais à jour.'),
      rows: () => ({ head: ['Heure', 'Directs ouverts'], rows: last48.map((k, i) => [name48(k), opened[i] == null ? '—' : num(opened[i])]).reverse() }) }),
    data.ok && card({ id: 'h-sc', size: 'c6', title: 'Plus de directs ouverts, plus de pubs ?', sub: 'Un point par heure du relais de Moldavie',
      draw: points.length > 2 ? (el) => scatter(el, { points, color: C.moldova, xname: 'directs ouverts dans l’heure', yname: 'spectateurs dans une pub', fx: num, fy: pc, ref: { v: LIMIT, label: `Limite observée : ${LIMIT}` } }) : none('Il faut quelques heures de mesures pour le dessiner.'),
      rows: () => ({ head: ['Heure', 'Directs ouverts', 'Dans une pub'], rows: points.map((q) => [q.label, num(q.x), pc(q.y)]) }) }),
    data.ok && card({ id: 'h-prof', size: 'c12', title: 'Journée type', sub: 'Appareils actifs à chaque heure, en moyenne', legend: past.length ? PLATS.map(([, n, c]) => [n, c]) : null,
      draw: past.length ? (el) => columns(el, { cats: H24.map((i) => ({ label: `${i} h à ${i + 1} h`, tick: `${i} h` })), series: prof, fmt: dec, height: 200, tickRoom: 34 }) : none('Se remplit après une journée de mesures.'),
      rows: () => ({ head: ['Heure', ...PLATS.map((x) => x[1])], rows: H24.map((i) => [`${i} h`, ...prof.map((x) => (x.data[i] == null ? '—' : dec(x.data[i])))]) }) }))
}

// ── Jour par jour ─────────────────────────────────────────────────────────
const noon = (d) => new Date(`${d}T12:00:00`).getTime()
const START = /^live_(?!fail|play_fail|ad_break)(.+)$/

export function daySection() {
  const stats = data.stats, S = stats.split?.[st.kind] || stats, A = S.activeDaily || [], D = S.daily || []
  const ads = stats.ads?.days || [], week = stats.health?.week || {}, push = stats.push

  /** Colonnes par jour ; `down` : sous la ligne du zéro. */
  const byDay = (id, { list, series, down = [], height = 250, ...o }) => {
    const all = [...series, ...down]
    return card({ id, ...o, legend: all.length > 1 ? all.map((x) => [x.name, x.color]) : null,
      draw: (el) => columns(el, { cats: list.map((d) => ({ label: dayName(noon(d.date)), tick: String(new Date(noon(d.date)).getDate()) })), series, down: down.length ? down : null, fmt: num, height, tickRoom: 26, label: o.title }),
      rows: () => ({ head: ['Jour', ...all.map((x) => x.name)], rows: list.map((d, i) => [dayName(noon(d.date)), ...all.map((x) => (x.data[i] == null ? '—' : num(x.data[i])))]).reverse() }) })
  }
  /** Deux cartes basses l'une sur l'autre, à côté d'une haute. */
  const pile = (size, ...cards) => h('div', { class: `pile ${size}` }, cards)
  const list = (id, title, sub, items, { size = 'c4', fmt = num, color = C.one } = {}) => card({ id, size, title, sub,
    draw: items.length ? (el) => bars(el, { items, fmt, color }) : none('Rien à montrer.'), rows: () => ({ head: ['', title], rows: items.map((i) => [i.name, fmt(i.value)]) }) })
  const split = (id, title, sub, items, size = 'c4') => card({ id, size, title, sub, draw: (el) => parts(el, { items, fmt: num }), rows: () => ({ head: ['', title], rows: items.map((i) => [i.name, num(i.value || 0)]) }) })
  const top = (items, n) => (items.length > n + 1 ? [...items.slice(0, n), { name: `${items.length - n} autres`, value: add(items.slice(n).map((x) => x.value)), color: C.other }] : items)
  const ranked = (o, name = (k) => k) => Object.entries(o || {}).map(([k, n]) => ({ name: name(k), value: n })).sort((a, b) => b.value - a.value)

  const newOf = (d) => d.newIos + d.newWeb + d.newTv + d.newAndroid, lastOf = (d) => d.lastIos + d.lastWeb + d.lastTv + d.lastAndroid
  const days7 = Array.from({ length: 7 }, (_, k) => {
    const l = A.slice(0, -1).filter((d) => (new Date(noon(d.date)).getDay() + 6) % 7 === k)
    return l.length ? add(l.map((d) => d.total)) / l.length : 0
  })
  const WD = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']

  // Directs lancés en 7 jours, par source puis par plateforme ; pubs en face.
  const starts = {}, weekAds = {}
  for (const [plat, c] of Object.entries(week)) for (const [k, n] of Object.entries(c)) { const x = START.exec(k)?.[1]; if (x) (starts[x] ??= {})[plat] = n }
  for (const d of ads.slice(-7)) for (const [k, n] of Object.entries(d.c)) { const x = k.split('|')[1]; weekAds[x] = (weekAds[x] || 0) + n }
  const rate = Object.entries(starts).map(([k, o]) => {
    const n = add(Object.entries(o).filter(([p]) => p !== 'android').map(([, v]) => v)), a = weekAds[k] || 0
    return { name: SOURCES[k] || k, n, ads: a, value: n ? (a / n) * 100 : 0, tip: [{ name: 'pauses pub', value: num(a) }, { name: 'directs lancés', value: num(n) }] }
  }).filter((x) => x.n >= 20).sort((a, b) => b.value - a.value)
  const used = Object.entries(starts).map(([k, o]) => ({ name: SOURCES[k] || k, value: add(Object.values(o)) })).sort((a, b) => b.value - a.value)
  const fails = PLATS.map(([id, name, color]) => {
    const c = week[id] || {}, ok = add(Object.entries(c).filter(([k]) => START.test(k) || k === 'vod').map(([, n]) => n))
    const ko = add(['live_fail', 'vod_fail'].map((k) => c[k]))
    return { name, color, all: ok + ko, value: ok + ko ? (ko / (ok + ko)) * 100 : 0, tip: [{ name: 'ratées', value: num(ko) }, { name: 'lancements', value: num(ok + ko) }] }
  }).filter((x) => x.all)

  const ret = S.retention || {}, share = (x) => (x?.base ? (x.kept / x.base) * 100 : null)
  const heat = (v) => { const k = Math.min(6, Math.floor((v || 0) / 12)); return h('td', v == null ? { class: 'n' } : { class: 'heat', style: { background: RAMP[k], color: k > 2 ? '#0b0b0b' : '#fff' } }, v == null ? '—' : pc(v)) }
  const row = (name, n, a, b) => h('tr', {}, h('td', {}, name), h('td', { class: 'n' }, num(n)), heat(share(a)), heat(share(b)))
  const ln = (() => { try { return new Intl.DisplayNames(['fr'], { type: 'language' }) } catch { return null } })()
  const langs = {}
  for (const c of Object.values(S.devices?.lang || {})) for (const [k, n] of Object.entries(c)) langs[k] = (langs[k] || 0) + n
  const dev = S.devices?.device || {}
  const versions = (p) => (S.versions || []).filter((v) => v.version.startsWith(`${p} `)).map((v) => ({ name: v.version.slice(p.length + 1), value: v.count }))

  return [
    h('div', { class: 'tools', style: { margin: '0 0 12px' } }, seg('Personnes', [['all', 'Tout le monde'], ['acct', 'Avec compte Twitch'], ['anon', 'Sans compte']], st.kind, (v) => { st.kind = v; ui.render() })),
    h('div', { class: 'grid' },
      byDay('d-act', { size: 'c8', title: 'Personnes actives par jour', sub: 'Chacune comptée une fois par jour', list: A, series: PLATS.map(([id, name, color]) => ({ name, color, data: A.map((d) => d[id]) })) }),
      card({ id: 'd-wd', size: 'c4', title: 'Jour de la semaine', sub: 'Personnes actives, en moyenne', draw: (el) => columns(el, { cats: WD.map((w) => ({ label: w, tick: w.slice(0, 3) })), series: [{ name: 'personnes', color: C.one, data: days7 }], fmt: num, height: 272, tickRoom: 30, label: 'Jour de la semaine' }), rows: () => ({ head: ['Jour', 'Personnes'], rows: WD.map((w, i) => [w, num(days7[i])]) }) }),
      // « Jamais revues » : sans objet pour les 7 derniers jours, on ne sait pas
      // encore qui reviendra.
      byDay('d-new', { title: 'Arrivées et départs', sub: 'En haut, les nouvelles personnes. En bas, celles jamais revues depuis ce jour-là (sauf 7 derniers jours).', list: D, series: [{ name: 'Nouvelles', color: C.one, data: D.map(newOf) }], down: [{ name: 'Jamais revues', color: C.other, data: D.map((d, i) => (i < D.length - 7 ? lastOf(d) : null)) }] }),
      byDay('d-ads', { title: 'Pauses pub vues par jour', sub: 'Selon la source du direct, pour tout le monde', list: ads, series: GROUPS.map(([g, name, color]) => ({ name, color, data: ads.map((d) => add(Object.entries(d.c).filter(([k]) => groupOf(k.split('|')[1]) === g).map(([, n]) => n))) })) }),
      card({ id: 'd-rate', title: 'Pauses pub pour 100 directs lancés', sub: '7 jours, sources avec au moins 20 directs, sans Android (qui ne compte pas les pubs)', draw: rate.length ? (el) => bars(el, { items: rate, fmt: dec, color: C.ad }) : none('Rien à montrer.'), rows: () => ({ head: ['Source', 'Pour 100 directs', 'Pauses pub', 'Directs'], rows: rate.map((r) => [r.name, dec(r.value), num(r.ads), num(r.n)]) }) }),
      list('d-src', 'Sources utilisées', 'Directs lancés en 7 jours', top(used, 9), { size: 'c6' }),
      card({ id: 'd-ret', size: 'c6', title: 'Qui revient', sub: 'Nouvelles personnes revues plus tard, par semaine d’arrivée', draw: (el) => el.replaceChildren(h('table', {},
        h('thead', {}, h('tr', {}, ['Semaine du', 'Personnes', 'Après 1 jour', 'Après 7 jours'].map((x, i) => h('th', { class: i ? 'n' : null }, x)))),
        h('tbody', {}, (ret.cohorts || []).map((c) => row(new Date(noon(c.week)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), c.size, c.d1, c.d7)), row('Toutes', ret.d1?.base || 0, ret.d1, ret.d7)))) }),
      pile('c6', list('d-fail', 'Lectures ratées au lancement', 'En % des lancements, 7 jours', fails, { fmt: pc }),
        split('d-loy', 'Fidélité', 'Jours de visite par personne', [['1 jour', S.loyalty?.once, '#2370cd'], ['2 à 6 jours', S.loyalty?.few, '#519ced'], ['7 à 29 jours', S.loyalty?.regular, '#84b9f3'], ['30 jours et plus', S.loyalty?.daily, '#cce3fd']].map(([name, value, color]) => ({ name, value, color })))),
      ...PLATS.map(([id, name, color]) => list(`d-v-${id}`, `Versions : ${name}`, 'Personnes actives sur 30 jours', top(versions(id), 6), { size: 'c6', color })),
      list('d-lang', 'Langues', '30 jours', top(ranked(langs, (k) => ln?.of(k) || k), 7)),
      list('d-os', 'Versions d’iOS', '30 jours', top(ranked(S.devices?.os, (k) => `iOS ${k}`), 7), { color: C.ios }),
      pile('c4', split('d-dev', 'Appareils', '30 jours', [['Ordinateur', dev.web?.desktop, C.web], ['Site sur téléphone', dev.web?.mobile, '#84b9f3'], ['iPhone', dev.ios?.iphone, C.ios], ['iPad', dev.ios?.ipad, '#f2a67f'], ['Apple TV', dev.tvos?.tv, C.tv], ['Android', add(Object.values(dev.android || {})), C.android]].map(([name, value, color]) => ({ name, value: value || 0, color }))),
        split('d-ext', 'Extension Connect', `${num(S.ext?.month || 0)} personnes en 30 jours`, [['Chrome', 'chrome', C.web], ['Firefox', 'firefox', C.ios], ['Autre', 'other', C.other]].map(([name, k, color]) => ({ name, color, value: S.ext?.browsers?.[k]?.month || 0 })))),
      push?.daily?.length && byDay('d-push', { size: 'c12', title: 'Notifications envoyées', sub: `${num((push.subs?.web || 0) + (push.subs?.ntfy || 0))} abonnés, ${num(push.channels)} chaînes suivies, ${num(push.live)} en direct`, list: push.daily, series: [{ name: 'Navigateur', color: C.web, data: push.daily.map((d) => d.ok_web) }, { name: 'ntfy (anciennes apps)', color: C.ios, data: push.daily.map((d) => d.ok_ntfy) }], height: 190 }))
  ]
}
