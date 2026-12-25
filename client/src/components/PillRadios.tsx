import { useRef, type MouseEvent, type ReactNode } from 'react'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import { LiveNumber } from './LiveNumber'

type Props = { name: string; label: string; options: { id: string; label: string; icon?: IconName; mark?: ReactNode; count?: number }[]; value: string; onChange: (id: string) => void; isSmall?: boolean; isSite?: boolean }

export function PillRadios({ name, label, options, value, onChange, isSmall, isSite }: Props) {
  const isPointer = useRef(false)
  const picked = options.findIndex((o) => o.id === value)
  // a click gives the keys back to the player
  const letGo = (e: MouseEvent<HTMLInputElement>) => {
    if (isPointer.current) e.currentTarget.blur()
    isPointer.current = false
  }
  return (
    <fieldset aria-label={label} onPointerDown={() => { isPointer.current = true }} className="min-w-0">
      <div data-site={isSite ? value : undefined} className={cn('relative isolate flex rounded-full bg-surface p-1 shadow-field', isSite && 'site-pills')}>
        <span
          aria-hidden="true"
          className="t-tabs-pill absolute inset-y-1 left-1 -z-10 rounded-full bg-raised shadow-field"
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${picked * 100}%)` }}
        />
        {options.map((o) => (
          <label key={o.id} className={cn('press flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-sm font-medium text-muted hover:text-fg has-checked:text-fg tv:has-focus-visible:outline-2 tv:has-focus-visible:outline-fg', isSmall && 'h-8 px-1 text-xs')}>
            <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} onClick={letGo} className="sr-only" />
            {o.icon && <Icon name={o.icon} className="size-[18px] shrink-0" />}
            {o.mark}
            <span className="truncate">{o.label}</span>
            {o.count !== undefined && <span className="tabular-nums text-subtle"><LiveNumber value={o.count} isFull /></span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
