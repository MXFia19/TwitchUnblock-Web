import { useCallback, useEffect, useState } from 'react'
import { glide } from './glide'

/** panels the engine opens over the player and the chat */
export const ENGINE_LAYERS = ['.p-menu:not([popover])', '.emote-picker', '.user-card', '.bot-cmds', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')
/** what Esc closes before leaving theatre mode */
const OPEN_LAYER = `${ENGINE_LAYERS}, .chat-suggest:not([hidden]), dialog[open], [popover="auto"]:popover-open`

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

// in full screen it changes out of sight
const move = (change: () => void) => (document.fullscreenElement ? change() : glide(change))

/** theatre mode lives on <html>, so css can take both bars out (transitions.css) */
export function useTheatre() {
  const [isTheatre, setIsTheatre] = useState(storedTheatre)
  const change = useCallback((next: (v: boolean) => boolean) => move(() => setIsTheatre(next)), [])
  useEffect(() => {
    try { localStorage.setItem(THEATRE_KEY, isTheatre ? '1' : '0') } catch { /* no storage */ }
    if (!isTheatre) return
    document.documentElement.setAttribute('data-theatre', '')
    // capture: Esc closes any open menu first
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
