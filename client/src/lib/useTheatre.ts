import { useCallback, useEffect, useState } from 'react'
import { glide } from './glide'

export const ENGINE_LAYERS = ['.p-menu:not([popover])', '.emote-picker', '.user-card', '.bot-cmds', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')
const OPEN_LAYER = `${ENGINE_LAYERS}, .chat-suggest:not([hidden]), dialog[open], [popover="auto"]:popover-open`

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

const move = (change: () => void) => (document.fullscreenElement ? change() : glide(change))

export function useTheatre() {
  const [isTheatre, setIsTheatre] = useState(storedTheatre)
  const change = useCallback((next: (v: boolean) => boolean) => move(() => setIsTheatre(next)), [])
  useEffect(() => {
    try { localStorage.setItem(THEATRE_KEY, isTheatre ? '1' : '0') } catch { /* no storage */ }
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
