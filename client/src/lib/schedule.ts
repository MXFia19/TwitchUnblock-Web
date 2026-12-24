import { timeLabel, type Schedule, type ScheduledStream } from '../engine'
import { lang, t } from '../i18n'

const HOUR_MS = 3_600_000
const DAY_MS = 24 * HOUR_MS

/** not over yet. without a known end, it lasts an hour */
export const upcomingStreams = (s: Schedule) => s.segments.filter((g) => (g.end ?? g.start + HOUR_MS) > Date.now())

/** the tab only shows when there is something in it */
export const hasSchedule = (s: Schedule) => s.vacation !== null || upcomingStreams(s).length > 0

const midnight = (ms: number) => new Date(ms).setHours(0, 0, 0, 0)
const format = (ms: number, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang(), options).format(ms)

/** today, tomorrow, Friday, or Friday 9 Jan from a week on */
function dayLabel(ms: number) {
  const days = Math.round((midnight(ms) - midnight(Date.now())) / DAY_MS)
  if (days === 0) return t('sched_today')
  if (days === 1) return t('sched_tomorrow')
  return format(ms, days > 1 && days < 7 ? { weekday: 'long' } : { weekday: 'long', day: 'numeric', month: 'short' })
}

// the number and its unit stay on one line
const unit = (n: number, name: 'hour' | 'minute') => (n ? new Intl.NumberFormat(lang(), { style: 'unit', unit: name }).format(n).replace(' ', '\u00a0') : '')

/** 3 h, or 3 h 30 min */
function lengthLabel(ms: number) {
  const minutes = Math.round(ms / 60_000)
  return [unit(Math.floor(minutes / 60), 'hour'), unit(minutes % 60, 'minute')].filter(Boolean).join(' ')
}

/** Tomorrow · 20:00 – 23:00 · 3 h */
export function whenLabel({ start, end }: ScheduledStream) {
  const day = dayLabel(start)
  const from = `${day.charAt(0).toLocaleUpperCase(lang())}${day.slice(1)} · ${timeLabel(start)}`
  return end && end > start ? `${from} – ${timeLabel(end)} · ${lengthLabel(end - start)}` : from
}

export function vacationLabel({ start, end }: NonNullable<Schedule['vacation']>) {
  const day = (ms: number) => format(ms, { day: 'numeric', month: 'short' })
  return start <= Date.now() ? t('sched_vacation_until', { d: day(end) }) : t('sched_vacation_range', { a: day(start), b: day(end) })
}

/** what to expect from an offline channel: its vacation, or its next stream. '' with neither */
export function nextStreamLabel(s: Schedule) {
  if (s.vacation && s.vacation.start <= Date.now()) return vacationLabel(s.vacation)
  const next = upcomingStreams(s).find((g) => !g.canceled)
  return next ? t('sched_next', { d: `${dayLabel(next.start)} · ${timeLabel(next.start)}` }) : ''
}
