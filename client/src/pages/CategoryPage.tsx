import { useCallback } from 'react'
import { HideChannelButton } from '../components/CardButtons'
import { EmptyState } from '../components/EmptyState'
import { LoadMore } from '../components/LoadMore'
import { ON_TITLE, StreamGrid } from '../components/StreamGrid'
import { getCategoryBySlug, getCategoryStreams, type Category, type Channel, type Stream } from '../engine'
import { t, ui } from '../i18n'
import { viewersLabel } from '../lib/format'
import { useAsync, type Async } from '../lib/useAsync'
import { usePages } from '../lib/usePages'
import { isFollowed, useVisibleStreams } from '../lists'
import { PATHS } from '../router'

const streamId = (s: Stream) => s.login

/** /directory/category/just-chatting */
export function CategoryPage({ slug, followed }: { slug: string; followed: Async<Channel[]> }) {
  const findCategory = useCallback(() => getCategoryBySlug(slug), [slug])
  const category = useAsync(findCategory)
  const cat = category.status === 'ready' ? category.data : null
  const load = useCallback((cursor: unknown) => getCategoryStreams(cat!.id, cursor), [cat])
  const streams = usePages(cat ? load : null, streamId)
  const visible = useVisibleStreams(streams.items, followed)

  if (category.status === 'error' || (category.status === 'ready' && !cat)) {
    return <Missing />
  }
  const isLoading = category.status === 'loading' || streams.first.status === 'loading'
  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <CategoryHeader category={cat} />
      <StreamGrid
        isLoading={isLoading}
        streams={visible}
        button={(s) => !isFollowed(followed, s.login) && <HideChannelButton stream={s} className={ON_TITLE} />}
        empty={streams.hasMore ? <LoadMore pages={streams} /> : <EmptyState icon="radio" title={streams.items.length ? ui('allHidden') : t('no_live')} link={{ href: PATHS.explore, label: ui('exploreCategories') }} />}
        footer={<LoadMore pages={streams} />}
      />
    </div>
  )
}

function CategoryHeader({ category: c }: { category: Category | null }) {
  return (
    <header className="mb-8 flex items-end gap-4">
      {c?.box ? (
        <img src={c.box} alt="" className="img-edge aspect-[3/4] w-20 shrink-0 rounded-xl object-cover md:w-24" />
      ) : (
        <span className="aspect-[3/4] w-20 shrink-0 rounded-xl bg-surface md:w-24" />
      )}
      <div className="min-w-0">
        <h1 className="text-balance text-2xl font-medium">{c?.name ?? ' '}</h1>
        {c?.viewers != null && <p className="mt-1 text-sm tabular-nums text-muted">{viewersLabel(c.viewers)}</p>}
      </div>
    </header>
  )
}

function Missing() {
  return (
    <div className="mx-4 mt-10 rounded-2xl bg-panel px-6 py-12 text-center md:mx-14">
      <h1 className="text-balance font-medium">{t('cat_not_found')}</h1>
      <a href={PATHS.explore} className="press mt-5 inline-flex rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg">{ui('exploreCategories')}</a>
    </div>
  )
}
