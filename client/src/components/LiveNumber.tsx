import NumberFlow from '@number-flow/react'
import { useEffect, useState } from 'react'
import { lang } from '../i18n'
import { COMPACT, formatNumber } from '../lib/format'

// plain text until it changes: a hundred rolling counters from the start froze Safari
export function LiveNumber({ value, isFull }: { value: number; /** 14,457 instead of 14.5K */ isFull?: boolean }) {
  const format = isFull ? undefined : COMPACT
  const [shown, setShown] = useState(value)
  const [isRolling, setRolling] = useState(false)
  useEffect(() => {
    if (value === shown) return
    setRolling(true)
    // it has to render the old number first to roll to the new one
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value, shown])
  // the margin takes back the room its fades add
  // keyed by language: rolling them all at once froze the page
  return isRolling
    ? <NumberFlow key={lang()} value={shown} locales={lang()} format={format} aria-hidden="true" className="-my-[2.5px]" />
    : <span aria-hidden="true">{formatNumber(shown, format)}</span>
}
