import { useCallback } from 'react'
import { CategoryGrid } from '../components/CategoryGrid'
import { EmptyState } from '../components/EmptyState'
import { LoadMore } from '../components/LoadMore'
import { SitePills } from '../components/SitePills'
import { SortButton, type SortOption } from '../components/SortButton'
import { StreamGrid } from '../components/StreamGrid'
import { Tabs } from '../components/Tabs'
import { getLiveStreams, type Channel, type Page, type Stream, type StreamSort } from '../engine'
import { t, ui } from '../i18n'
import { getKickLives } from '../kick'
import { mixPages } from '../lib/mixPages'
import type { Async } from '../lib/useAsync'
import { usePages } from '../lib/usePages'
import { useTopCategories } from '../lib/useTopCategories'
import { useHiddenCategories, useVisibleStreams } from '../lists'
import { PATHS, replaceUrl, sortsOf, type ExploreRoute, type Sort } from '../router'
import { rememberSite, useShownSites, type AnySite } from '../site'

type Props = { route: ExploreRoute; followed: Async<Channel[]> }

const sortOption = (id: Sort): SortOption<Sort> => ({
  VIEWER_COUNT: { id, icon: 'users', label: ui('sortMost') },
  RECENT: { id, icon: 'clock', label: ui('sortRecent') },
  VIEWER_COUNT_ASC: { id, icon: 'user', label: ui('sortFewest') },
  NAME: { id, icon: 'a-arrow-down', label: ui('sortName') },
} as const)[id]

export function Explore({ route, followed }: Props) {
  const { tab } = route
  const shown = useShownSites()
  const site = shown === 'all' ? route.site : shown
  const sorts = sortsOf(tab, site)
  const sort = sorts.includes(route.sort) ? route.sort : sorts[0]
  const pathOf = tab === 'live' ? PATHS.live : PATHS.categories
  const pickSite = (next: AnySite) => {
    rememberSite(next)
    replaceUrl(pathOf(sortsOf(tab, next).includes(sort) ? sort : undefined, next))
  }
  const tabs = [
    { href: PATHS.categories(undefined, site), label: t('nav_categories'), isCurrent: tab === 'categories' },
    { href: PATHS.live(undefined, site), label: ui('liveChannels'), isCurrent: tab === 'live' },
  ]
  return (
    <div className="@container mx-auto max-w-[1600px] px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <div className="mb-6 flex items-center gap-3 @max-[56rem]:flex-wrap md:gap-5">
        {/* on phones the bottom bar already says it */}
        <h1 className="text-2xl font-medium max-md:sr-only @max-md:sr-only">{ui('explore')}</h1>
        {/* wide enough to push the switch to its own row */}
        <div className="min-w-0 flex-1 @max-[56rem]:basis-1/2"><Tabs tabs={tabs} label={ui('explore')} /></div>
        {shown === 'all' && (
          <div className="w-64 shrink-0 @max-[56rem]:order-1 @max-md:w-full">
            <SitePills name="explore-site" ids={['all', 'twitch', 'kick']} value={site} onPick={pickSite} />
          </div>
        )}
        <SortButton options={sorts.map(sortOption)} value={sort} onPick={(next) => replaceUrl(pathOf(next, site))} />
      </div>
      {tab === 'live'
        ? <LiveChannels key={`${site}:${sort}`} site={site} sort={sort as StreamSort} followed={followed} />
        : <Categories key={`${site}:${sort}`} site={site} isByName={sort === 'NAME'} />}
    </div>
  )
}

const Categories = ({ isByName, site }: { isByName: boolean; site: AnySite }) => <CategoryGrid site={site} categories={useTopCategories(isByName, site)} />

const streamId = (s: Stream) => s.login

type Load = (sort: StreamSort, cursor: unknown) => Promise<Page<Stream>>
const LOADS: Record<AnySite, Load> = {
  twitch: getLiveStreams,
  kick: getKickLives,
  all: (sort, cursor) => mixPages<Stream>(
    [(c) => getLiveStreams(sort, c), (c) => getKickLives(sort, c)],
    (a, b) => (sort === 'VIEWER_COUNT_ASC' ? a.viewers - b.viewers : b.viewers - a.viewers),
  )(cursor),
}

function LiveChannels({ site, sort, followed }: { site: AnySite; sort: StreamSort; followed: Async<Channel[]> }) {
  const load = useCallback((cursor: unknown) => LOADS[site](sort, cursor), [site, sort])
  const streams = usePages(load, streamId, site === 'twitch' ? `live:${sort}` : `${site}:live:${sort}`)
  const hidden = useHiddenCategories()
  const visible = useVisibleStreams(streams.items, followed).filter((s) => !hidden.some((c) => c.id === s.gameId))
  if (streams.first.status === 'error') return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  return (
    <StreamGrid
      isLoading={streams.first.status === 'loading'}
      hasSites={site === 'all'}
      streams={visible}
      empty={<EmptyState icon="radio" title={t('no_live')} link={{ href: PATHS.categories(undefined, site), label: ui('exploreCategories') }} />}
      footer={<LoadMore pages={streams} />}
    />
  )
}
