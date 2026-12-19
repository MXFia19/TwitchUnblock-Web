// Vérifications de la page des apps (/apps), sans réseau : chaque langue a
// la même forme que le français (clés, nombre d'étapes et de fonctionnalités),
// les puces d'appareils suivent les groupes, et page.js a autant de listes
// de boutons que d'étapes.
// Lancer : node tools/apps-check.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TEXTS, LANGS, CHIPS } from '../public/assets/js/apps/texts.js'

const shape = (v) => Array.isArray(v) ? v.map(shape) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])])) : typeof v

test('les 7 langues, chacune de la même forme que le français', () => {
  assert.deepEqual(Object.keys(TEXTS).sort(), [...LANGS].sort())
  const ref = shape(TEXTS.fr)
  for (const l of LANGS) assert.deepEqual(shape(TEXTS[l]), ref, `forme de ${l}`)
})

test('aucun texte vide, et le gras toujours fermé', () => {
  const walk = (v, path) => {
    if (typeof v === 'string') {
      assert.ok(v.trim(), `vide : ${path}`)
      assert.equal((v.match(/\*\*/g) || []).length % 2, 0, `gras ouvert : ${path}`)
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
  }
  for (const l of LANGS) walk(TEXTS[l], l)
})

test('les puces suivent les groupes et nomment des appareils connus', () => {
  const groups = TEXTS.fr.groups
  assert.equal(CHIPS.length, groups.length)
  groups.forEach((g, i) => assert.equal(CHIPS[i].length, g.items.length, `groupe ${g.title}`))
  for (const c of CHIPS.flat().filter(Boolean).flat()) assert.ok(TEXTS.fr.chip[c], `puce inconnue : ${c}`)
})

test('page.js : une liste de boutons par étape et par paragraphe', () => {
  const src = readFileSync(new URL('../public/assets/js/apps/page.js', import.meta.url), 'utf8')
  // Le tableau DEVICES de page.js, lu tel quel (les adresses n'importent pas ici).
  const body = src.slice(src.indexOf('const DEVICES = [') + 'const DEVICES = '.length, src.indexOf('\n]\n', src.indexOf('const DEVICES = [')) + 2)
  const devices = new Function('SRC_IOS', 'SRC_TV', 'SRC_LG', `return ${body}`)('', '', '')
  assert.deepEqual(devices.map((d) => d.id).sort(), Object.keys(TEXTS.fr.devices).sort())
  for (const d of devices) {
    const t = TEXTS.fr.devices[d.id]
    assert.equal(d.steps.length, t.steps.length, `${d.id} : étapes`)
    assert.equal(d.extra.length, (t.extra || []).length, `${d.id} : paragraphes`)
    for (const a of [...d.steps, ...d.extra].flat()) if (a.link) assert.ok(TEXTS.fr.act[a.link], `${d.id} : bouton sans texte ${a.link}`)
  }
})

// Le téléphone (phone.js + tour-texts.js) : mêmes formes dans chaque langue,
// une étape de texte par étape du tour, un libellé par endroit allumé.
const { TOUR } = await import('../public/assets/js/apps/tour-texts.js')
const { STOPS, STOP_SPOTS } = await import('../public/assets/js/apps/phone.js')
const { APP } = await import('../public/assets/js/apps/tour-app.js')

test('tour : les 7 langues, de la même forme que le français, sans texte vide', () => {
  assert.deepEqual(Object.keys(TOUR).sort(), [...LANGS].sort())
  const ref = shape(TOUR.fr)
  for (const l of LANGS) {
    assert.deepEqual(shape(TOUR[l]), ref, `forme du tour en ${l}`)
    const walk = (v, path) => {
      if (typeof v === 'string') assert.ok(v.trim(), `vide : ${path}`)
      else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`)
    }
    walk(TOUR[l], `tour.${l}`)
    assert.ok(TOUR[l].then.includes('{name}'), `gabarit en ${l}`)
  }
})

test('tour : les étapes et les endroits allumés suivent phone.js', () => {
  const fr = TOUR.fr
  assert.equal(fr.stops.length, STOPS.length)
  STOPS.forEach((id, k) => assert.equal(fr.stops[k].spots.length, STOP_SPOTS[id].length, `étape ${id}`))
  assert.equal(fr.ui.sources.length, 3)
  assert.equal(fr.vods.length, 3)
  assert.equal(fr.titles.length, 5)
  assert.ok(fr.cats.length >= 6)
  // Chaque endroit nommé est dessiné quelque part dans phone.js.
  const src = readFileSync(new URL('../public/assets/js/apps/phone.js', import.meta.url), 'utf8')
  for (const id of Object.values(STOP_SPOTS).flat()) assert.ok(src.includes(`data-spot="${id}"`), `endroit sans élément : ${id}`)
})

test('libellés repris de l’app : les 7 langues, les mêmes clés, sans texte vide', () => {
  assert.deepEqual(Object.keys(APP).sort(), [...LANGS].sort())
  const keys = Object.keys(APP.en).sort()
  for (const l of LANGS) {
    assert.deepEqual(Object.keys(APP[l]).sort(), keys, `clés de l’app en ${l}`)
    for (const k of keys) assert.ok(APP[l][k].trim(), `vide : ${l}.${k}`)
  }
  // Chaque libellé que phone.js demande existe.
  const src = readFileSync(new URL('../public/assets/js/apps/phone.js', import.meta.url), 'utf8')
  for (const m of src.matchAll(/\bA\.([a-z_0-9]+)/g)) assert.ok(m[1] in APP.en, `libellé inconnu : ${m[1]}`)
  for (const m of src.matchAll(/\bopt\('\w+', '(\w+)'(?:, '(\w+)')?\)/g)) for (const k of m.slice(1).filter(Boolean)) assert.ok(k in APP.en, `libellé inconnu : ${k}`)
  for (const m of src.matchAll(/'((?:tab|sec|accent|pb)_[a-z_]+|twitch_account|drops(?:_sub)?|points_tracker(?:_sub)?|recap_(?:title|sub)|debug_section|about|changelog(?:_sub)?)'/g)) assert.ok(m[1] in APP.en, `libellé inconnu : ${m[1]}`)
})
