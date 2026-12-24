import { t } from '../i18n'
import { cn } from '../lib/cn'
import { LINKS, useHiddenLinks } from '../project-links'
import { socialIcon } from '../socialIcons'

const labels: Record<string, string> = { discord: 'discord_join', kofi: 'kofi_support' }

type Props = { className: string; listClassName?: string }

/** in the top bar, or in the account menu where the bar has no room */
export function ProjectLinks({ className, listClassName }: Props) {
  const hidden = useHiddenLinks()
  return (
    <div data-open={LINKS.some(({ id }) => !hidden.includes(id))} className={cn('t-fold grid', className)}>
      <div>
        <ul className={cn('flex items-center', listClassName)}>
          {LINKS.map(({ id, name, url }) => {
            const label = labels[id] ? t(labels[id]) : name
            return (
              <li key={id} data-open={!hidden.includes(id)} className="t-fold grid grow justify-items-center">
                <a href={url} target="_blank" rel="noopener" title={label} aria-label={label} className="press grid size-10 place-items-center rounded-full text-muted hover:text-fg">
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]" dangerouslySetInnerHTML={{ __html: socialIcon(url)! }} />
                </a>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
