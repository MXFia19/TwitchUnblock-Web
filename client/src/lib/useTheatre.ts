import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'

/** panels the engine opens over the player and the chat */
export const ENGINE_LAYERS = ['.p-menu:not([popover])', '.emote-picker', '.user-card', '.bot-cmds', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')
/** what Esc closes before leaving theatre mode */
const OPEN_LAYER = `${ENGINE_LAYERS}, .chat-suggest:not([hidden]), dialog[open], [popover="auto"]:popover-open`

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

let latest: ViewTransition | undefined

/** each piece travels to its new place, and both bars leave by their edge (transitions.css) */
function move(change: () => void) {
  const isStill = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (isStill || document.hidden || !document.startViewTransition) return change()
  const root = document.documentElement
  root.setAttribute('data-theatre-move', '')
  const transition = document.startViewTransition(() => flushSync(change))
  latest = transition
  // rejects when another one interrupts it, which then needs the attribute
  transition.ready.catch(() => {})
  void transition.finished.finally(() => { if (latest === transition) root.removeAttribute('data-theatre-move') })
}

/** theatre mode lives on <html>, so css can hide both bars */
export function useTheatre({ isAnimated = false } = {}) {
  const [isTheatre, setIsTheatre] = useState(storedTheatre)
  const change = useCallback((next: (v: boolean) => boolean) => {
    if (isAnimated) move(() => setIsTheatre(next))
    else setIsTheatre(next)
  }, [isAnimated])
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
