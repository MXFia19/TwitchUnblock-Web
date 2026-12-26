import type { ReactNode } from 'react'
import type { Stream } from '../engine'
import { ui } from '../i18n'
import { isKick } from '../kick'
import { cardEntrance } from '../lib/cardEntrance'
import { cn } from '../lib/cn'
import { viewersLabel } from '../lib/format'
import { useViewers } from '../lib/viewers'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { LiveBadge, PILL } from './Badge'
import { LivePreview } from './CardPreview'
import { LiveNumber } from './LiveNumber'
import { LiveTime } from './LiveTime'
import { Picture } from './Picture'
import { SiteBadge } from './SiteMark'
import { SkeletonReveal } from './SkeletonReveal'

export const GRID = 'card-grid grid grid-cols-1 gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4'

export const ON_TITLE = '-right-1.5 bottom-[26px]'

type Props = { isLoading: boolean; streams: Stream[]; empty: ReactNode; footer?: ReactNode; button?: (s: Stream) => ReactNode; /** tells Twitch from Kick */ hasSites?: boolean }

export function StreamGrid({ isLoading, streams, empty, footer, button, hasSites }: Props) {
  return (
    <SkeletonReveal isLoading={isLoading} skeleton={<StreamSkeleton />}>
      {streams.length ? (
        <>
          <ul ref={cardEntrance} data-moves className={GRID}>
            {streams.map((s) => <StreamCard key={s.login} stream={s} button={button?.(s)} hasSite={hasSites} />)}
          </ul>
          {footer}
        </>
      ) : empty}
    </SkeletonReveal>
  )
}

// whole rows of 1, 2, 3 and 4 columns
const SKELETON_CARDS = 24

// same measures as StreamCard, or VideoCard without a photo
export function StreamSkeleton({ hasPhoto = true }: { hasPhoto?: boolean }) {
  return (
    <ul className={GRID}>
      {Array.from({ length: SKELETON_CARDS }, (_, i) => (
        <CardSkeleton key={i} hasPhoto={hasPhoto} />
      ))}
    </ul>
  )
}

export function CardSkeleton({ hasPhoto = true, className }: { hasPhoto?: boolean; className?: string }) {
  return (
    <li className={className}>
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
  )
}

export function StreamCard({ stream: s, button, hasSite, className }: { stream: Stream; button?: ReactNode; hasSite?: boolean; className?: string }) {
  const viewers = useViewers(s.login, s.viewers)
  return (
    <li className={cn('group/item relative', className)}>
      <a href={PATHS.channel(s.login)} className="group block">
        <span data-accent={isKick(s.login) ? 'kick' : undefined} className="relative block aspect-video overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover:ring-accent">
          {s.thumb && <Picture src={s.thumb} className="img-edge size-full rounded-xl object-cover" />}
          {s.thumb && <LivePreview thumb={s.thumb} />}
          <LiveBadge className="left-2 top-2" />
          <span className={`${PILL} bottom-2 left-2`}>
            <LiveNumber value={viewers} />
            <span className="sr-only">{viewersLabel(viewers)}</span>
          </span>
          {s.startedAt && <span title={ui('timeLive')} className={`${PILL} bottom-2 right-2`}><LiveTime startedAt={s.startedAt} /></span>}
        </span>
        <span className="mt-3 flex gap-3">
          <span className="relative h-fit shrink-0">
            <Avatar src={s.avatar} name={s.name} isLazy className="size-9 text-sm" />
            {hasSite && <SiteBadge login={s.login} />}
          </span>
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
