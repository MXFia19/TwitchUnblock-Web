// transitions.dev tooltip (17), one bubble for the whole page. it takes over
// native titles, the engine's included, so nothing has to opt in.
const GAP = 8
const EDGE = 8
/** crossing the gap between two buttons keeps the bubble open */
const GRACE_MS = 100

export function startTooltips() {
  const tip = document.createElement('div')
  tip.className = 't-tt'
  // top layer: above menus and fullscreen video
  tip.popover = 'manual'
  tip.setAttribute('role', 'tooltip')
  const text = document.createElement('span')
  text.className = 't-tt-text'
  tip.append(text)
  document.body.append(tip)

  let trigger: HTMLElement | null = null
  let group: HTMLElement | null = null
  let label = ''
  let isMuted = false
  let timer = 0

  const hide = () => { clearTimeout(timer); tip.dataset.show = 'false' }
  const show = () => {
    clearTimeout(timer)
    const isShown = tip.dataset.show === 'true'
    if (!isShown) { tip.hidePopover(); tip.showPopover() }
    fill(text, trigger!, label)
    const canTravel = isShown && group === trigger!.parentElement
    group = trigger!.parentElement
    if (!canTravel) tip.style.transition = 'none'
    place(tip, text, trigger!)
    if (!canTravel) { void tip.offsetWidth; tip.style.transition = '' }
    tip.dataset.show = 'true'
  }

  // the title comes off while hovered, or the browser would show its own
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
    // with a remote, the focus is the pointer
    if (e.target instanceof HTMLElement && e.target.matches('html.tv [title]:focus-visible')) enter(e.target)
  })
  document.addEventListener('focusout', leave)
  document.addEventListener('pointerdown', () => { isMuted = true; hide() }, true)
  document.addEventListener('scroll', (e) => {
    if (trigger && e.target instanceof Node && e.target.contains(trigger)) hide()
  }, true)
}

/** the collapsed sidebar adds who it is and how many watch, as on Twitch */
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

/** the label is already on screen, uncut: repeating it adds nothing */
function isReadable(trigger: HTMLElement, label: string) {
  const own = [trigger, ...trigger.querySelectorAll<HTMLElement>('*')].find((el) => !el.childElementCount && el.textContent === label)
  if (!own) return false
  const isCut = own.scrollWidth > own.clientWidth + 1 || own.scrollHeight > own.clientHeight + 1
  return !isCut && own.getBoundingClientRect().right <= trigger.getBoundingClientRect().right + 1
}

/** above the trigger, or below without room. data-tip-side moves it beside, off the other rows, or
 *  drops it with none */
function place(tip: HTMLElement, text: HTMLElement, trigger: HTMLElement) {
  const r = trigger.getBoundingClientRect()
  const css = getComputedStyle(tip)
  const width = Math.ceil(text.offsetWidth + parseFloat(css.paddingLeft) + parseFloat(css.paddingRight))
  const height = text.offsetHeight + parseFloat(css.paddingTop) + parseFloat(css.paddingBottom)
  const side = trigger.closest<HTMLElement>('[data-tip-side]')?.dataset.tipSide
  // in arabic the sidebar is on the right
  const isFlipped = side === 'right' && r.right + GAP + width > innerWidth - EDGE
  const isLeft = (side === 'left' || isFlipped) && r.left - GAP - width >= EDGE
  const isBeside = isLeft || side === 'right'
  const isBelow = r.top - GAP - height < EDGE
  const x = isLeft ? r.left - GAP - width : isBeside ? r.right + GAP : r.left + r.width / 2 - width / 2
  const y = isBeside ? r.top + r.height / 2 - height / 2 : isBelow ? r.bottom + GAP : r.top - GAP - height
  tip.style.width = `${width}px`
  tip.style.transformOrigin = isLeft ? '100% 50%' : isBeside ? '0 50%' : isBelow ? '50% 0' : '50% 100%'
  tip.style.setProperty('--tt-x', `${Math.max(EDGE, Math.min(x, innerWidth - width - EDGE))}px`)
  tip.style.setProperty('--tt-y', `${Math.max(EDGE, Math.min(y, innerHeight - height - EDGE))}px`)
}
