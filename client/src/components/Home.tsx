import { useCallback, useState, type ReactNode } from 'react'
import { getTopStreams, type Channel, type Stream } from '../engine'
import { lang, t, ui } from '../i18n'
import { inTurns } from '../lib/inTurns'
import { askOnce } from '../lib/keep'
import { soon } from '../lib/mixPages'
import { useAsync, type Async } from '../lib/useAsync'
import { useTopCategories } from '../lib/useTopCategories'
import { useHiddenCategories, useVisibleStreams } from '../lists'
import { kickTopKey, loadKickTop, useRecsOn } from '../recs'
import { PATHS } from '../router'
import { useShownSites, type AnySite } from '../site'
import { CategoryGrid } from './CategoryGrid'
import { ContinueWatching } from './ContinueWatching'
import { HeroCarousel, HeroSkeleton } from './HeroCarousel'
import { HomeRows, StreamRow } from './HomeRows'
import { News } from './News'
import { ScrollMask } from './ScrollMask'
import { SkeletonReveal } from './SkeletonReveal'

const MAX_LIVE_SLIDES = 20
const MAX_KICK_SLIDES = 10
const MAX_ROW = 12

type Props = { channels: Async<Channel[]>; everywhere: Async<Channel[]> }

export function Home({ channels, everywhere }: Props) {
  const sites = useShownSites()
  return sites === 'kick' ? <KickHome followed={everywhere} /> : <TwitchHome key={sites} site={sites} channels={channels} everywhere={everywhere} />
}

/** Kick mixed in, unless it is off */
function TwitchHome({ site, channels, everywhere }: Props & { site: 'twitch' | 'all' }) {
  const hero = useHero(everywhere, site === 'all')
  return (
    <Layout site={site} hero={hero} below={<ContinueWatching />}>
      <HomeRows followed={channels} above={hero.status === 'loading' ? null : hero.streams} popular={hero.popular} kick={hero.kick} />
    </Layout>
  )
}

function KickHome({ followed }: { followed: Async<Channel[]> }) {
  const hero = useKickHero(followed)
  const above = new Set(hero.streams.map((s) => s.login))
  const more = hero.popular.filter((s) => !above.has(s.login)).slice(0, MAX_ROW)
  const hasRow = useRecsOn() && more.length > 0
  return (
    <Layout site="kick" hero={hero}>
      {hasRow && <StreamRow id="liked" title={ui('likedChannels')} streams={more} />}
    </Layout>
  )
}

function Layout({ site, hero, below, children }: { site: AnySite; hero: HeroState; below?: ReactNode; children: ReactNode }) {
  const categories = useTopCategories(false, site)
  return (
    <ScrollMask>
      <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-16 pt-4 md:pt-6">
        <div>
          <News />
          <SkeletonReveal isLoading={hero.status === 'loading'} skeleton={<HeroSkeleton />}>
            <Hero hero={hero} />
          </SkeletonReveal>
          {below}
        </div>

        {children}

        <section aria-labelledby="trending-title" className="px-4 md:px-14">
          <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
          <CategoryGrid site={site} categories={categories} />
        </section>
      </div>
    </ScrollMask>
  )
}

type HeroState = { status: Async<unknown>['status']; streams: Stream[]; popular: Stream[]; /** null until it answers */ kick: Stream[] | null; isTop: boolean }

/** the followed channels that are live, or the most watched in the language */
function useHero(channels: Async<Channel[]>, hasKick: boolean): HeroState {
  // the streams on screen stay when the language changes: only the texts do
  const [language] = useState(lang)
  const load = useCallback(() => getTopStreams(language.split('-')[0]), [language])
  const live = channels.status === 'ready' ? channels.data.flatMap((c): Stream[] => (c.stream ? [c.stream] : [])) : []
  const isTop = channels.status !== 'loading' && !live.length
  const top = useAsync(load, { key: `top:${language}` })
  const loadKick = useCallback(() => {
    const code = language.split('-')[0]
    return soon(askOnce(kickTopKey(code), () => loadKickTop(code)))
  }, [language])
  const kick = useAsync(hasKick ? loadKick : null, { key: `top:kick:${language}` })
  const onKick = useVisibleStreams(hasKick && kick.status === 'ready' ? kick.data : [], channels)
  const hidden = useHiddenCategories()
  const popular = useVisibleStreams(top.status === 'ready' ? top.data : [], channels).filter((s) => !hidden.some((c) => c.id === s.gameId))
  const isKickWaiting = hasKick && kick.status === 'loading'
  const rest = { popular, kick: isKickWaiting ? null : onKick, isTop }
  if (live.length) return { status: 'ready', streams: live.slice(0, MAX_LIVE_SLIDES), ...rest }
  const isWaiting = channels.status === 'loading' || isKickWaiting
  // one site is enough
  const status = isWaiting ? 'loading' : onKick.length && top.status === 'error' ? 'ready' : top.status
  return { status, streams: inTurns(popular, onKick).slice(0, MAX_LIVE_SLIDES), ...rest }
}

function useKickHero(followed: Async<Channel[]>): HeroState {
  const [language] = useState(() => lang().split('-')[0])
  const load = useCallback(() => loadKickTop(language), [language])
  const top = useAsync(load, { key: kickTopKey(language) })
  const live = followed.status === 'ready' ? followed.data.flatMap((c) => c.stream ?? []) : []
  const popular = useVisibleStreams(top.status === 'ready' ? top.data : [], followed)
  const isTop = !live.length
  const streams = isTop ? popular.slice(0, MAX_KICK_SLIDES) : live.slice(0, MAX_LIVE_SLIDES)
  return { status: isTop && followed.status !== 'loading' ? top.status : followed.status, streams, popular, kick: null, isTop }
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
