import { useSyncExternalStore } from 'react'
import { forget, read, write } from '../lib/storage'

// the file does not fit in localStorage: only its name is there, to show it at once
const NAME_KEY = 'tu_mention_sound'
const STORE = 'sounds'
const FILE_KEY = 'mention'
// mp3 and aac add a little silence to a file of exactly 10 seconds
const MAX_SECONDS = 10.2
const MAX_BYTES = 5_000_000

export type SoundError = 'soundTooLong' | 'soundTooBig' | 'soundUnreadable' | 'soundNotSaved'

let name = read(NAME_KEY, '')
const listeners = new Set<() => void>()
function setName(next: string) {
  name = next
  for (const fn of listeners) fn()
}
window.addEventListener('storage', (e) => { if (e.key === NAME_KEY) setName(read(NAME_KEY, '')) })

export function subscribeSound(fn: () => void) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}
export const useOwnSound = () => useSyncExternalStore(subscribeSound, () => name)

function openDb() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tu_sounds', 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onsuccess = () => resolve(open.result)
    open.onerror = () => reject(open.error)
  })
}

async function inStore<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDb()
  try {
    return await new Promise<T>((resolve, reject) => {
      const work = db.transaction(STORE, mode)
      const request = act(work.objectStore(STORE))
      work.oncomplete = () => resolve(request.result)
      work.onerror = work.onabort = () => reject(work.error)
    })
  } finally { db.close() }
}

const decode = (bytes: ArrayBuffer) => new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes)

/** null when there is none */
export async function ownSound() {
  if (!name) return null
  const bytes = await inStore<ArrayBuffer | undefined>('readonly', (store) => store.get(FILE_KEY))
  return bytes ? decode(bytes) : null
}

export async function setOwnSound(file: File): Promise<SoundError | null> {
  if (file.size > MAX_BYTES) return 'soundTooBig'
  const bytes = await file.arrayBuffer().catch(() => null)
  // decoding empties what it gets
  const sound = bytes && await decode(bytes.slice(0)).catch(() => null)
  if (!sound) return 'soundUnreadable'
  if (sound.duration > MAX_SECONDS) return 'soundTooLong'
  try { await inStore('readwrite', (store) => store.put(bytes, FILE_KEY)) } catch { return 'soundNotSaved' }
  // other tabs only hear about a change, and the name can be the same
  forget(NAME_KEY)
  write(NAME_KEY, file.name)
  setName(file.name)
  return null
}

export function removeOwnSound() {
  forget(NAME_KEY)
  setName('')
  void inStore('readwrite', (store) => store.delete(FILE_KEY)).catch(() => {})
}
