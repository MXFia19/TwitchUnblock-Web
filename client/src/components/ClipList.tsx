import { useCallback } from 'react'
import { formatClock, getClips, type Clip, type ClipRange } from '../engine'
import { t, ui } from '../i18n'
import { cardEntrance } from '../lib/cardEntrance'
import { dateLabel } from '../lib/format'
import { usePages } from '../lib/usePages'
import { PATHS } from '../router'
import { EmptyState } from './EmptyState'
import { LoadMore } from './LoadMore'
import { SkeletonReveal } from './SkeletonReveal'
import { GRID, StreamSkeleton } from './StreamGrid'
import { VideoCard } from './VideoGrid'

const clipId = (c: Clip) => c.slug

/** a channel's clips, most watched first */
export function ClipList({ login, range }: { login: string; range: ClipRange }) {
  const load = useCallback((cursor: unknown) => getClips(login, range, cursor), [login, range])
  const pages = usePages(load, clipId)
  if (pages.first.status === 'error') return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  return (
    <SkeletonReveal isLoading={pages.first.status === 'loading'} skeleton={<StreamSkeleton hasPhoto={false} />}>
      {pages.items.length ? (
        <>
          <ul ref={cardEntrance} className={GRID}>{pages.items.map((c) => <ClipCard key={c.slug} clip={c} login={login} />)}</ul>
          <LoadMore pages={pages} />
        </>
      ) : (
        <EmptyState
          icon="video"
          title={t('no_clips')}
          link={range === 'all' ? { href: PATHS.videos(login), label: t('see_vods') } : { href: PATHS.clips(login, 'all'), label: ui('clipsAllTime') }}
        />
      )}
    </SkeletonReveal>
  )
}

function ClipCard({ clip: c, login }: { clip: Clip; login: string }) {
  return (
    <VideoCard
      href={PATHS.clip(c.slug, login)}
      title={c.title || login}
      thumb={c.thumb}
      length={formatClock(c.length)}
      views={c.views}
      meta={[dateLabel(c.date), c.author && t('clipped_by', { u: c.author })]}
    />
  )
}
