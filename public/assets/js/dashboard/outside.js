// ═══════════════════════════════════════════════════════════════════════════
//  Tableau de bord : utilisation extérieure du proxy.
//
//  Le jeton de séance du proxy (worker.js, « Jeton de séance du proxy ») et
//  les clients que les relais jugent extérieurs (docker/clients.mjs) : le
//  mode du jeton (coupé, compter, bloquer), les requêtes par statut du jeton
//  minute par minute, les clients extérieurs de la période, et la part des
//  requêtes sans jeton par sorte d'appareil — de quoi savoir quand « Bloquer »
//  ne casserait plus les vieilles versions des apps.
// ═══════════════════════════════════════════════════════════════════════════
import { C, DEVICES, HOUR, RELAYS, card, data, hourAt, hourKey, num, pc, seg } from './base.js'
import { bars, dayName, h, hm, table } from './charts.js'

/** Heures reçues : « relais|heure » → { dev, list } (page.js, load). */
export const clientHours = new Map()
const MODES = [['off', 'Coupé'], ['count', 'Compter'], ['enforce', 'Bloquer']]
export const WHY = {
  bad: 'jeton faux', expired: 'jeton expiré qui revient', shared: 'jeton partagé entre réseaux',
  unknown: 'agent inconnu sans Origin des nôtres', loop: 'boucle sur une playlist morte',
}
const KIND = { live: 'direct', seg: 'segments', usher: 'usher', vod: 'VOD', other: 'autre' }
const FROM = { vapid: 'clé tirée de la clé VAPID du Worker', secret: 'clé tirée du secret PROXY_TOKEN_KEY' }
const COUNTS = ['ok', 'none', 'bad', 'exp', 'off']

let note = null, busy = false

/** Les heures de la période et des relais choisis, réunies : requêtes par
 *  appareil et statut, clients (un par relais et par empreinte). */
function gather(p, srcs) {
  const dev = Object.fromEntries(DEVICES.map(([d]) => [d, Object.fromEntries(COUNTS.map((k) => [k, 0]))]))
  const by = new Map()
  for (let t = hourAt(p.from); t <= hourAt(p.to); t += HOUR) {
    for (const src of srcs) {
      const x = clientHours.get(`${src}|${hourKey(t)}`)
      if (!x) continue
      for (const [d, n] of Object.entries(x.dev || {})) if (dev[d]) for (const k of COUNTS) dev[d][k] += n?.[k] || 0
      for (const c of x.list || []) {
        const key = `${src}|${c.id}`, o = by.get(key)
        if (!o) { by.set(key, { ...c, src, n: { ...c.n }, why: [...c.why], kinds: [...c.kinds] }); continue }
        o.req += c.req; o.e4 += c.e4
        for (const k of COUNTS) o.n[k] = (o.n[k] || 0) + (c.n?.[k] || 0)
        o.why = [...new Set([...o.why, ...c.why])]; o.kinds = [...new Set([...o.kinds, ...c.kinds])]
        o.ext ||= c.ext; o.chans = Math.max(o.chans, c.chans)
        o.first = Math.min(o.first || Infinity, c.first || Infinity); o.last = Math.max(o.last || 0, c.last || 0)
      }
    }
  }
  return { dev, list: [...by.values()].sort((a, b) => (b.ext - a.ext) || (b.req - a.req)) }
}

const checked = (n) => n.ok + n.none + n.bad + n.exp
/** Part des requêtes sans jeton valable, par appareil, en une ligne. */
const sharesText = (dev) => DEVICES.filter(([d]) => checked(dev[d]) > 0)
  .map(([d, name]) => `${name} ${pc(((dev[d].none + dev[d].bad + dev[d].exp) / checked(dev[d])) * 100)}`).join(', ')

function enforceText(dev) {
  const shares = sharesText(dev)
  return 'Bloquer : le proxy (/api/proxy du Worker et des relais) refusera (403) toute requête sans jeton valable :\n'
    + '• les versions des apps et du site d’avant le jeton ;\n'
    + '• VLC, les lecteurs externes et les liens copiés ;\n'
    + '• un lecteur resté plus de 24 h sur le même direct (jeton expiré) : il repart en rouvrant le direct.\n'
    + 'Hors site et apps à jour, une playlist refusée devient une vidéo qui explique le refus et renvoie vers Discord.\n\n'
    + (shares ? `Sans jeton valable sur la période affichée : ${shares}.\n\n` : 'Aucune requête comptée sur la période affichée.\n\n')
    + 'Le Worker de secours (sans clé) et un relais qui vient de démarrer ne bloquent rien. Continuer ?'
}

function modeCard(api, rerender, dev) {
  const t = data.token
  if (!t) {
    return h('section', { class: 'card c4' }, h('header', {}, h('div', {}, h('h3', {}, 'Jeton du proxy'))),
      h('p', { class: 'none' }, 'Le Worker ne donne pas encore ce réglage : il s’ouvre à sa prochaine mise en production.'))
  }
  const pick = async (mode) => {
    if (mode === t.mode || busy) return
    if (mode === 'enforce' && !confirm(enforceText(dev))) return
    if (mode === 'off' && !confirm('Couper le jeton ? Plus aucun jeton délivré ni vérifié, plus de compte par statut. Les clients extérieurs se repèrent encore à leur agent et à leur volume.')) return
    busy = true; note = ['', 'Enregistrement…']; rerender()
    try {
      const r = await api('/api/admin/proxy-token', { mode })
      data.token = { mode: r.mode, key: r.key, from: r.from }
      note = ['ok', 'Enregistré. Le Worker l’applique dans la minute, les relais tout de suite (relevé lancé) ou au suivant (5 min au plus).']
    } catch (e) {
      note = ['ko', e.status === 404 ? 'Le Worker ne connaît pas encore ce réglage : il s’ouvre à sa prochaine mise en production.' : e.body?.error || 'Le Worker ne répond pas. Réessaie dans un instant.']
    }
    busy = false
    rerender()
  }
  const what = {
    off: 'Rien n’est délivré ni vérifié : tout passe, comme avant le jeton.',
    count: 'Délivré, vérifié et compté ; tout est servi comme avant.',
    enforce: 'Sans jeton valable, le proxy répond 403.',
  }
  return h('section', { class: 'card c4' },
    h('header', {}, h('div', {}, h('h3', {}, 'Jeton du proxy'), h('p', { class: 'sub' }, t.key ? FROM[t.from] || 'clé présente' : 'Pas de clé : jeton coupé quel que soit le mode'))),
    h('div', { class: 'tools' }, seg('Mode du jeton', MODES, t.mode, (v) => { if (!busy) pick(v) })),
    h('p', { class: 'muted' }, what[t.mode] || ''),
    note && h('p', { class: `note ${note[0]}`, role: 'status' }, note[1]))
}

const span = (c) => (c.first ? `${dayName(c.first)} ${hm(c.first)} → ${hm(c.last || c.first)}` : '—')

/** La section : `kit` (page.js, minuteKit) dessine les graphiques des
 *  minutes ; `total(f)` additionne une mesure des relais choisis ; `api`
 *  appelle le Worker ; `rerender` redessine la page. */
export function outsideSection({ kit, total, api, rerender }) {
  const { dev, list } = gather(kit.p, kit.srcs)
  const outside = list.filter((c) => c.ext), loops = list.filter((c) => !c.ext)
  const devItems = DEVICES.filter(([d]) => checked(dev[d]) > 0).map(([d, name]) => {
    const n = dev[d], all = checked(n), without = n.none + n.bad + n.exp
    return { name, color: C[d], value: (without / all) * 100,
      tip: [{ name: 'sans jeton', value: num(n.none) }, { name: 'jeton faux', value: num(n.bad) }, { name: 'expiré', value: num(n.exp) }, { name: 'valable', value: num(n.ok) }] }
  })
  const off = DEVICES.reduce((t, [d]) => t + dev[d].off, 0)
  const head = ['Relais', 'Client', 'Agent', 'Origin', 'Raisons', 'Requêtes', 'Valable', 'Sans', 'Faux', 'Expiré', 'Refus 4xx', 'Demandé', 'Chaînes', 'Vu']
  const row = (c) => [RELAYS[c.src] || c.src, c.id, c.ua || '—', c.origin || '—', c.why.map((w) => WHY[w] || w).join(', '),
    num(c.req), num(c.n.ok), num(c.n.none), num(c.n.bad), num(c.n.exp), num(c.e4), c.kinds.map((k) => KIND[k] || k).join(', '), num(c.chans), span(c)]

  return h('div', { class: 'grid' },
    modeCard(api, rerender, dev),
    kit.chart({ id: 'x-tok', size: 'c8', title: 'Requêtes par jeton', sub: 'Requêtes du proxy des relais, par statut du jeton',
      series: [{ name: 'Valable', color: C.tv, data: total('tok') }, { name: 'Sans jeton', color: C.other, data: total('tnone') },
        { name: 'Faux', color: C.ios, data: total('tbad') }, { name: 'Expiré', color: C.warn, data: total('texp') }],
      kind: 'stack', how: 'sum', fmt: num, axis: num, height: 200, min: 4 }),
    kit.chart({ id: 'x-ext', size: 'c4', title: 'Requêtes de clients extérieurs', sub: 'Clients jugés extérieurs au moment de la requête',
      series: [{ name: 'Extérieurs', color: C.ad, data: total('ext') }], kind: 'cols', how: 'sum', fmt: num, height: 170, min: 4 }),
    card({ id: 'x-dev', size: 'c8', title: 'Sans jeton valable, par appareil', sub: 'Part des requêtes du proxy sans jeton valable (sans, faux ou expiré) sur la période : quand elle est à zéro partout, « Bloquer » ne casse plus rien',
      draw: (el) => (devItems.length ? bars(el, { items: devItems, fmt: pc, max: 100 }) : el.replaceChildren(h('p', { class: 'none' }, off ? 'Requêtes comptées sans clé : les relais n’ont pas encore reçu le jeton.' : 'Rien de compté sur la période.'))),
      rows: () => ({ head: ['Appareil', 'Valable', 'Sans jeton', 'Faux', 'Expiré', 'Pas vérifiées'], rows: DEVICES.map(([d, name]) => [name, ...COUNTS.map((k) => num(dev[d][k]))]) }) }),
    card({ id: 'x-list', size: 'c12', title: 'Clients extérieurs', sub: 'Jeton faux, jeton expiré qui revient, jeton partagé entre réseaux, ou agent inconnu sans Origin des nôtres avec du volume. Un client : une empreinte du jour de son adresse et de son agent (l’adresse n’est jamais gardée). Alerte Discord à partir de 300 requêtes dans l’heure ou 20 jetons faux.',
      draw: (el) => el.replaceChildren(outside.length ? table(head, outside.map(row)) : h('p', { class: 'none' }, 'Aucun client extérieur pendant cette période.')) }),
    loops.length > 0 && card({ id: 'x-loop', size: 'c12', title: 'Boucles sur une playlist morte', sub: 'Clients connus qui redemandent sans fin une playlist que Twitch refuse (souvent un lecteur resté sur un direct terminé). Pas extérieurs, pas d’alerte.',
      draw: (el) => el.replaceChildren(table(head, loops.map(row))) }),
  )
}
