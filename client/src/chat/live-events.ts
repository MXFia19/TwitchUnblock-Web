// what Twitch says about the channel on screen as it happens
import { activePrediction, cleanLogin } from '../../../public/assets/js/api.js'
import { Hermes } from '../../../public/assets/js/chat/hermes.js'
import { playerPrefs, toast } from '../engine'
import { ui } from '../i18n'
import type { EngineChat } from './engine-chat'

export type RaidTarget = { login: string; name: string }

type RaidEvent = { type: string; raid?: { id: string; target_login?: string; target_display_name?: string } }
type View = EngineChat & {
  pred: unknown
  setPrediction: (event: unknown) => void
  refreshPinned: () => void
  applyHype: (event: unknown) => void
  joinRaid: (id: string) => void
  showRaid: (raid: unknown, o: { auto: boolean; onFollow: () => void; onCancel: () => void }) => void
  hideRaid: () => void
}
type Hooks = {
  onViewers: (viewers: number) => void
  onEnd: () => void
  /** null: called off */
  onRaid: (target: RaidTarget | null) => void
  /** along with the raid, or by its button */
  onFollow: (login: string) => void
}

/** a raid can still arrive right after the stream ends */
const END_MS = 4000

/** returns its cleanup */
export function liveEvents(chat: EngineChat, login: string, channelId: string, on: Hooks) {
  const view = chat as View
  let isCurrent = true
  let endTimer = 0
  let isStaying = false

  // one that was already open: the events only bring changes
  void activePrediction(login).then((event) => { if (isCurrent && event && !view.pred) view.setPrediction(event) }, () => {})

  const onRaid = ({ type, raid }: RaidEvent) => {
    const target = cleanLogin(raid?.target_login ?? '')
    if (!raid || !target) return
    const name = raid.target_display_name || target
    const follow = () => { view.hideRaid(); on.onFollow(target) }
    const isAuto = Boolean(playerPrefs().prefs.autoRaid)
    if (type.startsWith('raid_cancel')) {
      view.hideRaid()
      return on.onRaid(null)
    }
    on.onRaid({ login: target, name })
    if (type.startsWith('raid_update')) {
      // the extension gets its bonus points
      view.joinRaid(raid.id)
      return view.showRaid(raid, { auto: isAuto && !isStaying, onFollow: follow, onCancel: () => { isStaying = true } })
    }
    if (!type.startsWith('raid_go')) return
    if (!isAuto || isStaying) return view.showRaid(raid, { auto: false, onFollow: follow, onCancel: () => {} })
    toast(ui('raidFollowing', { u: name }))
    follow()
  }

  const topics = ['raid', 'video-playback-by-id', 'predictions-channel-v1', 'pinned-chat-updates-v1', 'hype-train-events-v2']
  const socket = new Hermes({
    topics: topics.map((topic) => `${topic}.${channelId}`),
    onEvent: (topic: string, event) => {
      if (!isCurrent) return
      switch (topic.split('.')[0]) {
        case 'raid': return onRaid(event)
        case 'predictions-channel-v1': return view.setPrediction(event.data?.event)
        case 'pinned-chat-updates-v1': return view.refreshPinned()
        case 'hype-train-events-v2': return view.applyHype(event)
        case 'video-playback-by-id':
          if (event.type === 'viewcount' && Number.isFinite(event.viewers)) on.onViewers(event.viewers)
          if (event.type === 'stream-down') endTimer = window.setTimeout(on.onEnd, END_MS)
      }
    },
  })
  return () => {
    isCurrent = false
    clearTimeout(endTimer)
    socket.stop()
  }
}
