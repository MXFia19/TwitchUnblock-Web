import { isStill } from '../chat/chat-motion'
import { moveItems } from './moveItems'

/** the card fades away, then the rest closes the gap */
export async function hideCard(button: HTMLElement, hide: () => void) {
  const card = button.closest('li')
  // from the keyboard, the next card takes the focus
  const next = button.matches(':focus-visible') ? card?.nextElementSibling ?? card?.previousElementSibling : null
  const fade = isStill() ? null : card?.animate([{}, { opacity: 0, transform: 'scale(0.96)' }], { duration: 150, easing: 'ease-out', fill: 'forwards' })
  await fade?.finished
  moveItems(hide)
  fade?.cancel()
  const target = next?.querySelector('a') ?? next?.querySelector<HTMLElement>('button:enabled')
  target?.focus({ preventScroll: true })
}
