// the author's announcement and poll, the same ones as in the apps
import { useSyncExternalStore } from 'react'
import * as api from '../../public/assets/js/api.js'
import { installId } from '../../public/assets/js/usage.js'
import { t } from './i18n'
import type { Kind } from './feedback'
import { read, write } from './lib/storage'

export const REACTIONS = ['👍', '❤️', '🔥', '😂', '👎']

const AGAIN_MS = 5 * 60_000
/** a longer timer would go off at once */
const MAX_WAIT_MS = 24 * 60 * 60_000
const CLOSED_KEYS = { announcement: 'tu_ann_dismissed', poll: 'tu_poll_dismissed' }
const REACTED_KEY = 'tu_ann_reacted'
const MAX_CLOSED = 20
const MAX_REACTED = 10

export type Announcement = { id: string; title: string; message: string; link: string | null; action?: 'bug' | 'idea' | 'feedback'; until: number }
export type Poll = { id: string; question: string; options: string[]; multi: boolean; until: number; ended: boolean }
/** results: only once you voted, or for everyone when it ends */
type PollState = { poll: Poll | null; mine: number[] | null; results: { voters: number; counts: number[] } | null }

type News = PollState & {
  announcement: Announcement | null
  closed: string[]
  reaction: string | null
  /** picked, not sent yet. null: your vote */
  picks: number[] | null
  isEditing: boolean
  isSending: boolean
  /** errors, next to the buttons */
  reactionNote: string
  pollNote: string
}

let current: News = {
  announcement: null, poll: null, mine: null, results: null, reaction: null, picks: null, isEditing: false, isSending: false, reactionNote: '', pollNote: '',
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

// ── announcement ──

const reactions = () => read<Record<string, string>>(REACTED_KEY, {})

async function loadAnnouncement() {
  const { announcement } = await ask<{ announcement: Announcement | null }>('/api/announcement?p=web')
  set({ announcement, reaction: (announcement && reactions()[announcement.id]) ?? null })
}

function saveReaction(id: string, reaction: string | null) {
  const { [id]: _, ...others } = reactions()
  write(REACTED_KEY, Object.fromEntries(Object.entries(reaction ? { ...others, [id]: reaction } : others).slice(-MAX_REACTED)))
  if (current.announcement?.id === id) set({ reaction })
}

let sending = Promise.resolve()
let lastTap = 0

/** shown at once and taken back if refused. the same one again removes it */
export function react(id: string, emoji: string) {
  const before = current.reaction
  const next = before === emoji ? null : emoji
  const tap = ++lastTap
  set({ reactionNote: '' })
  saveReaction(id, next)
  // one after the other: the last tap has to arrive last
  sending = sending.then(async () => {
    try {
      await ask('/api/announcement/react', { announcementId: id, id: installId(), emoji: next })
    } catch {
      if (tap !== lastTap) return
      saveReaction(id, before)
      set({ reactionNote: t('react_failed') })
    }
  })
}

// ── poll ──

let endTimer = 0

async function loadPoll() {
  const state = await ask<PollState>('/api/poll', { device: installId() })
  // a vote on its way brings its own answer
  if (current.isSending) return
  set({ ...state, ...(state.poll?.id !== current.poll?.id && { picks: null, isEditing: false, pollNote: '' }) })
  clearTimeout(endTimer)
  // the results come out when it ends
  if (state.poll && !isOver(state.poll)) endTimer = window.setTimeout(() => void refresh(true), Math.min(state.poll.until - Date.now() + 1000, MAX_WAIT_MS))
}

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
  } catch (e) {
    const isClosed = e instanceof Refused && e.status === 410
    set({ isSending: false, picks: poll.multi ? choices : null, pollNote: t(isClosed ? 'poll_closed' : 'poll_failed') })
    if (isClosed) void refresh(true)
  }
}

// ── when to ask ──

let askedAt = 0

async function refresh(isForced = false) {
  if (!isForced && Date.now() - askedAt < AGAIN_MS) return
  // the worker is running out for the day: what is here stays
  if (api.quotaPaused()) return set({})
  askedAt = Date.now()
  const done = await Promise.allSettled([loadAnnouncement(), loadPoll()])
  if (done.some((d) => d.status === 'rejected')) { askedAt = 0; set({}) }
}

export function startNews() {
  void refresh()
  document.addEventListener('visibilitychange', () => { if (!document.hidden) void refresh() })
}
