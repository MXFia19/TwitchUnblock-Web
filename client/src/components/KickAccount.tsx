import { ui } from '../i18n'
import { canConnectKick, connectKick, useKickSession } from '../kick-session'
import { kickLogin } from '../kick'
import { useKickOn } from '../site'
import { Avatar } from './Avatar'
import { SiteBadge, SiteIcon } from './SiteMark'

export function KickAccount() {
  const session = useKickSession()
  const isKickShown = useKickOn()
  if (!canConnectKick || !isKickShown) return null
  if (!session) {
    return (
      <div className="shrink-0 border-b border-line p-2">
        <button type="button" onClick={connectKick} className="flex h-11 w-full items-center gap-3 rounded-lg px-2 text-left text-sm font-medium hover:bg-raised">
          <span className="grid size-9 place-items-center"><SiteIcon site="kick" className="size-[18px] text-muted" /></span>
          {ui('connectKick')}
        </button>
      </div>
    )
  }
  return (
    <div className="flex h-15 shrink-0 items-center gap-3 border-b border-line px-4">
      <span className="relative">
        <Avatar src={session.avatar} name={session.name} className="size-9 text-sm" />
        <SiteBadge login={kickLogin(session.name)} className="ring-surface" />
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{session.name}</span>
    </div>
  )
}
