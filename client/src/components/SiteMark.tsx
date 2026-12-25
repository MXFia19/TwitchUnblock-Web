import { isKick } from '../kick'
import { cn } from '../lib/cn'
import { socialIcon } from '../socialIcons'

const KICK_ICON = socialIcon('https://kick.com')!

/** beside a name, where most are from Twitch */
export function KickMark({ className }: { className?: string }) {
  return (
    <span title="Kick" className={cn('kick-mark shrink-0', className)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-full" dangerouslySetInnerHTML={{ __html: KICK_ICON }} />
      <span className="sr-only">Kick</span>
    </span>
  )
}

/** on a photo, where both are mixed */
export function SiteDot({ login }: { login: string }) {
  const site = isKick(login) ? 'Kick' : 'Twitch'
  return (
    <span title={site} data-site={site} className="site-dot absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-bg">
      <span className="sr-only">{site}</span>
    </span>
  )
}
