import { useCallback } from 'react'
import { CategoryGrid } from '../components/CategoryGrid'
import { EmptyState } from '../components/EmptyState'
import { LoadMore } from '../components/LoadMore'
import { SortButton, type SortOption } from '../components/SortButton'
import { StreamGrid } from '../components/StreamGrid'
import { Tabs } from '../components/Tabs'
import { getLiveStreams, type Channel, type Stream, type StreamSort } from '../engine'
import { t, ui } from '../i18n'
import type { Async } from '../lib/useAsync'
import { usePages } from '../lib/usePages'
import { useTopCategories } from '../lib/useTopCategories'
import { useHiddenCategories, useVisibleStreams } from '../lists'
import { PATHS, replaceUrl, type ExploreRoute, type Sort } from '../router'

type Props = { route: ExploreRoute; followed: Async<Channel[]> }

const sortsOf = (tab: ExploreRoute['tab']): SortOption<Sort>[] => [
  { id: 'VIEWER_COUNT', icon: 'users', label: ui('sortMost') },
  ...(tab === 'live'
    ? [{ id: 'RECENT', icon: 'clock', label: ui('sortRecent') }, { id: 'VIEWER_COUNT_ASC', icon: 'user', label: ui('sortFewest') }] as const
    : [{ id: 'NAME', icon: 'a-arrow-down', label: ui('sortName') }] as const),
]

export function Explore({ route, followed }: Props) {
  const { tab, sort } = route
  const tabs = [
    { href: PATHS.explore, label: t('nav_categories'), isCurrent: tab === 'categories' },
    { href: PATHS.live(), label: ui('liveChannels'), isCurrent: tab === 'live' },
  ]
  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <div className="mb-6 flex items-center gap-3 md:gap-5">
        {/* on phones the bottom bar already says it */}
        <h1 className="text-2xl font-medium max-md:sr-only">{ui('explore')}</h1>
        <div className="min-w-0 flex-1"><Tabs tabs={tabs} label={ui('explore')} /></div>
        <SortButton options={sortsOf(tab)} value={sort} onPick={(next) => replaceUrl((tab === 'live' ? PATHS.live : PATHS.categories)(next))} />
      </div>
      {tab === 'live'
        ? <LiveChannels key={sort} sort={sort as StreamSort} followed={followed} />
        : <Categories key={sort} isByName={sort === 'NAME'} />}
    </div>
  )
}

const Categories = ({ isByName }: { isByName: boolean }) => <CategoryGrid categories={useTopCategories(isByName)} />

const streamId = (s: Stream) => s.login

function LiveChannels({ sort, followed }: { sort: StreamSort; followed: Async<Channel[]> }) {
  const streams = usePages(useCallback((cursor: unknown) => getLiveStreams(sort, cursor), [sort]), streamId, `live:${sort}`)
  const hidden = useHiddenCategories()
  const visible = useVisibleStreams(streams.items, followed).filter((s) => !hidden.some((c) => c.id === s.gameId))
  if (streams.first.status === 'error') return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  return (
    <StreamGrid
      isLoading={streams.first.status === 'loading'}
      streams={visible}
      empty={<EmptyState icon="radio" title={t('no_live')} link={{ href: PATHS.explore, label: ui('exploreCategories') }} />}
      footer={<LoadMore pages={streams} />}
    />
  )
}
