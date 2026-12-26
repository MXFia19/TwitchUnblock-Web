import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { BackupDialog } from './components/BackupDialog'
import { DownloadDialog } from './components/DownloadDialog'
import { FeedbackDialog } from './components/FeedbackDialog'
import { HiddenDialog } from './components/HiddenDialog'
import { Home } from './components/Home'
import { NotificationsDialog } from './components/NotificationsDialog'
import { Sidebar } from './components/Sidebar'
import { TabBar } from './components/TabBar'
import { TopBar } from './components/TopBar'
import { SupportDialog } from './components/SupportDialog'
import { Tour } from './components/Tour'
import { Watch } from './components/Watch'
import { WatchKick } from './components/WatchKick'
import { WatchClip } from './components/WatchClip'
import { WatchVideo } from './components/WatchVideo'
import { WhatsNewDialog } from './components/WhatsNewDialog'
import { CategoryPage } from './pages/CategoryPage'
import { ChannelPage } from './pages/ChannelPage'
import { ConnectDialog } from './components/ConnectDialog'
import { SourcesDialog } from './components/SourcesDialog'
import { Explore } from './pages/Explore'
import { Following } from './pages/Following'
import { MultiLive } from './pages/MultiLive'
import { useConnectDrawer } from './connect'
import { followedLogins, getAccountFollows, playerPrefs, subscribeFollows, subscribePrefs, type Channel } from './engine'
import { askFollowed, followedKey, knownFollows, rememberFollows, withLocal } from './followed'
import { foldSidebar } from './lib/foldSidebar'
import { sortFollowed, useFollowSort } from './lib/sortFollowed'
import { t, useLang } from './i18n'
import { read, write } from './lib/storage'
import { useAsync, type Async } from './lib/useAsync'
import { useKickChannels } from './kick'
import { pinnedFirst, usePinned } from './lists'
import { followsRead } from './push'
import { PATHS, routeOf, useHref, WATCH_PAGES, type Route } from './router'
import { getSession, useSession } from './session'
import { useShownSites } from './site'
import { cn } from './lib/cn'
import { canShrink, useMini } from './mini'

const CHANNELS_EVERY_MS = 60_000

const SIDEBAR_KEY = 'unblock.sidebarCollapsed'

const NAV_OF: Partial<Record<Route['page'], string>> = { home: PATHS.home, following: PATHS.following, explore: PATHS.explore, multi: PATHS.multi() }

async function loadFollowed(userId: string | null, local: string[], hasAccount: boolean) {
  if (!userId) {
    followsRead(null, [])
    return askFollowed(withLocal(hasAccount ? knownFollows() : [], local), hasAccount)
  }
  const { token } = getSession()
  const account = await getAccountFollows(userId).catch(() => null)
  followsRead(userId, account)
  if (account && getSession().token === token) rememberFollows(account)
  return askFollowed(withLocal(account ?? knownFollows(), local), true)
}

// reaches under the sidebar, so nothing is cut on its way
const PAGE = 'min-w-0 flex-1 overflow-y-auto overflow-x-hidden md:-ms-[276px] md:ps-[276px]'

export default function App() {
  // redraws every text when the language changes
  useLang()
  const href = useHref()
  const session = useSession()
  const userId = session.status === 'in' ? session.userId : null
  const local = useSyncExternalStore(subscribeFollows, followedLogins)
  // the extension can follow on Twitch, and then the list loads again
  const { follows } = useConnectDrawer()
  const hasAccount = session.status !== 'out'
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => loadFollowed(userId, local, hasAccount), [userId, local, hasAccount, follows])
  // while Twitch checks the account, the channels it followed last time
  const known = hasAccount && !userId ? knownFollows() : []
  const isWaiting = session.status === 'checking' && !known.length
  const key = userId || isWaiting ? undefined : followedKey(withLocal(known, local), hasAccount)
  const loaded = useAsync(isWaiting ? null : load, { everyMs: CHANNELS_EVERY_MS, key, isChecked: true })
  const pins = usePinned()
  const sort = useFollowSort()
  const kick = useKickChannels()
  const isKickOnly = useShownSites() === 'kick'
  // just signed in: the empty list was the one of nobody
  const [ofNobody, setOfNobody] = useState<Async<Channel[]> | null>(null)
  if (!hasAccount && ofNobody !== loaded) setOfNobody(loaded)
  const isArriving = hasAccount && ofNobody === loaded && loaded.status === 'ready' && !loaded.data.length && !kick.channels.length
  const inOrder = useCallback((list: Channel[]) => pinnedFirst(sortFollowed(list, sort), pins), [sort, pins])
  const channels = useMemo((): Async<Channel[]> => {
    if (isArriving) return { status: 'loading' }
    return loaded.status === 'ready' ? { ...loaded, data: inOrder(loaded.data) } : loaded
  }, [loaded, inOrder, isArriving])
  // only to look at: the rest of the site talks to Twitch about each channel
  const everywhere = useMemo((): Async<Channel[]> => {
    if (isKickOnly) return kick.isLoading ? { status: 'loading' } : { status: 'ready', data: inOrder(kick.channels) }
    const mine = channels.status === 'ready' ? channels.data : []
    if (kick.isLoading && channels.status === 'ready' && !mine.length) return { status: 'loading' }
    if (!kick.channels.length || channels.status === 'loading') return channels
    return { status: 'ready', data: inOrder([...mine, ...kick.channels]) }
  }, [channels, kick.channels, kick.isLoading, inOrder, isKickOnly])
  const route = routeOf(new URL(href, location.origin)) ?? { page: 'home' }
  const mini = useMini()
  const isWatching = canShrink(route.page)
  const watchedHref = isWatching ? href : mini ?? ''
  const watched = watchedHref ? routeOf(new URL(watchedHref, location.origin)) : null
  const login = route.page === 'channel' || route.page === 'videos' || route.page === 'clips' || route.page === 'schedule' ? route.login : null
  const isFollowingHome = useSyncExternalStore(subscribePrefs, () => Boolean(playerPrefs().prefs.followingHome))
  const isFollowing = route.page === 'following' || (route.page === 'home' && isFollowingHome)
  const nav = isFollowing ? PATHS.following : NAV_OF[route.page] ?? ''
  const title = login ? `${login} - TwitchUnblock` : route.page === 'kick' ? `${route.slug} - TwitchUnblock` : route.page === 'multi' ? `${t('multi_title')} - TwitchUnblock` : 'TwitchUnblock'
  useEffect(() => { document.title = title }, [title])
  const [isCollapsed, setIsCollapsed] = useState(() => read<number>(SIDEBAR_KEY, 0) === 1)

  const toggleSidebar = () => {
    write(SIDEBAR_KEY, isCollapsed ? 0 : 1)
    foldSidebar(() => setIsCollapsed(!isCollapsed))
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <TopBar current={nav} />
      <div className="flex min-h-0 flex-1">
        <Sidebar channels={everywhere} twitch={channels} hasKickFailed={kick.hasFailed} login={login} isCollapsed={isCollapsed} onToggle={toggleSidebar} />
        {!isWatching && (
          <main key={isFollowing ? PATHS.following : pageKey(route, href)} className={PAGE}>
            {isFollowing
              ? <Following site={route.page === 'following' ? route.site : 'all'} channels={everywhere} twitch={channels} kick={kick} />
              : <Page route={route} channels={channels} everywhere={everywhere} />}
            {/* so the small video never covers the last cards */}
            {mini && <div className="h-52 max-md:h-32" />}
          </main>
        )}
        {/* always in the same place: moving a video in the page starts it again */}
        {watched && (
          <main key={`watch:${pageKey(watched, watchedHref)}`} data-mini={isWatching ? undefined : ''} role={isWatching ? undefined : 'complementary'} className={cn(PAGE, !isWatching && 'invisible fixed inset-0 z-30')}>
            <Page route={watched} channels={channels} everywhere={everywhere} />
          </main>
        )}
      </div>
      {!WATCH_PAGES.includes(route.page) && <TabBar current={nav} />}
      <DownloadDialog />
      <NotificationsDialog channels={channels} />
      <FeedbackDialog />
      <HiddenDialog />
      <BackupDialog />
      <SupportDialog />
      <Tour />
      <WhatsNewDialog />
      <ConnectDialog />
      <SourcesDialog />
    </div>
  )
}

// a channel's tabs share a key to slide, and a collection to stay in full screen
function pageKey(route: Route, href: string) {
  if (route.page === 'clips' || route.page === 'schedule') return PATHS.videos(route.login)
  if (route.page === 'explore') return PATHS.explore
  if (route.page === 'category') return PATHS.category(route.slug, route.site)
  if (route.page === 'video' && route.collection) return route.collection
  // multi lives on the home page's path
  if (route.page === 'multi') return 'multi'
  return href.split('?')[0]
}

function Page({ route, channels, everywhere }: { route: Route; channels: Async<Channel[]>; everywhere: Async<Channel[]> }) {
  if (route.page === 'channel') return <Watch login={route.login} followed={channels} />
  if (route.page === 'kick') return <WatchKick slug={route.slug} />
  if (route.page === 'videos') return <ChannelPage login={route.login} filter={route.filter} followed={channels} />
  if (route.page === 'clips') return <ChannelPage login={route.login} filter="clips" range={route.range} followed={channels} />
  if (route.page === 'schedule') return <ChannelPage login={route.login} filter="schedule" followed={channels} />
  if (route.page === 'clip') return <WatchClip slug={route.slug} login={route.login} followed={channels} />
  if (route.page === 'video') return <WatchVideo id={route.id} login={route.login} at={route.at} collection={route.collection} followed={channels} />
  if (route.page === 'multi') return <MultiLive videos={route.videos} followed={everywhere} />
  if (route.page === 'explore') return <Explore route={route} followed={everywhere} />
  if (route.page === 'category') return <CategoryPage slug={route.slug} site={route.site} followed={everywhere} />
  return <Home channels={channels} everywhere={everywhere} />
}
