import { useLayoutEffect, useRef } from 'react'
import { rollDigits } from '../lib/roll-digits'

/** a timer or a size whose digits roll, the first time from `from` */
export function RollingText({ text, from }: { text: string; from?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    if (from === undefined || el.hasChildNodes()) return rollDigits(el, text)
    rollDigits(el, from)
    // it has to paint the old digits first to roll to the new ones
    const id = requestAnimationFrame(() => rollDigits(el, text))
    return () => cancelAnimationFrame(id)
  }, [text, from])
  return <span ref={ref} />
}
