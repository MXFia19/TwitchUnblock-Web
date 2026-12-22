import { t, ui } from '../i18n'
import type { IconName } from '../icons'
import { PATHS } from '../router'
import { Icon } from './Icon'

const tabs = (): { href: string; label: string; icon: IconName }[] => [
  { href: PATHS.home, label: t('nav_discover'), icon: 'radio' },
  { href: PATHS.following, label: t('home_followed'), icon: 'users' },
  { href: PATHS.explore, label: ui('explore'), icon: 'grid-2x2' },
]

/** Navegación en teléfono, donde la barra de arriba no tiene lugar para ella. */
export function TabBar({ current }: { current: string }) {
  return (
    <nav className="grid shrink-0 grid-cols-3 border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] sm:hidden">
      {tabs().map((tab) => (
        <a
          key={tab.href}
          href={tab.href}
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
