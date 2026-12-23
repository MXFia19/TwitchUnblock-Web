import { t, ui } from '../i18n'
import type { IconName } from '../icons'
import { useMulti } from '../multi/engine-multi'
import { PATHS } from '../router'
import { Icon } from './Icon'

const tabs = (multi: string): { href: string; label: string; icon: IconName }[] => [
  { href: PATHS.home, label: t('nav_discover'), icon: 'radio' },
  { href: PATHS.following, label: t('home_followed'), icon: 'users' },
  { href: PATHS.explore, label: ui('explore'), icon: 'grid-2x2' },
  { href: multi, label: t('multi_title'), icon: 'layout-dashboard' },
]

/** navigation for phones and small tablets */
export function TabBar({ current }: { current: string }) {
  const multi = PATHS.multi(useMulti().tiles.map((x) => x.key))
  return (
    <nav data-tour="browse" className="grid shrink-0 grid-cols-4 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden">
      {tabs(multi).map((tab) => (
        <a
          key={tab.href}
          href={tab.href}
          data-tour={tab.href === PATHS.following ? 'following' : undefined}
          aria-current={current === tab.href ? 'page' : undefined}
          className="flex h-14 flex-col items-center justify-center gap-1 text-xs font-medium text-muted aria-[current=page]:text-accent-hi"
        >
          <Icon name={tab.icon} />
          {tab.label}
        </a>
      ))}
    </nav>
  )
}
