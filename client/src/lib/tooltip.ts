import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

// transitions.dev tooltip (17): one bubble for every title, the engine's included
const GAP = 8
const EDGE = 8
// keeps the bubble open while crossing between two buttons
const GRACE_MS = 100
// a finger never leaves
const TOUCH_MS = 2500
// further than this it opens again instead of flying over the page
const TRAVEL_PX = 320

export function startTooltips() {
  const tip = document.createElement('div')
  tip.className = 't-tt'
  // top layer: above menus and fullscreen video
  tip.popover = 'manual'
  tip.setAttribute('role', 'tooltip')
  const text = document.createElement('span')
  text.className = 't-tt-text'
  text.dir = 'auto'
  tip.append(text)
  document.body.append(tip)

  let trigger: HTMLElement | null = null
  let shownFor: HTMLElement | null = null
  let label = ''
  let isMuted = false
  let timer = 0

  const hide = () => { clearTimeout(timer); tip.dataset.show = 'false' }
  const show = () => {
    clearTimeout(timer)
    const isShown = tip.dataset.show === 'true'
    if (!isShown) { tip.hidePopover(); tip.showPopover() }
    const from = tip.getBoundingClientRect()
    const to = trigger!.getBoundingClientRect()
    const canTravel = isShown && Math.hypot(from.x + from.width / 2 - to.x - to.width / 2, from.y + from.height / 2 - to.y - to.height / 2) < TRAVEL_PX
    const isNew = trigger !== shownFor
    shownFor = trigger
    const old = canTravel && isNew && !isStill() ? text.cloneNode(true) as HTMLElement : null
    fill(text, trigger!, label)
    if (old) swapText(tip, text, old)
    if (!canTravel) tip.style.transition = 'none'
    place(tip, text, trigger!)
    if (!canTravel) { void tip.offsetWidth; tip.style.transition = '' }
    tip.dataset.show = 'true'
  }

  // without the title off, the browser shows its own
  const take = () => {
    label = trigger!.title
    trigger!.removeAttribute('title')
    watcher.takeRecords()
    if (isMuted) return
    const isOff = trigger!.closest<HTMLElement>('[data-tip-side]')?.dataset.tipSide === 'none'
    if (label && !isOff && !isReadable(trigger!, label)) show()
    else hide()
  }
  // the engine rewrites some titles in place, like the live delay
  const watcher = new MutationObserver(() => { if (trigger?.hasAttribute('title')) take() })

  const release = () => {
    watcher.disconnect()
    if (trigger && !trigger.hasAttribute('title')) trigger.title = label
    trigger = null
  }
  const enter = (el: HTMLElement) => {
    release()
    trigger = el
    isMuted = false
    watcher.observe(el, { attributes: true, attributeFilter: ['title'] })
    take()
  }
  const leave = () => {
    if (!trigger) return
    release()
    clearTimeout(timer)
    timer = window.setTimeout(hide, GRACE_MS)
  }

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || !(e.target instanceof Element)) return
    const next = e.target.closest<HTMLElement>('[title]')
    if (trigger?.contains(e.target) && !(next && trigger.contains(next))) return
    if (next) enter(next)
    else leave()
  })
  document.documentElement.addEventListener('pointerleave', leave)
  document.addEventListener('focusin', (e) => {
    if (e.target instanceof HTMLElement && e.target.matches('html.tv [title]:focus-visible')) enter(e.target)
  })
  document.addEventListener('focusout', leave)
  document.addEventListener('pointerdown', () => { isMuted = true; hide() }, true)
  // what cannot be used says why when pressed
  document.addEventListener('click', (e) => {
    const el = e.target instanceof Element ? e.target.closest<HTMLElement>('[aria-disabled="true"]') : null
    if (!el || !(el === trigger || el.title)) return
    enter(el)
    if ((e as PointerEvent).pointerType === 'touch') timer = window.setTimeout(leave, TOUCH_MS)
  }, true)
  document.addEventListener('scroll', (e) => {
    if (trigger && e.target instanceof Node && e.target.contains(trigger)) hide()
  }, true)
}

// text swap soft (34)
function swapText(tip: HTMLElement, text: HTMLElement, old: HTMLElement) {
  const timing = { duration: cssMs('--tt-move-dur'), easing: cssEase('--tt-move-ease') }
  const away = { opacity: 0, filter: 'blur(2px)' }
  for (const last of tip.querySelectorAll('.is-old')) last.remove()
  old.classList.add('is-old')
  tip.append(old)
  old.animate([{}, away], { ...timing, fill: 'forwards' }).finished.then(() => old.remove(), () => old.remove())
  text.animate([away, {}], timing)
}

function fill(text: HTMLElement, trigger: HTMLElement, label: string) {
  text.textContent = label
  const { tipHead, tipFoot } = trigger.dataset
  if (!tipHead || !tipFoot || !trigger.closest('[data-collapsed="true"]')) return
  text.prepend(line('t-tt-head', tipHead))
  text.append(line('t-tt-foot', tipFoot))
}

function line(className: string, content: string) {
  const el = document.createElement('span')
  el.className = className
  el.textContent = content
  return el
}

// the label is already on screen, uncut
function isReadable(trigger: HTMLElement, label: string) {
  const own = [trigger, ...trigger.querySelectorAll<HTMLElement>('*')].find((el) => !el.childElementCount && el.textContent === label)
  if (!own) return false
  const isCut = own.scrollWidth > own.clientWidth + 1 || own.scrollHeight > own.clientHeight + 1
  return !isCut && own.getBoundingClientRect().right <= trigger.getBoundingClientRect().right + 1
}

// data-tip-side puts it beside the trigger, "none" turns it off
function place(tip: HTMLElement, text: HTMLElement, trigger: HTMLElement) {
  const r = trigger.getBoundingClientRect()
  const css = getComputedStyle(tip)
  const width = Math.ceil(text.offsetWidth + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight))
  const height = text.offsetHeight + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom)
  const host = trigger.closest<HTMLElement>('[data-tip-side]')
  const side = host?.dataset.tipSide
  // beside the whole panel, not over its edge
  const panel = ((side && host?.closest('[popover]')) || host || trigger).getBoundingClientRect()
  // in Arabic the sidebar is on the right
  const isFlipped = side === 'right' && panel.right + GAP + width > innerWidth - EDGE
  const isLeft = (side === 'left' || isFlipped) && panel.left - GAP - width >= EDGE
  const isBeside = isLeft || side === 'right'
  const isBelow = r.top - GAP - height < EDGE
  const x = isLeft ? panel.left - GAP - width : isBeside ? panel.right + GAP : r.left + r.width / 2 - width / 2
  const y = isBeside ? r.top + r.height / 2 - height / 2 : isBelow ? r.bottom + GAP : r.top - GAP - height
  tip.style.width = `${width}px`
  tip.style.height = `${height}px`
  tip.style.transformOrigin = isLeft ? '100% 50%' : isBeside ? '0 50%' : isBelow ? '50% 0' : '50% 100%'
  tip.style.setProperty('--tt-x', `${Math.max(EDGE, Math.min(x, innerWidth - width - EDGE))}px`)
  tip.style.setProperty('--tt-y', `${Math.max(EDGE, Math.min(y, innerHeight - height - EDGE))}px`)
}
