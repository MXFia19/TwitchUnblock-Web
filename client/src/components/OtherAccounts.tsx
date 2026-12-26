import { ui } from '../i18n'
import { canConnectKick, connectKick, useKickSession } from '../kick-session'
import { signIn, useSession } from '../session'
import { kickLogin } from '../kick'
import { useShownSites, type Site } from '../site'
import { Avatar } from './Avatar'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SiteBadge, SiteIcon } from './SiteMark'

/** what is connected on Kick, and a button for each account left to connect */
export function OtherAccounts({ menuId }: { menuId: string }) {
  const isOut = useSession().status === 'out'
  const kick = useKickSession()
  const shown = useShownSites()
  if (!canConnectKick) return null
  const canTwitch = isOut && shown !== 'kick'
  const canKick = !kick && shown !== 'twitch'
  return (
    <>
      {kick && shown !== 'twitch' && (
        <div className="flex h-15 shrink-0 items-center gap-3 border-b border-line px-4">
          <span className="relative">
            <Avatar src={kick.avatar} name={kick.name} className="size-9 text-sm" />
            <SiteBadge login={kickLogin(kick.name)} className="ring-surface" />
          </span>
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{kick.name}</span>
        </div>
      )}
      {(canTwitch || canKick) && (
        <div className="shrink-0 border-b border-line p-2">
          <SharedLayoutBg>
            {canTwitch && <ConnectRow key="twitch" site="twitch" label={ui('connectTwitch')} menuId={menuId} onClick={() => signIn()} />}
            {canKick && <ConnectRow key="kick" site="kick" label={ui('connectKick')} menuId={menuId} onClick={() => void connectKick()} />}
          </SharedLayoutBg>
        </div>
      )}
    </>
  )
}

function ConnectRow({ site, label, menuId, onClick }: { site: Site; label: string; menuId: string; onClick: () => void }) {
  return (
    <button type="button" popoverTarget={menuId} popoverTargetAction="hide" onClick={onClick} className="flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-medium">
      <SiteIcon site={site} className="size-[18px] text-muted" />
      {label}
    </button>
  )
}
