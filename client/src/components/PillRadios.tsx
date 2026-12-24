import type { IconName } from '../icons'
import { Icon } from './Icon'

type Props = { name: string; label: string; options: { id: string; label: string; icon: IconName }[]; value: string; onChange: (id: string) => void }

/** one of a few, with a pill that slides to it (tabs sliding, 16). native radios, so the arrows work */
export function PillRadios({ name, label, options, value, onChange }: Props) {
  const picked = options.findIndex((o) => o.id === value)
  return (
    <fieldset aria-label={label} className="min-w-0">
      <div className="relative isolate flex rounded-full bg-surface p-1 shadow-field">
        <span
          aria-hidden="true"
          className="t-tabs-pill absolute inset-y-1 left-1 -z-10 rounded-full bg-raised shadow-field"
          style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${picked * 100}%)` }}
        />
        {options.map((o) => (
          <label key={o.id} className="press flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-2 text-sm font-medium text-muted hover:text-fg has-checked:text-fg tv:has-focus-visible:outline-2 tv:has-focus-visible:outline-fg">
            <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} className="sr-only" />
            <Icon name={o.icon} className="size-[18px] shrink-0" />
            <span className="truncate">{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
