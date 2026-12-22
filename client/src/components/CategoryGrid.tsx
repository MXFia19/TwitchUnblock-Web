import { useState } from 'react'
import type { Category } from '../engine'
import { t, ui } from '../i18n'
import { viewersLabel, viewersShort } from '../lib/format'
import type { Pages } from '../lib/usePages'
import { PATHS } from '../router'
import { LoadMore } from './LoadMore'
import { SkeletonReveal } from './SkeletonReveal'

const GRID = 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 md:gap-4'

/** Categorías en vivo, con skeleton reveal y scroll infinito. */
export function CategoryGrid({ categories }: { categories: Pages<Category> }) {
  return (
    <SkeletonReveal isLoading={categories.first.status === 'loading'} skeleton={<CategorySkeleton />}>
      <CategoryContent categories={categories} />
    </SkeletonReveal>
  )
}

/** Llena la ventana y da renglones completos con 3, 6 y 7 columnas. */
const SKELETON_CARDS = 42

/** Mismas medidas que CategoryCard: portada 3:4, nombre (20 px) y cifra (16 px). */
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
      <ul className={GRID}>
        {categories.items.map((c) => <CategoryCard key={c.id} category={c} />)}
      </ul>
      <LoadMore pages={categories} />
    </>
  )
}

function CategoryCard({ category: c }: { category: Category }) {
  return (
    <li>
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
    </li>
  )
}

/** Portada de categoría; si no carga, queda el fondo del mismo tamaño. */
function Cover({ src }: { src: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (failedSrc === src) return <span className="block aspect-[3/4] w-full" aria-hidden="true" />
  return (
    <img src={src} alt="" loading="lazy" onError={() => setFailedSrc(src)} className="img-edge aspect-[3/4] w-full rounded-xl object-cover" />
  )
}
