import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Home } from './components/Home'
import { Sidebar } from './components/Sidebar'
import { TabBar } from './components/TabBar'
import { TopBar } from './components/TopBar'
import { Watch } from './components/Watch'
import { WatchVideo } from './components/WatchVideo'
import { CategoryPage } from './pages/CategoryPage'
import { ChannelPage } from './pages/ChannelPage'
import { Explore } from './pages/Explore'
import { Following } from './pages/Following'
import { followedLogins, getAccountFollows, getChannels, subscribeFollows, type Channel } from './engine'
import { sortFollowed } from './lib/sortFollowed'
import { useLang } from './i18n'
import { useAsync, type Async } from './lib/useAsync'
import { PATHS, routeOf, useHref, type Route } from './router'
import { useSession } from './session'

/** how often streams and viewer counts refresh */
const CHANNELS_EVERY_MS = 60_000

const SIDEBAR_KEY = 'unblock.sidebarCollapsed'

const NAV_OF: Partial<Record<Route['page'], string>> = { home: PATHS.home, following: PATHS.following, explore: PATHS.explore }

/** channels followed on Twitch first, then the ones followed on this device */
async function loadFollowed(userId: string | null, local: string[]) {
  const account = userId ? await getAccountFollows(userId).catch(() => []) : []
  const follows = [...new Set([...account, ...local])]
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
  const load = useCallback(() => loadFollowed(userId, local), [userId, local])
  const channels = useAsync(session.status === 'checking' ? null : load, CHANNELS_EVERY_MS)
  const route = routeOf(new URL(href, location.origin)) ?? { page: 'home' }
  const title = route.page === 'channel' || route.page === 'videos' ? `${route.login} - TwitchUnblock` : 'TwitchUnblock'
  useEffect(() => { document.title = title }, [title])
  const [isCollapsed, setIsCollapsed] = useState(() => localStorage.getItem(SIDEBAR_KEY) === '1')

  const toggleSidebar = () => {
    setIsCollapsed((v) => {
      localStorage.setItem(SIDEBAR_KEY, v ? '0' : '1')
      return !v
    })
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-bg">
      <TopBar current={NAV_OF[route.page] ?? ''} />
      <div className="flex min-h-0 flex-1">
        <Sidebar channels={channels} isCollapsed={isCollapsed} onToggle={toggleSidebar} />
        {/* key: every page starts at the top */}
        <main key={href.split('?')[0]} className="min-w-0 flex-1 overflow-y-auto overflow-x-hidden">
          <Page route={route} channels={channels} />
        </main>
      </div>
      {route.page !== 'channel' && route.page !== 'video' && <TabBar current={NAV_OF[route.page] ?? ''} />}
    </div>
  )
}

function Page({ route, channels }: { route: Route; channels: Async<Channel[]> }) {
  if (route.page === 'channel') return <Watch login={route.login} followed={channels} />
  if (route.page === 'videos') return <ChannelPage login={route.login} filter={route.filter} followed={channels} />
  if (route.page === 'video') return <WatchVideo id={route.id} login={route.login} at={route.at} followed={channels} />
  if (route.page === 'following') return <Following channels={channels} />
  if (route.page === 'explore') return <Explore />
  if (route.page === 'category') return <CategoryPage slug={route.slug} />
  return <Home channels={channels} />
}
