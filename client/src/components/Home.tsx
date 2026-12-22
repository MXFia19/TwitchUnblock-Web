import { t, ui } from '../i18n'
import type { IconName } from '../icons'
import { useTopCategories } from '../lib/useTopCategories'
import { PATHS } from '../router'
import { CategoryGrid } from './CategoryGrid'
import { Icon } from './Icon'

const shortcuts = (): { label: string; href: string; icon: IconName }[] => [
  { label: ui('games'), href: PATHS.explore, icon: 'grid-2x2' },
  { label: 'IRL', href: PATHS.category('just-chatting'), icon: 'message-square' },
  { label: ui('music'), href: PATHS.category('music'), icon: 'radio' },
  { label: 'Esports', href: PATHS.explore, icon: 'users' },
]

export function Home() {
  const categories = useTopCategories()
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-10 pt-4 md:pt-6">
      <nav aria-label={t('nav_categories')} className="grid grid-cols-2 gap-3 px-4 md:grid-cols-4 md:px-14">
        {shortcuts().map((s) => (
          <a key={s.label} href={s.href} className="press flex h-12 items-center justify-between rounded-xl bg-accent px-4 font-medium text-accent-fg hover:bg-accent-hi">
            {s.label}
            <Icon name={s.icon} className="opacity-80" />
          </a>
        ))}
      </nav>

      <section aria-labelledby="trending-title" className="px-4 md:px-14">
        <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
        <CategoryGrid categories={categories} />
      </section>
    </div>
  )
}
