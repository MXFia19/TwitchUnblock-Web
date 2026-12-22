import { lang, t } from '../i18n'

export const COMPACT = { notation: 'compact', maximumFractionDigits: 1 } as const

/** 14457 → 14.5K */
export const viewersShort = (n: number) => new Intl.NumberFormat(lang(), COMPACT).format(n)

/** 14,457 viewers, for screen readers */
export const viewersLabel = (n: number) => t('raid_viewers', { n: new Intl.NumberFormat(lang()).format(n) })

/** 1 Dec 2026 */
export const dateLabel = (ms: number) => new Intl.DateTimeFormat(lang(), { day: 'numeric', month: 'short', year: 'numeric' }).format(ms)

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** first visible character: "🦊 Fox" → "🦊" */
export function initial(name: string) {
  const first = graphemes.segment(name.trim())[Symbol.iterator]().next().value
  return first ? first.segment.toLocaleUpperCase() : '?'
}
