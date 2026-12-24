// when the account's copies were last read in this browser: a page opened again soon after skips it
import { forget, read, write } from './storage'

const FRESH_MS = 10 * 60_000
const KEYS = { progress: 'tu_sync_pulled', settings: 'tu_prefs_pulled' }
type What = keyof typeof KEYS

export const notePulled = (what: What, userId: string) => write(KEYS[what], { userId, at: Date.now() })
export const forgetPulled = (what: What) => forget(KEYS[what])

export function isPulled(what: What, userId: string) {
  const { userId: owner, at = 0 } = read<{ userId?: string; at?: number }>(KEYS[what], {})
  const age = Date.now() - at
  return owner === userId && age >= 0 && age < FRESH_MS
}
