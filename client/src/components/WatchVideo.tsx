import { useCallback, useEffect, useState } from 'react'
import { mountChat, type EngineChat } from '../chat/engine-chat'
import {
  formatClock, formatDuration, getVideoInfo, getVideoLinks, getVideoMarkers, getVideoStoryboard, hasOtherWorker, isUnlisted, linksAvoiding,
  rememberVideo, resumePoint, saveProgress, type Channel, type LiveLinks, type VideoInfo,
} from '../engine'
import { t, ui } from '../i18n'
import { dateLabel } from '../lib/format'
import type { Async } from '../lib/useAsync'
import { mountPlayer, type EnginePlayer } from '../player/engine-player'
import { navigate, openClassic, PATHS } from '../router'
import { ChannelAbout } from './ChannelAbout'
import { WatchFrame, type FrameControls, type Hosts } from './WatchFrame'
import { ACTION, FollowButton, WatchHeader, WatchLoading, WatchMessage } from './WatchParts'

type Status = 'loading' | 'playing' | 'missing' | 'error'

type Props = { id: string; login: string; at: number | null; followed: Async<Channel[]> }

/** a recorded video with its chat */
export function WatchVideo({ id, login, at, followed }: Props) {
  const [status, setStatus] = useState<Status>('loading')
  const [info, setInfo] = useState<VideoInfo | null>(null)
  const [attempt, setAttempt] = useState(0)
  // a new attempt mounts it all again
  const mount = useCallback(
    (hosts: Hosts, controls: FrameControls) => mountVideo(hosts, { id, login, at }, { ...controls, setStatus, setInfo }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, login, at, attempt],
  )
  const retry = () => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }
  const channel = info?.channel
  const title = info?.title || channel?.name
  useEffect(() => {
    if (!title) return
    document.title = `${title} - TwitchUnblock`
    return () => { document.title = 'TwitchUnblock' }
  }, [title])
  return (
    <WatchFrame
      mount={mount}
      overlay={<Overlay status={status} id={id} login={channel?.login ?? login} onRetry={retry} />}
      isLoading={status === 'loading'}
      header={info && <VideoHeader info={info} followed={followed} />}
      about={(channel || status === 'loading') && <ChannelAbout login={channel?.login ?? null} name={channel?.name ?? ''} />}
    />
  )
}

type Source = { id: string; login: string; at: number | null }
type Callbacks = FrameControls & { setStatus: (s: Status) => void; setInfo: (i: VideoInfo | null) => void }

const SAVE_EVERY_S = 5
const SWITCH_EVERY_MS = 60_000

function mountVideo(hosts: Hosts, source: Source, cb: Callbacks): () => void {
  let isCurrent = true
  let lastSave = 0
  let lastSwitch = 0
  const current: LiveLinks = { links: {} }

  /** links through another worker, or the same ones again so the player retries */
  const switchWorker = (base: string) => {
    if (Date.now() - lastSwitch < SWITCH_EVERY_MS || !hasOtherWorker(base)) return false
    lastSwitch = Date.now()
    void getVideoLinks(source.id, source.login, base)
      .then((next) => { if (hasLinks(next)) Object.assign(current, next) }, () => {})
      .then(() => { if (isCurrent) player.swapLinks(current.links, current.variants) })
    return true
  }

  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => cb.setStatus('error'),
    onWorkerDown: (base) => {
      if (navigator.onLine === false) return false
      const next = linksAvoiding(base, current.links)
      if (!next) return switchWorker(base)
      current.links = next
      player.swapLinks(next, current.variants)
      return true
    },
    onTime: (seconds, duration) => {
      chat.tick(seconds)
      if (seconds <= 0 || Math.abs(seconds - lastSave) <= SAVE_EVERY_S) return
      lastSave = seconds
      saveProgress(source.id, seconds, duration)
    },
    isChatOpen: cb.isChatOpen,
    onToggleChat: () => cb.setChat((v) => !v),
    onTheatre: cb.toggleTheatre,
  })
  const { chat, release: releaseChat } = mountChat(hosts.chat, {
    getDelay: () => 0,
    isPlaying: () => isCurrent && !player.video.paused,
    onHide: () => cb.setChat(false),
    onOpenChannel: (l) => { navigate(PATHS.channel(l)) },
  })
  // Twitch keeps no chat for these
  if (isUnlisted(source.id)) cb.setChat(false)

  void startVideo(source, { player, chat, current, cb, isCurrent: () => isCurrent })
  return () => {
    isCurrent = false
    releasePlayer()
    releaseChat()
  }
}

const hasLinks = (l: LiveLinks | null) => Boolean(l?.links && Object.keys(l.links).length)

type Stage = { player: EnginePlayer; chat: EngineChat; current: LiveLinks; cb: Callbacks; isCurrent: () => boolean }

async function startVideo({ id, login, at }: Source, { player, chat, current, cb, isCurrent }: Stage) {
  const [links, info] = await Promise.all([
    getVideoLinks(id, login).catch((e: { status?: number }): Status => (e.status ? 'missing' : 'error')),
    getVideoInfo(id, login).catch(() => null),
  ])
  if (!isCurrent()) return
  cb.setInfo(info)
  if (typeof links === 'string') return cb.setStatus(links)
  if (!hasLinks(links)) return cb.setStatus('missing')
  Object.assign(current, links)

  const length = info?.length ?? 0
  const startAt = at === null ? resumePoint(id, length) : length ? Math.min(at, length - 1) : at
  if (info) player.setHeading({ name: info.channel.name, title: info.title, game: info.game, avatar: info.channel.avatar })
  player.load({ links: links.links, variants: links.variants, kind: 'vod', startAt })
  cb.setStatus('playing')
  if (startAt && at === null) player.flash(t('resume_at', { t: formatClock(startAt) }))
  if (isUnlisted(id)) return

  chat.openVod({ videoId: id, channelId: info?.channel.id ?? '', channelLogin: info?.channel.login ?? '', startAt })
  if (info) rememberVideo(info)
  getVideoMarkers(id).then((m) => {
    if (!isCurrent()) return
    player.setChapters(m.chapters)
    player.setMuted(m.muted)
    player.setBroadcastStart(m.broadcastStart)
  }, () => {})
  getVideoStoryboard(id).then((sb) => { if (isCurrent()) player.setStoryboard(sb) }, () => {})
}

function Overlay({ status, id, login, onRetry }: { status: Status; id: string; login: string; onRetry: () => void }) {
  if (status === 'playing') return null
  if (status === 'loading') return <WatchLoading label={t('loading_vod')} />
  if (status === 'error') return <WatchMessage title={ui('loadFailed')} onRetry={onRetry} />
  const link = login ? { href: PATHS.videos(login), label: t('see_vods') } : { href: PATHS.home, label: ui('backHome') }
  return <WatchMessage title={t(isUnlisted(id) ? 'recover_failed' : 'err_vod')} link={link} />
}

function VideoHeader({ info, followed }: { info: VideoInfo; followed: Async<Channel[]> }) {
  const { login } = info.channel
  return (
    <WatchHeader
      channel={info.channel}
      title={info.title}
      meta={(
        <>
          {info.game && <span className="text-accent-hi">{info.game}</span>}
          <span className="text-muted">{dateLabel(info.date)}</span>
          {info.length > 0 && <span className="tabular-nums text-muted">{formatDuration(info.length)}</span>}
        </>
      )}
      actions={(
        <>
          {!isUnlisted(info.id) && (
            <button type="button" title={ui('downloadMoreHint')} onClick={() => openClassic(PATHS.video(info.id, login))} className={ACTION}>{ui('downloadMore')}</button>
          )}
          <FollowButton key={login} login={login} followed={followed} />
        </>
      )}
    />
  )
}
