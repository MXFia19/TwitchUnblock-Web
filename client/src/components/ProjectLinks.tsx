import { t } from '../i18n'
import { cn } from '../lib/cn'
import { socialIcon } from '../socialIcons'

const links = () => [
  { url: 'https://discord.gg/cEsMRdxsVq', label: t('discord_join') },
  { url: 'https://github.com/TwitchUnblock', label: 'GitHub' },
  { url: 'https://ko-fi.com/mxfia19', label: t('kofi_support') },
]

/** in the top bar, or in the account menu where the bar has no room */
export const ProjectLinks = ({ className }: { className: string }) => (
  <div className={cn('items-center', className)}>
    {links().map(({ url, label }) => (
      <a key={url} href={url} target="_blank" rel="noopener" title={label} aria-label={label} className="press grid size-10 place-items-center rounded-full text-muted hover:text-fg">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]" dangerouslySetInnerHTML={{ __html: socialIcon(url)! }} />
      </a>
    ))}
  </div>
)
