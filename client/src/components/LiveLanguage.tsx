import { t } from '../i18n'
import { cn } from '../lib/cn'
import { languageName, languageOptions, setLiveLanguage, useLiveLanguage } from '../lib/languages'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SubMenu } from './SubMenu'

const ID = 'live-language'

export function LiveLanguage({ size = 'h-10 px-3 lg:px-4' }: { size?: string }) {
  const current = useLiveLanguage()
  const options = [{ id: null, label: t('cat_lang_all') }, ...languageOptions()]
  return (
    <SubMenu id={ID} icon="globe" label={t('language')} value={current ? languageName(current) : t('cat_lang_all')} fullHeight={340} pill={size} isOn={current !== null} className="w-56">
      <SharedLayoutBg as="ul" aria-label={t('language')}>
        {options.map((o) => (
          <li key={o.id ?? 'all'}>
            <button
              type="button"
              aria-current={o.id === current || undefined}
              popoverTarget={ID}
              popoverTargetAction="hide"
              onClick={() => setLiveLanguage(o.id)}
              className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-start text-sm"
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
