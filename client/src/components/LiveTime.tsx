import { useState, useSyncExternalStore } from 'react'
import { ui } from '../i18n'
import { liveFor } from '../lib/format'
import { RollingText } from './RollingText'

const SECOND_MS = 1000
const LATE_MS = 3000

let now = Date.now()
let isLate = false
const listeners = new Set<() => void>()

// one clock for every card. each one still changes on its own second
setInterval(() => {
  // back from sleep or another app they all change at once, and rolling them together would freeze the page
  isLate = document.hidden || Date.now() - now > LATE_MS
  now = Date.now()
  for (const fn of listeners) fn()
}, SECOND_MS)

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** how long a channel has been live, to the minute */
export function LiveTime({ startedAt }: { startedAt: string }) {
  const text = useSyncExternalStore(subscribe, () => liveFor(startedAt, now))
  const [still, setStill] = useState(text)
  if (isLate && still !== text) setStill(text)
  return (
    <>
      <span className="sr-only">{ui('timeLive')}: </span>
      {/* plain text until it changes, like LiveNumber */}
      {text === still ? text : <span className="[&_number-flow]:-my-[2.5px]"><RollingText from={still} text={text} /></span>}
    </>
  )
}
