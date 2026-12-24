import { useCallback, useEffect, useRef, useState } from 'react'
import { mountChat } from '../chat/engine-chat'
import { formatClock, getClip, saveClipFile, toast, type Channel, type ClipInfo } from '../engine'
import { t, ui } from '../i18n'
import { logError, logPlaybackStop } from '../journal'
import { dateLabel, viewersShort } from '../lib/format'
import type { Async } from '../lib/useAsync'
import { mountPlayer } from '../player/engine-player'
import { navigate, PATHS } from '../router'
import { ChannelAbout } from './ChannelAbout'
import { WatchFrame, type FrameControls, type Hosts } from './WatchFrame'
import { FollowButton } from './FollowButton'
import { ShareButton } from './ShareButton'
import { ACTION, WatchHeader, WatchMessage } from './WatchParts'

type Status = 'loading' | 'playing' | 'missing' | 'error'

type Props = { slug: string; login: string; followed: Async<Channel[]> }

/** a clip, with the chat of the video it was cut from */
export function WatchClip({ slug, login, followed }: Props) {
  const [status, setStatus] = useState<Status>('loading')
  const [clip, setClip] = useState<ClipInfo | null>(null)
  const [attempt, setAttempt] = useState(0)
  const seconds = useRef(0)
  // a new attempt mounts it all again
  const mount = useCallback(
    (hosts: Hosts, controls: FrameControls) => mountClip(hosts, slug, { ...controls, setStatus, setClip, onTime: (s) => { seconds.current = s } }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, attempt],
  )
  const retry = () => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }
  const title = clip?.title || clip?.channel.name
  useEffect(() => {
    if (!title) return
    document.title = `${title} - TwitchUnblock`
    return () => { document.title = 'TwitchUnblock' }
  }, [title])
  return (
    <WatchFrame
      mount={mount}
      overlay={<Overlay status={status} login={login} onRetry={retry} />}
      isLoading={status === 'loading'}
      header={clip && <ClipHeader slug={slug} clip={clip} followed={followed} position={() => seconds.current} />}
      about={(clip || status === 'loading') && <ChannelAbout login={clip?.channel.login ?? null} name={clip?.channel.name ?? ''} />}
    />
  )
}

type Callbacks = FrameControls & {
  setStatus: (s: Status) => void
  setClip: (c: ClipInfo | null) => void
  onTime: (seconds: number) => void
}

function mountClip(hosts: Hosts, slug: string, cb: Callbacks): () => void {
  let isCurrent = true
  /** where the clip starts in its video */
  let offset: number | null = null

  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => {
      logPlaybackStop()
      cb.setStatus('error')
    },
    onWorkerDown: () => false,
    onTime: (seconds) => {
      cb.onTime(seconds)
      if (offset !== null) chat.tick(offset + seconds)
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

  getClip(slug).then((clip) => {
    if (!isCurrent) return
    // no chat without its video
    if (!clip?.video) cb.setChat(false)
    if (!clip) return cb.setStatus('missing')
    const { channel, video } = clip
    cb.setClip(clip)
    player.setHeading({ name: channel.name, title: clip.title, game: clip.game, avatar: channel.avatar })
    player.load({ links: clip.links, kind: 'vod', clip: true })
    cb.setStatus('playing')
    if (!video) return
    offset = video.offset
    chat.openVod({ videoId: video.id, channelId: channel.id, channelLogin: channel.login, startAt: offset })
  }, (e: unknown) => {
    if (!isCurrent) return
    logError('clip', e)
    cb.setStatus('error')
  })

  return () => {
    isCurrent = false
    releasePlayer()
    releaseChat()
  }
}

function Overlay({ status, login, onRetry }: { status: Status; login: string; onRetry: () => void }) {
  if (status === 'playing' || status === 'loading') return null
  if (status === 'error') return <WatchMessage title={ui('loadFailed')} onRetry={onRetry} />
  const link = login ? { href: PATHS.clips(login), label: ui('seeClips') } : { href: PATHS.home, label: ui('backHome') }
  return <WatchMessage title={t('err_clip')} link={link} />
}

type HeaderProps = { slug: string; clip: ClipInfo; followed: Async<Channel[]>; position: () => number }

function ClipHeader({ slug, clip, followed, position }: HeaderProps) {
  const { channel, video } = clip
  return (
    <WatchHeader
      channel={channel}
      title={clip.title}
      meta={(
        <>
          {clip.game && <span className="text-accent-hi">{clip.game}</span>}
          <span className="tabular-nums text-muted">{ui('views', { n: viewersShort(clip.views) })}</span>
          <span className="text-muted">{dateLabel(clip.date)}</span>
          <span className="tabular-nums text-muted">{formatClock(clip.length)}</span>
        </>
      )}
      actions={(
        <>
          {/* picks the video up where the clip is */}
          {video && <button type="button" onClick={() => navigate(PATHS.video(video.id, channel.login, video.offset + position()))} className={ACTION}>{t('full_vod')}</button>}
          <DownloadButton clip={clip} />
          <FollowButton key={channel.login} login={channel.login} followed={followed} />
          <ShareButton path={PATHS.clip(slug, channel.login)} />
        </>
      )}
    />
  )
}

function DownloadButton({ clip }: { clip: ClipInfo }) {
  const [isBusy, setIsBusy] = useState(false)
  const save = () => {
    setIsBusy(true)
    toast(t('clip_dl_started'))
    saveClipFile(clip).catch((e: unknown) => {
      logError('clip', e)
      toast(t('clip_dl_failed'), 'error')
    }).finally(() => setIsBusy(false))
  }
  return <button type="button" onClick={save} disabled={isBusy} className={`${ACTION} disabled:opacity-60`}>{t('dl_download')}</button>
}
