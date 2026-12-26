import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { memo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { followedLogins, knownChannel, playerPrefs, subscribeFollows, subscribeKnown, subscribePrefs, type Channel, type Stream } from '../engine'
import type { Async } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { agoLabel, capitalize, liveFor, viewersLabel } from '../lib/format'
import { hoverBackground } from '../lib/hoverBackground'
import { TIMING } from '../lib/iconSwap'
import { inTurns } from '../lib/inTurns'
import { useSwitched } from '../lib/useSwitched'
import { useViewers } from '../lib/viewers'
import { t, ui, useLang } from '../i18n'
import { PATHS } from '../router'
import { useKickSaved, usePinned } from '../lists'
import { useKickForYou, useRecs, useRecsOn } from '../recs'
import { useSession } from '../session'
import { useShownSites } from '../site'
import { Avatar } from './Avatar'
import { PinButton } from './CardButtons'
import { ChannelsArt } from './ChannelsArt'
import { EmptyState } from './EmptyState'
import { LiveTime } from './LiveTime'
import { PinMark } from './PinMark'
import { SiteBadge } from './SiteMark'
import { SmoothRows } from './SmoothRows'
import { Viewers } from './Viewers'

type Props = {
  /** Kick's included */
  channels: Async<Channel[]>
  twitch: Async<Channel[]>
  hasKickFailed: boolean
  login: string | null
  isCollapsed: boolean
  onToggle: () => void
}

/** signed out and following nobody: only the recommendations */
function useNewcomer() {
  const isOut = useSession().status === 'out'
  const hasLocal = useSyncExternalStore(subscribeFollows, followedLogins).length > 0
  const hasKick = useKickSaved().length > 0
  const shown = useShownSites()
  return isOut && !(shown !== 'kick' && hasLocal) && !(shown !== 'twitch' && hasKick)
}

// the panel is two halves: lib/foldSidebar.ts slides the right one
export function Sidebar({ channels, twitch, hasKickFailed, login, isCollapsed, onToggle }: Props) {
  const isLoading = channels.status === 'loading'
  const isNewcomer = useNewcomer()
  const hasRecs = useRecsOn()
  const heading = useRef<HTMLHeadingElement>(null)
  const area = useRef<HTMLDivElement>(null)
  useSwitched(isNewcomer, () => heading.current?.animate([{ opacity: 0, filter: 'blur(2px)' }, {}], TIMING))
  // the rows stay while the skeleton covers them
  const now = { channels, twitch, isNewcomer }
  const [last, setLast] = useState(now)
  if (!isLoading && (last.channels !== channels || last.twitch !== twitch || last.isNewcomer !== isNewcomer)) setLast(now)
  const shown = isLoading ? last : now
  if (isNewcomer && !hasRecs) return null
  const title = t(isNewcomer ? 'recs_for_you' : 'rail_title')
  return (
    <div
      data-chrome
      data-collapsed={isCollapsed}
      className={cn(
        'side-slot relative z-10 hidden shrink-0 md:block',
        'mb-[max(0.75rem,env(safe-area-inset-bottom))] ml-[max(0.75rem,env(safe-area-inset-left))]',
        isCollapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      <div aria-hidden="true" className="side-start"><div className={PANEL} /></div>
      <div aria-hidden="true" className="side-end"><div className={PANEL} /></div>
      <aside
        data-tour="following"
        aria-label={title}
        data-collapsed={isCollapsed}
        data-tip-side="right"
        className={cn(
          'group/side t-side absolute inset-y-0 start-0 flex flex-col overflow-hidden rounded-2xl',
          isCollapsed ? 'w-[72px]' : 'w-[264px]',
        )}
      >
        <div className="relative flex h-12 shrink-0 items-center overflow-hidden">
          <div data-still><h2 ref={heading} className="side-puff whitespace-nowrap pl-5 text-sm font-semibold">{title}</h2></div>
          {/* 6 px left when collapsed, to center it over the photos */}
          <span className="absolute right-3 transition-transform duration-[var(--resize-dur)] ease-[var(--resize-ease)] motion-reduce:transition-none group-data-[collapsed=true]/side:-translate-x-1.5">
            <button
              type="button"
              onClick={onToggle}
              aria-label={isCollapsed ? ui('expandList') : ui('collapseList')}
              title={isCollapsed ? ui('expandList') : ui('collapseList')}
              aria-expanded={!isCollapsed}
              className="grid size-9 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-fg"
            >
              <PanelIcon />
            </button>
          </span>
        </div>

        <div ref={area} data-still className={cn('t-skel is-long relative min-h-0 flex-1', !isLoading && 'is-revealed')}>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
          <ul aria-hidden="true" className={cn('t-skel-skeleton overflow-hidden px-2 pt-1', isLoading && 'is-pulsing')}>
            <SkeletonRows />
          </ul>
          <ul ref={slideBackground} data-moves aria-busy={isLoading} inert={isLoading} className="t-skel-content isolate overflow-x-clip overflow-y-auto overscroll-contain px-2 pb-4 pt-1">
            <SmoothRows of={shown.channels} root={area}>
              <SidebarBody {...shown} hasKickFailed={hasKickFailed} login={login} />
            </SmoothRows>
          </ul>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
        </div>
      </aside>
    </div>
  )
}

const PANEL = 'size-full rounded-2xl bg-panel shadow-float ring-1 ring-line'
// collapsing lives in css, so React does not render hundreds of rows again
const WHEN_COLLAPSED_HIDE = 'group-data-[collapsed=true]/side:hidden'
const slideBackground = (list: HTMLUListElement | null) => (list ? hoverBackground(list, 'inset-x-2 rounded-lg bg-surface', 'li:has(> a)') : undefined)
const ROW = 'relative flex h-13 items-center gap-3 overflow-hidden rounded-lg px-3'
const ROW_TEXT = 'w-[180px] shrink-0'

function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
      <path strokeWidth="1.75" d="M6 3H18C19.6569 3 21 4.34315 21 6V18C21 19.6569 19.6569 21 18 21H6C4.34315 21 3 19.6569 3 18V6C3 4.34315 4.34315 3 6 3ZM9 3V21" />
      {/* without non-scaling it thins out while flipping */}
      <path strokeWidth="1.3125" vectorEffect="non-scaling-stroke" d="M16 9L13 12L16 15" className="origin-[14.5px_12px] transition-transform duration-[var(--resize-dur)] ease-in-out motion-reduce:transition-none group-data-[collapsed=true]/side:-scale-x-100" />
    </svg>
  )
}

const ROW_PX = 52
const SKELETON_ROWS = Math.ceil(Math.max(screen.height, innerHeight) / ROW_PX)

const useTimeOn = () => useSyncExternalStore(subscribePrefs, () => playerPrefs().prefs.sidebarTime !== false)

// same measures as ChannelRow
function SkeletonRows() {
  const isTimeOn = useTimeOn()
  return Array.from({ length: SKELETON_ROWS }, (_, i) => (
    <li key={i} className={ROW}>
      <span className="size-8 shrink-0 rounded-full bg-raised" />
      <span className={cn('flex items-center gap-3', ROW_TEXT)}>
        <span className="flex-1">
          <span className="block h-5 py-1"><span className="block h-full w-3/4 rounded bg-raised" /></span>
          <span className="block h-4 py-1"><span className="block h-full w-1/2 rounded bg-raised" /></span>
        </span>
        <span className="flex w-9 flex-col gap-2.5">
          <span className="h-2 rounded bg-raised" />
          {isTimeOn && <span className="h-2 rounded bg-raised" />}
        </span>
      </span>
    </li>
  ))
}

const SidebarBody = memo(function SidebarBody({ channels, twitch, hasKickFailed, login, isNewcomer }: Pick<Props, 'channels' | 'twitch' | 'hasKickFailed' | 'login'> & { isNewcomer: boolean }) {
  useLang()
  const isTwitchShown = useShownSites() !== 'kick'
  if (channels.status === 'loading') return null
  if (channels.status === 'error') {
    return <Note>{ui('loadFailed')}</Note>
  }
  const hasFailed = hasKickFailed || (isTwitchShown && twitch.status === 'error')
  if (!channels.data.length) {
    return (
      <>
        {hasFailed ? <Note>{ui('loadFailed')}</Note> : !isNewcomer && <NoChannels />}
        <Recommended key="recs" channels={twitch} login={login} isTitled={isNewcomer} />
      </>
    )
  }
  // live channels come first
  const firstOffline = channels.data.findIndex((c) => !c.stream)
  const live = firstOffline < 0 ? channels.data.length : firstOffline
  const row = (c: Channel) => <ChannelRow key={c.login} channel={c} button={<PinButton isQuiet login={c.login} name={c.name} className={ROW_BUTTON} />} />
  return (
    <>
      {hasFailed && <Note>{ui('loadFailed')}</Note>}
      {channels.data.slice(0, live).map(row)}
      <Recommended key="recs" channels={twitch} login={login} />
      {firstOffline >= 0 && <Label>{t('offline_channels')}</Label>}
      {channels.data.slice(live).map(row)}
    </>
  )
})

const WIDE = matchMedia('(min-width: 48rem)')
const subscribeWide = (fn: () => void) => {
  WIDE.addEventListener('change', fn)
  return () => WIDE.removeEventListener('change', fn)
}

/** isTitled: the column already says it */
function Recommended({ channels, login, isTitled }: Pick<Props, 'channels' | 'login'> & { isTitled?: boolean }) {
  const isWide = useSyncExternalStore(subscribeWide, () => WIDE.matches)
  const recs = useRecs(channels, login, isWide)
  const forYou = inTurns(recs.forYou, useKickForYou(isWide))
  const name = useSyncExternalStore(subscribeKnown, () => knownChannel(recs.login)?.name ?? recs.login)
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}>
      <AnimatePresence initial={false}>
        {forYou.length > 0 && <Section key="for-you" title={t('recs_for_you')} isTitled={isTitled} streams={forYou} />}
        {recs.similar.length > 0 && <Section key="similar" id={recs.login} title={t('recs_similar', { c: name })} streams={recs.similar} />}
      </AnimatePresence>
    </MotionConfig>
  )
}

function Section({ id, title, isTitled, streams }: { id?: string; title: string; isTitled?: boolean; streams: Stream[] }) {
  // clipped only while it moves: at other times its rows slide past the edge
  const [isMoving, setMoving] = useState(false)
  return (
    <motion.li
      className={isMoving ? 'overflow-hidden' : undefined}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      onAnimationStart={() => setMoving(true)}
      onAnimationComplete={() => setMoving(false)}
    >
      <motion.ul key={id} data-moves aria-label={title} initial={{ opacity: 0, filter: 'blur(3px)' }} animate={{ opacity: 1, filter: 'blur(0px)', transitionEnd: { filter: 'none' } }}>
        {!isTitled && <Label>{title}</Label>}
        {streams.map((s) => (
          <ChannelRow key={s.login} channel={{ login: s.login, name: s.name, avatar: s.avatar, lastEnd: null, stream: s }} />
        ))}
      </motion.ul>
    </motion.li>
  )
}

function Label({ children }: { children: ReactNode }) {
  return (
    <li role="presentation" className="side-fold px-3 text-xs font-medium text-subtle">
      <div><span className="side-puff mb-1 mt-4 line-clamp-2 w-[224px] text-pretty wrap-anywhere">{children}</span></div>
    </li>
  )
}

function Note({ children }: { children: ReactNode }) {
  return (
    <li className="side-fold side-note px-3 text-sm text-muted">
      <div><p className="side-puff w-[224px] py-2 text-pretty">{children}</p></div>
    </li>
  )
}

function NoChannels() {
  return (
    <li className="side-fold side-note px-3">
      <div>
        <div className="side-puff w-[224px]">
          <EmptyState art={<ChannelsArt mark="heart" className="w-44" />} title={ui('noFollowed')} className="px-0 pb-4 pt-3 text-sm" />
        </div>
      </div>
    </li>
  )
}

const ROW_BUTTON = cn('inset-y-0 right-2 my-auto pointer-coarse:hidden', WHEN_COLLAPSED_HIDE)

function ChannelRow({ channel: c, button }: { channel: Channel; button?: ReactNode }) {
  const s = c.stream
  const viewers = useViewers(c.login, s?.viewers ?? 0)
  const isTimeOn = useTimeOn()
  // isolated, or an Arabic line would split its digits
  const time = isTimeOn && s?.startedAt && `\u2066${liveFor(s.startedAt)}\u2069`
  return (
    // rows off screen are not painted, so hundreds can collapse at once
    <li className="group/item relative [contain-intrinsic-height:52px] [content-visibility:auto]">
      <a
        href={PATHS.channel(c.login)}
        title={s?.title || c.name}
        data-tip-head={s ? [c.name, s.game].filter(Boolean).join(' · ') : undefined}
        data-tip-foot={s ? [t('live_now'), time, viewersLabel(viewers)].filter(Boolean).join(' | ') : undefined}
        className={ROW}
      >
        <span className="relative shrink-0">
          <Avatar src={c.avatar} name={c.name} isLazy className={cn('size-8 text-sm', !s && 'opacity-50 grayscale')} />
          {s && <span className="side-dot absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-live ring-2 ring-panel" aria-hidden="true" />}
          <SiteBadge login={c.login} className="ring-panel" />
        </span>
        <span className={cn('side-puff flex items-center gap-3', ROW_TEXT)}>
          <RowText channel={c} viewers={viewers} hasTime={Boolean(time)} hasButton={Boolean(button)} />
        </span>
      </a>
      {button}
    </li>
  )
}

function RowText({ channel: c, viewers, hasTime, hasButton }: { channel: Channel; viewers: number; hasTime: boolean; hasButton: boolean }) {
  const s = c.stream
  const isPinned = usePinned().includes(c.login)
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', !s && 'text-muted')}>
          <span className="truncate">{c.name}</span>
          <PinMark isOn={isPinned} className={cn('size-3 text-subtle', !isPinned && '-mr-4.5')} />
        </span>
        <span className="block truncate text-xs text-subtle">{s ? s.game || t('live_now') : c.lastEnd ? capitalize(agoLabel(c.lastEnd)) : t('offline')}</span>
      </span>
      {s && (
        <span className={cn('relative flex h-9 shrink-0 flex-col items-end transition-opacity duration-150', hasButton && 'group-hover/item:opacity-0 tv:group-has-[button:focus-visible]/item:opacity-0')}>
          <Viewers value={viewers} className={cn('h-5 text-muted transition-transform duration-200 ease-out motion-reduce:transition-none', !hasTime && 'translate-y-2')} />
          {/* out of the way at once, so the game gets its room */}
          {s.startedAt && (
            <span className={cn('whitespace-nowrap text-xs tabular-nums text-subtle transition-[opacity,visibility] duration-200 ease-out', !hasTime && 'invisible absolute bottom-0 right-0 opacity-0')}>
              <LiveTime startedAt={s.startedAt} />
            </span>
          )}
        </span>
      )}
    </>
  )
}
