import { useCallback } from 'react'
import { EmptyState } from '../components/EmptyState'
import { CategoryFollow } from '../components/FollowButton'
import { LiveLanguage } from '../components/LiveLanguage'
import { LoadMore } from '../components/LoadMore'
import { Picture } from '../components/Picture'
import { StreamGrid } from '../components/StreamGrid'
import { getCategoryBySlug, getCategoryStreams, type Category, type Channel, type Stream } from '../engine'
import { t, ui } from '../i18n'
import { getKickCategory, getKickLives } from '../kick'
import { viewersLabel } from '../lib/format'
import { setLiveLanguage, useLiveLanguage } from '../lib/languages'
import { categoryLivesKey } from '../lib/lives'
import { useAsync, type Async } from '../lib/useAsync'
import { usePages } from '../lib/usePages'
import { useVisibleStreams } from '../lists'
import { PATHS } from '../router'
import type { Site } from '../site'

const streamId = (s: Stream) => s.login

type Props = { slug: string; site: Site; followed: Async<Channel[]> }

export function CategoryPage({ slug, site, followed }: Props) {
  const isTwitch = site === 'twitch'
  const name = isTwitch ? slug : `kick:${slug}`
  const findCategory = useCallback(() => (isTwitch ? getCategoryBySlug : getKickCategory)(slug), [isTwitch, slug])
  const category = useAsync(findCategory, { key: `category:${name}` })
  const cat = category.status === 'ready' ? category.data : null
  const language = useLiveLanguage()

  if (category.status === 'ready' && !cat) return <Missing site={site} />
  return (
    <div className="mx-auto max-w-[1600px] px-4 pb-10 pt-4 md:px-14 md:pt-6">
      <CategoryHeader category={cat} />
      <Lives key={language} name={name} category={cat} hasNoCategory={category.status === 'error'} site={site} language={language} followed={followed} />
    </div>
  )
}

type LivesProps = Omit<Props, 'slug'> & { name: string; category: Category | null; hasNoCategory: boolean; language: string | null }

function Lives({ name, category: cat, hasNoCategory, site, language, followed }: LivesProps) {
  const isTwitch = site === 'twitch'
  const load = useCallback((cursor: unknown) => (isTwitch ? getCategoryStreams(cat!.id, cursor, language) : getKickLives('VIEWER_COUNT', cursor, cat!.slug, language)), [cat, isTwitch, language])
  const streams = usePages(cat ? load : null, streamId, categoryLivesKey(name, language))
  const visible = useVisibleStreams(streams.items, followed)

  const hasFailed = hasNoCategory || streams.first.status === 'error'
  const isLoading = !hasFailed && (!cat || streams.first.status === 'loading')
  const wayOut = language && !streams.items.length
    ? { action: { label: t('cat_lang_all'), onClick: () => setLiveLanguage(null) } }
    : { link: { href: PATHS.categories(undefined, site), label: ui('exploreCategories') } }
  return (
    <StreamGrid
      isLoading={isLoading}
      streams={visible}
      empty={hasFailed ? <p className="text-pretty text-sm text-muted">{ui('loadFailed')}</p> : streams.hasMore ? <LoadMore pages={streams} /> : <EmptyState icon="radio" title={streams.items.length ? ui('allHidden') : t('no_live')} {...wayOut} />}
      footer={<LoadMore pages={streams} />}
    />
  )
}

function CategoryHeader({ category: c }: { category: Category | null }) {
  return (
    <header className="mb-8 flex items-end gap-4 max-sm:flex-wrap">
      {c?.box ? (
        <Picture src={c.box} className="img-edge aspect-[3/4] w-20 shrink-0 rounded-xl object-cover md:w-24" />
      ) : (
        <span className="aspect-[3/4] w-20 shrink-0 rounded-xl bg-surface md:w-24" />
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-balance text-2xl font-medium">{c?.name ?? ' '}</h1>
        {c?.viewers != null && <p className="mt-1 text-sm tabular-nums text-muted">{viewersLabel(c.viewers)}</p>}
      </div>
      <div className="flex shrink-0 gap-2 max-sm:w-full sm:ms-auto">
        {c && <CategoryFollow category={c} />}
        <LiveLanguage size="h-9 px-2.5 lg:px-3" />
      </div>
    </header>
  )
}

function Missing({ site }: { site: Site }) {
  return (
    <div className="mx-4 mt-10 rounded-2xl bg-panel px-6 py-12 text-center md:mx-14">
      <h1 className="text-balance font-medium">{t('cat_not_found')}</h1>
      <a href={PATHS.categories(undefined, site)} className="press mt-5 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">{ui('exploreCategories')}</a>
    </div>
  )
}
