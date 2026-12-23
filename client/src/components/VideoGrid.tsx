import type { ReactNode } from 'react'
import { formatDuration, isUnlisted, knownChannel, watchedRatio, type Video } from '../engine'
import { t, ui } from '../i18n'
import { cardEntrance } from '../lib/cardEntrance'
import { dateLabel, viewersShort } from '../lib/format'
import { videoTile } from '../multi/engine-multi'
import { useAccountProgress } from '../progress-sync'
import { PATHS } from '../router'
import { Icon } from './Icon'
import { CardMultiToggle } from './MultiToggle'
import { SkeletonReveal } from './SkeletonReveal'
import { GRID, StreamSkeleton } from './StreamGrid'

type Props = { isLoading: boolean; videos: Video[]; empty: ReactNode; footer?: ReactNode }

export function VideoGrid({ isLoading, videos, empty, footer }: Props) {
  useAccountProgress()
  return (
    <SkeletonReveal isLoading={isLoading} skeleton={<StreamSkeleton hasPhoto={false} />}>
      {videos.length ? (
        <>
          <ul ref={cardEntrance} className={GRID}>{videos.map((v) => <RecordedCard key={v.id} video={v} />)}</ul>
          {footer}
        </>
      ) : empty}
    </SkeletonReveal>
  )
}

export const PILL = 'absolute rounded-md bg-black/70 px-1.5 py-0.5 text-xs tabular-nums text-white'

type CardProps = {
  href: string
  title: string
  thumb: string
  length: string
  views: number | null
  meta: string[]
  /** more videos behind it */
  isStack?: boolean
  /** over the picture, or in its place */
  children?: ReactNode
  /** a button of its own, not part of the link */
  action?: ReactNode
}

/** a recorded video, a clip or a collection */
export const VideoCard = (props: CardProps) => <li className={CARD}><CardContent {...props} /></li>

export const CARD = 'group/card relative'

export function CardContent({ href, title, thumb, length, views, meta, isStack, children, action }: CardProps) {
  return (
    <>
      <a href={href} className="group relative isolate block focus-visible:outline-none">
        {isStack && <span aria-hidden="true" className="absolute inset-x-3 -top-1.5 -z-10 h-6 rounded-xl bg-raised" />}
        <span className="relative block aspect-video overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover/card:ring-accent group-focus-visible:ring-accent">
          {thumb && <img src={thumb} alt="" loading="lazy" className="img-edge size-full rounded-xl object-cover" />}
          {length && <span className={`${PILL} bottom-2 left-2`}>{length}</span>}
          {views != null && <span className={`${PILL} bottom-2 right-2`}>{ui('views', { n: viewersShort(views) })}</span>}
          {children}
        </span>
        <span title={title} className="mt-3 block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted">{meta.filter(Boolean).join(' · ')}</span>
      </a>
      {action}
    </>
  )
}

function RecordedCard({ video: v }: { video: Video }) {
  const watched = watchedRatio(v.id, v.length)
  return (
    <VideoCard
      href={PATHS.video(v.id, v.login)}
      title={v.title || v.login}
      thumb={v.thumb}
      length={v.length > 0 ? formatDuration(v.length) : ''}
      views={v.views}
      meta={[dateLabel(v.date), v.game]}
      action={!isUnlisted(v.id) && <CardMultiToggle tile={videoTile(v.id, v.login, knownChannel(v.login)?.name ?? v.login)} title={v.title} />}
    >
      {isUnlisted(v.id) && (
        <span className="grid size-full place-items-center text-subtle">
          <Icon name="eye-off" className="size-7" />
          <span title={t('unlisted_hint')} className={`${PILL} left-2 top-2`}>{t('unlisted_vod')}</span>
        </span>
      )}
      <WatchedBar ratio={watched} />
    </VideoCard>
  )
}

/** 0 to 1, along the bottom of the picture */
export function WatchedBar({ ratio }: { ratio: number }) {
  if (ratio <= 0.01) return null
  return (
    <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
      <span className="block h-full bg-accent-hi" style={{ width: `${ratio * 100}%` }} />
    </span>
  )
}
