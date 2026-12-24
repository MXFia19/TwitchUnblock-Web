import NumberFlow from '@number-flow/react'
import { lang } from '../i18n'
import { cn } from '../lib/cn'
import { COMPACT, viewersLabel } from '../lib/format'

type Props = { value: number; className?: string }

/** digits roll when the count changes (NumberFlow respects reduced motion) */
export function Viewers({ value, className }: Props) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums', className)}>
      <span className="size-2 shrink-0 rounded-full bg-live" aria-hidden="true" />
      {/* the key: a new language only rewrites it. rolling them all at once froze the page */}
      <NumberFlow key={lang()} value={value} locales={lang()} format={COMPACT} aria-hidden="true" />
      <span className="sr-only">{viewersLabel(value)}</span>
    </span>
  )
}
