import { t, ui } from '../i18n'
import { rollWrites } from '../lib/roll-digits'
import type { EnginePlayer } from './engine-player'

type Engine = EnginePlayer & {
  hls: { playingDate?: Date | null } | null
  goLive: () => void
  onTime: () => void
  /** NaN while unknown */
  liveLag: () => number
  /** seconds the streamer adds */
  channelDelay: () => number
}

// under this, a jump gains nothing and can freeze the picture
const WORTH_S = 2
export const canCatchUp = (player: EnginePlayer) => (player as Engine).liveLag() > WORTH_S

// the engine stops counting at 90, and a channel can add minutes
function secondsBehind(engine: Engine) {
  const seconds = engine.liveDelay()
  const at = engine.hls?.playingDate?.getTime()
  return seconds < 90 || !at ? seconds : (Date.now() - at) / 1000
}

/** seconds behind the broadcast, beside the live badge. a click catches up */
export function liveDelay(root: HTMLElement, player: EnginePlayer) {
  const engine = player as Engine
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'p-delay live-only'
  // the badge does the same with the keyboard
  el.tabIndex = -1
  root.querySelector('.p-latency')?.after(el)
  rollWrites(el)

  el.addEventListener('click', () => { if (canCatchUp(engine)) engine.goLive() })

  let shown = 0
  const show = (seconds: number) => {
    // the measure moves a little: half a second would flicker between two numbers
    if (seconds && Math.abs(seconds - shown) < 0.8) return
    shown = Math.round(seconds)
    el.textContent = shown ? `${shown} s` : ''
  }
  player.video.addEventListener('emptied', () => show(0))

  const onTime = engine.onTime.bind(engine)
  engine.onTime = () => {
    onTime()
    if (engine.kind !== 'live') return
    show(secondsBehind(engine))
    const canGain = canCatchUp(engine)
    el.setAttribute('aria-disabled', String(!canGain))
    const added = engine.channelDelay()
    const title = [canGain ? t('go_live') : ui('liveDelay'), added ? t('channel_delay_note', { s: added }) : ''].filter(Boolean).join(' · ')
    if (el.dataset.title === title) return
    el.dataset.title = title
    el.title = title
  }
}
