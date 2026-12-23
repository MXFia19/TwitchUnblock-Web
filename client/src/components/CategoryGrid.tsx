import { useState } from 'react'
import type { Category } from '../engine'
import { t, ui } from '../i18n'
import { cardEntrance } from '../lib/cardEntrance'
import { viewersLabel, viewersShort } from '../lib/format'
import type { Pages } from '../lib/usePages'
import { useVisibleCategories } from '../lists'
import { PATHS } from '../router'
import { HideCategoryButton } from './CardButtons'
import { LoadMore } from './LoadMore'
import { SkeletonReveal } from './SkeletonReveal'

const GRID = 'card-grid grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 md:gap-4'

export function CategoryGrid({ categories }: { categories: Pages<Category> }) {
  return (
    <SkeletonReveal isLoading={categories.first.status === 'loading'} skeleton={<CategorySkeleton />}>
      <CategoryContent categories={categories} />
    </SkeletonReveal>
  )
}

/** fills the window with whole rows of 3, 6 and 7 columns */
const SKELETON_CARDS = 42

/** same measures as CategoryCard */
function CategorySkeleton() {
  return (
    <ul className={GRID}>
      {Array.from({ length: SKELETON_CARDS }, (_, i) => (
        <li key={i}>
          <span className="block aspect-[3/4] rounded-xl bg-surface" />
          <span className="mt-2 block h-5 py-1"><span className="block h-full w-3/4 rounded bg-surface" /></span>
          <span className="block h-4 py-1"><span className="block h-full w-1/3 rounded bg-surface" /></span>
        </li>
      ))}
    </ul>
  )
}

function CategoryContent({ categories }: { categories: Pages<Category> }) {
  const visible = useVisibleCategories(categories.items)
  if (categories.first.status === 'error') {
    return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  }
  if (!categories.items.length) {
    return (
      <div className="rounded-2xl bg-panel px-6 py-10 text-center">
        <p className="text-pretty text-sm text-muted">{t('no_result')}</p>
        <a href={PATHS.explore} className="press mt-4 inline-flex rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg">{ui('exploreCategories')}</a>
      </div>
    )
  }
  return (
    <>
      <ul ref={cardEntrance} data-moves className={GRID}>
        {visible.map((c) => <CategoryCard key={c.id} category={c} />)}
      </ul>
      <LoadMore pages={categories} />
    </>
  )
}

function CategoryCard({ category: c }: { category: Category }) {
  return (
    <li className="group/item relative">
      <a href={PATHS.category(c.slug)} className="group block focus-visible:outline-none">
        <span className="block overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover:ring-accent group-focus-visible:ring-accent">
          <Cover src={c.box} />
        </span>
        <span title={c.name} className="mt-2 block truncate text-sm font-medium">{c.name}</span>
        {c.viewers != null && (
          <span className="flex items-center gap-1.5 text-xs tabular-nums text-subtle">
            <span className="size-2 shrink-0 rounded-full bg-live" aria-hidden="true" />
            <span aria-hidden="true">{viewersShort(c.viewers)}</span>
            <span className="sr-only">{viewersLabel(c.viewers)}</span>
          </span>
        )}
      </a>
      <HideCategoryButton category={c} className="-bottom-2 -right-1.5" />
    </li>
  )
}

function Cover({ src }: { src: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (failedSrc === src) return <span className="block aspect-[3/4] w-full" aria-hidden="true" />
  return (
    <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} className="img-edge aspect-[3/4] w-full rounded-xl object-cover" />
  )
}
