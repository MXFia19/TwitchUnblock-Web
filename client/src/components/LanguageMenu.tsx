import { useEffect, useRef } from 'react'
import { LANGS } from '../../../public/assets/js/i18n.js'
import { playerPrefs } from '../engine'
import { changeLang, lang, t } from '../i18n'
import { cn } from '../lib/cn'
import { popoverDropdown } from '../lib/surface'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'

const GAP_PX = 6
const MARGIN_PX = 16
/** tall enough for every language */
const FULL_HEIGHT_PX = 304

/** below the button, or above when it does not fit */
function place(menu: HTMLElement, trigger: HTMLElement) {
  const r = trigger.getBoundingClientRect()
  const below = innerHeight - r.bottom - GAP_PX - MARGIN_PX
  const above = r.top - GAP_PX - MARGIN_PX
  const isUp = below < FULL_HEIGHT_PX && above > below
  menu.dataset.origin = isUp ? 'bottom-right' : 'top-right'
  Object.assign(menu.style, {
    right: `${document.documentElement.clientWidth - r.right}px`,
    top: isUp ? 'auto' : `${r.bottom + GAP_PX}px`,
    bottom: isUp ? `${innerHeight - r.top + GAP_PX}px` : 'auto',
    maxHeight: `${Math.min(FULL_HEIGHT_PX, isUp ? above : below)}px`,
  })
}

/** a popover inside the account menu, or the tour */
export function LanguageMenu({ id = 'language-menu' }: { id?: string }) {
  const { prefs, savePrefs } = playerPrefs()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const current = prefs.lang ? lang() : ''
  const options = [{ id: '', label: t('lang_auto') }, ...LANGS]

  // if the settings scroll, the menu would drift from its button
  useEffect(() => {
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && e.target.contains(trigger.current) && menu.current?.matches(':popover-open')) menu.current.hidePopover()
    }
    document.addEventListener('scroll', onScroll, true)
    return () => document.removeEventListener('scroll', onScroll, true)
  }, [])

  const pick = (picked: string) => {
    menu.current?.hidePopover()
    if (picked === current) return
    prefs.lang = picked || null
    savePrefs()
    changeLang(picked)
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        popoverTarget={id}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium"
      >
        <Icon name="globe" className="size-[18px] text-muted" />
        <span className="flex-1">{t('language')}</span>
        <span className="text-muted">{options.find((o) => o.id === current)?.label}</span>
        <Icon name="chevron-down" className="size-4 text-muted" />
      </button>
      <div
        id={id}
        ref={(el) => { menu.current = el; return popoverDropdown(el) }}
        popover="auto"
        onBeforeToggle={(e) => { if (e.newState === 'open' && trigger.current) place(e.currentTarget, trigger.current) }}
        className="t-dropdown fixed inset-auto m-0 w-48 overflow-hidden rounded-xl border border-line-strong bg-surface p-0 text-fg shadow-float"
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <SharedLayoutBg as="ul" aria-label={t('language')} className="max-h-[inherit] overflow-y-auto overscroll-contain p-1.5">
          {options.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                lang={o.id || undefined}
                aria-current={o.id === current || undefined}
                onClick={() => pick(o.id)}
                className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm focus-visible:outline-none"
              >
                <span className={cn('flex-1 truncate', o.id === current && 'font-medium')}>{o.label}</span>
                {o.id === current && <Icon name="check" className="size-4 text-accent-hi" />}
              </button>
            </li>
          ))}
        </SharedLayoutBg>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-2 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </>
  )
}
