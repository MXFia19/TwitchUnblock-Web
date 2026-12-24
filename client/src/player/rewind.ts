// going back further than a live keeps opens the video Twitch is recording
import { navigate, PATHS } from '../router'
import type { LiveInfo } from '../engine'
import type { EnginePlayer } from './engine-player'

/** the live each recording was opened from */
let left = { id: '', login: '' }

export function rewindTo(player: EnginePlayer, { login, stream }: LiveInfo) {
  const startedAt = Date.parse(stream?.startedAt ?? '')
  const id = stream?.recordingId
  player.setLiveTimeline(id && startedAt ? {
    startedAt,
    onRewind: (behind) => {
      left = { id, login }
      navigate(PATHS.video(id, login, Math.max(1, (Date.now() - startedAt) / 1000 - behind)))
      return true
    },
  } : null)
}

export const wayBack = (id: string) => (left.id === id ? () => { navigate(PATHS.channel(left.login)) } : null)
