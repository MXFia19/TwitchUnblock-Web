import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import { startPreview, stopPreview, type Stream } from '../engine'
import { t, ui } from '../i18n'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Icon } from './Icon'
import { Viewers } from './Viewers'
import './hero-carousel.css'

/** Twitch entrega la vista previa en el tamaño que se pida. */
const thumbAt = (url: string, size: string) => url.replace('440x248', size)

/** Dos a cada lado, más un lugar invisible por donde entran y salen. */
const REACH = 3
/** Hasta aquí se adelanta la imagen de las que siguen. */
const PRELOAD = 5
const SWIPE_PX = 40
const MAX_TAGS = 3
/** El video espera a que la tarjeta llegue: al pasar varias, no pide ninguno. */
const PREVIEW_AFTER_MS = 500

/** Lugar respecto al del centro, por el camino más corto: la lista da la vuelta. */
function placeOf(i: number, center: number, total: number) {
  const ahead = (i - center + total) % total
  return ahead > total / 2 ? ahead - total : ahead
}

type Props = { streams: Stream[]; label: string }

/** Directos como en la portada de Twitch: el del centro se reproduce sin sonido
 *  con sus datos al lado, y los vecinos asoman detrás. Flechas (también las
 *  del teclado), clic en un vecino o deslizar. */
export function HeroCarousel({ streams, label }: Props) {
  // Por canal y no por posición: la lista se actualiza y puede reordenarse.
  const [login, setLogin] = useState(streams[0].login)
  const center = Math.max(0, streams.findIndex((s) => s.login === login))
  const move = (step: number) => setLogin(streams[(center + step + streams.length) % streams.length].login)
  const swipe = useSwipe(move)
  const section = useRef<HTMLElement>(null)
  useArrowKeys(section, center, move)

  return (
    <section ref={section} aria-label={label} className="hero relative">
      <div className="hero-stage" {...swipe}>
        {streams.map((s, i) => {
          const place = placeOf(i, center, streams.length)
          return <Slide key={s.login} stream={s} place={place} onPick={() => move(place)} />
        })}
      </div>
      <p className="sr-only" aria-live="polite">{streams[center].name}</p>
      {streams.length > 1 && (
        <>
          <ArrowButton side="left" onClick={() => move(-1)} />
          <ArrowButton side="right" onClick={() => move(1)} />
        </>
      )}
    </section>
  )
}

/** ← y → en toda la página, menos al escribir o con un menú abierto. */
function useArrowKeys(section: RefObject<HTMLElement | null>, center: number, move: (step: number) => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (e.defaultPrevented || e.repeat || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      if (document.activeElement?.closest('input, textarea') || document.querySelector(':popover-open')) return
      e.preventDefault()
      move(e.key === 'ArrowLeft' ? -1 : 1)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  })
  // Si el foco estaba en la tarjeta que se fue, Enter abriría la equivocada.
  useEffect(() => {
    if (!section.current?.contains(document.activeElement) || !document.activeElement?.matches('.hero-link')) return
    section.current.querySelector<HTMLElement>('[data-pos="0"] .hero-link')?.focus({ preventScroll: true })
  }, [section, center])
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

/** Reproduce sin sonido el directo de la tarjeta central, con la vista previa
 *  del motor: 360p, y se detiene sola si no se ve o la pestaña se oculta. */
function usePreview(login: string, isCenter: boolean) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!isCenter || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const timer = setTimeout(() => startPreview(box.current, login), PREVIEW_AFTER_MS)
    return () => { clearTimeout(timer); stopPreview() }
  }, [login, isCenter])
  return box
}

function Slide({ stream: s, place, onPick }: { stream: Stream; place: number; onPick: () => void }) {
  const isCenter = place === 0
  const box = usePreview(s.login, isCenter)
  const hasImage = Boolean(s.thumb) && Math.abs(place) <= PRELOAD
  // Un vecino no abre su canal: pasa al centro.
  const pick = (e: MouseEvent) => {
    if (isCenter) return
    e.preventDefault()
    onPick()
  }
  // `className` fijo: el motor agrega y quita `previewing` en este elemento.
  return (
    <div ref={box} aria-hidden={!isCenter} data-pos={Math.max(-REACH, Math.min(REACH, place))} onClick={pick} className="hero-slide">
      <div className="hero-media">
        {hasImage && <img src={thumbAt(s.thumb, '880x496')} alt="" draggable={false} />}
        <video muted playsInline aria-hidden="true" />
      </div>
      <a
        href={PATHS.channel(s.login)}
        tabIndex={isCenter ? undefined : -1}
        draggable={false}
        className="hero-link outline-none"
      >
        <span className="hero-badge absolute left-3 top-3 rounded-md bg-live px-1.5 py-0.5 text-xs font-medium text-white">{t('live_now')}</span>
        <span className="hero-panel">
          {hasImage && <img src={thumbAt(s.thumb, '80x45')} alt="" draggable={false} className="hero-blur" />}
          <span className="hero-info"><StreamInfo stream={s} /></span>
        </span>
      </a>
      {isCenter && <SoundButton />}
    </div>
  )
}

function StreamInfo({ stream: s }: { stream: Stream }) {
  return (
    <span className="flex h-full flex-col gap-3 overflow-hidden p-3 @min-[40rem]:p-4">
      <span className="flex items-start gap-3">
        <Avatar src={s.avatar} name={s.name} className="size-10 text-base" />
        <span className="min-w-0 flex-1">
          <span title={s.name} className="block truncate text-sm font-medium">{s.name}</span>
          <span title={s.game || undefined} className="block truncate text-xs text-white/70">{s.game || ui('noCategory')}</span>
          <Viewers value={s.viewers} className="mt-1" />
        </span>
      </span>
      <span className="line-clamp-2 text-pretty text-sm [overflow-wrap:anywhere] @min-[40rem]:line-clamp-3">{s.title}</span>
      <span className="flex max-h-6 flex-wrap gap-1.5 overflow-hidden @max-[40rem]:hidden">
        {s.tags.slice(0, MAX_TAGS).map((tag) => (
          <span key={tag} className="max-w-full truncate rounded-full bg-white/15 px-2 py-1 text-xs leading-4">{tag}</span>
        ))}
      </span>
    </span>
  )
}

/** Lo maneja el motor (chanpreview.js): sale con el video y cambia el sonido. */
function SoundButton() {
  return (
    <button type="button" hidden className="hero-sound press absolute left-3 top-[calc(var(--video)*9/16-3.25rem)] grid size-10 place-items-center rounded-full bg-black/60 text-white hover:bg-black/80">
      <Icon name="volume-x" className="is-muted" />
      <Icon name="volume" className="is-on" />
    </button>
  )
}

/** Mismas piezas y medidas que el carrusel ya cargado. */
export function HeroSkeleton() {
  return (
    <div className="hero">
      <div className="hero-stage">
        {[-2, -1, 0, 1, 2].map((place) => <div key={place} data-pos={place} className="hero-slide" />)}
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
      className={`press absolute top-1/2 hidden size-10 -translate-y-1/2 place-items-center rounded-full text-muted outline-none transition-colors duration-150 hover:bg-surface hover:text-fg @min-[40rem]:grid ${isLeft ? 'left-2' : 'right-2'}`}
    >
      <Icon name={isLeft ? 'chevron-left' : 'chevron-right'} />
    </button>
  )
}
