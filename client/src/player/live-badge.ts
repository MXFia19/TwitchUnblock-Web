import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from '../lib/cssMs'
import type { EnginePlayer } from './engine-player'
import { canCatchUp } from './live-delay'

// as long as the release of .p-live in player-skin.css
const RELEASE_MS = 160

// goes back once the press is over: jumping can hold the page and freeze the button halfway
export function liveBadge(root: HTMLElement, player: EnginePlayer) {
  const badge = root.querySelector<HTMLElement>('.p-live.live-only')
  if (!badge) return
  const engine = player as EnginePlayer & Record<'goLive' | 'onTime', () => void>
  const isBehind = () => badge.classList.contains('behind') || player.video.paused || canCatchUp(player)

  let timer = 0
  badge.addEventListener('click', (e) => {
    e.stopImmediatePropagation()
    if (!isBehind()) return
    clearTimeout(timer)
    const { src } = player.video
    // another stream may have started meanwhile
    timer = window.setTimeout(() => { if (player.video.src === src) engine.goLive() }, isStill() ? 0 : RELEASE_MS)
  }, { capture: true })

  // card resize (01)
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
