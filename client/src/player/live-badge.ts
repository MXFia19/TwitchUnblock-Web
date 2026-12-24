import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from '../lib/cssMs'
import type { EnginePlayer } from './engine-player'

/** as long as letting go of the button takes */
const RELEASE_MS = 160

/** the live badge. at the live edge it only says so. behind, it goes back once the press is over:
 *  jumping can hold the page for a moment, and the button would freeze halfway */
export function liveBadge(root: HTMLElement, player: EnginePlayer) {
  const badge = root.querySelector<HTMLElement>('.p-live.live-only')
  if (!badge) return
  const engine = player as EnginePlayer & Record<'goLive' | 'onTime', () => void>
  const isBehind = () => badge.classList.contains('behind') || player.video.paused

  let timer = 0
  badge.addEventListener('click', (e) => {
    e.stopImmediatePropagation()
    if (!isBehind()) return
    clearTimeout(timer)
    const { src } = player.video
    // another stream may have started meanwhile
    timer = window.setTimeout(() => { if (player.video.src === src) engine.goLive() }, isStill() ? 0 : RELEASE_MS)
  }, { capture: true })

  // card resize (01): the time comes and goes with the width
  const onTime = engine.onTime.bind(player)
  engine.onTime = () => {
    const wasBehind = badge.classList.contains('behind')
    const before = badge.getAnimations().length ? badge.getBoundingClientRect().width : badge.offsetWidth
    onTime()
    if (badge.classList.contains('behind') === wasBehind || !before || isStill()) return
    const after = badge.offsetWidth
    badge.animate([{ width: `${before}px` }, { width: `${after}px` }], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') })
  }
}
