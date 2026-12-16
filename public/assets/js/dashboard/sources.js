// ═══════════════════════════════════════════════════════════════════════════
//  Tableau de bord : les sources du direct (worker.js, /api/admin/sources).
//
//  La liste que lisent au démarrage le site et les apps : ajouter un relais
//  d'un autre pays, le couper, le renommer, changer l'ordre automatique. Le
//  Worker vérifie tout, et demande confirmation si un relais actif ne répond
//  pas.
// ═══════════════════════════════════════════════════════════════════════════
import { h } from './charts.js'

const COUNTRIES = ('AD AE AL AM AR AT AU AZ BA BD BE BG BH BO BR BY CA CH CL CN CO CR CY CZ DE DK DO DZ EC EE EG ES FI FO FR GB GE GI GR GT HK HN HR HU ' +
  'ID IE IL IN IQ IS IT JM JO JP KE KG KH KR KW KZ LB LI LK LT LU LV MA MC MD ME MG MK MM MN MO MT MU MX MY NC NG NL NO NP NZ OM PA PE PH PK PL PR PS PT PY QA ' +
  'RE RO RS RU SA SE SG SI SK SM SN TH TN TR TW TZ UA US UY UZ VE VN XK ZA').split(' ')
const names = new Intl.DisplayNames(['fr'], { type: 'region' })
const SORTED = COUNTRIES.map((c) => [c, names.of(c)]).sort((a, b) => a[1].localeCompare(b[1], 'fr'))
const SUFFIX = '.twitchunblock.tech'
const subOf = (url) => String(url || '').replace(/^https:\/\//, '').replace(SUFFIX, '')
const nameOf = (s) => (s.id === 'twitch' ? 'Twitch officiel' : s.name || (s.country && names.of(s.country)) || (s.id === 'bg' ? 'Moldavie' : 'Sans nom'))

let box = null, list = [], saved = '', state = {}, note = null, dead = false, busy = false
const dirty = () => JSON.stringify(list) !== saved

/** La section, gardée d'un rafraîchissement du tableau à l'autre (une saisie
 *  en cours n'est pas perdue). `ask(path, body?)` : appel du Worker. */
export function sourcesSection(ask) {
  if (!box) { box = h('div'); read(ask) }
  return box
}

async function read(ask) {
  box.replaceChildren(h('p', { class: 'none' }, 'Chargement…'))
  try { take(await ask('/api/admin/sources')) } catch (e) {
    return box.replaceChildren(h('p', { class: 'banner' }, e.status === 404
      ? 'Le Worker ne connaît pas encore cette liste : elle s’ouvre à sa prochaine mise en production.'
      : 'La liste n’a pas pu être lue. Recharge la page.'))
  }
  draw(ask)
}
function take(r) {
  list = r.sources.map((s) => ({ ...s }))
  saved = JSON.stringify(list)
  state = r.state || {}
  dead = false
}

async function save(ask, body) {
  busy = true; note = ['', 'Vérification des relais…']; draw(ask)
  try {
    take(await ask('/api/admin/sources', body))
    note = ['ok', 'Enregistré. Le site et les apps reçoivent cette liste à leur prochaine ouverture, 10 minutes au moins après la précédente.']
  } catch (e) {
    dead = e.status === 409
    note = ['ko', dead ? `Pas enregistré : ${(e.body?.dead || []).map((d) => `${subOf(d.url)}${SUFFIX} ${d.why}`).join(' ; ')}.` : e.body?.error || 'Le Worker ne répond pas. Réessaie dans un instant.']
  }
  busy = false
  draw(ask)
}

function draw(ask) {
  const touch = () => { note = null; dead = false; draw(ask) }
  const move = (i, d) => { [list[i], list[i + d]] = [list[i + d], list[i]]; touch() }
  const row = (s, i) => {
    const relay = s.id !== 'twitch', why = state[s.id]
    return h('li', { class: `src${s.on ? '' : ' off'}` },
      h('span', { class: 'mv' },
        h('button', { class: 'btn', type: 'button', 'aria-label': `Monter ${nameOf(s)}`, disabled: i === 0, onclick: () => move(i, -1) }, '↑'),
        h('button', { class: 'btn', type: 'button', 'aria-label': `Descendre ${nameOf(s)}`, disabled: i === list.length - 1, onclick: () => move(i, 1) }, '↓')),
      h('div', { class: 'who' }, h('b', {}, `${i + 1}. ${nameOf(s)}`),
        h('span', { class: 'muted' }, !relay ? 'Toujours là : le dernier recours' : !s.on ? 'Coupée : personne ne la reçoit'
          : why === 'ok' ? h('span', { class: 'ok' }, '● répond') : why ? h('span', { class: 'ko' }, `▲ ${why}`) : 'Pas encore vérifiée')),
      relay && h('label', {}, h('span', { class: 'muted' }, 'Pays'), (() => {
        const el = h('select', { onchange: (e) => { s.country = e.target.value || undefined; touch() } },
          h('option', { value: '' }, s.id === 'bg' ? 'Nom d’origine' : 'Choisir…'), SORTED.map(([c, n]) => h('option', { value: c }, n)))
        el.value = s.country || ''
        return el
      })()),
      relay && h('label', {}, h('span', { class: 'muted' }, 'Nom (facultatif)'),
        h('input', { value: s.name || '', maxlength: 24, placeholder: 'Celui du pays', onchange: (e) => { s.name = e.target.value.trim() || undefined; touch() } })),
      relay && h('label', {}, h('span', { class: 'muted' }, 'Adresse'), h('span', { class: 'adr' },
        h('input', { value: subOf(s.url), placeholder: 'ro', spellcheck: 'false', autocapitalize: 'off', onchange: (e) => { s.url = `https://${subOf(e.target.value.trim().toLowerCase().replace(/\/+$/, ''))}${SUFFIX}`; delete state[s.id]; touch() } }), h('span', { class: 'muted' }, SUFFIX))),
      relay && h('span', { class: 'acts' },
        h('button', { class: 'btn', type: 'button', 'aria-pressed': String(Boolean(s.on)), onclick: () => { s.on = !s.on; touch() } }, s.on ? 'Couper' : 'Remettre'),
        h('button', { class: 'btn', type: 'button', onclick: () => { list.splice(i, 1); touch() } }, 'Retirer')))
  }
  const seen = list.filter((s) => s.on)
  box.replaceChildren(h('section', { class: 'card' },
    h('p', { class: 'sub' }, 'Cette liste arrive au site et aux apps à leur ouverture, sans mise à jour. Quelqu’un qui a rangé ses sources lui-même garde son premier choix.'),
    h('ol', { class: 'srcs' }, list.map(row)),
    h('p', { class: 'muted' }, `Essayées dans cet ordre : ${seen.map(nameOf).join(' → ')}${seen.some((s) => s.url) ? '' : '. Plus aucun relais : tout le monde passe par Twitch officiel.'}`),
    note && h('p', { class: `note ${note[0]}`, role: 'status' }, note[1]),
    h('div', { class: 'tools' },
      h('button', { class: 'btn', type: 'button', disabled: busy || list.length >= 8, onclick: () => { list.splice(Math.max(0, list.findIndex((s) => s.id === 'twitch')), 0, { url: '', on: true }); touch() } }, 'Ajouter un relais'),
      h('button', { class: 'btn main', type: 'button', disabled: busy || !dirty(), onclick: () => save(ask, { sources: list }) }, 'Enregistrer'),
      dead && h('button', { class: 'btn', type: 'button', disabled: busy, onclick: () => save(ask, { sources: list, force: true }) }, 'Enregistrer quand même'),
      dirty() && h('button', { class: 'btn', type: 'button', disabled: busy, onclick: () => { list = JSON.parse(saved); touch() } }, 'Annuler'),
      h('span', { class: 'grow' }),
      h('button', { class: 'btn', type: 'button', disabled: busy, onclick: () => { if (confirm('Remettre la liste d’origine (Moldavie, puis Twitch officiel) pour tout le monde ?')) save(ask, { reset: true }) } }, 'Liste d’origine'))))
}
