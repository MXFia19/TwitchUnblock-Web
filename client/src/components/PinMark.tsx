import { useLayoutEffect, useRef } from 'react'
import { isStill } from '../chat/chat-motion'
import { cn } from '../lib/cn'
import { ENTER, TIMING } from '../lib/iconSwap'
import { Icon } from './Icon'

/** runs when the value changes, not on the first render. from js: a row that moves down is inserted
 *  again, and that cancels its css transitions */
export function useSwitched(value: boolean, run: () => void) {
  const last = useRef(value)
  useLayoutEffect(() => {
    if (last.current === value) return
    last.current = value
    if (!isStill()) run()
  })
}

/** the filled pin of a pinned channel. always there, so it can leave too */
export function PinMark({ isOn, className }: { isOn: boolean; className?: string }) {
  const mark = useRef<HTMLSpanElement>(null)
  useSwitched(isOn, () => mark.current?.animate(isOn ? ENTER : ENTER.toReversed(), TIMING))
  return (
    <span ref={mark} aria-hidden="true" className={cn('shrink-0', !isOn && 'opacity-0', className)}>
      <Icon name="pin" className="size-full [&_path]:fill-current" />
    </span>
  )
}
