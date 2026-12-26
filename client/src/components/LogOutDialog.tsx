import { t, ui } from '../i18n'
import { disconnectKick } from '../kick-session'
import { kickLogin } from '../kick'
import { signOut } from '../session'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'
import { SiteBadge } from './SiteMark'

export type Account = { name: string; avatar: string }
type Props = { isOpen: boolean; onClose: () => void; twitch: Account; kick: Account }

/** which one, when there is an account on each site */
export function LogOutDialog({ isOpen, onClose, twitch, kick }: Props) {
  const leave = (...exits: (() => void)[]) => {
    onClose()
    for (const exit of exits) exit()
  }
  return (
    <Dialog isOpen={isOpen} onClose={onClose} title={t('logout')} className="w-[min(360px,calc(100vw-24px))]">
      <div className="-mx-2 mt-3">
        <Choice account={twitch} login={twitch.name} onClick={() => leave(signOut)} />
        <Choice account={kick} login={kickLogin(kick.name)} onClick={() => leave(disconnectKick)} />
      </div>
      <button type="button" onClick={() => leave(signOut, disconnectKick)} className="press mt-3 h-10 w-full rounded-full bg-surface text-sm font-medium shadow-field hover:bg-raised">{ui('bothAccounts')}</button>
    </Dialog>
  )
}

function Choice({ account: { name, avatar }, login, onClick }: { account: Account; login: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface">
      <span className="relative shrink-0">
        <Avatar src={avatar} name={name} className="size-9 text-sm" />
        <SiteBadge isAccount login={login} className="ring-panel" />
      </span>
      <span className="min-w-0 truncate text-sm font-medium">{name}</span>
    </button>
  )
}
