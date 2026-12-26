import { AnimatePresence, motion, MotionConfig, type Transition } from 'motion/react'
import { formatClock, unfinishedVideos, type UnfinishedVideo } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { removeWatched, useAccountProgress } from '../progress-sync'
import { PATHS } from '../router'
import { VideoPreview } from './CardPreview'
import { Icon } from './Icon'
import { Rail, RAIL_CARD } from './Rail'
import { SiteBadge } from './SiteMark'
import { CARD, CardContent, WatchedBar } from './VideoGrid'

const MAX_VIDEOS = 12
/** transitions.dev: smooth out */
const MOVE: Transition = { duration: 0.25, ease: [0.22, 1, 0.36, 1] }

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
            <Videos videos={videos} />
          </motion.section>
        )}
      </AnimatePresence>
    </MotionConfig>
  )
}

function Videos({ videos }: { videos: UnfinishedVideo[] }) {
  return (
    <Rail id="continue-title" title={t('continue_watching')} className="pt-10">
      <AnimatePresence initial={false} mode="popLayout">
        {videos.map((v) => (
          <motion.li
            key={v.id}
            layout="position"
            // no scale: the row would snap to it as it shrinks
            exit={{ opacity: 0, filter: 'blur(2px)' }}
            className={cn(CARD, RAIL_CARD)}
          >
            <Card video={v} />
          </motion.li>
        ))}
      </AnimatePresence>
    </Rail>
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
      {/* Kick's videos do not play here */}
      <SiteBadge login="" className="bottom-2 right-2 size-5 ring-0 [&>svg]:size-3" />
      <WatchedBar ratio={v.length ? v.at / v.length : 0} />
    </CardContent>
  )
}

function RemoveButton({ video: v }: { video: UnfinishedVideo }) {
  const remove = (button: HTMLElement) => {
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
