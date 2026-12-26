// the window that greets you: ways to help and who built the site
import { useSyncExternalStore } from 'react'
import { read, write } from './lib/storage'
import { isBusy } from './whats-new'

const REPO = 'TwitchUnblock/TwitchUnblock-Web'
export const REPO_URL = `https://github.com/${REPO}`

const KEPT_KEY = 'tu_contributors'
const AGAIN_MS = 24 * 60 * 60_000
const WAIT_MS = 3000

export type Contributor = { id: number; login: string }
type Kept = { at: number; list: Contributor[] }

/** the most active first. empty when GitHub can't be reached */
export async function loadContributors(): Promise<Contributor[]> {
  const kept = read<Kept | null>(KEPT_KEY, null)
  if (kept && Date.now() - kept.at < AGAIN_MS) return kept.list
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/contributors?per_page=100`, { signal: AbortSignal.timeout(WAIT_MS) })
    if (!res.ok) throw new Error(String(res.status))
    const found = (await res.json()) as (Contributor & { type: string })[]
    // GitHub lists this AI as a person
    const list = found.filter((c) => c.type === 'User' && c.login !== 'claude').map(({ id, login }) => ({ id, login }))
    write(KEPT_KEY, { at: Date.now(), list } satisfies Kept)
    return list
  } catch { return kept?.list ?? [] }
}

type Support = { isOpen: boolean; contributors: Contributor[] }
let current: Support = { isOpen: false, contributors: [] }
let next: (() => void) | null = null
const listeners = new Set<() => void>()
function set(change: Partial<Support>) {
  current = { ...current, ...change }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useSupport = () => useSyncExternalStore(subscribe, () => current)

export function openSupport(contributors: Contributor[], onClosed: () => void) {
  next = onClosed
  set({ isOpen: true, contributors })
}

/** called again once it has faded out: only then can another window open */
export function closeSupport() {
  if (current.isOpen) return set({ isOpen: false })
  // a second click while it fades
  if (isBusy()) return
  next?.()
  next = null
}
