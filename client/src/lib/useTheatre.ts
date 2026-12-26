import { useCallback, useEffect, useState } from 'react'
import { glide } from './glide'

export const ENGINE_LAYERS = ['.p-menu:not([popover])', '.emote-picker', '.user-card', '.bot-cmds', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')
const OPEN_LAYER = `${ENGINE_LAYERS}, .chat-suggest:not([hidden]), dialog[open], [popover="auto"]:popover-open`

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

const move = (change: () => void) => (document.fullscreenElement ? change() : glide(change))

/** `isOff`: kept for when the video is back on its page */
export function useTheatre(isOff = false) {
  const [isPicked, setIsPicked] = useState(storedTheatre)
  const isTheatre = isPicked && !isOff
  const change = useCallback((next: (v: boolean) => boolean) => move(() => setIsPicked(next)), [])
  useEffect(() => {
    try { localStorage.setItem(THEATRE_KEY, isPicked ? '1' : '0') } catch { /* no storage */ }
  }, [isPicked])
  useEffect(() => {
    if (!isTheatre) return
    document.documentElement.setAttribute('data-theatre', '')
    // capture: sees the open menu that this Esc closes instead
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement || document.querySelector(OPEN_LAYER)) return
      if (e.target instanceof Element && e.target.closest('input, textarea')) return
      change(() => false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.documentElement.removeAttribute('data-theatre')
      window.removeEventListener('keydown', onKey, true)
    }
  }, [isTheatre, change])
  return [isTheatre, useCallback(() => change((v) => !v), [change])] as const
}
