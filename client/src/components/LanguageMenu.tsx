import { LANGS } from '../../../public/assets/js/i18n.js'
import { playerPrefs } from '../engine'
import { changeLang, lang, t } from '../i18n'
import { cn } from '../lib/cn'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SubMenu } from './SubMenu'

export function LanguageMenu() {
  const { prefs, savePrefs } = playerPrefs()
  const current = prefs.lang ? lang() : ''
  const options = [{ id: '', label: t('lang_auto') }, ...LANGS]

  const pick = (picked: string) => {
    if (picked === current) return
    prefs.lang = picked || null
    savePrefs()
    changeLang(picked)
  }

  return (
    <SubMenu id="language-menu" icon="globe" label={t('language')} value={options.find((o) => o.id === current)?.label} fullHeight={304} className="w-48">
      <SharedLayoutBg as="ul" aria-label={t('language')}>
        {options.map((o) => (
          <li key={o.id}>
            <button
              type="button"
              lang={o.id || undefined}
              aria-current={o.id === current || undefined}
              popoverTarget="language-menu"
              popoverTargetAction="hide"
              onClick={() => pick(o.id)}
              className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm focus-visible:outline-none"
            >
              <span className={cn('flex-1 truncate', o.id === current && 'font-medium')}>{o.label}</span>
              {o.id === current && <Icon name="check" className="size-4 text-accent-hi" />}
            </button>
          </li>
        ))}
      </SharedLayoutBg>
    </SubMenu>
  )
}
