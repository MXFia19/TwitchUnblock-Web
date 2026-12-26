import { useRef } from 'react'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

type Props = { value: string; onChange: (value: string) => void; className?: string }

/** narrows the list below it */
export function FilterField({ value, onChange, className }: Props) {
  const input = useRef<HTMLInputElement>(null)
  return (
    <label className={cn('flex h-10 cursor-text items-center gap-2 rounded-full bg-surface pl-4 pr-3 text-sm text-subtle shadow-field transition-shadow duration-150 focus-within:shadow-field-focus', className)}>
      <Icon name="search" className="size-4 shrink-0" />
      <input
        ref={input}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t('search')}
        aria-label={t('search')}
        autoComplete="off"
        className="min-w-0 flex-1 cursor-text pointer-coarse:text-base bg-transparent text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="button"
        onClick={() => { onChange(''); input.current?.focus() }}
        aria-label={ui('clearSearch')}
        className={cn(
          'grid size-7 shrink-0 cursor-pointer place-items-center rounded-full transition-[opacity,scale,visibility,color] duration-150 ease-out hover:text-fg motion-reduce:transition-none',
          !value && 'invisible scale-75 opacity-0',
        )}
      >
        <Icon name="x" className="size-4" />
      </button>
    </label>
  )
}
