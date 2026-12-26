import NumberFlow from 'number-flow'
import { isStill } from '../chat/chat-motion'

type Run = { value: number; places: number; isSixty: boolean }
type Kept = { shape: string; digits: HTMLElement; label: HTMLElement; flows: NumberFlow[]; runs: Run[] }

const kept = new WeakMap<Element, Kept>()
const owned = new WeakSet<Element>()

// 1:04:32 is three numbers, and 3 h 04 keeps its zero
function readRuns(text: string): Run[] {
  return [...text.matchAll(/\d+/g)].map(({ 0: digits, index }) => {
    const before = text[index - 1] ?? ''
    return { value: Number(digits), places: /[:.,]/.test(before) || digits.startsWith('0') ? digits.length : 1, isSixty: before === ':' }
  })
}

function create(text: string, runs: Run[]): Kept {
  const digits = document.createElement('span')
  digits.className = 'rolling'
  digits.setAttribute('aria-hidden', 'true')
  const label = document.createElement('span')
  label.className = 'sr-only'
  const flows = runs.map((run) => {
    const flow = new NumberFlow()
    Object.assign(flow, { batched: true, locales: 'en-US', digits: run.isSixty ? { 1: { max: 5 } } : undefined })
    setRun(flow, run)
    return flow
  })
  text.split(/\d+/).forEach((words, i) => {
    if (words) digits.append(Object.assign(document.createElement('span'), { textContent: words }))
    if (flows[i]) digits.append(flows[i])
  })
  return { shape: shapeOf(text), digits, label, flows, runs }
}

function setRun(flow: NumberFlow, run: Run) {
  flow.format = { useGrouping: false, minimumIntegerDigits: run.places }
  flow.update(run.value)
}

const shapeOf = (text: string) => text.replace(/\d+/g, '#')

/** writes a text whose digits roll to the next ones */
export function rollDigits(el: HTMLElement, text: string) {
  const runs = readRuns(text)
  if (!runs.length) {
    kept.delete(el)
    el.replaceChildren(text)
    return
  }
  const last = kept.get(el)
  const now = last?.shape === shapeOf(text) && last.digits.parentElement === el ? last : create(text, runs)
  now.label.textContent = text
  if (now !== last) {
    kept.set(el, now)
    el.replaceChildren(now.digits, now.label)
    return
  }
  const changed = runs.flatMap((run, i) => (run.value === now.runs[i].value && run.places === now.runs[i].places ? [] : [i]))
  if (!changed.length) return
  // the first number that changes tells if the time goes up or down
  const trend = Math.sign(runs[changed[0]].value - now.runs[changed[0]].value)
  // a finger on the bar needs the time at once, and nobody sees the hidden controls
  const isInstant = isStill() || Boolean(el.closest('.scrubbing')) || el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) === false
  now.runs = runs
  const flows = changed.map((i) => now.flows[i])
  for (const flow of flows) Object.assign(flow, { animated: !isInstant, trend })
  // all reads together, so the layout is measured once
  for (const flow of flows) flow.willUpdate()
  for (const i of changed) setRun(now.flows[i], runs[i])
  for (const flow of flows) flow.didUpdate()
}

/** for the engine's timers: whatever it writes in el rolls */
export function rollWrites(el: HTMLElement | null | undefined) {
  if (!el || owned.has(el)) return
  owned.add(el)
  let text = el.textContent ?? ''
  Object.defineProperty(el, 'textContent', {
    configurable: true,
    get: () => text,
    set: (next: string | null) => {
      if ((next ?? '') === text) return
      text = next ?? ''
      rollDigits(el, text)
    },
  })
  rollDigits(el, text)
}
