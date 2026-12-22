import { lang, t } from '../i18n'

export const COMPACT = { notation: 'compact', maximumFractionDigits: 1 } as const

/** 14 457 → «14,5 mil» / «14.5K» en tarjetas; la cifra exacta va en el texto accesible. */
export const viewersShort = (n: number) => new Intl.NumberFormat(lang(), COMPACT).format(n)

/** «14.457 espectadores»: para lectores de pantalla y tooltips. */
export const viewersLabel = (n: number) => t('raid_viewers', { n: new Intl.NumberFormat(lang()).format(n) })

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
/** Primera letra visible del nombre («王秀英» → «王», «🦊 Fox» → «🦊»). */
export function initial(name: string) {
  const first = graphemes.segment(name.trim())[Symbol.iterator]().next().value
  return first ? first.segment.toLocaleUpperCase() : '?'
}
