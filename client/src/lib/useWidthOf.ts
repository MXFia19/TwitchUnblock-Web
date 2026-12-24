import { useLayoutEffect, useRef } from 'react'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from './cssMs'

/** card resize (01): a button's width follows what it says */
export function useWidthOf(value: string | boolean) {
  const button = useRef<HTMLButtonElement>(null)
  const last = useRef({ value, width: '' })
  const move = useRef<Animation>(null)
  // every render: a new language changes it too, and has its own transition
  useLayoutEffect(() => {
    const el = button.current!
    // halfway, when clicked in a row
    const isMoving = move.current?.playState === 'running'
    const isNew = value !== last.current.value
    if (isMoving && !isNew) return
    const from = isMoving ? getComputedStyle(el).width : last.current.width
    move.current?.cancel()
    const { width } = getComputedStyle(el)
    if (isNew && from !== width && !isStill()) {
      move.current = el.animate([{ width: from }, { width }], { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') })
    }
    last.current = { value, width }
  })
  return button
}
