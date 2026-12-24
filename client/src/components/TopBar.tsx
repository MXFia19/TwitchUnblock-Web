import { t, ui } from '../i18n'
import { useMulti } from '../multi/engine-multi'
import { PATHS } from '../router'
import { isTv } from '../tv/remote'
import { AccountButton } from './AccountButton'
import { DownloadStatus } from './DownloadStatus'
import { Logo } from './Logo'
import { ProjectLinks } from './ProjectLinks'
import { SearchBox } from './SearchBox'

const nav = (videos: string[]) => [
  { page: PATHS.following, href: PATHS.following, label: t('home_followed') },
  { page: PATHS.explore, href: PATHS.explore, label: ui('explore') },
  { page: PATHS.multi(), href: PATHS.multi(videos), label: t('multi_title') },
]

const NAV_LINK = 'font-medium lg:text-lg text-muted transition-colors duration-150 hover:text-fg aria-[current=page]:text-fg'

export function TopBar({ current }: { current: string }) {
  const videos = useMulti().tiles.map((x) => x.key)
  return (
    <header data-chrome className="flex h-16 shrink-0 items-center gap-4 px-4 md:grid md:grid-cols-[minmax(max-content,1fr)_minmax(0,420px)_1fr] md:gap-6 md:px-6">
      <div className="flex min-w-0 items-center gap-6 lg:gap-10">
        {/* centered over the photos of the sidebar, which has this same margin */}
        <a href={PATHS.home} aria-label="TwitchUnblock" className="press grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-fg md:ml-[calc(max(0.75rem,env(safe-area-inset-left))-6px)]">
          <Logo />
        </a>
        <nav data-tour="browse" className="flex shrink-0 items-center gap-4 whitespace-nowrap max-md:hidden lg:gap-6">
          {nav(videos).map((item) => (
            <a key={item.page} href={item.href} aria-current={current === item.page ? 'page' : undefined} className={NAV_LINK}>
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <SearchBox />

      <div className="flex shrink-0 items-center justify-end gap-1">
        <DownloadStatus />
        {!isTv && <ProjectLinks className="mr-1 flex max-lg:hidden" />}
        <div data-tour="account" className="flex items-center gap-1"><AccountButton /></div>
      </div>
    </header>
  )
}
