import { useCallback } from 'react'
import { getTopStreams, type Channel, type Stream } from '../engine'
import { t, ui, useLang } from '../i18n'
import type { IconName } from '../icons'
import { useAsync, type Async } from '../lib/useAsync'
import { useTopCategories } from '../lib/useTopCategories'
import { PATHS } from '../router'
import { CategoryGrid } from './CategoryGrid'
import { ContinueWatching } from './ContinueWatching'
import { HeroCarousel, HeroSkeleton } from './HeroCarousel'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'

/** more than this is too long to browse by hand */
const MAX_LIVE_SLIDES = 20

const shortcuts = (): { label: string; href: string; icon: IconName }[] => [
  { label: ui('games'), href: PATHS.explore, icon: 'grid-2x2' },
  { label: 'IRL', href: PATHS.category('just-chatting'), icon: 'message-square' },
  { label: ui('music'), href: PATHS.category('music'), icon: 'radio' },
  { label: 'Esports', href: PATHS.explore, icon: 'users' },
]

type Props = { channels: Async<Channel[]> }

export function Home({ channels }: Props) {
  const categories = useTopCategories()
  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-10 pb-10 pt-4 md:pt-6">
      <div>
        <LiveSection channels={channels} />
        <ContinueWatching />
      </div>

      <nav aria-label={t('nav_categories')} className="grid grid-cols-2 gap-3 px-4 md:px-14 lg:grid-cols-4">
        {shortcuts().map((s) => (
          <a key={s.label} href={s.href} className="press flex h-12 items-center justify-between rounded-xl bg-accent px-4 font-medium shadow-depth text-accent-fg hover:bg-accent-hi">
            {s.label}
            <Icon name={s.icon} className="opacity-80" />
          </a>
        ))}
      </nav>

      <section aria-labelledby="trending-title" className="px-4 md:px-14">
        <h2 id="trending-title" className="mb-4 text-balance text-lg font-medium">{ui('trending')}</h2>
        <CategoryGrid categories={categories} />
      </section>
    </div>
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
  if (!live.length) return <TopLive />
  return <HeroCarousel label={t('home_followed')} streams={live.slice(0, MAX_LIVE_SLIDES)} />
}

function TopLive() {
  const language = useLang()
  const load = useCallback(() => getTopStreams(language.split('-')[0]), [language])
  const top = useAsync(load)
  if (top.status === 'loading') return <HeroSkeleton />
  if (top.status === 'error' || !top.data.length) {
    return (
      <div className="mx-4 rounded-2xl bg-panel px-6 py-12 text-center md:mx-14">
        <h2 className="text-balance font-medium">{top.status === 'error' ? ui('loadFailed') : t('no_live')}</h2>
        <a href={PATHS.explore} className="press mt-5 inline-flex rounded-lg bg-fg px-3 py-1.5 text-sm font-medium text-bg">{ui('exploreCategories')}</a>
      </div>
    )
  }
  return (
    <>
      <h2 className="mb-4 px-4 text-balance text-lg font-medium md:px-14">{t('top')}</h2>
      <HeroCarousel label={t('top')} streams={top.data.slice(0, MAX_LIVE_SLIDES)} />
    </>
  )
}
