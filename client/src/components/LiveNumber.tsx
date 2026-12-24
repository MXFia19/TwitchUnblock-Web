import NumberFlow from '@number-flow/react'
import { useEffect, useState } from 'react'
import { lang } from '../i18n'
import { COMPACT, formatNumber } from '../lib/format'

/** a count of viewers. plain text until it changes, then its digits roll: a page shows a hundred, and
 *  that many rolling counters from the start froze safari */
export function LiveNumber({ value, isFull }: { value: number; /** 14,457 instead of 14.5K */ isFull?: boolean }) {
  const format = isFull ? undefined : COMPACT
  const [shown, setShown] = useState(value)
  const [isRolling, setRolling] = useState(false)
  useEffect(() => {
    if (value === shown) return
    setRolling(true)
    // it needs to be on the page with the old number to roll to the new one
    const id = requestAnimationFrame(() => setShown(value))
    return () => cancelAnimationFrame(id)
  }, [value, shown])
  // the margin takes back the room its fades add, so the text's place stays the same.
  // the key: a new language only rewrites it. rolling them all at once froze the page
  return isRolling
    ? <NumberFlow key={lang()} value={shown} locales={lang()} format={format} aria-hidden="true" className="-my-[2.5px]" />
    : <span aria-hidden="true">{formatNumber(shown, format)}</span>
}
