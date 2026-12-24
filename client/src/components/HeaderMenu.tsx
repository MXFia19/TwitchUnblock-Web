import { t } from '../i18n'
import { LINKS, toggleLink, useHiddenLinks } from '../project-links'
import { socialIcon } from '../socialIcons'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SubMenu } from './SubMenu'
import { Toggle } from './Toggle'

/** which links the top bar shows */
export function HeaderMenu() {
  const hidden = useHiddenLinks()
  return (
    <SubMenu id="header-menu" icon="panel-top" label={t('header_buttons')} value={null} fullHeight={134} className="w-56">
      <SharedLayoutBg>
        {LINKS.map(({ id, name, url }) => (
          <div key={id}>
            <button type="button" role="switch" aria-checked={!hidden.includes(id)} onClick={() => toggleLink(id)} className="flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px] text-muted" dangerouslySetInnerHTML={{ __html: socialIcon(url)! }} />
              <span className="flex-1">{name}</span>
              <Toggle isOn={!hidden.includes(id)} />
            </button>
          </div>
        ))}
      </SharedLayoutBg>
    </SubMenu>
  )
}
