// downloads: bridge to the engine (download.js), one at a time, and the window that shows them
import { useSyncExternalStore } from 'react'
import * as dl from '../../public/assets/js/download.js'
import type { RawChapter } from './lib/downloadRange'
export { canStream, control, estimateBytes, formatBytes, isTooBig, pending } from '../../public/assets/js/download.js'

/** what a video offers to download */
export type DownloadSource = {
  title: string
  streamer: string
  links: Record<string, string>
  /** seconds, 0 when unknown */
  length: number
  /** where it is playing */
  position: number
  chapters: Promise<RawChapter[]>
}

export type Plan = {
  duration: number
  /** `original`: the sound Twitch muted, while it lasts */
  segments: { start: number; end: number; original: string | null }[]
}

export type Download = {
  name: string
  state: 'running' | 'stopped' | 'saving' | 'done' | 'cancelled' | 'failed'
  error: 'too-big' | null
  /** stopped before the end, and kept */
  partial: boolean
  bytes: number
  ratio: number
  /** seconds, like the ones below */
  received: number
  length: number
  restored: number
  muted: number
  skipped: number
}

type StartOptions = { plan: Plan; quality: string; start: number; end: number; restore: boolean; title: string; streamer: string }

/** the engine's names, best first */
export const qualitiesOf = (links: Record<string, string>) => dl.qualitiesOf(links) as string[]
/** null when it cannot be read */
export const loadPlan = (url: string) => dl.loadPlan(url) as Promise<Plan | null>
/** asks where to save it, so call it from a click */
export const startDownload = (o: StartOptions) => dl.start(o as Parameters<typeof dl.start>[0])

export const useDownload = () => useSyncExternalStore(dl.subscribe, dl.getDownload) as Download | null

// ── window ──

type DownloadWindow = { isOpen: boolean; source: DownloadSource | null; /** counts openings */ id: number }

let current: DownloadWindow = { isOpen: false, source: null, id: 0 }
const listeners = new Set<() => void>()
const set = (next: Partial<DownloadWindow>) => {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** a pending download shows first. without `source`, only that one */
export function openDownload(source = current.source) {
  dl.control('dismiss')
  set({ isOpen: true, source, id: current.id + 1 })
}
export const closeDownload = () => set({ isOpen: false })
export const useDownloadWindow = () => useSyncExternalStore(subscribe, () => current)
