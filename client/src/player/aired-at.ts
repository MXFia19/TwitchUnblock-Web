import { lang, ui } from '../i18n'
import type { EnginePlayer } from './engine-player'

type Engine = EnginePlayer & { broadcastStart: number | null; onTime: () => void }

const FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }

/** the timer of a video ends with the time it aired: its tooltip says so, with the day */
export function airedAt(root: HTMLElement, player: EnginePlayer) {
  const engine = player as Engine
  const el = root.querySelector<HTMLElement>('.p-time')
  if (!el) return
  let shown = ''
  const onTime = engine.onTime.bind(engine)
  engine.onTime = () => {
    onTime()
    const start = engine.kind === 'vod' ? engine.broadcastStart : null
    const minute = start ? Math.floor((start + engine.video.currentTime * 1000) / 60_000) : 0
    const key = minute ? `${minute} ${lang()}` : ''
    if (key === shown) return
    shown = key
    if (minute) el.title = ui('airedAt', { when: new Date(minute * 60_000).toLocaleString(lang(), FORMAT) })
    else el.removeAttribute('title')
  }
}
