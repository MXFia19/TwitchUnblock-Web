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

// by grapheme, or an emoji would be cut in half
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
export function initial(name: string) {
  const first = graphemes.segment(name.trim())[Symbol.iterator]().next().value
  return first ? first.segment.toLocaleUpperCase() : '?'
}
