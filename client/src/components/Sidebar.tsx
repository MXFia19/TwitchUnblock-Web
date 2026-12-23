import { Fragment, memo } from 'react'
import type { Channel } from '../engine'
import type { Async } from '../lib/useAsync'
import { cn } from '../lib/cn'
import { hoverBackground } from '../lib/hoverBackground'
import { t, ui, useLang } from '../i18n'
import { PATHS } from '../router'
import { usePinned } from '../lists'
import { Avatar } from './Avatar'
import { PinButton } from './CardButtons'
import { PinMark } from './PinMark'
import { Viewers } from './Viewers'

type Props = {
  channels: Async<Channel[]>
  isCollapsed: boolean
  onToggle: () => void
}

/** only the width changes and it clips the text, so photos never move */
export function Sidebar({ channels, isCollapsed, onToggle }: Props) {
  const isLoading = channels.status === 'loading'
  return (
    <aside
      data-chrome
      data-tour="following"
      aria-label={t('rail_title')}
      data-collapsed={isCollapsed}
      data-tip-side={isCollapsed ? 'right' : undefined}
      className={cn(
        'group/side',
        'mb-[max(0.75rem,env(safe-area-inset-bottom))] ml-[max(0.75rem,env(safe-area-inset-left))]',
        't-resize hidden shrink-0 flex-col overflow-hidden rounded-2xl bg-panel shadow-float ring-1 ring-line md:flex',
        isCollapsed ? 'w-[72px]' : 'w-[264px]',
      )}
    >
      <div className="relative flex h-12 shrink-0 items-center overflow-hidden">
        <h2 className="side-puff whitespace-nowrap pl-5 text-sm font-semibold">{t('rail_title')}</h2>
        {/* 6 px left when collapsed: centered over the photos */}
        <span className="absolute right-3 transition-transform duration-[var(--resize-dur)] ease-[var(--resize-ease)] motion-reduce:transition-none group-data-[collapsed=true]/side:-translate-x-1.5">
          <button
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? ui('expandList') : ui('collapseList')}
            title={isCollapsed ? ui('expandList') : ui('collapseList')}
            aria-expanded={!isCollapsed}
            className="grid size-9 place-items-center rounded-lg text-muted transition-colors duration-150 hover:bg-surface hover:text-fg"
          >
            <PanelIcon />
          </button>
        </span>
      </div>

      {/* skeleton reveal (14): both lists share the space and crossfade */}
      <div className={cn('t-skel is-long relative min-h-0 flex-1', !isLoading && 'is-revealed')}>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul aria-hidden="true" className={cn('t-skel-skeleton overflow-hidden px-2 pt-1', isLoading && 'is-pulsing')}>
          <SkeletonRows />
        </ul>
        <ul ref={slideBackground} data-moves aria-busy={isLoading} className="t-skel-content isolate overflow-y-auto overscroll-contain px-2 pb-4 pt-1">
          {!isLoading && <SidebarBody channels={channels} />}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-panel [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </aside>
  )
}

// collapsing lives in css, not React: no repaint of hundreds of rows
const WHEN_COLLAPSED_HIDE = 'group-data-[collapsed=true]/side:hidden'
const slideBackground = (list: HTMLUListElement | null) => (list ? hoverBackground(list, 'li:has(a)', 'inset-x-2 rounded-lg bg-surface') : undefined)
/** the text keeps its width and the row clips it */
const ROW = 'relative flex h-13 items-center gap-3 overflow-hidden rounded-lg px-3'
const ROW_TEXT = 'w-[180px] shrink-0'

/** the open and close icons only differ in the arrow, so it flips */
function PanelIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" className="size-[18px]">
      <path strokeWidth="1.75" d="M6 3H18C19.6569 3 21 4.34315 21 6V18C21 19.6569 19.6569 21 18 21H6C4.34315 21 3 19.6569 3 18V6C3 4.34315 4.34315 3 6 3ZM9 3V21" />
      {/* width in screen px: it does not thin out while flipping */}
      <path strokeWidth="1.3125" vectorEffect="non-scaling-stroke" d="M16 9L13 12L16 15" className="origin-[14.5px_12px] transition-transform duration-[var(--resize-dur)] ease-in-out motion-reduce:transition-none group-data-[collapsed=true]/side:-scale-x-100" />
    </svg>
  )
}

/** enough rows for the whole screen, the rest is clipped */
const ROW_PX = 52
const SKELETON_ROWS = Math.ceil(Math.max(screen.height, innerHeight) / ROW_PX)

/** same measures as ChannelRow */
function SkeletonRows() {
  return Array.from({ length: SKELETON_ROWS }, (_, i) => (
    <li key={i} className={ROW}>
      <span className="size-8 shrink-0 rounded-full bg-raised" />
      <span className={cn('flex items-center gap-3', ROW_TEXT)}>
        <span className="flex-1">
          <span className="block h-5 py-1"><span className="block h-full w-3/4 rounded bg-raised" /></span>
          <span className="block h-4 py-1"><span className="block h-full w-1/2 rounded bg-raised" /></span>
        </span>
        <span className="h-2 w-9 rounded bg-raised" />
      </span>
    </li>
  ))
}

const SidebarBody = memo(function SidebarBody({ channels }: { channels: Async<Channel[]> }) {
  useLang()
  if (channels.status === 'loading') return null
  if (channels.status === 'error') {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{ui('loadFailed')}</li>
  }
  if (!channels.data.length) {
    return <li className={cn('px-3 py-2 text-pretty text-sm text-muted', WHEN_COLLAPSED_HIDE)}>{t('offline_none')}</li>
  }
  // live channels come first: a label marks where offline ones start
  const firstOffline = channels.data.findIndex((c) => !c.stream)
  return channels.data.map((c, i) => (
    <Fragment key={c.login}>
      {i === firstOffline && <OfflineLabel />}
      <ChannelRow channel={c} />
    </Fragment>
  ))
})

/** fades out but keeps its height */
function OfflineLabel() {
  return (
    <li role="presentation" className="overflow-hidden whitespace-nowrap px-3 pb-1 pt-4 text-xs font-medium text-subtle">
      <span className="side-puff inline-block">{t('offline_channels')}</span>
    </li>
  )
}

function ChannelRow({ channel: c }: { channel: Channel }) {
  const isLive = Boolean(c.stream)
  return (
    // rows off screen are not painted, so hundreds of them can collapse at once
    <li className="group/item relative [contain-intrinsic-height:52px] [content-visibility:auto]">
      <a
        href={PATHS.channel(c.login)}
        title={c.name}
        className={cn(ROW, '-outline-offset-2')}
      >
        <span className="relative shrink-0">
          <Avatar src={c.avatar} name={c.name} isLazy className={cn('size-8 text-sm', !isLive && 'opacity-50 grayscale')} />
          {isLive && <span className="side-dot absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-live ring-2 ring-panel" aria-hidden="true" />}
        </span>
        <span className={cn('side-puff flex items-center gap-3', ROW_TEXT)}>
          <RowText channel={c} />
        </span>
      </a>
      <PinButton isQuiet login={c.login} name={c.name} className={cn('inset-y-0 right-2 my-auto pointer-coarse:hidden', WHEN_COLLAPSED_HIDE)} />
    </li>
  )
}

function RowText({ channel: c }: { channel: Channel }) {
  const s = c.stream
  const isPinned = usePinned().includes(c.login)
  return (
    <>
      <span className="min-w-0 flex-1">
        <span className={cn('flex items-center gap-1.5 text-sm font-medium', !s && 'text-muted')}>
          <span className="truncate">{c.name}</span>
          {/* takes no room while unpinned */}
          <PinMark isOn={isPinned} className={cn('size-3 text-subtle', !isPinned && '-mr-4.5')} />
        </span>
        <span title={s?.game || undefined} className="block truncate text-xs text-subtle">{s ? s.game || t('live_now') : t('offline')}</span>
      </span>
      {s && (
        // its place goes to the pin
        <Viewers value={s.viewers} className="shrink-0 text-muted transition-opacity duration-150 group-hover/item:opacity-0 group-has-[button:focus-visible]/item:opacity-0" />
      )}
    </>
  )
}
