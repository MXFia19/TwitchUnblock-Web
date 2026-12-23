// json in localStorage. private windows can refuse it
export function read<T>(key: string, fallback: T): T {
  try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T | null) ?? fallback } catch { return fallback }
}

export function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* no storage */ }
}

export function forget(key: string) {
  try { localStorage.removeItem(key) } catch { /* no storage */ }
}
