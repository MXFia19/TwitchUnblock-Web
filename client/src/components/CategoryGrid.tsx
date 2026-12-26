import { useState } from 'react'
import type { Category } from '../engine'
import { t, ui } from '../i18n'
import { isKick } from '../kick'
import { cardEntrance } from '../lib/cardEntrance'
import { viewersLabel, viewersShort } from '../lib/format'
import type { Pages } from '../lib/usePages'
import { useVisibleCategories } from '../lists'
import { PATHS } from '../router'
import type { AnySite } from '../site'
import { LoadMore } from './LoadMore'
import { Picture } from './Picture'
import { SiteBadge } from './SiteMark'
import { SkeletonReveal } from './SkeletonReveal'

const GRID = 'card-grid grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 md:gap-4'

type Props = { categories: Pages<Category>; site: AnySite }

export function CategoryGrid({ categories, site }: Props) {
  return (
    <SkeletonReveal isLoading={categories.first.status === 'loading'} skeleton={<CategorySkeleton />}>
      <CategoryContent categories={categories} site={site} />
    </SkeletonReveal>
  )
}

// whole rows of 3, 6 and 7 columns
const SKELETON_CARDS = 42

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

function CategoryContent({ categories, site }: Props) {
  const visible = useVisibleCategories(categories.items)
  if (categories.first.status === 'error') {
    return <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p>
  }
  if (!categories.items.length) {
    return (
      <div className="rounded-2xl bg-panel px-6 py-10 text-center">
        <p className="text-pretty text-sm text-muted">{t('no_result')}</p>
        <a href={PATHS.categories(undefined, site)} className="press mt-4 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">{ui('exploreCategories')}</a>
      </div>
    )
  }
  return (
    <>
      <ul ref={cardEntrance} data-moves className={GRID}>
        {visible.map((c) => <CategoryCard key={c.id} category={c} hasSite={site === 'all'} />)}
      </ul>
      <LoadMore pages={categories} />
    </>
  )
}

export function CategoryCard({ category: c, hasSite, className }: { category: Category; hasSite?: boolean; className?: string }) {
  return (
    <li className={className}>
      <a href={PATHS.category(c.slug, isKick(c.id) ? 'kick' : 'twitch')} className="group block">
        <span data-accent={isKick(c.id) ? 'kick' : undefined} className="relative block overflow-hidden rounded-xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 group-hover:ring-accent">
          <Cover src={c.box} />
          {hasSite && <SiteBadge login={c.id} className="bottom-1.5 right-1.5 size-5 ring-0 [&>svg]:size-3" />}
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

function Cover({ src }: { src: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (failedSrc === src) return <span className="block aspect-[3/4] w-full" aria-hidden="true" />
  return (
    <Picture src={src} onError={() => setFailedSrc(src)} className="img-edge aspect-[3/4] w-full rounded-xl object-cover" />
  )
}
