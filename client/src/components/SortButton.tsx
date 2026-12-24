import type { IconName } from '../icons'
import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { useWidthOf } from '../lib/useWidthOf'
import { Icon } from './Icon'

export type SortOption<T extends string> = { id: T; icon: IconName; label: string }

type Props<T extends string> = { options: SortOption<T>[]; value: T; onPick: (id: T) => void }

export function SortButton<T extends string>({ options, value, onPick }: Props<T>) {
  const at = options.findIndex((o) => o.id === value)
  return (
    <button
      ref={useWidthOf(value)}
      type="button"
      title={ui('sortBy')}
      aria-label={`${ui('sortBy')}: ${options[at].label}`}
      onClick={() => onPick(options[(at + 1) % options.length].id)}
      className="press relative flex h-10 shrink-0 overflow-clip rounded-full bg-surface px-3 lg:px-4 text-sm font-medium shadow-field hover:bg-raised"
    >
      {options.map(({ id, icon, label }) => (
        <span key={id} aria-hidden={id !== value} className={cn('t-soft flex h-full items-center gap-2 whitespace-nowrap', id !== value && 'absolute left-3 top-0 lg:left-4')}>
          <Icon name={icon} className="size-[18px] text-muted" />
          <span className="max-lg:hidden">{label}</span>
        </span>
      ))}
    </button>
  )
}
