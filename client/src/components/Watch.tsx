import { useCallback, useState, useSyncExternalStore } from 'react'
import { sourceName } from '../../../public/assets/js/i18n.js'
import { followSession, mountChat } from '../chat/engine-chat'
import { liveEvents, type RaidTarget } from '../chat/live-events'
import { followMainRelay, getChannelInfo, getChannels, getLive, getSchedule, hasOtherWorker, isGeoBlocked, knownChannel, linksAvoiding, playerPrefs, subscribeKnown, toast, type Channel, type LiveInfo, type LiveLinks } from '../engine'
import { t, ui } from '../i18n'
import { logError, logPlaybackStop } from '../journal'
import { agoLabel } from '../lib/format'
import { nextStreamLabel } from '../lib/schedule'
import { sideScroll } from '../lib/sideScroll'
import { useAsync, type Async } from '../lib/useAsync'
import { isLiveNow, noteEnd, noteViewers, useViewers } from '../lib/viewers'
import { accountStream } from '../player/account-stream'
import { dodgeAds } from '../player/ad-backup'
import { mountPlayer, playerReport, type EnginePlayer } from '../player/engine-player'
import { qualityNote } from '../player/quality-note'
import { restoreView, rewindTo } from '../player/rewind'
import { playNext } from '../mini'
import { navigate, PATHS } from '../router'
import { getSession } from '../session'
import { followSources, isProxyFirst } from '../sources'
import { isTv } from '../tv/remote'
import { countLive, countPlay } from '../usage'
import { countWatching } from '../watch-time'
import { ChannelAbout } from './ChannelAbout'
import { WatchFrame, type FrameControls, type Hosts } from './WatchFrame'
import { ClipButton } from './ClipButton'
import { FollowButton } from './FollowButton'
import { LiveStats } from './LiveStats'
import { ShareButton } from './ShareButton'
import { SubscribeLink } from './SubscribeLink'
import { OfflineArt } from './OfflineArt'
import { WatchHeader, WatchMessage } from './WatchParts'

type Phase =
  | { kind: 'loading' }
  | { kind: 'playing'; info: LiveInfo }
  | { kind: 'offline'; info: LiveInfo }
  | { kind: 'ended'; info: LiveInfo; raid: RaidTarget | null }
  | { kind: 'missing' }
  | { kind: 'error'; isGeoBlocked?: boolean }

type Props = { login: string; followed: Async<Channel[]> }

const SWITCH_EVERY_MS = 60_000

const INFO_EVERY_MS = 30_000

export function Watch({ login, followed }: Props) {
  const [phase, setPhase] = useState<Phase>({ kind: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const retry = () => {
    setPhase({ kind: 'loading' })
    setAttempt((n) => n + 1)
  }
  // a new attempt mounts it all again
  const mount = useCallback(
    (hosts: Hosts, controls: FrameControls) => mountLive(hosts, login, { ...controls, setPhase, retry }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [login, attempt],
  )
  // the title does not wait for the video
  const known = useSyncExternalStore(subscribeKnown, () => knownChannel(login))
  const info = 'info' in phase ? phase.info : phase.kind === 'loading' ? known : null
  return (
    <WatchFrame
      mount={mount}
      overlay={<Overlay phase={phase} login={login} onRetry={retry} />}
      isLoading={phase.kind === 'loading'}
      header={info && <LiveHeader info={info} followed={followed} />}
      about={phase.kind !== 'missing' && <ChannelAbout login={login} name={info?.name ?? login} />}
      mini={info && { ...info, title: info.stream?.title }}
    />
  )
}

type Callbacks = FrameControls & { setPhase: (p: Phase) => void; retry: () => void }

function mountLive(hosts: Hosts, login: string, cb: Callbacks): () => void {
  restoreView(hosts, cb)
  let isCurrent = true
  const current: LiveLinks = { links: {} }
  let infoTimer = 0
  let raid: RaidTarget | null = null
  let stopEvents = () => {}
  let stopWaiting = () => {}
  let isPlaying = false
  let lastSwitch = 0

  const swapLinks = () => {
    player.swapLinks(current.links, current.variants)
    player.setLiveSource(current.source)
  }

  // links through another worker, or the same ones again so the player retries
  const switchWorker = (base: string) => {
    if (Date.now() - lastSwitch < SWITCH_EVERY_MS || !hasOtherWorker(base)) return false
    lastSwitch = Date.now()
    void getLive(login, base)
      .then((next) => { if (isCurrent && Object.keys(next?.links ?? {}).length) Object.assign(current, { variants: {} }, next) }, () => {})
      .then(() => { if (isCurrent && isPlaying && !account.update() && !ads.onFatal()) swapLinks() })
    return true
  }

  const { player, release: releasePlayer } = mountPlayer(hosts.player, {
    fullscreenTarget: hosts.frame,
    onError: () => { if (!ads.onFatal()) void onPlaybackError() },
    onHalted: () => ads.onFatal(),
    onAdState: (left) => (account.live ?? ads).onAdState(left),
    accountText: (url) => account.live?.text(url) ?? Promise.reject(new Error('hq: none')),
    onAccountFatal: () => account.onFatal(),
    onReload: cb.retry,
    onWorkerDown: (base) => {
      const next = linksAvoiding(base, current)
      if (!next) return switchWorker(base)
      current.links = next
      if (account.update()) return true
      // the relay that fell was serving the other source: back to this one
      if (!ads.onFatal()) player.swapLinks(next, current.variants)
      return true
    },
    isChatOpen: cb.isChatOpen,
    onToggleChat: () => cb.setChat((v) => !v),
    onTheatre: cb.toggleTheatre,
  })
  const account = accountStream(player, login, current, () => isCurrent)
  const ads = dodgeAds(player, login, current, () => account.live !== null)
  const { chat, release: releaseChat } = mountChat(hosts.chat, {
    getDelay: () => player.chatDelay(),
    isPlaying: () => isCurrent && !player.video.paused,
    onHide: () => cb.setChat(false),
    onOpenChannel: (l) => { navigate(PATHS.channel(l)) },
  })
  const stopCounting = countWatching(() => [[player.video, login]])
  const stopSession = followSession(chat)
  const stopRelay = followMainRelay('live', current, (links) => {
    current.links = links
    // an ad break on another source goes on: it reads these when it ends
    if (isPlaying && !account.update() && !ads.isAway()) swapLinks()
  })

  const noteQuality = async () => {
    if (account.live && playerPrefs().prefs.higherQualities) return player.setQualityNote(null)
    const note = await qualityNote(login, current.links, account.isHigherOffered)
    if (isCurrent) player.setQualityNote(note)
  }

  let restarts = 0
  const restart = async () => {
    if (!isPlaying) return
    const mine = ++restarts
    const live = await getLive(login).catch(() => null)
    if (!isCurrent || mine !== restarts) return
    const isFound = Object.keys(live?.links ?? {}).length > 0
    if (isFound) Object.assign(current, { variants: {} }, live)
    const isProxied = await account.restart(isProxyFirst())
    if (!isCurrent || !isPlaying || mine !== restarts) return
    if (!isProxied && !isFound) { toast(t('err_live'), 'error'); return }
    const quality = ads.drop()
    const stream = account.live?.current() ?? current
    const source = account.live?.sourceId() ?? current.source
    player.forgetAdBreaks()
    player.swapLinks(stream.links, stream.variants, { quality })
    player.setLiveSource(source)
    void noteQuality()
    if (source) toast(t('src_now', { s: sourceName(source) }))
  }
  const stopSources = followSources({ restart: () => void restart(), source: () => player.liveSource })

  const endLive = (info: LiveInfo) => {
    if (!isPlaying) return
    noteEnd(login)
    clearInterval(infoTimer)
    isPlaying = false
    ads.stop()
    account.stop()
    player.stop()
    chat.stopConnect()
    cb.setPhase({ kind: 'ended', info: { ...info, stream: null }, raid })
  }
  // a failure or the end of the stream: only Twitch knows which
  const onPlaybackError = async () => {
    const state = playerReport()
    const info = await getChannelInfo(login).catch(() => null)
    if (!isCurrent) return
    if (info && !info.stream) return endLive(info)
    clearInterval(infoTimer)
    isPlaying = false
    countPlay('live_play_fail')
    logPlaybackStop(state)
    cb.setPhase({ kind: 'error' })
  }
  // two misses in a row: a single one can be a short drop
  let misses = 0
  const showInfo = (info: LiveInfo) => {
    setHeading(player, info)
    rewindTo(player, info, cb.isChatOpen)
    cb.setPhase({ kind: 'playing', info })
  }
  const refreshInfo = async () => {
    if (document.hidden) return
    const info = await getChannelInfo(login).catch(() => null)
    if (!isCurrent || !isPlaying || !info) return
    if (info.stream) { misses = 0; return showInfo(info) }
    if (++misses >= 2) endLive(info)
  }

  const startEvents = (info: LiveInfo) => liveEvents(chat, login, info.id, {
    onViewers: (viewers) => noteViewers([{ login: info.login, viewers }], true),
    onEnd: () => endLive(info),
    onRaid: (target) => { raid = target },
    onFollow: (target) => { playNext(PATHS.channel(target)) },
  })

  // nor does the chat, unless Twitch is still checking the account: it would open twice
  let isChatLive = false
  const openChat = (info: LiveInfo) => {
    if (isChatLive) return
    isChatLive = true
    chat.openLive({ channel: login, channelId: info.id })
  }
  const openEarly = (info: LiveInfo) => { if (getSession().status !== 'checking') openChat(info) }
  startLive(login, player, current, account, () => isCurrent, openEarly).then((p) => {
    if (!isCurrent || !p) return
    cb.setPhase(p)
    isPlaying = p.kind === 'playing'
    if (isPlaying) void noteQuality()
    if (p.kind === 'playing') infoTimer = window.setInterval(refreshInfo, INFO_EVERY_MS)
    if (p.kind === 'playing') {
      rewindTo(player, p.info, cb.isChatOpen)
      openChat(p.info)
      stopEvents = startEvents(p.info)
    }
    if (p.kind === 'offline') {
      chat.openOffline(login, p.info.id)
      stopWaiting = waitForLive(login, cb.retry)
    }
    if (p.kind === 'missing') cb.setChat(false)
  })
  return () => {
    isCurrent = false
    clearInterval(infoTimer)
    stopEvents()
    stopWaiting()
    ads.stop()
    account.stop()
    stopSources()
    stopCounting()
    stopSession()
    stopRelay()
    releasePlayer()
    releaseChat()
  }
}

function waitForLive(login: string, onLive: () => void) {
  let isOver = false
  const check = async () => {
    if (document.hidden) return
    const info = await getChannelInfo(login).catch(() => null)
    if (isOver || !info?.stream) return
    // Twitch says it a moment before there is something to play
    const live = await getLive(login).catch(() => null)
    if (isOver || !Object.keys(live?.links ?? {}).length) return
    stop()
    onLive()
  }
  const timer = setInterval(check, INFO_EVERY_MS)
  document.addEventListener('visibilitychange', check)
  const stop = () => {
    isOver = true
    clearInterval(timer)
    document.removeEventListener('visibilitychange', check)
  }
  return stop
}

const setHeading = (player: EnginePlayer, { name, avatar, stream }: LiveInfo) =>
  player.setHeading({ name, title: stream?.title, game: stream?.game, avatar })

// fills `current` with the links. null if the page is gone
async function startLive(login: string, player: EnginePlayer, current: LiveLinks, account: ReturnType<typeof accountStream>, isCurrent: () => boolean, openChat: (info: LiveInfo) => void): Promise<Phase | null> {
  let error: unknown = null
  const find = () => {
    account.ask()
    return getLive(login).catch((e: unknown) => { error = e; return null })
  }
  // both at once, but nothing is looked up for a channel that may be offline
  const early = isLiveNow(login) ? find() : null
  try {
    const info = await getChannelInfo(login)
    if (!isCurrent()) return null
    if (!info) return { kind: 'missing' }
    if (!info.stream) return { kind: 'offline', info }
    openChat(info)
    const live = await (early ?? find())
    if (!isCurrent()) return null
    if (live?.links && Object.keys(live.links).length) Object.assign(current, live)
    await account.choose()
    if (!isCurrent()) return null
    const stream = account.live?.current() ?? current
    if (!Object.keys(stream.links).length) {
      countPlay('live_fail')
      logError('direct', `${login} : ${live?.error || 'aucun lien'}`)
      return { kind: 'error', isGeoBlocked: await isGeoBlocked(login, error) }
    }
    const source = account.live?.sourceId() ?? current.source
    countLive(source)
    setHeading(player, info)
    player.load({ links: stream.links, variants: stream.variants, kind: 'live' })
    player.setLiveSource(source)
    return { kind: 'playing', info }
  } catch (e) {
    logError('direct', e)
    return { kind: 'error' }
  }
}

function Overlay({ phase, login, onRetry }: { phase: Phase; login: string; onRetry: () => void }) {
  const vods = { href: PATHS.videos(login), label: t('see_vods') }
  switch (phase.kind) {
    case 'loading':
    case 'playing': return null
    case 'offline': return <Offline info={phase.info} link={vods} />
    case 'ended': {
      const { raid } = phase
      return <WatchMessage title={t('live_ended')} body={t('chat_offline_hint')} link={raid ? { href: PATHS.channel(raid.login), label: ui('watchTarget', { u: raid.name }) } : vods} />
    }
    case 'missing': return <WatchMessage art={<OfflineArt />} title={t('not_found')} body={login} link={{ href: PATHS.home, label: ui('backHome') }} />
    case 'error': return phase.isGeoBlocked ? (
      <WatchMessage title={t('err_live')} body={t('err_geo_blocked')} link={{ href: `https://www.twitch.tv/${login}`, label: t('clip_open_twitch') }} />
    ) : <WatchMessage title={t('err_live')} body={t('err_live_sources')} onRetry={onRetry} />
  }
}

function Offline({ info, link }: { info: LiveInfo; link: { href: string; label: string } }) {
  // together, or the message would move twice
  const load = useCallback(() => Promise.all([
    getSchedule(info.login, info.id).catch(() => null),
    getChannels([info.login]).then(([c]) => c?.lastEnd ?? null, () => null),
  ]), [info.login, info.id])
  const times = useAsync(load)
  const [schedule, lastEnd] = times.status === 'ready' ? times.data : [null, null]
  const next = schedule && nextStreamLabel(schedule)
  const last = lastEnd && ui('lastLive', { ago: agoLabel(lastEnd) })
  return <WatchMessage art={<OfflineArt />} title={ui('offlineTitle', { c: info.name })} body={[last, next].filter(Boolean).join('\n') || t('chat_offline_hint')} link={link} />
}

const tagRow = (row: HTMLUListElement | null) => { if (row) sideScroll(row) }

function LiveHeader({ info, followed }: { info: LiveInfo; followed: Async<Channel[]> }) {
  const s = info.stream
  const viewers = useViewers(info.login, s?.viewers ?? 0)
  return (
    <WatchHeader
      channel={info}
      isLive={Boolean(s)}
      title={s?.title}
      meta={s && (s.game || s.tags.length > 0) && (
        <>
          {s.game && <a href={PATHS.category(s.gameSlug)} title={s.game} className="truncate text-accent-hi transition-colors duration-150 hover:text-fg max-sm:max-w-3/5 max-sm:shrink-0">{s.game}</a>}
          {s.tags.length > 0 && (
            <ul ref={tagRow} className="side-scroll -m-1 flex gap-1.5 p-1 max-sm:min-w-0 max-sm:overflow-x-auto sm:flex-wrap">
              {s.tags.map((tag) => <li key={tag} className="whitespace-nowrap rounded-full bg-surface px-2 py-0.5 text-xs text-muted shadow-field">{tag}</li>)}
            </ul>
          )}
        </>
      )}
      actions={(
        <>
          <FollowButton key={info.login} login={info.login} followed={followed} />
          {info.hasSubs && !isTv && <SubscribeLink login={info.login} />}
          {s && <ClipButton login={info.login} />}
          <ShareButton path={PATHS.channel(info.login)} />
        </>
      )}
      stats={s && <LiveStats key={info.login} viewers={viewers} startedAt={s.startedAt} />}
    />
  )
}
