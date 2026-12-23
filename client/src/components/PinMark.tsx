import { useRef } from 'react'
import { cn } from '../lib/cn'
import { ENTER, TIMING } from '../lib/iconSwap'
import { useSwitched } from '../lib/useSwitched'
import { Icon } from './Icon'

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
