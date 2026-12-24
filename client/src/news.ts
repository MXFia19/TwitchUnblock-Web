// the author's announcement and poll, the same ones as in the apps
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { installId } from '../../public/assets/js/usage.js'
import { t } from './i18n'
import type { Kind } from './feedback'
import { read, write } from './lib/storage'

const AGAIN_MS = 30 * 60_000
const KEPT_KEY = 'tu_notices'
/** a longer timer would go off at once */
const MAX_WAIT_MS = 24 * 60 * 60_000
/** the worker takes a poll down this long after it ends */
const POLL_STAYS_MS = 24 * 60 * 60_000
const CLOSED_KEYS = { announcement: 'tu_ann_dismissed', poll: 'tu_poll_dismissed' }
const MAX_CLOSED = 20

export type Announcement = { id: string; title: string; message: string; link: string | null; action?: 'bug' | 'idea' | 'feedback'; until: number }
export type Poll = { id: string; question: string; options: string[]; multi: boolean; until: number; ended: boolean }
/** results: only once you voted, or for everyone when it ends */
type PollState = { poll: Poll | null; mine: number[] | null; results: { voters: number; counts: number[] } | null }

type News = PollState & {
  announcement: Announcement | null
  closed: string[]
  /** picked, not sent yet. null: your vote */
  picks: number[] | null
  isEditing: boolean
  isSending: boolean
  /** error, next to the buttons */
  pollNote: string
}

let current: News = {
  announcement: null, poll: null, mine: null, results: null, picks: null, isEditing: false, isSending: false, pollNote: '',
  closed: [...read<string[]>(CLOSED_KEYS.announcement, []), ...read<string[]>(CLOSED_KEYS.poll, [])],
}
const listeners = new Set<() => void>()
function set(next: Partial<News>) {
  current = { ...current, ...next }
  for (const fn of listeners) fn()
}
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useNews = () => useSyncExternalStore(subscribe, () => current)

export const isOver = ({ until }: { until: number }) => until <= Date.now()

export const reportKinds = ({ action }: Announcement): Kind[] => (action === 'feedback' ? ['bug', 'idea'] : action ? [action] : [])

/** for good. a new one still shows */
export function closeNews(what: 'announcement' | 'poll', id: string) {
  write(CLOSED_KEYS[what], [...read<string[]>(CLOSED_KEYS[what], []), id].slice(-MAX_CLOSED))
  set({ closed: [...current.closed, id] })
}

async function ask<T>(path: string, body?: object): Promise<T> {
  const res: Response = await fetch(`${api.API_URL}${path}`, body
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', body: JSON.stringify(body) }
    : { cache: 'no-store' })
  api.noteQuotaHint(res)
  if (!res.ok) throw new Refused(res.status)
  return res.json()
}
class Refused extends Error {
  status: number
  constructor(status: number) { super(String(status)); this.status = status }
}

// ── announcement and poll, in one request ──

type Notices = { announcement: Announcement | null; poll: PollState | null }

async function load(): Promise<Notices> {
  const device = installId()
  try {
    return await ask<Notices>(`/api/notices?p=web&device=${encodeURIComponent(device)}`)
  } catch (e) {
    if (!(e instanceof Refused) || e.status !== 404) throw e
    // a worker from before that route
    const [{ announcement }, poll] = await Promise.all([ask<Notices>('/api/announcement?p=web'), ask<PollState>('/api/poll', { device })])
    return { announcement, poll }
  }
}

let endTimer = 0

function show({ announcement, poll }: Notices) {
  set({ announcement: announcement ?? null })
  // a vote on its way brings its own answer
  if (current.isSending) return
  const state = poll ?? { poll: null, mine: null, results: null }
  set({ ...state, ...(state.poll?.id !== current.poll?.id && { picks: null, isEditing: false, pollNote: '' }) })
  clearTimeout(endTimer)
  // the results come out when it ends
  if (state.poll && !isOver(state.poll)) endTimer = window.setTimeout(() => void refresh(true), Math.min(state.poll.until - Date.now() + 1000, MAX_WAIT_MS))
}

/** the last answer, for the other tabs and the next visit */
type Kept = Notices & { at: number; api: string }

function keep() {
  const { announcement, poll, mine, results } = current
  write(KEPT_KEY, { at: shownAt, api: api.API_URL, announcement, poll: { poll, mine, results } } satisfies Kept)
}

function readKept() {
  const kept = read<Partial<Kept>>(KEPT_KEY, {})
  return kept.api === api.API_URL && kept.at ? (kept as Kept) : null
}

// ── vote ──

export function pick(option: number) {
  const { poll, picks, mine } = current
  if (!poll?.multi) return void vote([option])
  const now = picks ?? mine ?? []
  set({ picks: now.includes(option) ? now.filter((i) => i !== option) : [...now, option], pollNote: '' })
}

export const changeVote = () => set({ isEditing: true, picks: null, pollNote: '' })

export async function vote(choices: number[]) {
  const { poll, isSending } = current
  if (!poll || isSending) return
  set({ isSending: true, picks: choices, pollNote: '' })
  try {
    const state = await ask<PollState>('/api/poll/vote', { device: installId(), pollId: poll.id, choices })
    if (!state.poll) throw new Error('no poll')
    set({ poll: state.poll, mine: state.mine, results: state.results, picks: null, isEditing: false, isSending: false })
    keep()
  } catch (e) {
    const isClosed = e instanceof Refused && e.status === 410
    set({ isSending: false, picks: poll.multi ? choices : null, pollNote: t(isClosed ? 'poll_closed' : 'poll_failed') })
    if (isClosed) void refresh(true)
  }
}

// ── when to ask ──

/** date of the answer on screen */
let shownAt = 0
let isAsking = false

async function refresh(isForced = false) {
  const kept = readKept()
  // the same date too: a vote in another tab keeps it
  if (kept && kept.at >= shownAt) {
    shownAt = kept.at
    const last = kept.poll?.poll
    show(last && last.until + POLL_STAYS_MS <= Date.now() ? { ...kept, poll: null } : kept)
  }
  const { poll } = current
  // it ended while the site was closed. once per poll, even if this clock runs ahead
  const isMissingResults = poll && isOver(poll) && !poll.ended && shownAt < poll.until
  const age = Date.now() - shownAt
  const isFresh = !isForced && !isMissingResults && age >= 0 && age < AGAIN_MS
  // the worker is running out for the day: what is here stays
  if (isAsking || isFresh || api.quotaPaused()) return set({})
  isAsking = true
  try {
    const answer = await load()
    shownAt = Date.now()
    show(answer)
    keep()
  } catch { set({}) } finally { isAsking = false }
}

export function startNews() {
  void refresh()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
}
