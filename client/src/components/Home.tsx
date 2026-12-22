import type { Channel, Stream } from '../engine'
import { t, ui } from '../i18n'
import type { IconName } from '../icons'
import type { Async } from '../lib/useAsync'
import { useTopCategories } from '../lib/useTopCategories'
import { PATHS } from '../router'
import { CategoryGrid } from './CategoryGrid'
import { HeroCarousel } from './HeroCarousel'
import { Icon } from './Icon'
import { SkeletonReveal } from './SkeletonReveal'

/** Más de esto no cabe en un carrusel que se recorre a mano. */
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
      <LiveSection channels={channels} />

      <nav aria-label={t('nav_categories')} className="grid grid-cols-2 gap-3 px-4 md:grid-cols-4 md:px-14">
        {shortcuts().map((s) => (
          <a key={s.label} href={s.href} className="press flex h-12 items-center justify-between rounded-xl bg-accent px-4 font-medium text-accent-fg hover:bg-accent-hi">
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

/** Mismo molde que HeroCarousel: dos diapositivas del mismo ancho y alto. */
function HeroSkeleton() {
  return (
    <div className="flex gap-4 overflow-hidden p-0.5 px-4 md:px-14">
      {[0, 1].map((i) => (
        <div key={i} className="grid w-[88%] shrink-0 overflow-hidden rounded-2xl bg-surface sm:w-[min(640px,70%)] sm:grid-cols-[1fr_132px]">
          <span className="block aspect-video bg-raised" />
          <span className="flex items-center gap-3 p-3 sm:flex-col sm:justify-end sm:p-4">
            <span className="size-10 shrink-0 rounded-full bg-raised sm:size-14" />
            <span className="h-3 w-24 rounded bg-raised" />
          </span>
        </div>
      ))}
    </div>
  )
}

/** Tus canales en vivo. */
function LiveContent({ channels }: { channels: Async<Channel[]> }) {
  const live = channels.status === 'ready' ? channels.data.flatMap((c): Stream[] => (c.stream ? [c.stream] : [])) : []
  if (!live.length) return null
  return <HeroCarousel label={t('home_followed')} streams={live.slice(0, MAX_LIVE_SLIDES)} />
}
