import NumberFlow, { type Format } from 'number-flow'
import { lang, t } from '../i18n'
import { COMPACT, formatNumber, PERCENT } from '../lib/format'
import { rollWrites } from '../lib/roll-digits'
import type { EngineChat } from './engine-chat'

type Num = { n: number; format?: Format; suffix?: string }
type Part = string | Num
/** a new id does not roll from the last number */
type Line = { id: string; el: Element | null | undefined; parts: Part[] }
type Kept = { shape: string; digits: HTMLElement; label: HTMLElement; flows: NumberFlow[] }

type Outcome = { id: string; points: number | null; users: number | null }
type Choice = { id: string; votes: number | null }
type Internals = EngineChat & {
  pred: { outcomes: Outcome[] } | null
  hype: { percent: number } | null
  showPrediction: (p: unknown) => void
  renderHype: () => void
  showRaid: (raid: unknown, o: unknown) => void
  paintPredHead: (box?: Element) => void
}
type Cards = NonNullable<EngineChat['cx']> & {
  points: { balance: number | null } | null
  gain: number | null
  tpoll: { totalVotes: number | null; choices: Choice[] } | null
  renderPoints: () => void
  renderPoll: () => void
  renderRewards: () => void
}

const kept = new WeakMap<Element, Map<string, Kept>>()
// rounded, so it only rolls when the number shown changes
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

export function roll(owner: Element, lines: Line[]) {
  const before = kept.get(owner)
  const now = new Map<string, Kept>()
  const changes: { flow: NumberFlow; num: Num }[] = []
  for (const { id, el, parts } of lines) {
    if (!el) continue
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
  // all reads together, so the layout is measured once
  for (const { flow } of changes) flow.willUpdate()
  for (const { flow, num } of changes) {
    Object.assign(flow, { format: num.format, numberSuffix: num.suffix })
    flow.update(num.n)
  }
  for (const { flow } of changes) flow.didUpdate()
}

/** a cloned number is empty, so its text takes its place */
export function flatten(copy: Element) {
  for (const digits of copy.querySelectorAll('.rolling')) digits.replaceWith(digits.nextElementSibling?.textContent ?? '')
}

export function sentence(key: string, num: Num): Part[] {
  const [before, after] = t(key).split('{n}')
  return [before, num, after]
}

export function rollNumbers(root: HTMLElement, view: EngineChat) {
  const chat = view as Internals
  const events = root.querySelector('.chat-events')!
  // the engine makes these elements again, so each new one is told to roll
  const rollTimers = (selector: string) => { for (const el of root.querySelectorAll<HTMLElement>(selector)) rollWrites(el) }

  const showRaid = chat.showRaid.bind(chat)
  chat.showRaid = (raid, o) => { showRaid(raid, o); rollTimers('.raid-count') }

  const paintPredHead = chat.paintPredHead.bind(chat)
  chat.paintPredHead = (box) => { paintPredHead(box); rollTimers('.chat-pred .pred-state') }

  const renderHype = chat.renderHype.bind(chat)
  chat.renderHype = () => {
    renderHype()
    rollTimers('.hype-count')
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
    rollTimers('.chat-tpoll .pred-state')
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

  const renderRewards = cx.renderRewards.bind(cx)
  cx.renderRewards = () => { renderRewards(); rollTimers('[data-cx-cd]') }

  const renderPoints = cx.renderPoints.bind(cx)
  cx.renderPoints = () => {
    renderPoints()
    // the engine shows the "+50" right after a new balance: roll once it is gone
    queueMicrotask(() => {
      const el = root.querySelector('.cx-bal-n')
      const balance = cx.points?.balance
      if (!el || cx.gain || balance == null) return
      roll(el, [{ id: 'balance', el, parts: [{ n: balance, format: balance < 10_000 ? undefined : COMPACT }] }])
    })
  }
}
