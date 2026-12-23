import { useCallback } from 'react'
import { getCollections, type Collection } from '../engine'
import { t, ui } from '../i18n'
import { cardEntrance } from '../lib/cardEntrance'
import { useAsync } from '../lib/useAsync'
import { PATHS } from '../router'
import { EmptyState } from './EmptyState'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'
import { GRID, StreamSkeleton } from './StreamGrid'
import { PILL, VideoCard } from './VideoGrid'

/** a channel's collections. each one opens its first video, and the rest follow */
export function CollectionList({ login }: { login: string }) {
  const lists = useAsync(useCallback(() => getCollections(login), [login]))
  if (lists.status === 'error') return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  return (
    <SkeletonReveal isLoading={lists.status === 'loading'} skeleton={<StreamSkeleton hasPhoto={false} />}>
      {lists.status === 'ready' && (lists.data.length
        ? <ul ref={cardEntrance} className={GRID}>{lists.data.map((c) => <CollectionCard key={c.id} collection={c} />)}</ul>
        : <EmptyState icon="list-video" title={t('no_playlists')} link={{ href: PATHS.videos(login), label: t('see_vods') }} />)}
    </SkeletonReveal>
  )
}

function CollectionCard({ collection: c }: { collection: Collection }) {
  const [first] = c.videos
  if (!first) return null
  return (
    <VideoCard isStack href={PATHS.inCollection(first.id, c.id)} title={c.title} thumb={first.thumb} length="" views={null} meta={[c.description]}>
      <span className={`${PILL} bottom-2 right-2 flex items-center gap-1`}>
        <Icon name="list-video" className="size-3.5" />
        <span aria-hidden="true">{c.total}</span>
        <span className="sr-only">{t('videos_count', { n: c.total })}</span>
      </span>
    </VideoCard>
  )
}
