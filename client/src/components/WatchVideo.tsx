import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { mountChat, type EngineChat } from '../chat/engine-chat'
import { openDownload, type DownloadSource } from '../download'
import {
  followMainRelay, formatClock, formatDuration, getCollection, getVideoInfo, getVideoLinks, getVideoMarkers, getVideoStoryboard, hasOtherWorker, isUnlisted, linksAvoiding,
  rememberVideo, resumePoint, saveProgress, type Channel, type LiveLinks, type VideoInfo, type VideoMarkers,
} from '../engine'
import { t, ui } from '../i18n'
import { logError, logPlaybackStop } from '../journal'
import { dateLabel } from '../lib/format'
import { useAsync, type Async } from '../lib/useAsync'
import { mountPlayer, type EnginePlayer } from '../player/engine-player'
import { leftLive, restoreView, wayBack } from '../player/rewind'
import { flushOnPause, flushProgress, progressReady } from '../progress-sync'
import { playNext, useMini } from '../mini'
import { navigate, PATHS } from '../router'
import { isTv } from '../tv/remote'
import { countPlay } from '../usage'
import { countWatching } from '../watch-time'
import { ChannelAbout } from './ChannelAbout'
import { CollectionQueue } from './CollectionQueue'
import { WatchFrame, type FrameControls, type Hosts } from './WatchFrame'
import { FollowButton } from './FollowButton'
import { ShareButton } from './ShareButton'
import { ACTION, WatchHeader, WatchMessage } from './WatchParts'

type Status = 'loading' | 'playing' | 'missing' | 'error'

type Props = { id: string; login: string; at: number | null; collection: string; followed: Async<Channel[]> }

export function WatchVideo({ id, login, at, collection, followed }: Props) {
  const [status, setStatus] = useState<Status>('loading')
  const [info, setInfo] = useState<VideoInfo | null>(null)
  const [attempt, setAttempt] = useState(0)
  const playback = useRef<Playback>({ links: {}, seconds: 0, chapters: Promise.resolve([]) })
  const queue = useAsync(useMemo(() => (collection ? () => getCollection(collection) : null), [collection]))
  const next = useRef('')
  useEffect(() => {
    const videos = (queue.status === 'ready' && queue.data?.videos) || []
    const index = videos.findIndex((v) => v.id === id)
    const following = index < 0 ? undefined : videos[index + 1]
    next.current = following ? PATHS.inCollection(following.id, collection) : ''
  }, [queue, id, collection])
  // a new attempt mounts it all again
  const mount = useCallback(
    (hosts: Hosts, controls: FrameControls) => mountVideo(hosts, { id, login, at }, { ...controls, setStatus, setInfo, playback: playback.current, onEnded: () => { if (next.current) playNext(next.current) } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, login, at, attempt],
  )
  const retry = () => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }
  // the previous page's download button lands here
  useEffect(() => {
    const url = new URL(location.href)
    if (!info || status !== 'playing' || !url.searchParams.has('download')) return
    url.searchParams.delete('download')
    history.replaceState(history.state, '', url)
    openDownload(downloadSource(info, playback.current))
  }, [info, status])
  const channel = info?.channel
  const title = info?.title || channel?.name
  const isMini = useMini() !== null
  useEffect(() => {
    if (!title || isMini) return
    document.title = `${title} - TwitchUnblock`
    return () => { document.title = 'TwitchUnblock' }
  }, [title, isMini])
  return (
    <WatchFrame
      mount={mount}
      overlay={<Overlay status={status} id={id} login={channel?.login ?? login} onRetry={retry} />}
      isLoading={status === 'loading'}
      header={info && <VideoHeader info={info} followed={followed} playback={playback} canDownload={status === 'playing'} />}
      about={(
        <>
          {collection && <CollectionQueue collection={queue} videoId={id} />}
          {(channel || status === 'loading') && <ChannelAbout login={channel?.login ?? null} name={channel?.name ?? ''} />}
        </>
      )}
      mini={channel && { ...channel, title: info.title }}
    />
  )
}

type Source = { id: string; login: string; at: number | null }
type Playback = LiveLinks & { seconds: number; chapters: Promise<VideoMarkers['chapters']> }
type Callbacks = FrameControls & { setStatus: (s: Status) => void; setInfo: (i: VideoInfo | null) => void; playback: Playback; onEnded: () => void }

const SAVE_EVERY_S = 5
const SWITCH_EVERY_MS = 60_000

function mountVideo(hosts: Hosts, source: Source, cb: Callbacks): () => void {
  restoreView(hosts, cb)
  let isCurrent = true
  let lastSave = 0
  let lastSwitch = 0
  const current = cb.playback
  // in a collection, the previous video was here
  Object.assign(current, { links: {}, variants: undefined, seconds: 0, chapters: Promise.resolve([]) })
  cb.setStatus('loading')

  // links through another worker, or the same ones again so the player retries
  const switchWorker = (base: string) => {
    if (Date.now() - lastSwitch < SWITCH_EVERY_MS || !hasOtherWorker(base)) return false
    lastSwitch = Date.now()
    void getVideoLinks(source.id, source.login, base)
      .then((next) => { if (hasLinks(next)) Object.assign(current, next) }, () => {})
      .then(() => { if (isCurrent) player.swapLinks(current.links, current.variants) })
    return true
  }

  let hasFailed = false
  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => {
      hasFailed = true
      countPlay('vod_play_fail')
      logPlaybackStop()
      cb.setStatus('error')
    },
    onWorkerDown: (base) => {
      if (navigator.onLine === false) return false
      const next = linksAvoiding(base, current)
      if (!next) return switchWorker(base)
      current.links = next
      player.swapLinks(next, current.variants)
      return true
    },
    onTime: (seconds, duration) => {
      chat.tick(seconds)
      // still 0 before it jumps to the start
      if (seconds > 0) current.seconds = seconds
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
  const stopRelay = followMainRelay('vod', current, (links) => {
    if (hasFailed) return
    current.links = links
    player.swapLinks(links, current.variants)
  })
  player.video.addEventListener('ended', cb.onEnded)
  player.video.addEventListener('pause', flushOnPause)
  // Twitch keeps no chat for these
  if (isUnlisted(source.id)) cb.setChat(false)

  // the address may come without the channel
  let owner = source.login
  const stopCounting = countWatching(() => [[player.video, owner]])
  void startVideo(source, { player, chat, current, cb: { ...cb, setInfo: (info) => { owner = info?.channel.login ?? owner; cb.setInfo(info) } }, isCurrent: () => isCurrent })
  return () => {
    isCurrent = false
    stopCounting()
    stopRelay()
    player.video.removeEventListener('ended', cb.onEnded)
    player.video.removeEventListener('pause', flushOnPause)
    void flushProgress()
    releasePlayer()
    releaseChat()
  }
}

const hasLinks = (l: LiveLinks | null) => Boolean(l?.links && Object.keys(l.links).length)

type Stage = { player: EnginePlayer; chat: EngineChat; current: Playback; cb: Callbacks; isCurrent: () => boolean }

async function startVideo({ id, login, at }: Source, { player, chat, current, cb, isCurrent }: Stage) {
  const [links, info] = await Promise.all([
    getVideoLinks(id, login).catch((e: { status?: number }): Status => (e.status ? 'missing' : 'error')),
    // the title does not wait for the video
    getVideoInfo(id, login).catch(() => null).then((found) => { if (isCurrent()) cb.setInfo(found); return found }),
    at === null && progressReady(),
  ])
  if (!isCurrent()) return
  if (!isUnlisted(id)) countPlay(typeof links !== 'string' && hasLinks(links) ? 'vod' : 'vod_fail')
  if (typeof links === 'string' || !hasLinks(links)) {
    logError('vod', `${id} : ${typeof links === 'string' ? links : links.error || 'aucun lien'}`)
    return cb.setStatus(typeof links === 'string' ? links : 'missing')
  }
  Object.assign(current, links)

  const length = info?.length ?? 0
  const startAt = at === null ? resumePoint(id, length) : length ? Math.min(at, length - 1) : at
  if (info) player.setHeading({ name: info.channel.name, title: info.title, game: info.game, avatar: info.channel.avatar })
  current.seconds = startAt
  player.load({ links: links.links, variants: links.variants, kind: 'vod', startAt })
  player.setBackToLive(wayBack(id, cb.isChatOpen))
  cb.setStatus('playing')
  if (startAt && at === null) player.flash(t('resume_at', { t: formatClock(startAt) }))
  if (isUnlisted(id)) return

  chat.openVod({ videoId: id, channelId: info?.channel.id ?? '', channelLogin: info?.channel.login ?? '', startAt })
  if (info) rememberVideo(info)
  const markers = getVideoMarkers(id)
  current.chapters = markers.then((m) => m.chapters, () => [])
  markers.then((m) => {
    if (!isCurrent()) return
    player.setChapters(m.chapters)
    player.setMuted(m.muted)
    player.setBroadcastStart(m.broadcastStart)
  }, () => {})
  getVideoStoryboard(id).then((sb) => { if (isCurrent()) player.setStoryboard(sb) }, () => {})
}

function Overlay({ status, id, login, onRetry }: { status: Status; id: string; login: string; onRetry: () => void }) {
  if (status === 'playing' || status === 'loading') return null
  const live = leftLive(id)
  const back = live ? { href: live, label: t('back_to_live') } : undefined
  if (status === 'error') return <WatchMessage title={ui('loadFailed')} link={back} onRetry={onRetry} />
  const link = back ?? (login ? { href: PATHS.videos(login), label: t('see_vods') } : { href: PATHS.home, label: ui('backHome') })
  return <WatchMessage title={t(isUnlisted(id) ? 'recover_failed' : 'err_vod')} link={link} />
}

const downloadSource = (info: VideoInfo, { links, seconds, chapters }: Playback): DownloadSource =>
  ({ title: info.title, streamer: info.channel.name, links, length: info.length, position: seconds, chapters })

type HeaderProps = { info: VideoInfo; followed: Async<Channel[]>; playback: RefObject<Playback>; canDownload: boolean }

function VideoHeader({ info, followed, playback, canDownload }: HeaderProps) {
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
          {canDownload && !isTv && <button type="button" onClick={() => openDownload(downloadSource(info, playback.current))} className={ACTION}>{t('dl_download')}</button>}
          <FollowButton key={login} login={login} followed={followed} />
          {/* a rebuilt video has no address on Twitch */}
          {!isUnlisted(info.id) && <ShareButton path={PATHS.video(info.id, login)} position={() => playback.current.seconds} />}
        </>
      )}
    />
  )
}
