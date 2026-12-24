// numbers the engine writes as text, with digits that roll
import NumberFlow, { type Format } from 'number-flow'
import { lang, t } from '../i18n'
import { COMPACT, formatNumber, PERCENT } from '../lib/format'
import type { EngineChat } from './engine-chat'

type Num = { n: number; format?: Format; suffix?: string }
type Part = string | Num
/** a new `id` is another number: it does not roll from the last one */
type Line = { id: string; el: Element | null | undefined; parts: Part[] }
type Kept = { shape: string; digits: HTMLElement; label: HTMLElement; flows: NumberFlow[] }

type Outcome = { id: string; points: number | null; users: number | null }
type Choice = { id: string; votes: number | null }
type Internals = EngineChat & {
  pred: { outcomes: Outcome[] } | null
  hype: { percent: number } | null
  showPrediction: (p: unknown) => void
  renderHype: () => void
}
type Cards = NonNullable<EngineChat['cx']> & {
  points: { balance: number | null } | null
  gain: number | null
  tpoll: { totalVotes: number | null; choices: Choice[] } | null
  renderPoints: () => void
  renderPoll: () => void
}

const kept = new WeakMap<Element, Map<string, Kept>>()
/** in whole percents, so it only rolls when what it shows changes */
const percent = (ratio: number): Num => ({ n: Math.round(ratio * 100) / 100, format: PERCENT })
const isNum = (part: Part): part is Num => typeof part !== 'string'

function create(shape: string, parts: Part[]): Kept {
  const digits = document.createElement('div')
  digits.className = 'rolling'
  digits.setAttribute('aria-hidden', 'true')
  const label = document.createElement('span')
  label.className = 'sr-only'
  const flows: NumberFlow[] = []
  for (const part of parts) {
    if (!isNum(part)) {
      const words = document.createElement('span')
      words.textContent = part
      digits.append(words)
      continue
    }
    const flow = new NumberFlow()
    Object.assign(flow, { batched: true, locales: lang(), format: part.format, numberSuffix: part.suffix })
    flow.update(part.n)
    flows.push(flow)
    digits.append(flow)
  }
  return { shape, digits, label, flows }
}

/** replaces the text of each line. what `owner` showed last time and is not here is forgotten */
export function roll(owner: Element, lines: Line[]) {
  const before = kept.get(owner)
  const now = new Map<string, Kept>()
  const changes: { flow: NumberFlow; num: Num }[] = []
  for (const { id, el, parts } of lines) {
    if (!el) continue
    // another language or sentence starts over, without rolling
    const shape = lang() + parts.map((part) => (isNum(part) ? '#' : part)).join('')
    const last = before?.get(id)
    const line = last?.shape === shape ? last : create(shape, parts)
    now.set(id, line)
    line.label.textContent = parts.map((part) => (isNum(part) ? formatNumber(part.n, part.format) + (part.suffix ?? '') : part)).join('')
    if (line.digits.parentElement !== el) el.replaceChildren(line.digits, line.label)
    parts.filter(isNum).forEach((num, i) => {
      const flow = line.flows[i]
      if (flow.value !== num.n || flow.numberSuffix !== num.suffix) changes.push({ flow, num })
    })
  }
  kept.set(owner, now)
  // all the reads together, so the layout is measured once
  for (const { flow } of changes) flow.willUpdate()
  for (const { flow, num } of changes) {
    Object.assign(flow, { format: num.format, numberSuffix: num.suffix })
    flow.update(num.n)
  }
  for (const { flow } of changes) flow.didUpdate()
}

/** a cloned number is empty: leave its text */
export function flatten(copy: Element) {
  for (const digits of copy.querySelectorAll('.rolling')) digits.replaceWith(digits.nextElementSibling?.textContent ?? '')
}

/** the number where each language has it */
export function sentence(key: string, num: Num): Part[] {
  const [before, after] = t(key).split('{n}')
  return [before, num, after]
}

/** hype train, prediction, poll and points */
export function rollNumbers(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const events = root.querySelector('.chat-events')!

  const renderHype = chat.renderHype.bind(chat)
  chat.renderHype = () => {
    renderHype()
    const box = events.querySelector('.chat-hype')
    const el = box?.querySelector('.hype-pct')
    if (box) roll(box, el && chat.hype ? [{ id: 'percent', el, parts: [percent(chat.hype.percent)] }] : [])
  }

  const showPrediction = chat.showPrediction.bind(chat)
  chat.showPrediction = (p) => {
    showPrediction(p)
    const box = events.querySelector('.chat-pred')
    if (!box || !chat.pred) return
    const { outcomes } = chat.pred
    const cells = box.querySelectorAll('.pred-label > :last-child')
    const total = Math.max(1, outcomes.reduce((sum, o) => sum + (o.points ?? 0), 0))
    roll(box, outcomes.map((o, i) => {
      const points = o.points ?? 0
      const parts: Part[] = [percent(points / total), ' · ', { n: points, format: COMPACT }]
      if (o.users != null) parts.push(' · ', { n: o.users }, ' 👤')
      return { id: o.id, el: cells[i], parts }
    }))
  }

  if (!chat.cx) return
  const cx = chat.cx as Cards

  const renderPoll = cx.renderPoll.bind(cx)
  cx.renderPoll = () => {
    renderPoll()
    const box = events.querySelector('.chat-tpoll')
    if (!box || !cx.tpoll) return
    const { choices, totalVotes } = cx.tpoll
    const cells = box.querySelectorAll('.pred-label > :last-child')
    const total = Math.max(1, totalVotes ?? choices.reduce((sum, c) => sum + (c.votes ?? 0), 0))
    roll(box, choices.map((c, i) => {
      const parts: Part[] = [percent((c.votes ?? 0) / total)]
      if (c.votes != null) parts.push(' · ', ...sentence('tpoll_votes', { n: c.votes }))
      return { id: c.id, el: cells[i], parts }
    }))
  }

  const renderPoints = cx.renderPoints.bind(cx)
  cx.renderPoints = () => {
    renderPoints()
    // after the "+50" that comes right behind a new balance: it rolls once that is gone
    queueMicrotask(() => {
      const el = root.querySelector('.cx-bal-n')
      const balance = cx.points?.balance
      if (!el || cx.gain || balance == null) return
      roll(el, [{ id: 'balance', el, parts: [{ n: balance, format: balance < 10_000 ? undefined : COMPACT }] }])
    })
  }
}
