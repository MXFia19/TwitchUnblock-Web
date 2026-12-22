import { useEffect, useState } from 'react'

export type Async<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

/** loads on mount, waits on null, and repeats every `everyMs` while the tab is visible.
 *  `load` must be stable */
export function useAsync<T>(load: (() => Promise<T>) | null, everyMs?: number): Async<T> {
  const [state, setState] = useState<Async<T>>({ status: 'loading' })
  useEffect(() => {
    if (!load) return
    let isCurrent = true
    load()
      .then((data) => isCurrent && setState({ status: 'ready', data }))
      .catch(() => isCurrent && setState({ status: 'error' }))
    const timer = everyMs && setInterval(() => {
      if (document.hidden) return
      load().then((data) => isCurrent && setState({ status: 'ready', data })).catch(() => {})
    }, everyMs)
    return () => { isCurrent = false; clearInterval(timer) }
  }, [load, everyMs])
  return state
}
