import { CategoryGrid } from '../components/CategoryGrid'
import { ui } from '../i18n'
import { useTopCategories } from '../lib/useTopCategories'

/** Todas las categorías en vivo de Twitch, de más a menos espectadores. */
export function Explore() {
  const categories = useTopCategories()
  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <h1 className="mb-1 text-balance text-2xl font-medium">{ui('explore')}</h1>
      <p className="mb-6 text-pretty text-sm text-muted">{ui('exploreSub')}</p>
      <CategoryGrid categories={categories} />
    </div>
  )
}
