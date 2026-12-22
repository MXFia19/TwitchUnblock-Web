import { ui } from '../i18n'
import { useTopCategories } from '../lib/useTopCategories'
import { CategoryGrid } from './CategoryGrid'

export function Home() {
  const categories = useTopCategories()
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-10 pt-4 md:pt-6">
      <section aria-labelledby="trending-title" className="px-4 md:px-14">
        <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
        <CategoryGrid categories={categories} />
      </section>
    </div>
  )
}
