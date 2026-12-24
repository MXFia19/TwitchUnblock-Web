import { useLayoutEffect, useRef } from 'react'
import { rollDigits } from '../lib/roll-digits'

/** a timer or a size whose digits roll */
export function RollingText({ text }: { text: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => { if (ref.current) rollDigits(ref.current, text) }, [text])
  return <span ref={ref} />
}
