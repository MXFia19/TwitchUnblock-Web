import { formatDuration } from '../engine'
import { lang, t } from '../i18n'

export const COMPACT = { notation: 'compact', maximumFractionDigits: 1 } as const
export const PERCENT = { style: 'percent', maximumFractionDigits: 0 } as const

// creating one is slow, and a page shows hundreds of counts
const formats = new Map<string, Intl.NumberFormat>()
export function formatNumber(n: number, options?: Pick<Intl.NumberFormatOptions, 'notation' | 'style' | 'maximumFractionDigits'>) {
  const key = lang() + (options?.notation ?? options?.style ?? '')
  const known = formats.get(key) ?? new Intl.NumberFormat(lang(), options)
  formats.set(key, known)
  return known.format(n)
}

export const viewersShort = (n: number) => formatNumber(n, COMPACT)

export const viewersLabel = (n: number) => t('raid_viewers', { n: formatNumber(n) })

export const dateLabel = (ms: number) => new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short', year: 'numeric' }).format(ms)

export const hoursLabel = (minutes: number) => (minutes < 60 ? '' : `${Math.floor(minutes / 60)} h `) + `${minutes % 60} min`

/** "3 h 04", like the length of a video */
export const liveFor = (startedAt: string, now = Date.now()) => formatDuration((now - Date.parse(startedAt)) / 1000)

const UNITS = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60]] as const
const agoFormats = new Map<string, Intl.RelativeTimeFormat>()

/** "3 hours ago" */
export function agoLabel(iso: string) {
  const seconds = Math.max(60, (Date.now() - Date.parse(iso)) / 1000)
  const [unit, size] = UNITS.find(([, s]) => seconds >= s) ?? UNITS[5]
  const known = agoFormats.get(lang()) ?? new Intl.RelativeTimeFormat(lang())
  agoFormats.set(lang(), known)
  return known.format(-Math.floor(seconds / size), unit)
}

export const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase() + text.slice(1)

// by grapheme, or an emoji would be cut in half
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
export function initial(name: string) {
  const first = graphemes.segment(name.trim())[Symbol.iterator]().next().value
  return first ? first.segment.toLocaleUpperCase() : '?'
}

export const languageIn = (locale: string, code: string) => new Intl.DisplayNames([locale], { type: 'language' }).of(code.replace('_', '-')) ?? code
/** as Kick writes them */
export const englishName = (code: string) => languageIn('en', code.split('_')[0])
