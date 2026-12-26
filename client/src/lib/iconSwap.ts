export const ENTER: Keyframe[] = [{ opacity: 0, transform: 'scale(0.25)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }]
export const TIMING: KeyframeAnimationOptions = { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

/** icon swap (09) for buttons whose svg the engine replaces */
export function iconSwap(button: HTMLElement) {
  let shown = button.querySelector('svg')
  let drawn = shown?.outerHTML
  let leaving: SVGSVGElement | null = null
  let exit: Animation | undefined
  new MutationObserver(() => {
    const next = button.querySelector<SVGSVGElement>('svg:not(.icon-leaving)')
    if (!next || next === shown) return
    const old = shown
    // the same icon again: keep the one that may be moving
    if (old && drawn === next.outerHTML) {
      next.replaceWith(old)
      if (leaving) button.append(leaving)
      return
    }
    shown = next
    drawn = next.outerHTML
    leaving?.remove()
    leaving = null
    if (!old || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    old.classList.add('icon-leaving')
    button.append(old)
    leaving = old
    const wipe = slash(old, next, exit)
    exit = wipe ?? old.animate([...ENTER].reverse(), TIMING)
    if (!wipe) next.animate(ENTER, TIMING)
    exit.onfinish = () => {
      old.remove()
      if (leaving === old) leaving = null
    }
  }).observe(button, { childList: true })
}

const SLASH = 'M2 2L22 22'

// both speakers share their lines, so a diagonal wipe draws the slash or takes it back
function slash(old: SVGSVGElement, next: SVGSVGElement, running?: Animation) {
  const isMuting = next.innerHTML.includes(SLASH)
  if (isMuting === old.innerHTML.includes(SLASH)) return null
  // a click halfway turns back from where it is
  const done = running?.effect?.getComputedTiming().progress ?? 1
  const from = 200 * (isMuting ? 1 - done : done)
  const to = isMuting ? 200 : 0
  const crossed = (k: number) => ({ clipPath: `polygon(0% 0%, ${k}% 0%, 0% ${k}%)` })
  const clear = (k: number) => ({ clipPath: `polygon(${k}% 0%, 300% 0%, 0% 300%, 0% ${k}%)` })
  const [muted, loud] = isMuting ? [next, old] : [old, next]
  muted.animate([crossed(from), crossed(to)], TIMING)
  return loud.animate([clear(from), clear(to)], TIMING)
}
