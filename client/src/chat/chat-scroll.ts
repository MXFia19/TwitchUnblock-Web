import { t } from '../i18n'
import { cssEase, isStill } from './chat-motion'
import { cssMs } from '../lib/cssMs'
import { roll, sentence } from './chat-numbers'
import type { EngineChat } from './engine-chat'

type Internals = EngineChat & {
  stick: boolean
  pending: number
  scrollToBottom: (force?: boolean) => void
  showResume: () => void
}

const GLIDE_MS = 500
/** a busy chat adds messages on every frame */
const COUNT_EVERY_MS = 300
const MAX_COUNT = 99
const easeOut = (p: number) => 1 - (1 - p) ** 4

/** the new messages pill glides down instead of jumping, and follows what arrives meanwhile */
export function smoothResume(list: HTMLElement, resume: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const jump = chat.scrollToBottom.bind(chat)
  const morph = pillMorph(resume)
  let frame = 0
  let timer = 0
  const bottom = () => list.scrollHeight - list.clientHeight

  const glide = () => {
    // from far away, only the last screen and a half is shown moving
    const from = Math.max(list.scrollTop, bottom() - list.clientHeight * 1.5)
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / GLIDE_MS))
      list.scrollTop = from + (bottom() - from) * easeOut(p)
      if (p < 1) { frame = requestAnimationFrame(step); return }
      frame = 0
      jump(true)
    }
    resume.hidden = true
    frame = requestAnimationFrame(step)
  }

  const count = () => {
    clearTimeout(timer)
    const { pending } = chat
    const num = { n: Math.min(pending, MAX_COUNT), suffix: pending > MAX_COUNT ? '+' : undefined }
    morph(pending > 0, (label) => {
      roll(resume, pending > 0 ? [{ id: 'new', el: label, parts: sentence('chat_new', num) }] : [])
      if (!pending) label.textContent = t('chat_paused')
    })
    resume.hidden = false
    timer = window.setTimeout(() => {
      timer = 0
      if (!resume.hidden && chat.pending !== pending) count()
    }, COUNT_EVERY_MS)
  }
  chat.showResume = () => { if (!frame && (!timer || resume.hidden)) count() }
  chat.scrollToBottom = (force = false) => {
    if (frame) return
    const isNear = bottom() - list.scrollTop < 40
    if (!force || isNear || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return jump(force)
    glide()
  }

  // late images push the last message down, which is not the reader scrolling up
  list.addEventListener('load', () => { if (chat.stick) jump() }, true)

  // the reader takes over
  const stop = () => {
    if (!frame) return
    cancelAnimationFrame(frame)
    frame = 0
    chat.stick = false
    chat.showResume()
  }
  for (const type of ['wheel', 'touchstart', 'pointerdown']) list.addEventListener(type, stop, { passive: true })
}

/** card resize (01) and text swap soft (34): the pill grows with its words, and "chat paused"
 *  melts into the count */
function pillMorph(pill: HTMLElement) {
  const label = pill.querySelector('span')!
  const words = () => label.querySelector<HTMLElement>('.rolling > span:last-child')
  const wordsAt = () => (words()?.getBoundingClientRect().left ?? 0) - label.getBoundingClientRect().left
  let isCount = false
  let moves: Animation[] = []

  return (willCount: boolean, change: (label: HTMLElement) => void) => {
    const isSwap = willCount !== isCount
    isCount = willCount
    if (pill.hidden || isStill()) return change(label)
    // as they look now, halfway through the last change too
    const width = getComputedStyle(label).width
    const left = wordsAt()
    const old = isSwap ? pill.appendChild(leaving(label)) : null
    change(label)
    for (const move of moves) move.cancel()
    const timing = { duration: cssMs('--resize-dur'), easing: cssEase('--resize-ease') }
    moves = [label.animate([{ width }, { width: getComputedStyle(label).width }], timing)]
    if (old) {
      const soft = { duration: cssMs('--text-soft-dur'), easing: cssEase('--text-soft-ease') }
      const gone = { opacity: 0, filter: 'blur(2px)' }
      label.animate([gone, {}], soft)
      old.animate([{}, gone], { ...soft, fill: 'forwards' }).onfinish = () => old.remove()
      return
    }
    // a new digit pushes the words
    const moved = left - wordsAt()
    if (moved) moves.push(words()!.animate([{ transform: `translateX(${moved}px)` }, {}], timing))
  }
}

/** what it said, in its place */
function leaving(label: HTMLElement) {
  const old = document.createElement('span')
  old.className = 'resume-old'
  old.ariaHidden = 'true'
  old.style.left = `${label.offsetLeft}px`
  old.textContent = label.querySelector('.sr-only')?.textContent ?? label.textContent
  return old
}
