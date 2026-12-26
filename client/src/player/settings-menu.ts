// splits the engine's flat panel into pages, keeping its buttons
import { ICONS, type IconName } from '../icons'
import { ui } from '../i18n'
import { hoverBackground } from '../lib/hoverBackground'
import type { EnginePlayer } from './engine-player'
import { isLiveBarOn, setLiveBar } from './live-bar'

type Section = { kind: string; label: string; value: string; hint: string; nodes: Element[] }

const SECTION_ICONS: Record<string, IconName> = {
  q: 'sliders-horizontal', comp: 'audio-lines', sleep: 'moon', s: 'gauge', src: 'radio', goto: 'clock',
}

const ROW = 'flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium'

const svg = (name: IconName, className: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="shrink-0 ${className}">${ICONS[name]}</svg>`

const span = (className: string, text: string) => {
  const el = document.createElement('span')
  el.className = className
  el.textContent = text
  return el
}

const button = (role: string, html: string) => {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = ROW
  el.setAttribute('role', role)
  el.innerHTML = html
  return el
}

export function settingsMenu(menu: HTMLElement, player: EnginePlayer) {
  menu.dataset.i18nLabel = 'settings'
  pagedMenu(menu, player)
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && e.target instanceof Element && !e.target.closest('.player')) player.closeMenu()
  }, true)
}

export function pagedMenu(menu: HTMLElement, player?: EnginePlayer) {
  const observer = new MutationObserver(() => {
    // chapters share the panel but are a single list
    if (menu.dataset.kind !== 'chapters') build(menu, player)
    observer.takeRecords()
  })
  observer.observe(menu, { childList: true })
}

function build(menu: HTMLElement, player?: EnginePlayer) {
  // the rest is up to Kick's own player
  const isKick = menu.closest('.is-kick') !== null
  const sections = readSections(menu).filter((s) => !isKick || s.kind === 'sleep').sort((a, b) => Number(a.kind === 'comp') - Number(b.kind === 'comp'))
  const report = menu.querySelector('[data-report]')
  const pages = document.createElement('div')
  pages.className = 'p-pages t-page-slide t-resize'
  const [root, detail] = ['1', '2'].map((id) => {
    const page = document.createElement('div')
    page.className = 'p-page t-page'
    page.dataset.pageId = id
    pages.append(page)
    return page
  })

  const show = (page: HTMLElement, focus?: HTMLElement | null) => {
    pages.dataset.page = page.dataset.pageId
    root.inert = page !== root
    detail.inert = page !== detail
    pages.style.height = `${page.offsetHeight}px`
    menu.scrollTop = 0
    focus?.focus({ preventScroll: true })
  }

  const rows = sections.map((s) => {
    if (s.kind === 'comp' && player) {
      const isOn = s.nodes.some((n) => n.matches('[data-comp="1"].on'))
      return switchRow('audio-lines', s.label, isOn, (next) => player.setCompressor(next), s.hint)
    }
    const row = button('menuitem', svg(SECTION_ICONS[s.kind] ?? 'sliders-horizontal', 'size-[18px] text-muted'))
    row.setAttribute('aria-haspopup', 'menu')
    row.append(span('grow whitespace-nowrap', s.label), span('min-w-0 truncate text-muted tabular-nums', s.value))
    row.insertAdjacentHTML('beforeend', svg('chevron-right', 'size-4 text-muted'))
    row.addEventListener('click', (e) => {
      e.stopPropagation()
      const back = backRow(s.label, (byKeyboard) => show(root, byKeyboard ? row : null))
      detail.replaceChildren(listOf([back, ...s.nodes]))
      show(detail, e.detail === 0 ? back : null)
    })
    return row
  })
  const toggles = sections.at(-1)?.kind === 'comp' ? rows.splice(-1) : []
  if (report) rows.push(reportRow(report.textContent ?? ''))
  if (player?.kind === 'live' && !document.documentElement.matches('.tv')) rows.push(liveBarRow(menu))
  rows.push(...toggles)
  root.append(listOf(rows))
  menu.replaceChildren(pages)
  show(root)
}

function listOf(rows: Element[]) {
  const list = document.createElement('div')
  list.className = 'relative isolate'
  list.append(...rows)
  hoverBackground(list, 'inset-x-0 rounded-lg bg-raised', 'button:enabled:not([aria-disabled="true"])')
  return list
}

function backRow(label: string, onBack: (byKeyboard: boolean) => void) {
  const row = button('menuitem', svg('chevron-left', 'size-[18px] text-muted'))
  row.classList.add('mb-1')
  row.append(span('flex-1 truncate', label))
  row.addEventListener('click', (e) => { e.stopPropagation(); onBack(e.detail === 0) })
  return row
}

// the engine listens to its data-report
function reportRow(label: string) {
  const row = button('menuitem', svg('bug', 'size-[18px] text-muted'))
  row.dataset.report = '1'
  row.setAttribute('aria-haspopup', 'dialog')
  row.append(span('flex-1 truncate', label))
  return row
}

function liveBarRow(menu: HTMLElement) {
  if (menu.closest('.live-timeline')) return switchRow('slider-horizontal', ui('progressBar'), isLiveBarOn(), setLiveBar)
  // Twitch keeps no video of this live to go back to
  const row = switchRow('slider-horizontal', ui('progressBar'), false, () => {}, ui('notRecorded'))
  // not disabled, or it would get no tooltip
  row.setAttribute('aria-disabled', 'true')
  row.classList.add('cursor-default')
  for (const part of row.children) part.classList.add('opacity-40')
  return row
}

function switchRow(icon: IconName, label: string, wasOn: boolean, onChange: (isOn: boolean) => void, hint = '') {
  let isOn = wasOn
  const row = button('menuitemcheckbox', svg(icon, 'size-[18px] text-muted'))
  row.title = hint
  row.append(span('flex-1 truncate', label))
  const track = span('t-toggle block h-5 w-9 shrink-0 rounded-full p-0.5', '')
  track.append(span('t-toggle-thumb block size-4 rounded-full bg-white shadow-sm', ''))
  row.append(track)
  const paint = () => {
    row.setAttribute('aria-checked', String(isOn))
    track.dataset.on = String(isOn)
    track.classList.toggle('bg-accent', isOn)
    track.classList.toggle('bg-line-strong', !isOn)
  }
  paint()
  row.addEventListener('click', (e) => {
    e.stopPropagation()
    if (row.getAttribute('aria-disabled') === 'true') return
    isOn = !isOn
    onChange(isOn)
    track.classList.add('is-init')
    paint()
  })
  return row
}

function readSections(menu: HTMLElement): Section[] {
  const sections: Section[] = []
  for (const el of [...menu.children]) {
    // its settings are elsewhere here, and the report gets its own row
    if (el.matches('.p-menu-report')) continue
    if (el.matches('.p-menu-title')) {
      // "Sleep timer · 25 min"
      const [label = '', value = ''] = (el.textContent ?? '').split(' · ')
      sections.push({ kind: '', label, value, hint: el.getAttribute('title') ?? '', nodes: [] })
      continue
    }
    if (el.matches('.p-q-off')) {
      const note = sections.at(-1)?.nodes.pop()
      if (note) sections.at(-1)?.nodes.push(missingRow(el, note))
      continue
    }
    sections.at(-1)?.nodes.push(...(el.matches('.p-speeds') ? el.children : [el]))
  }
  for (const s of sections) {
    const options = s.nodes.filter((n): n is HTMLButtonElement => n instanceof HTMLButtonElement)
    const keyed = s.nodes.flatMap((n) => [n, ...n.querySelectorAll<HTMLElement>('button')]).find((n) => n instanceof HTMLElement && Object.keys(SECTION_ICONS).some((k) => k in n.dataset))
    s.kind = Object.keys(SECTION_ICONS).find((k) => keyed instanceof HTMLElement && k in keyed.dataset) ?? ''
    s.value ||= options.find((b) => b.matches('.on'))?.textContent?.trim() ?? ''
    if (s.kind !== 'comp') options.filter((b) => !b.matches('[data-missing]')).forEach(asOption)
  }
  return sections
}

function missingRow(quality: Element, note: Element) {
  const fix = note.querySelector('button')
  const row = button('menuitem', '')
  row.className = 'flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left text-sm'
  Object.assign(row.dataset, fix?.dataset, { missing: '1' })
  row.disabled = !fix
  const text = span('grid min-w-0 flex-1 gap-0.5', '')
  text.append(span('truncate tabular-nums text-subtle', quality.textContent ?? ''), span('text-xs text-muted', note.querySelector('p')?.textContent ?? ''))
  row.append(text)
  if (fix) row.insertAdjacentHTML('beforeend', svg(fix.dataset.settings ? 'chevron-right' : 'refresh-cw', 'size-4 text-muted'))
  return row
}

function asOption(b: HTMLButtonElement) {
  const isOn = b.matches('.on')
  const label = b.textContent?.trim() ?? ''
  b.className = `${ROW} disabled:text-subtle`
  b.setAttribute('role', 'menuitemradio')
  b.setAttribute('aria-checked', String(isOn))
  b.replaceChildren(span(`flex-1 truncate tabular-nums ${isOn ? '' : 'font-normal'}`, label))
  if (isOn) b.insertAdjacentHTML('beforeend', svg('check', 'size-4 text-accent-hi'))
}
