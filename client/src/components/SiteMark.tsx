import { isKick } from '../kick'
import { cn } from '../lib/cn'
import { useShownSites, type Site } from '../site'
import { socialIcon } from '../socialIcons'

const SITES = {
  twitch: { name: 'Twitch', icon: socialIcon('https://twitch.tv')! },
  kick: { name: 'Kick', icon: socialIcon('https://kick.com')! },
}

export function SiteIcon({ site, className }: { site: Site; className?: string }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" className={cn('shrink-0', className)} dangerouslySetInnerHTML={{ __html: SITES[site].icon }} />
}

/** on a photo, where both sites are mixed. an account shows it even with one site */
export function SiteBadge({ login, isAccount, className }: { login: string; isAccount?: boolean; className?: string }) {
  const site = isKick(login) ? 'kick' : 'twitch'
  if (useShownSites() !== 'all' && !isAccount) return null
  return (
    <span data-site={site} className={cn('site-badge absolute -bottom-1 -right-1 grid size-4 place-items-center rounded-full ring-2 ring-bg', className)}>
      <SiteIcon site={site} className="size-2.5" />
      <span className="sr-only">{SITES[site].name}</span>
    </span>
  )
}
