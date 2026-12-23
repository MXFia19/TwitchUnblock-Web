import { useState } from 'react'
import { cn } from '../lib/cn'

/** transitions.dev toggle (27). decorative: the button around it is the switch */
export function Toggle({ isOn }: { isOn: boolean }) {
  const [seen, setSeen] = useState({ isOn, isTouched: false })
  // otherwise switches that are off play their bounce on mount
  if (seen.isOn !== isOn) setSeen({ isOn, isTouched: true })
  return (
    <span data-on={isOn} className={cn('t-toggle block h-5 w-9 shrink-0 rounded-full p-0.5', seen.isTouched && 'is-init', isOn ? 'bg-accent' : 'bg-line-strong')}>
      <span className="t-toggle-thumb block size-4 rounded-full bg-white shadow-sm" />
    </span>
  )
}
