import { useRef } from 'react'
import type { Stream } from '../engine'
import { t, ui } from '../i18n'
import { viewersLabel, viewersShort } from '../lib/format'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Icon } from './Icon'

/** Vista previa más grande que la de la tarjeta (Twitch acepta cualquier tamaño). */
const bigThumb = (url: string) => url.replace('440x248', '880x496')

type Props = { streams: Stream[]; label: string }

/** Carrusel de directos. Desliza con scroll-snap (gesto nativo en
 *  teléfono); las flechas mueven una diapositiva. */
export function HeroCarousel({ streams, label }: Props) {
  const track = useRef<HTMLUListElement>(null)

  const move = (dir: 1 | -1) => {
    const el = track.current
    const slide = el?.firstElementChild as HTMLElement | null
    if (!el || !slide) return
    const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: dir * (slide.offsetWidth + 16), behavior: isReduced ? 'auto' : 'smooth' })
  }

  return (
    <section aria-label={label} className="relative px-4 md:px-14">
      <ul
        ref={track}
        className="flex snap-x snap-mandatory scroll-px-0.5 gap-4 overflow-x-auto p-0.5 [scrollbar-width:none]"
      >
        {streams.map((s, i) => <HeroSlide key={s.login} stream={s} isLazy={i > 2} />)}
      </ul>
      {streams.length > 1 && (
        <>
          <ArrowButton side="left" onClick={() => move(-1)} />
          <ArrowButton side="right" onClick={() => move(1)} />
        </>
      )}
    </section>
  )
}

/** Las tres primeras diapositivas se ven al cargar; el resto carga al acercarse. */
function HeroSlide({ stream: s, isLazy }: { stream: Stream; isLazy: boolean }) {
  return (
    <li className="relative w-[88%] shrink-0 snap-center sm:w-[min(640px,70%)] md:snap-start">
      <a
        href={PATHS.channel(s.login)}
        className="group grid overflow-hidden rounded-2xl bg-surface ring-2 ring-transparent transition-[box-shadow] duration-150 hover:ring-accent focus-visible:outline-none focus-visible:ring-accent sm:grid-cols-[1fr_132px]"
      >
        <span className="relative block aspect-video overflow-hidden bg-raised">
          <img src={bigThumb(s.thumb)} alt="" loading={isLazy ? 'lazy' : undefined} className="size-full object-cover" />
          <span className="absolute left-3 top-3 rounded-md bg-live px-1.5 py-0.5 text-xs font-medium text-white">{t('live_now')}</span>
          <span className="absolute right-3 top-3 rounded-md bg-black/70 px-1.5 py-0.5 font-mono text-xs tabular-nums text-white">
            <span aria-hidden="true">{viewersShort(s.viewers)}</span>
            <span className="sr-only">{viewersLabel(s.viewers)}</span>
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-3 p-3 sm:flex-col sm:justify-end sm:p-4 sm:text-center">
          <Avatar src={s.avatar} name={s.name} isLazy={isLazy} className="size-10 text-base sm:size-14 sm:text-xl" />
          <span className="min-w-0 sm:w-full">
            {/* Nombres de hasta 25 caracteres sin espacios: dos líneas, cortando donde haga falta. */}
            <span title={s.name} className="line-clamp-2 text-sm font-medium [overflow-wrap:anywhere]">{s.name}</span>
            <span title={s.game} className="block truncate text-xs text-muted">{s.game}</span>
          </span>
        </span>
        <span className="sr-only">{s.title}</span>
      </a>
    </li>
  )
}

function ArrowButton({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const isLeft = side === 'left'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isLeft ? ui('previous') : t('next')}
      className={`press absolute top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-fg md:grid ${isLeft ? 'left-2' : 'right-2'}`}
    >
      <Icon name={isLeft ? 'chevron-left' : 'chevron-right'} />
    </button>
  )
}
