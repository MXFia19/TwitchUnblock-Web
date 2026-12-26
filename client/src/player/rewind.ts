// going back further than a live keeps opens the video Twitch is recording
import type { FrameControls, Hosts } from '../components/WatchFrame'
import type { LiveInfo } from '../engine'
import { playNext } from '../mini'
import { PATHS } from '../router'
import type { EnginePlayer } from './engine-player'

let left = { id: '', login: '' }
let view: { isFull: boolean; isChatOpen: boolean } | null = null

function move(href: string, isChatOpen: boolean) {
  view = { isFull: Boolean(document.fullscreenElement), isChatOpen }
  playNext(href)
}

/** full screen and a closed chat last through the change of page */
export function restoreView(hosts: Hosts, cb: FrameControls) {
  const kept = view
  view = null
  if (kept && !kept.isChatOpen) cb.setChat(false)
  if (kept?.isFull) void hosts.frame.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {})
}

export function rewindTo(player: EnginePlayer, { login, stream }: LiveInfo, isChatOpen: () => boolean) {
  const startedAt = Date.parse(stream?.startedAt ?? '')
  const id = stream?.recordingId
  player.setLiveTimeline(id && startedAt ? {
    startedAt,
    onRewind: (behind) => {
      left = { id, login }
      move(PATHS.video(id, login, Math.max(1, (Date.now() - startedAt) / 1000 - behind)), isChatOpen())
      return true
    },
  } : null)
}

/** the live this recording was opened from, or '' */
export const leftLive = (id: string) => (left.id === id ? PATHS.channel(left.login) : '')

export function wayBack(id: string, isChatOpen: () => boolean) {
  const live = leftLive(id)
  return live ? () => { move(live, isChatOpen()) } : null
}
