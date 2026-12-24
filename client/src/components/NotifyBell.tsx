import { ui } from '../i18n'
import { cn } from '../lib/cn'
import { openNotifications, setMuted, usePush } from '../push'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { ACTION } from './WatchParts'

export function NotifyBell({ login, isShown }: { login: string; isShown: boolean }) {
  const { isOn, muted } = usePush()
  if (isTv) return null
  const isNotified = isOn && !muted.has(login)
  const label = ui(isNotified ? 'notifyOff' : 'notifyOn')

  const toggle = () => {
    const next = new Set(muted)
    if (isNotified) next.add(login)
    else next.delete(login)
    if (next.size !== muted.size) setMuted(next)
    if (!isOn) openNotifications()
  }

  return (
    <span aria-hidden={!isShown} className="t-bell">
      <button type="button" onClick={toggle} aria-label={label} title={label} className={cn(ACTION, 't-pair size-9 justify-center px-0', isNotified && 'is-on')}>
        <Icon name="bell-off" className="size-[18px]" />
        <Icon name="bell" className="size-[18px]" />
      </button>
    </span>
  )
}
