import type { Page } from '../engine'

type Load<T> = (cursor: unknown) => Promise<Page<T>>
type Side<T> = { cursor: unknown; left: T[]; hasMore: boolean }

const WAIT_MS = 3000

/** so a site that hangs does not hold the other */
export const soon = <T>(answer: Promise<T>) => Promise.race([
  answer,
  new Promise<never>((_, fail) => { setTimeout(() => fail(new Error('too slow')), WAIT_MS) }),
])

/** several lists in the same order, as one */
export const mixPages = <T>(loads: Load<T>[], order: (a: T, b: T) => number): Load<T> => async (cursor) => {
  const before = (cursor as Side<T>[] | null) ?? loads.map((): Side<T> => ({ cursor: null, left: [], hasMore: true }))
  const answers = await Promise.allSettled(before.map(async (side, i): Promise<Side<T>> => {
    if (side.left.length || !side.hasMore) return { ...side, left: [...side.left] }
    const page = await loads[i](side.cursor)
    return { cursor: page.cursor, left: [...page.items], hasMore: Boolean(page.cursor) }
  }))
  const failed = answers.filter((a) => a.status === 'rejected')
  // to start, one site is enough
  if (failed.length && (cursor || failed.length === loads.length)) throw failed[0].reason
  const sides = answers.map((a): Side<T> => (a.status === 'fulfilled' ? a.value : { cursor: null, left: [], hasMore: false }))
  // one that brought nothing does not hold the rest
  const isEmpty = new Set(sides.filter((s) => !s.left.length))
  const items: T[] = []
  let last: Side<T> | undefined
  // up to where one runs out: what it brings next may go first
  while (sides.some((s) => s.left.length) && sides.every((s) => s.left.length || !s.hasMore || isEmpty.has(s))) {
    // equal ones take turns
    last = sides.filter((s) => s.left.length).reduce((a, b) => (order(b.left[0], a.left[0]) < (a === last ? 1 : 0) ? b : a))
    items.push(last.left.shift()!)
  }
  return { items, cursor: sides.some((s) => s.left.length || s.hasMore) ? sides : null }
}
