import { cn } from '../lib/cn'
import { viewersLabel } from '../lib/format'
import { LiveNumber } from './LiveNumber'

type Props = { value: number; className?: string }

export function Viewers({ value, className }: Props) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs tabular-nums', className)}>
      <span className="size-2 shrink-0 rounded-full bg-live" aria-hidden="true" />
      <LiveNumber value={value} />
      <span className="sr-only">{viewersLabel(value)}</span>
    </span>
  )
}
