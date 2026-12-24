import { AnimatePresence, motion, MotionConfig, type Transition } from 'motion/react'
import { useCallback, useRef, useState, type RefObject } from 'react'
import { formatClock, unfinishedVideos, type UnfinishedVideo } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { removeWatched, useAccountProgress } from '../progress-sync'
import { PATHS } from '../router'
import { VideoPreview } from './CardPreview'
import { Icon } from './Icon'
import { CARD, CardContent, WatchedBar } from './VideoGrid'

const MAX_VIDEOS = 12
/** transitions.dev: smooth out */
const MOVE: Transition = { duration: 0.25, ease: [0.22, 1, 0.36, 1] }

/** videos left halfway, last watched first */
export function ContinueWatching() {
  useAccountProgress()
  const videos = unfinishedVideos().slice(0, MAX_VIDEOS)
  return (
    <MotionConfig reducedMotion="user" transition={MOVE}>
      <AnimatePresence initial={false}>
        {videos.length > 0 && (
          <motion.section
            aria-labelledby="continue-title"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <Rail videos={videos} />
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

function Rail({ videos }: { videos: UnfinishedVideo[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const { isAtStart, isAtEnd, watch } = useEdges(scroller)
  return (
    <>
      <div className="box-content flex h-9 items-center gap-1 px-4 pt-10 md:px-14">
        <h2 id="continue-title" className="me-auto text-balance text-lg font-medium">{t('continue_watching')}</h2>
        {!(isAtStart && isAtEnd) && (
          <>
            <MoveButton isBack isDisabled={isAtStart} scroller={scroller} />
            <MoveButton isDisabled={isAtEnd} scroller={scroller} />
          </>
        )}
      </div>
      <motion.div
        ref={scroller}
        layoutScroll
        className={cn(
          'snap-x scroll-px-4 overflow-x-auto overscroll-x-contain px-4 pb-1 pt-3 md:scroll-px-14 md:px-14',
          !isAtStart && 'mask-l-from-95%',
          !isAtEnd && 'mask-r-from-95%',
        )}
      >
        <ul ref={watch} className="relative flex w-max gap-4">
          <AnimatePresence initial={false} mode="popLayout">
            {videos.map((v) => (
              <motion.li
                key={v.id}
                layout="position"
                // no scale: the row would snap to it as it shrinks
                exit={{ opacity: 0, filter: 'blur(2px)' }}
                className={cn(CARD, 'w-60 snap-start sm:w-72')}
              >
                <Card video={v} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </motion.div>
    </>
  )
}

function Card({ video: v }: { video: UnfinishedVideo }) {
  return (
    <CardContent
      href={PATHS.video(v.id, '')}
      title={v.title}
      thumb={v.thumb}
      length={v.length ? `${formatClock(v.at)} / ${formatClock(v.length)}` : formatClock(v.at)}
      views={null}
      meta={[v.streamer]}
      preview={<VideoPreview id={v.id} length={v.length} />}
      action={<RemoveButton video={v} />}
    >
      <WatchedBar ratio={v.length ? v.at / v.length : 0} />
    </CardContent>
  )
}

function RemoveButton({ video: v }: { video: UnfinishedVideo }) {
  const remove = (button: HTMLElement) => {
    // the keyboard goes on from the next one
    const card = button.closest('li')
    const next = card?.nextElementSibling ?? card?.previousElementSibling
    next?.querySelector('button')?.focus({ preventScroll: true })
    removeWatched(v.id)
  }
  return (
    <button
      type="button"
      title={ui('removeWatched')}
      aria-label={`${ui('removeWatched')}: ${v.title}`}
      onClick={(e) => remove(e.currentTarget)}
      className="press absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/70 text-white opacity-0 transition-[opacity,background-color,transform] tv:focus-visible:opacity-100 group-hover/card:opacity-100 hover:bg-accent hover:text-accent-fg [@media(hover:none)]:opacity-100"
    >
      <Icon name="x" className="size-4.5" />
    </button>
  )
}

type MoveProps = { isBack?: boolean; isDisabled: boolean; scroller: RefObject<HTMLElement | null> }

/** almost a full window, so the last card seen stays in view. touch screens swipe */
function MoveButton({ isBack, isDisabled, scroller }: MoveProps) {
  const move = () => {
    const el = scroller.current
    if (!el) return
    const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollBy({ left: el.clientWidth * (isBack ? -0.8 : 0.8), behavior: isStill ? 'auto' : 'smooth' })
  }
  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-label={isBack ? ui('previous') : t('next')}
      onClick={move}
      className="press grid size-9 place-items-center rounded-full text-muted transition-colors duration-150 hover:bg-surface hover:text-fg disabled:pointer-events-none disabled:opacity-40 [@media(hover:none)]:hidden"
    >
      <Icon name={isBack ? 'chevron-left' : 'chevron-right'} />
    </button>
  )
}

/** `watch` goes on the list: it also changes when a card leaves */
function useEdges(scroller: RefObject<HTMLElement | null>) {
  const [edges, setEdges] = useState({ isAtStart: true, isAtEnd: true })
  const watch = useCallback((list: HTMLElement | null) => {
    const el = scroller.current ?? list?.parentElement
    if (!list || !el) return
    const measure = () => {
      const at = el.scrollLeft
      const isAtStart = at < 2
      const isAtEnd = at + el.clientWidth > el.scrollWidth - 2
      setEdges((e) => (e.isAtStart === isAtStart && e.isAtEnd === isAtEnd ? e : { isAtStart, isAtEnd }))
    }
    const sizes = new ResizeObserver(measure)
    sizes.observe(el)
    sizes.observe(list)
    el.addEventListener('scroll', measure, { passive: true })
    return () => { sizes.disconnect(); el.removeEventListener('scroll', measure) }
  }, [scroller])
  return { ...edges, watch }
}
