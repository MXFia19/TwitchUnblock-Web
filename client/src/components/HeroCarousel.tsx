import { useRef, useState, type PointerEvent } from 'react'
import type { Stream } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { Viewers } from './Viewers'
import './hero-carousel.css'

/** Vista previa más grande que la de la tarjeta (Twitch acepta cualquier tamaño). */
const bigThumb = (url: string) => url.replace('440x248', '880x496')

/** Dos a cada lado, más uno invisible por donde entran y salen. */
const REACH = 3
const SWIPE_PX = 40
const MAX_TAGS = 3

/** Lugar respecto al del centro, por el camino más corto: la lista da la vuelta. */
function placeOf(i: number, center: number, total: number) {
  const ahead = (i - center + total) % total
  return ahead > total / 2 ? ahead - total : ahead
}

type Props = { streams: Stream[]; label: string }

/** Directos como en la portada de Twitch: uno al centro con sus datos al lado
 *  y los vecinos asomándose detrás. Flechas, clic en un vecino o deslizar. */
export function HeroCarousel({ streams, label }: Props) {
  // Por canal y no por posición: la lista se actualiza y puede reordenarse.
  const [login, setLogin] = useState(streams[0].login)
  const center = Math.max(0, streams.findIndex((s) => s.login === login))
  const current = streams[center]
  const move = (step: number) => setLogin(streams[(center + step + streams.length) % streams.length].login)
  const swipe = useSwipe(move)

  return (
    <section aria-label={label} className="hero relative">
      <div className="hero-stage" {...swipe}>
        {streams.map((s, i) => {
          const place = placeOf(i, center, streams.length)
          return Math.abs(place) <= REACH && <Slide key={s.login} stream={s} place={place} onPick={() => move(place)} />
        })}
        <CenterCard stream={current} />
      </div>
      <p className="sr-only" aria-live="polite">{current.name}</p>
      {streams.length > 1 && (
        <>
          <ArrowButton side="left" onClick={() => move(-1)} />
          <ArrowButton side="right" onClick={() => move(1)} />
        </>
      )}
    </section>
  )
}

/** Deslizar con el dedo; el toque que termina un deslizamiento no abre el canal. */
function useSwipe(move: (step: number) => void) {
  const startX = useRef<number | null>(null)
  const hasSwiped = useRef(false)
  return {
    onPointerDown: (e: PointerEvent) => {
      hasSwiped.current = false
      startX.current = e.pointerType === 'mouse' ? null : e.clientX
    },
    onPointerUp: (e: PointerEvent) => {
      const dx = startX.current === null ? 0 : e.clientX - startX.current
      startX.current = null
      if (Math.abs(dx) < SWIPE_PX) return
      hasSwiped.current = true
      move(dx < 0 ? 1 : -1)
    },
    onClickCapture: (e: { preventDefault: () => void; stopPropagation: () => void }) => {
      if (!hasSwiped.current) return
      hasSwiped.current = false
      e.preventDefault()
      e.stopPropagation()
    },
  }
}

/** Solo la imagen: lo que se lee y se enfoca es la tarjeta central. */
function Slide({ stream: s, place, onPick }: { stream: Stream; place: number; onPick: () => void }) {
  return (
    <div
      aria-hidden="true"
      data-pos={place}
      onClick={onPick}
      className={cn('hero-slide cursor-pointer overflow-hidden rounded-2xl bg-raised', place === 0 && '@max-[40rem]:rounded-b-none @min-[40rem]:rounded-r-none')}
    >
      {s.thumb && <img src={bigThumb(s.thumb)} alt="" draggable={false} className="size-full object-cover" />}
    </div>
  )
}

/** Enlace sobre el video del centro, con los datos del canal a su derecha (en
 *  teléfono, debajo). Es uno solo para todos: así las cifras ruedan al cambiar. */
function CenterCard({ stream: s }: { stream: Stream }) {
  return (
    <a
      href={PATHS.channel(s.login)}
      draggable={false}
      className="hero-card rounded-2xl ring-2 ring-transparent transition-[box-shadow] duration-150 hover:ring-accent focus-visible:outline-none focus-visible:ring-accent"
    >
      <span className="relative block aspect-video">
        <span className="absolute left-3 top-3 rounded-md bg-live px-1.5 py-0.5 text-xs font-medium text-white">{t('live_now')}</span>
      </span>
      <span className="relative block bg-surface @max-[40rem]:rounded-b-2xl @min-[40rem]:rounded-r-2xl">
        <span className="flex flex-col gap-3 overflow-hidden p-3 @min-[40rem]:absolute @min-[40rem]:inset-0 @min-[40rem]:p-4">
          <span className="flex items-start gap-3">
            <Avatar key={s.login} src={s.avatar} name={s.name} className="size-10 text-base" />
            <span className="min-w-0 flex-1">
              <span title={s.name} className="block truncate text-sm font-medium text-accent-hi">{s.name}</span>
              <span title={s.game || undefined} className="block truncate text-xs text-muted">{s.game || ui('noCategory')}</span>
              <Viewers value={s.viewers} className="mt-1 text-fg" />
            </span>
          </span>
          <span className="line-clamp-2 text-pretty text-sm [overflow-wrap:anywhere] @min-[40rem]:line-clamp-3">{s.title}</span>
          <span className="flex max-h-6 flex-wrap gap-1.5 overflow-hidden @max-[40rem]:hidden">
            {s.tags.slice(0, MAX_TAGS).map((tag) => (
              <span key={tag} className="max-w-full truncate rounded-full bg-raised px-2 py-1 text-xs leading-4 text-muted">{tag}</span>
            ))}
          </span>
        </span>
      </span>
    </a>
  )
}

/** Mismas piezas y medidas que el carrusel ya cargado. */
export function HeroSkeleton() {
  return (
    <div className="hero">
      <div className="hero-stage">
        {[-2, -1, 0, 1, 2].map((place) => <span key={place} data-pos={place} className="hero-slide block rounded-2xl bg-raised" />)}
        <div className="hero-card">
          <span className="block aspect-video" />
          <span className="flex min-h-28 items-start gap-3 bg-surface p-3 @max-[40rem]:rounded-b-2xl @min-[40rem]:rounded-r-2xl @min-[40rem]:p-4">
            <span className="size-10 shrink-0 rounded-full bg-raised" />
            <span className="mt-1 flex-1">
              <span className="block h-3 w-4/5 rounded bg-raised" />
              <span className="mt-2 block h-3 w-1/2 rounded bg-raised" />
            </span>
          </span>
        </div>
      </div>
    </div>
  )
}

function ArrowButton({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  const isLeft = side === 'left'
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={isLeft ? ui('previous') : t('next')}
      className={`press absolute top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-fg @min-[40rem]:grid ${isLeft ? 'left-2' : 'right-2'}`}
    >
      <Icon name={isLeft ? 'chevron-left' : 'chevron-right'} />
    </button>
  )
}
