import { useCallback, useState } from 'react'
import { mountChat } from '../chat/engine-chat'
import { openKickChat } from '../chat/kick-chat'
import { t, ui } from '../i18n'
import { getKickChannel, kickLogin, type KickChannel } from '../kick'
import { useViewers } from '../lib/viewers'
import { mountPlayer, playKickLive } from '../player/engine-player'
import { PATHS } from '../router'
import { countWatching } from '../watch-time'
import { PlainAbout } from './ChannelAbout'
import { KickFollow } from './FollowButton'
import { LiveStats } from './LiveStats'
import { OfflineArt } from './OfflineArt'
import { ShareButton } from './ShareButton'
import { WatchFrame, type FrameControls, type Hosts } from './WatchFrame'
import { WatchHeader, WatchMessage } from './WatchParts'

type Phase = { kind: 'loading' | 'missing' | 'error' } | { kind: 'ready'; channel: KickChannel }

const INFO_EVERY_MS = 60_000

const pageOf = (slug: string) => `https://kick.com/${slug}`

export function WatchKick({ slug }: { slug: string }) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const retry = () => {
    setPhase({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }
  const mount = useCallback(
    (hosts: Hosts, controls: FrameControls) => mountKick(hosts, slug, controls, setPhase),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [slug, attempt],
  )
  const channel = phase.kind === 'ready' ? phase.channel : null
  return (
    <WatchFrame
      mount={mount}
      overlay={<Overlay phase={phase} slug={slug} onRetry={retry} />}
      isLoading={phase.kind === 'loading'}
      header={channel && <KickHeader channel={channel} />}
      about={channel && <PlainAbout about={channel.about} login={channel.login} name={channel.name} />}
      mini={channel && { ...channel, title: channel.stream?.title }}
    />
  )
}

function mountKick(hosts: Hosts, slug: string, controls: FrameControls, setPhase: (p: Phase) => void) {
  let isCurrent = true
  let isChatOpen = false
  let misses = 0
  let endLive: (() => void) | null = null
  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => {},
    onWorkerDown: () => false,
    isChatOpen: controls.isChatOpen,
    onToggleChat: () => controls.setChat((v) => !v),
    onTheatre: controls.toggleTheatre,
  })
  const { chat, release: releaseChat } = mountChat(hosts.chat, {
    getDelay: () => 0,
    isPlaying: () => isCurrent && !player.video.paused,
    onHide: () => controls.setChat(false),
    onOpenChannel: () => {},
  })
  // the field of the last Twitch live can still be there
  chat.refreshComposer()
  const show = (channel: KickChannel) => {
    if (!isChatOpen) openKickChat(chat, channel)
    isChatOpen = true
    const { name, avatar, stream } = channel
    if (stream) {
      player.setHeading({ name, title: stream.title, game: stream.game, avatar })
      endLive ??= playKickLive(player, { slug: channel.slug, thumb: stream.thumb, startedAt: stream.startedAt })
    } else {
      endLive?.()
      endLive = null
    }
    setPhase({ kind: 'ready', channel })
  }
  getKickChannel(slug).then((channel) => {
    if (!isCurrent) return
    if (channel) return show(channel)
    controls.setChat(false)
    setPhase({ kind: 'missing' })
  }, () => { if (isCurrent) setPhase({ kind: 'error' }) })

  const stopCounting = countWatching(() => [[player.video, kickLogin(slug)]])
  const timer = setInterval(async () => {
    if (document.hidden || !isChatOpen) return
    const channel = await getKickChannel(slug).catch(() => null)
    if (!isCurrent || !channel) return
    // a single miss can be a short drop
    misses = channel.stream ? 0 : misses + 1
    if (misses !== 1) show(channel)
  }, INFO_EVERY_MS)
  return () => {
    isCurrent = false
    clearInterval(timer)
    stopCounting()
    endLive?.()
    releaseChat()
    releasePlayer()
  }
}

function Overlay({ phase, slug, onRetry }: { phase: Phase; slug: string; onRetry: () => void }) {
  switch (phase.kind) {
    case 'loading': return null
    case 'missing': return <WatchMessage art={<OfflineArt />} title={t('not_found')} body={slug} link={{ href: PATHS.home, label: ui('backHome') }} />
    case 'error': return <WatchMessage title={ui('loadFailed')} onRetry={onRetry} link={{ href: pageOf(slug), label: ui('openKick') }} />
    case 'ready': return phase.channel.stream
      ? null
      : <WatchMessage art={<OfflineArt />} title={ui('offlineTitle', { c: phase.channel.name })} link={{ href: pageOf(slug), label: ui('openKick') }} />
  }
}

function KickHeader({ channel: c }: { channel: KickChannel }) {
  const s = c.stream
  const viewers = useViewers(c.login, s?.viewers ?? 0)
  return (
    <WatchHeader
      channel={c}
      href={pageOf(c.slug)}
      isLive={Boolean(s)}
      title={s?.title}
      meta={s?.game && <a href={PATHS.category(c.gameSlug, 'kick')} title={s.game} className="truncate text-accent-hi transition-colors duration-150 hover:text-fg max-sm:max-w-3/5 max-sm:shrink-0">{s.game}</a>}
      actions={(
        <>
          <KickFollow channel={c} />
          <ShareButton path={PATHS.channel(c.login)} outside={{ url: pageOf(c.slug), label: ui('kickLink') }} />
        </>
      )}
      stats={s?.startedAt && <LiveStats key={c.login} viewers={viewers} startedAt={s.startedAt} />}
    />
  )
}
