type Props = { name: string; label: string; options: { id: string; label: string }[]; value: string; onChange: (id: string) => void; /** only read aloud */ isLabelHidden?: boolean }

/** one of a few. native radios, so the arrows work */
export function RadioChips({ name, label, options, value, onChange, isLabelHidden }: Props) {
  return (
    <fieldset>
      <legend className={isLabelHidden ? 'sr-only' : 'mb-2 block text-sm text-muted'}>{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <label key={o.id} className="press cursor-pointer rounded-full bg-surface px-4 py-1.5 text-sm font-medium text-muted shadow-field hover:text-fg has-checked:bg-accent has-checked:text-accent-fg has-checked:shadow-depth tv:has-focus-visible:outline-2 tv:has-focus-visible:outline-offset-2 tv:has-focus-visible:outline-fg">
            <input type="radio" name={name} value={o.id} checked={o.id === value} onChange={() => onChange(o.id)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
