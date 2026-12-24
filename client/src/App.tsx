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
import { Tour } from './components/Tour'
import { Watch } from './components/Watch'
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
import { followedLogins, getAccountFollows, getChannels, subscribeFollows, type Channel } from './engine'
import { foldSidebar } from './lib/foldSidebar'
import { sortFollowed } from './lib/sortFollowed'
import { t, useLang } from './i18n'
import { read, write } from './lib/storage'
import { useAsync, type Async } from './lib/useAsync'
import { pinnedFirst, usePinned } from './lists'
import { followsRead } from './push'
import { PATHS, routeOf, useHref, type Route } from './router'
import { useSession } from './session'

/** how often streams and viewer counts refresh */
const CHANNELS_EVERY_MS = 60_000

const SIDEBAR_KEY = 'unblock.sidebarCollapsed'

const NAV_OF: Partial<Record<Route['page'], string>> = { home: PATHS.home, following: PATHS.following, explore: PATHS.explore, multi: PATHS.multi() }

/** the player and chat take the whole height */
const WATCH_PAGES: Route['page'][] = ['channel', 'video', 'clip', 'multi']

/** channels followed on Twitch first, then the ones followed on this device */
async function loadFollowed(userId: string | null, local: string[]) {
  const account = userId ? await getAccountFollows(userId).catch(() => null) : []
  followsRead(userId, account)
  const follows = [...new Set([...(account ?? []), ...local])]
  return sortFollowed(await getChannels(follows), follows)
}

export default function App() {
  // redraws every text when the language changes
  useLang()
  const href = useHref()
  const session = useSession()
  // no list until the saved token is checked
  const userId = session.status === 'in' ? session.userId : null
  const local = useSyncExternalStore(subscribeFollows, followedLogins)
  // the extension can follow on Twitch
  const { follows } = useConnectDrawer()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(() => loadFollowed(userId, local), [userId, local, follows])
  const loaded = useAsync(session.status === 'checking' ? null : load, CHANNELS_EVERY_MS)
  const pins = usePinned()
  const channels = useMemo(() => (loaded.status === 'ready' ? { ...loaded, data: pinnedFirst(loaded.data, pins) } : loaded), [loaded, pins])
  const route = routeOf(new URL(href, location.origin)) ?? { page: 'home' }
  const login = route.page === 'channel' || route.page === 'videos' || route.page === 'clips' || route.page === 'schedule' ? route.login : null
  const title = login ? `${login} - TwitchUnblock` : route.page === 'multi' ? `${t('multi_title')} - TwitchUnblock` : 'TwitchUnblock'
  useEffect(() => { document.title = title }, [title])
  const [isCollapsed, setIsCollapsed] = useState(() => read<number>(SIDEBAR_KEY, 0) === 1)

  const toggleSidebar = () => {
    write(SIDEBAR_KEY, isCollapsed ? 0 : 1)
    foldSidebar(() => setIsCollapsed(!isCollapsed))
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <TopBar current={NAV_OF[route.page] ?? ''} />
      <div className="flex min-h-0 flex-1">
        <Sidebar channels={channels} login={login} isCollapsed={isCollapsed} onToggle={toggleSidebar} />
        {/* it reaches under the sidebar, so nothing is cut on its way */}
        <main key={pageKey(route, href)} className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden md:-ms-[276px] md:ps-[276px]">
          <Page route={route} channels={channels} />
        </main>
      </div>
      {!WATCH_PAGES.includes(route.page) && <TabBar current={NAV_OF[route.page] ?? ''} />}
      <DownloadDialog />
      <NotificationsDialog channels={channels} />
      <FeedbackDialog />
      <HiddenDialog />
      <BackupDialog />
      <Tour />
      <WhatsNewDialog />
      <ConnectDialog />
      <SourcesDialog />
    </div>
  )
}

/** every page starts at the top. a channel's lists are one page, so its tabs slide, and so is a
 *  collection, so full screen stays on from one video to the next */
function pageKey(route: Route, href: string) {
  if (route.page === 'clips' || route.page === 'schedule') return PATHS.videos(route.login)
  if (route.page === 'explore') return PATHS.explore
  if (route.page === 'video' && route.collection) return route.collection
  // on the home page's own path
  if (route.page === 'multi') return 'multi'
  return href.split('?')[0]
}

function Page({ route, channels }: { route: Route; channels: Async<Channel[]> }) {
  if (route.page === 'channel') return <Watch login={route.login} followed={channels} />
  if (route.page === 'videos') return <ChannelPage login={route.login} filter={route.filter} followed={channels} />
  if (route.page === 'clips') return <ChannelPage login={route.login} filter="clips" range={route.range} followed={channels} />
  if (route.page === 'schedule') return <ChannelPage login={route.login} filter="schedule" followed={channels} />
  if (route.page === 'clip') return <WatchClip slug={route.slug} login={route.login} followed={channels} />
  if (route.page === 'video') return <WatchVideo id={route.id} login={route.login} at={route.at} collection={route.collection} followed={channels} />
  if (route.page === 'multi') return <MultiLive videos={route.videos} followed={channels} />
  if (route.page === 'following') return <Following channels={channels} />
  if (route.page === 'explore') return <Explore route={route} followed={channels} />
  if (route.page === 'category') return <CategoryPage slug={route.slug} followed={channels} />
  return <Home channels={channels} />
}
