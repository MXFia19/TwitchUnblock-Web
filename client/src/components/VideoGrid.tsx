import type { ReactNode } from 'react'
import { formatDuration, isUnlisted, watchedRatio, type Video } from '../engine'
import { t, ui } from '../i18n'
import { dateLabel, viewersShort } from '../lib/format'
import { PATHS } from '../router'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'
import { GRID, StreamSkeleton } from './StreamGrid'

type Props = { isLoading: boolean; videos: Video[]; empty: ReactNode; footer?: ReactNode }

export function VideoGrid({ isLoading, videos, empty, footer }: Props) {
  return (
    <SkeletonReveal isLoading={isLoading} skeleton={<StreamSkeleton hasPhoto={false} />}>
      {videos.length ? (
        <>
          <ul className={GRID}>{videos.map((v) => <VideoCard key={v.id} video={v} />)}</ul>
          {footer}
        </>
      ) : empty}
    </SkeletonReveal>
  )
}

const PILL = 'absolute rounded-md bg-black/70 px-1.5 py-0.5 text-xs tabular-nums text-white'

function VideoCard({ video: v }: { video: Video }) {
  const watched = watchedRatio(v.id, v.length)
  const title = v.title || v.login
  return (
    <li>
      <a href={PATHS.video(v.id, v.login)} className="group block focus-visible:outline-none">
        <span className="relative block aspect-video overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover:ring-accent group-focus-visible:ring-accent">
          {isUnlisted(v.id) ? (
            <span className="grid size-full place-items-center text-subtle">
              <Icon name="eye-off" className="size-7" />
              <span title={t('unlisted_hint')} className={`${PILL} left-2 top-2`}>{t('unlisted_vod')}</span>
            </span>
          ) : (
            v.thumb && <img src={v.thumb} alt="" loading="lazy" className="img-edge size-full rounded-xl object-cover" />
          )}
          {v.length > 0 && <span className={`${PILL} bottom-2 left-2`}>{formatDuration(v.length)}</span>}
          {v.views != null && <span className={`${PILL} bottom-2 right-2`}>{ui('views', { n: viewersShort(v.views) })}</span>}
          {watched > 0.01 && (
            <span className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
              <span className="block h-full bg-accent-hi" style={{ width: `${watched * 100}%` }} />
            </span>
          )}
        </span>
        <span title={title} className="mt-3 block truncate text-sm font-medium">{title}</span>
        <span className="block truncate text-xs text-muted">{[dateLabel(v.date), v.game].filter(Boolean).join(' · ')}</span>
      </a>
    </li>
  )
}
