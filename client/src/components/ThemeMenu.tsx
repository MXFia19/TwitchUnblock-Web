import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { ACCENTS, BACKGROUNDS, pickTheme, useAccent, useBackground, useSiteAccent, type Accent, type Background } from '../theme'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SubMenu } from './SubMenu'

const accentName = (a: Accent | 'kick') => (a === 'kick' ? ui('accentKick') : a === 'teal' ? ui('accentCyan') : t(`accent_${a}`))

export function ThemeMenu() {
  const accent = useAccent()
  const siteAccent = useSiteAccent()
  const colorOf = (a: Accent) => (a === 'twitch' ? siteAccent : a)
  const background = useBackground()
  return (
    <SubMenu id="theme-menu" icon="palette" label={t('appearance')} value={<span data-accent={colorOf(accent)} className="block size-4 rounded-full bg-accent" />} fullHeight={300} className="w-64">
      <div role="radiogroup" aria-label={t('accent_color')} className="flex pb-1">
        {ACCENTS.map((a) => (
          <label key={a} title={accentName(colorOf(a))} className="press grid h-10 flex-1 cursor-pointer place-items-center">
            <input type="radio" name="accent" value={a} checked={a === accent} onChange={() => pickTheme({ themeAccent: a })} aria-label={accentName(colorOf(a))} className="peer sr-only" />
            <span data-accent={colorOf(a)} className="grid size-6 place-items-center rounded-full bg-accent text-accent-fg tv:peer-focus-visible:outline-2 tv:peer-focus-visible:outline-offset-2 tv:peer-focus-visible:outline-fg">
              <span className={cn('t-check', a === accent ? 'is-on' : 'is-off')}><Icon name="check" className="size-4" /></span>
            </span>
          </label>
        ))}
      </div>
      <SharedLayoutBg role="radiogroup" aria-label={t('background_theme')} className="border-t border-line pt-1.5">
        {BACKGROUNDS.map((b) => (
          <div key={b}>
            <label className="flex h-9 cursor-pointer items-center gap-3 rounded-lg px-2.5 text-sm tv:has-focus-visible:outline-2 tv:has-focus-visible:-outline-offset-2 tv:has-focus-visible:outline-fg">
              <input type="radio" name="background" value={b} checked={b === background} onChange={() => pickTheme({ themeBg: b })} className="sr-only" />
              <Sample background={b} />
              <span className={cn('flex-1 truncate', b === background && 'font-medium')}>{t(`bg_${b}`)}</span>
              <span className={cn('t-check text-accent-hi', b === background ? 'is-on' : 'is-off')}><Icon name="check" className="size-4" /></span>
            </label>
          </div>
        ))}
      </SharedLayoutBg>
    </SubMenu>
  )
}

const Sample = ({ background: b }: { background: Background }) => (
  <span className="flex size-5 shrink-0 overflow-hidden rounded-full border border-line-strong">
    <span data-bg={b === 'auto' ? 'dark' : b} className="flex-1 bg-bg" />
    <span data-bg={b === 'auto' ? 'light' : b} className="flex-1 bg-raised" />
  </span>
)
