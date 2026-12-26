import { useEffect, useState } from 'react'
import { ask, keep, recall } from './keep'

export type Async<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

type Options = {
  everyMs?: number
  /** an answer kept under this name shows at once, and is not asked again while it is recent */
  key?: string
  /** asks again anyway */
  isChecked?: boolean
}

/** `load` must be stable, null waits */
export function useAsync<T>(load: (() => Promise<T>) | null, { everyMs, key, isChecked = false }: Options = {}): Async<T> {
  const [state, setState] = useState<Async<T>>(() => {
    const data = recall<T>(key)
    return data === undefined ? { status: 'loading' } : { status: 'ready', data }
  })
  useEffect(() => {
    if (!load) return
    let isCurrent = true
    const ready = (data: T) => { if (isCurrent) setState((now) => (now.status === 'ready' && now.data === data ? now : { status: 'ready', data })) }
    const get = async () => {
      if (key === undefined) return load()
      if (!isChecked) return ask(key, load)
      const data = await load()
      if (isCurrent) keep(key, data)
      return data
    }
    const before = recall<T>(key)
    if (before !== undefined) ready(before)
    if (before === undefined || isChecked) get().then(ready, () => { if (isCurrent && before === undefined) setState({ status: 'error' }) })
    const timer = everyMs && setInterval(() => {
      if (!document.hidden) get().then(ready, () => {})
    }, everyMs)
    return () => { isCurrent = false; clearInterval(timer) }
  }, [load, everyMs, key, isChecked])
  return state
}
