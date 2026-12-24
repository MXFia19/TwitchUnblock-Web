import { lang, t } from '../i18n'

export const COMPACT = { notation: 'compact', maximumFractionDigits: 1 } as const

/** creating one is slow, and a page shows hundreds of counts */
const formats = new Map<string, Intl.NumberFormat>()
function format(n: number, options?: typeof COMPACT) {
  const key = lang() + (options?.notation ?? '')
  const known = formats.get(key) ?? new Intl.NumberFormat(lang(), options)
  formats.set(key, known)
  return known.format(n)
}

/** 14457 → 14.5K */
export const viewersShort = (n: number) => format(n, COMPACT)

/** 14,457 viewers, for screen readers */
export const viewersLabel = (n: number) => t('raid_viewers', { n: format(n) })

/** 1 Dec 2026 */
export const dateLabel = (ms: number) => new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short', year: 'numeric' }).format(ms)

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** first visible character: "🦊 Fox" → "🦊" */
export function initial(name: string) {
  const first = graphemes.segment(name.trim())[Symbol.iterator]().next().value
  return first ? first.segment.toLocaleUpperCase() : '?'
}
