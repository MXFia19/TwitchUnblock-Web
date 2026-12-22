// Menú de la tuerca, como el de YouTube: una fila por ajuste con su valor, y
// cada una abre su lista. El motor escribe un panel plano (player.js,
// toggleMenu) cada vez que se abre; aquí se reparte en páginas sin tocar sus
// botones, que siguen siendo los que cambian el ajuste.
import { ICONS, type IconName } from '../icons'
import { hoverBackground } from '../lib/hoverBackground'
import type { EnginePlayer } from './engine-player'

type Section = { kind: string; label: string; value: string; hint: string; nodes: Element[] }

/** De qué trata cada sección: el `data-*` que llevan sus botones. */
const SECTION_ICONS: Record<string, IconName> = {
  q: 'sliders-horizontal', comp: 'audio-lines', sleep: 'moon', s: 'gauge', src: 'globe', goto: 'clock',
}

const ROW = 'flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium focus-visible:outline-none'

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
  const observer = new MutationObserver(() => {
    // Los capítulos usan el mismo panel, pero ya son una sola lista.
    if (menu.dataset.kind !== 'chapters') build(menu, player)
    observer.takeRecords()
  })
  observer.observe(menu, { childList: true })
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && e.target instanceof Element && !e.target.closest('.player')) player.closeMenu()
  }, true)
}

function build(menu: HTMLElement, player: EnginePlayer) {
  // Primero lo que abre una lista; el interruptor, que actúa ahí mismo, al final.
  const sections = readSections(menu).sort((a, b) => Number(a.kind === 'comp') - Number(b.kind === 'comp'))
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

  root.append(listOf(sections.map((s) => {
    if (s.kind === 'comp') return compressorRow(s, player)
    const row = button('menuitem', svg(SECTION_ICONS[s.kind] ?? 'sliders-horizontal', 'size-[18px] text-muted'))
    row.setAttribute('aria-haspopup', 'menu')
    row.append(span('flex-1 truncate', s.label), span('truncate text-muted tabular-nums', s.value))
    row.insertAdjacentHTML('beforeend', svg('chevron-right', 'size-4 text-muted'))
    row.addEventListener('click', (e) => {
      e.stopPropagation()
      const back = backRow(s.label, (byKeyboard) => show(root, byKeyboard ? row : null))
      detail.replaceChildren(listOf([back, ...s.nodes]))
      show(detail, e.detail === 0 ? back : null)
    })
    return row
  })))
  menu.replaceChildren(pages)
  show(root)
}

/** Las filas de una página, con el fondo que se desliza entre ellas. */
function listOf(rows: Element[]) {
  const list = document.createElement('div')
  list.className = 'relative isolate'
  list.append(...rows)
  hoverBackground(list, 'button:enabled', 'inset-x-0 rounded-lg bg-raised')
  return list
}

function backRow(label: string, onBack: (byKeyboard: boolean) => void) {
  const row = button('menuitem', svg('chevron-left', 'size-[18px] text-muted'))
  row.classList.add('mb-1')
  row.append(span('flex-1 truncate', label))
  row.addEventListener('click', (e) => { e.stopPropagation(); onBack(e.detail === 0) })
  return row
}

/** Igual que los interruptores del menú de la cuenta; no cierra el menú. */
function compressorRow(s: Section, player: EnginePlayer) {
  let isOn = s.nodes.some((n) => n.matches('[data-comp="1"].on'))
  const row = button('menuitemcheckbox', svg(SECTION_ICONS.comp, 'size-[18px] text-muted'))
  row.title = s.hint
  row.append(span('flex-1 truncate', s.label))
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
    isOn = !isOn
    player.setCompressor(isOn)
    track.classList.add('is-init')
    paint()
  })
  return row
}

/** El panel del motor: un título y, hasta el siguiente, lo suyo. */
function readSections(menu: HTMLElement): Section[] {
  const sections: Section[] = []
  for (const el of [...menu.children]) {
    // Abren pantallas del sitio original que esta interfaz no tiene.
    if (el.matches('.p-menu-report')) continue
    if (el.matches('.p-menu-title')) {
      // «Temporizador · 25 min»: el nombre y lo que queda.
      const [label = '', value = ''] = (el.textContent ?? '').split(' · ')
      sections.push({ kind: '', label, value, hint: el.getAttribute('title') ?? '', nodes: [] })
      continue
    }
    sections.at(-1)?.nodes.push(...(el.matches('.p-speeds') ? el.children : [el]))
  }
  for (const s of sections) {
    const options = s.nodes.filter((n): n is HTMLButtonElement => n instanceof HTMLButtonElement)
    const keyed = s.nodes.flatMap((n) => [n, ...n.querySelectorAll<HTMLElement>('button')]).find((n) => n instanceof HTMLElement && Object.keys(SECTION_ICONS).some((k) => k in n.dataset))
    s.kind = Object.keys(SECTION_ICONS).find((k) => keyed instanceof HTMLElement && k in keyed.dataset) ?? ''
    s.value ||= options.find((b) => b.matches('.on'))?.textContent?.trim() ?? ''
    if (s.kind !== 'comp') options.forEach(asOption)
  }
  return sections
}

/** Un botón del motor con el aspecto de las opciones del menú de idioma. */
function asOption(b: HTMLButtonElement) {
  const isOn = b.matches('.on')
  const label = b.textContent?.trim() ?? ''
  b.className = `${ROW} disabled:text-subtle`
  b.setAttribute('role', 'menuitemradio')
  b.setAttribute('aria-checked', String(isOn))
  b.replaceChildren(span(`flex-1 truncate tabular-nums ${isOn ? '' : 'font-normal'}`, label))
  if (isOn) b.insertAdjacentHTML('beforeend', svg('check', 'size-4 text-accent-hi'))
}
