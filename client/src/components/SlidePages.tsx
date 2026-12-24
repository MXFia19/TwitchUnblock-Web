import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { SLIDE } from '../lib/slide'

/** the button that opened a page leaves with the old one */
const takeFocus = (page: HTMLElement | null) => { if (page?.closest('dialog')?.open) page.focus({ preventScroll: true }) }

type Props = {
  /** goes up each time the drawer opens: its first page does not slide */
  opened: number
  id: string
  /** deeper pages come from the right */
  depth: number
  children: ReactNode
}

/** the pages of a drawer */
export function SlidePages({ opened, id, depth, children }: Props) {
  const [last, setLast] = useState({ id, depth, side: 1 })
  // kept while rendering: the page that leaves needs it too
  if (last.id !== id) setLast({ id, depth, side: depth < last.depth ? -1 : 1 })
  if (!opened) return null
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
      <div key={opened} className="relative">
        <AnimatePresence initial={false} mode="popLayout" custom={last.side}>
          <motion.div key={id} ref={takeFocus} tabIndex={-1} custom={last.side} variants={SLIDE} initial="from" animate="shown" exit="to" className="w-full pt-5 outline-none">
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </MotionConfig>
  )
}
