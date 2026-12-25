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
import { HomeRows } from './HomeRows'
import { News } from './News'
import { ScrollMask } from './ScrollMask'
import { SkeletonReveal } from './SkeletonReveal'

const MAX_LIVE_SLIDES = 20

type Props = { channels: Async<Channel[]> }

export function Home({ channels }: Props) {
  const categories = useTopCategories()
  const hero = useHero(channels)
  return (
    <ScrollMask>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-16 pt-4 md:pt-6">
        <div>
          <News />
          <SkeletonReveal isLoading={hero.status === 'loading'} skeleton={<HeroSkeleton />}>
            <Hero hero={hero} />
          </SkeletonReveal>
          <ContinueWatching />
        </div>

        <HomeRows followed={channels} above={hero.status === 'loading' ? null : hero.streams} popular={hero.popular} />

        <section aria-labelledby="trending-title" className="px-4 md:px-14">
          <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
          <CategoryGrid site="twitch" categories={categories} />
        </section>
      </div>
    </ScrollMask>
  )
}

type HeroState = { status: Async<unknown>['status']; streams: Stream[]; popular: Stream[]; isTop: boolean }

/** the followed channels that are live, or the most watched in the language */
function useHero(channels: Async<Channel[]>): HeroState {
  // the streams on screen stay when the language changes: only the texts do
  const [language] = useState(lang)
  const load = useCallback(() => getTopStreams(language.split('-')[0]), [language])
  const live = channels.status === 'ready' ? channels.data.flatMap((c): Stream[] => (c.stream ? [c.stream] : [])) : []
  const isTop = channels.status !== 'loading' && !live.length
  const top = useAsync(load, { key: `top:${language}` })
  const hidden = useHiddenCategories()
  const popular = useVisibleStreams(top.status === 'ready' ? top.data : [], channels).filter((s) => !hidden.some((c) => c.id === s.gameId))
  if (live.length) return { status: 'ready', streams: live.slice(0, MAX_LIVE_SLIDES), popular, isTop }
  return { status: channels.status === 'loading' ? 'loading' : top.status, streams: popular.slice(0, MAX_LIVE_SLIDES), popular, isTop }
}

function Hero({ hero: { status, streams, isTop } }: { hero: HeroState }) {
  if (status === 'error' || !streams.length) {
    return (
      <div className="mx-4 rounded-2xl bg-panel px-6 py-12 text-center md:mx-14">
        <h2 className="text-balance font-medium">{status === 'error' ? ui('loadFailed') : t('no_live')}</h2>
        <a href={PATHS.explore} className="press mt-5 inline-flex rounded-full bg-surface px-4 py-1.5 text-sm font-medium shadow-field hover:bg-raised">{ui('exploreCategories')}</a>
      </div>
    )
  }
  if (!isTop) return <HeroCarousel label={t('home_followed')} streams={streams} />
  return (
    <>
      <h2 className="mb-4 px-4 text-balance text-lg font-medium md:px-14">{t('top')}</h2>
      <HeroCarousel label={t('top')} streams={streams} />
    </>
  )
}
