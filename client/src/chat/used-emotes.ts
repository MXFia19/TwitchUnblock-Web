import { read, write } from '../lib/storage'
import { getSession } from '../session'

const HALF_LIFE_MS = 30 * 24 * 60 * 60 * 1000
const MAX = 300

/** one list per account */
const key = () => {
  const { userId } = getSession()
  return userId ? `tu_used_emotes_${userId}` : null
}

/** the scores are as they were at that time */
type Saved = { at: number; scores: [name: string, score: number][] }

function saved(): Saved {
  const own = key()
  const { at, scores } = own ? read<Partial<Saved>>(own, {}) : {}
  if (!Number.isFinite(at) || !Array.isArray(scores)) return { at: 0, scores: [] }
  return { at: at!, scores: scores.filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])) }
}

/** each name counts once, so a wall of the same emote is one use */
export function countEmotes(names: Set<string>) {
  const own = key()
  if (!own || !names.size) return
  const { at, scores } = saved()
  const now = Date.now()
  const faded = 0.5 ** (Math.max(0, now - at) / HALF_LIFE_MS)
  const next = new Map(scores.map(([name, score]) => [name, score * faded]))
  for (const name of names) next.set(name, (next.get(name) ?? 0) + 1)
  write(own, { at: now, scores: [...next].sort((a, b) => b[1] - a[1]).slice(0, MAX) })
}

/** the most used first */
export const usedEmotes = () => saved().scores.map(([name]) => name)
