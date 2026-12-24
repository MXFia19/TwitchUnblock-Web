export const ENTER: Keyframe[] = [{ opacity: 0, transform: 'scale(0.25)', filter: 'blur(4px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }]
export const TIMING: KeyframeAnimationOptions = { duration: 250, easing: 'cubic-bezier(0.2, 0, 0, 1)' }

/** icon swap (09) for buttons whose svg the engine replaces: the old one fades under the new one */
export function iconSwap(button: HTMLElement) {
  let shown = button.querySelector('svg')
  let drawn = shown?.outerHTML
  let leaving: SVGSVGElement | null = null
  new MutationObserver(() => {
    const next = button.querySelector<SVGSVGElement>('svg:not(.icon-leaving)')
    if (!next || next === shown) return
    const old = shown
    // the same icon again: what was moving goes on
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
    const exit = redraw(old, next) ?? old.animate([...ENTER].reverse(), TIMING)
    if (!next.querySelector('[pathLength]')) next.animate(ENTER, TIMING)
    exit.onfinish = () => {
      old.remove()
      if (leaving === old) leaving = null
    }
  }).observe(button, { childList: true })
}

const strokes = (svg: SVGSVGElement) => [...svg.querySelectorAll('path')].flatMap((p) => p.getAttribute('d')?.match(/M[^M]+/g) ?? [])

/** two icons with the same body, like the speaker: it stays, and only its waves or its cross are drawn */
function redraw(old: SVGSVGElement, next: SVGSVGElement) {
  const [body] = strokes(next)
  if (!body || body !== strokes(old)[0]) return null
  const split = (svg: SVGSVGElement) => {
    const parts = strokes(svg).map((d) => {
      const path = svg.querySelector('path')!.cloneNode() as SVGPathElement
      path.setAttribute('d', d)
      return path
    })
    svg.replaceChildren(...parts)
    return parts
  }
  // a click halfway leaves it already split
  const [oldBody, ...oldLines] = old.querySelector('[pathLength]') ? [...old.querySelectorAll('path')] : split(old)
  oldBody.style.visibility = 'hidden'
  const exits = oldLines.map((line) => {
    const { strokeDashoffset, opacity } = getComputedStyle(line)
    asLine(line)
    return line.animate([{ strokeDashoffset, opacity }, { strokeDashoffset: 1, opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' })
  })
  split(next).slice(1).forEach((line, i) => {
    asLine(line)
    line.animate([{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.2 }, { strokeDashoffset: 0, opacity: 1 }], { duration: 300, delay: 60 + i * 60, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' })
  })
  return exits.at(-1) ?? null
}

function asLine(path: SVGPathElement) {
  path.setAttribute('pathLength', '1')
  path.style.strokeDasharray = '1 2'
}
