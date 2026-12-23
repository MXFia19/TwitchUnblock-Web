import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { PATHS } from '../router'
import { AccountButton } from './AccountButton'
import { DownloadStatus } from './DownloadStatus'
import { Logo } from './Logo'
import { MultiLink } from './MultiLink'
import { SearchBox } from './SearchBox'

const nav = () => [
  { href: PATHS.following, label: t('home_followed') },
  { href: PATHS.explore, label: ui('explore') },
]

type Props = { current: string; isMulti: boolean }

export function TopBar({ current, isMulti }: Props) {
  return (
    <header data-chrome className="flex h-16 shrink-0 items-center gap-4 px-4 md:grid md:grid-cols-[minmax(max-content,1fr)_minmax(0,420px)_1fr] md:gap-6 md:px-6">
      <div className="flex min-w-0 items-center gap-6 md:gap-10">
        {/* centered over the photos of the sidebar, which has this same margin */}
        <a href={PATHS.home} aria-label="TwitchUnblock" className="press grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-fg md:ml-[calc(max(0.75rem,env(safe-area-inset-left))-6px)]">
          <Logo />
        </a>
        <nav className="flex shrink-0 items-center gap-6 whitespace-nowrap max-sm:hidden">
          {nav().map((item) => (
            <a
              key={item.href}
              href={item.href}
              aria-current={current === item.href ? 'page' : undefined}
              className={cn(
                'text-lg font-medium text-muted transition-colors duration-150 hover:text-fg',
                'aria-[current=page]:text-fg',
              )}
            >
              {item.label}
            </a>
          ))}
        </nav>
      </div>

      <SearchBox />

      <div className="flex shrink-0 items-center justify-end gap-1">
        <DownloadStatus />
        {/* phones have it at the bottom */}
        <MultiLink isCurrent={isMulti} className="max-sm:hidden" />
        <AccountButton />
      </div>
    </header>
  )
}
