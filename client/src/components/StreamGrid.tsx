import NumberFlow from '@number-flow/react'
import type { ReactNode } from 'react'
import type { Stream } from '../engine'
import { lang, t, ui } from '../i18n'
import { cardEntrance } from '../lib/cardEntrance'
import { cn } from '../lib/cn'
import { COMPACT, viewersLabel, viewersShort } from '../lib/format'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { LivePreview } from './CardPreview'
import { SkeletonReveal } from './SkeletonReveal'

export const GRID = 'card-grid grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'

/** a button level with the card's title */
export const ON_TITLE = '-right-1.5 bottom-[26px]'

type Props = { isLoading: boolean; streams: Stream[]; empty: ReactNode; footer?: ReactNode; /** over each card */ button?: (s: Stream) => ReactNode; /** the list refreshes: its counts roll */ isLive?: boolean }

export function StreamGrid({ isLoading, streams, empty, footer, button, isLive }: Props) {
  return (
    <SkeletonReveal isLoading={isLoading} skeleton={<StreamSkeleton />}>
      {streams.length ? (
        <>
          <ul ref={cardEntrance} data-moves className={GRID}>
            {streams.map((s) => <StreamCard key={s.login} stream={s} button={button?.(s)} isLive={isLive} />)}
          </ul>
          {footer}
        </>
      ) : empty}
    </SkeletonReveal>
  )
}

/** fills the window with whole rows of 1, 2, 3 and 4 columns */
const SKELETON_CARDS = 24

/** same measures as StreamCard, or VideoCard without a photo */
export function StreamSkeleton({ hasPhoto = true }: { hasPhoto?: boolean }) {
  return (
    <ul className={GRID}>
      {Array.from({ length: SKELETON_CARDS }, (_, i) => (
        <li key={i}>
          <span className="block aspect-video rounded-xl bg-surface" />
          <span className="mt-3 flex gap-3">
            {hasPhoto && <span className="size-9 shrink-0 rounded-full bg-surface" />}
            <span className="flex-1">
              <span className="block h-5 py-1"><span className="block h-full w-4/5 rounded bg-surface" /></span>
              <span className="block h-4 py-1"><span className="block h-full w-1/3 rounded bg-surface" /></span>
              <span className="block h-4 py-1"><span className="block h-full w-1/4 rounded bg-surface" /></span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  )
}

function StreamCard({ stream: s, button, isLive }: { stream: Stream; button?: ReactNode; isLive?: boolean }) {
  return (
    <li className="group/item relative">
      <a href={PATHS.channel(s.login)} className="group block focus-visible:outline-none">
        <span className="relative block aspect-video overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover:ring-accent group-focus-visible:ring-accent">
          {s.thumb && <img src={s.thumb} alt="" loading="lazy" decoding="async" className="img-edge size-full rounded-xl object-cover" />}
          {s.thumb && <LivePreview thumb={s.thumb} />}
          <span className="absolute left-2 top-2 rounded-md bg-live px-1.5 py-0.5 text-xs font-medium text-white">{t('live_now')}</span>
          <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs tabular-nums text-white">
            {isLive
              ? <NumberFlow key={lang()} value={s.viewers} locales={lang()} format={COMPACT} aria-hidden="true" />
              : <span aria-hidden="true">{viewersShort(s.viewers)}</span>}
            <span className="sr-only">{viewersLabel(s.viewers)}</span>
          </span>
        </span>
        <span className="mt-3 flex gap-3">
          <Avatar src={s.avatar} name={s.name} isLazy className="size-9 text-sm" />
          <span className={cn('min-w-0 flex-1', button && 'pr-8')}>
            <span title={s.title || s.name} className="block truncate text-sm font-medium">{s.title || s.name}</span>
            <span title={s.name} className="block truncate text-xs text-muted">{s.name}</span>
            <span title={s.game || undefined} className="block truncate text-xs text-subtle">{s.game || ui('noCategory')}</span>
          </span>
        </span>
      </a>
      {button}
    </li>
  )
}
