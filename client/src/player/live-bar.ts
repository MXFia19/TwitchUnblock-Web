import { playerPrefs, subscribePrefs } from '../engine'
import type { EnginePlayer } from './engine-player'

type Engine = EnginePlayer & {
  dragging: boolean
  liveTimeline: unknown
  liveDelay: () => number
  liveElapsed: () => number
  positionFrom: (e: PointerEvent) => number | null
  rewindLiveTo: (behind: number) => void
  drawPosition: (ratio: number) => void
  onTime: () => void
}

export const isLiveBarOn = () => playerPrefs().prefs.liveProgress === true

export function setLiveBar(isOn: boolean) {
  const { prefs, savePrefs } = playerPrefs()
  prefs.liveProgress = isOn
  savePrefs()
}

/** the engine already draws it when Twitch records the live: this shows it */
export function liveBar(root: HTMLElement, player: EnginePlayer) {
  // the TV menu has no toggle to turn it off
  const paint = () => root.classList.toggle('has-live-bar', isLiveBarOn() && !document.documentElement.matches('.tv'))
  paint()
  subscribePrefs(paint)
  stickToLive(root, player as Engine)
}

// one pixel can be a minute of broadcast, so the end of the bar holds on to the live
function stickToLive(root: HTMLElement, engine: Engine) {
  const bar = root.querySelector<HTMLElement>('.p-progress')
  const badge = root.querySelector<HTMLElement>('.p-live.live-only')
  if (!bar || !badge) return
  const isAtEdge = () => !badge.classList.contains('behind')

  const positionFrom = engine.positionFrom.bind(engine)
  engine.positionFrom = (e) => {
    const at = positionFrom(e)
    if (at === null || engine.kind !== 'live') return at
    const reach = e.pointerType === 'touch' ? 16 : 8
    return bar.getBoundingClientRect().right - e.clientX < reach ? engine.liveElapsed() : at
  }

  // already live: jumping would only shake the picture
  const rewindLiveTo = engine.rewindLiveTo.bind(engine)
  engine.rewindLiveTo = (behind) => {
    if (isAtEdge() && !engine.video.paused && behind <= engine.liveDelay() + 3) return
    rewindLiveTo(behind)
  }

  // the engine takes off the live's delay, which leaves the end empty
  const onTime = engine.onTime.bind(engine)
  engine.onTime = () => {
    onTime()
    if (engine.liveTimeline && !engine.dragging && isAtEdge()) engine.drawPosition(1)
  }
}
