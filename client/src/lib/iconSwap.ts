export const ENTER: Keyframe[] = [{ opacity: 0, transform: 'scale(0.25)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }]
export const TIMING: KeyframeAnimationOptions = { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

/** icon swap (09) for buttons whose svg the engine replaces: the old one fades under the new one */
export function iconSwap(button: HTMLElement) {
  let shown = button.querySelector('svg')
  new MutationObserver(() => {
    const next = button.querySelector<SVGSVGElement>('svg:not(.icon-leaving)')
    if (!next || next === shown) return
    const old = shown
    shown = next
    if (!old || old.outerHTML === next.outerHTML || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    button.querySelector('.icon-leaving')?.remove()
    old.classList.add('icon-leaving')
    button.append(old)
    old.animate([...ENTER].reverse(), TIMING).onfinish = () => old.remove()
    next.animate(ENTER, TIMING)
  }).observe(button, { childList: true })
}
