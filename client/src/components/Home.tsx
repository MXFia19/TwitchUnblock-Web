import { useCallback, useState } from 'react'
import { getTopStreams, type Channel, type Stream } from '../engine'
import { lang, t, ui } from '../i18n'
import { useAsync, type Async } from '../lib/useAsync'
import { useTopCategories } from '../lib/useTopCategories'
import { useHiddenCategories, useVisibleStreams } from '../lists'
import { PATHS } from '../router'
import { CategoryGrid } from './CategoryGrid'
import { ContinueWatching } from './ContinueWatching'
import { HeroCarousel, HeroSkeleton } from './HeroCarousel'
import { News } from './News'
import { ScrollMask } from './ScrollMask'
import { SkeletonReveal } from './SkeletonReveal'

/** more than this is too long to browse by hand */
const MAX_LIVE_SLIDES = 20

type Props = { channels: Async<Channel[]> }

export function Home({ channels }: Props) {
  const categories = useTopCategories()
  return (
    <ScrollMask>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-16 pt-4 md:pt-6">
        <div>
          <News />
          <LiveSection channels={channels} />
          <ContinueWatching />
        </div>

        <section aria-labelledby="trending-title" className="px-4 md:px-14">
          <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
          <CategoryGrid categories={categories} />
        </section>
      </div>
    </ScrollMask>
  )
}

function LiveSection({ channels }: { channels: Async<Channel[]> }) {
  return (
    <SkeletonReveal isLoading={channels.status === 'loading'} skeleton={<HeroSkeleton />}>
      <LiveContent channels={channels} />
    </SkeletonReveal>
  )
}

/** your live channels, or the most watched in your language */
function LiveContent({ channels }: { channels: Async<Channel[]> }) {
  const live = channels.status === 'ready' ? channels.data.flatMap((c): Stream[] => (c.stream ? [c.stream] : [])) : []
  if (!live.length) return <TopLive followed={channels} />
  return <HeroCarousel label={t('home_followed')} streams={live.slice(0, MAX_LIVE_SLIDES)} />
}

function TopLive({ followed }: { followed: Async<Channel[]> }) {
  // the streams on screen stay when the language changes: only the texts do
  const [language] = useState(lang)
  const load = useCallback(() => getTopStreams(language.split('-')[0]), [language])
  const top = useAsync(load)
  const hidden = useHiddenCategories()
  const streams = useVisibleStreams(top.status === 'ready' ? top.data : [], followed).filter((s) => !hidden.some((c) => c.id === s.gameId))
  if (top.status === 'loading') return <HeroSkeleton />
  if (top.status === 'error' || !streams.length) {
    return (
      <div className="mx-4 rounded-2xl bg-panel px-6 py-12 text-center md:mx-14">
        <h2 className="text-balance font-medium">{top.status === 'error' ? ui('loadFailed') : t('no_live')}</h2>
        <a href={PATHS.explore} className="press mt-5 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">{ui('exploreCategories')}</a>
      </div>
    )
  }
  return (
    <>
      <h2 className="mb-4 px-4 text-balance text-lg font-medium md:px-14">{t('top')}</h2>
      <HeroCarousel label={t('top')} streams={streams.slice(0, MAX_LIVE_SLIDES)} />
    </>
  )
}
