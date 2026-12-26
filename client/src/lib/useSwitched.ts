import { useLayoutEffect, useRef } from 'react'
import { isStill } from '../chat/chat-motion'

/** from js: a row that moves down is inserted again, which cancels its css transitions */
export function useSwitched(value: boolean, run: () => void) {
  const last = useRef(value)
  useLayoutEffect(() => {
    if (last.current === value) return
    last.current = value
    if (!isStill()) run()
  })
}
