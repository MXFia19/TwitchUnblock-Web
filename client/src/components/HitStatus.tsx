import { t } from '../i18n'
import { cn } from '../lib/cn'
import { useViewers } from '../lib/viewers'
import { isLiveHit, type Hit } from '../search'
import { Viewers } from './Viewers'

export function HitStatus({ channel: c }: { channel: Hit }) {
  if (c.viewers != null) return <LiveViewers login={c.login} viewers={c.viewers} />
  return <span className={cn('shrink-0 text-xs', isLiveHit(c) ? 'font-medium text-live-hi' : 'text-muted')}>{t(isLiveHit(c) ? 'live_now' : 'offline')}</span>
}

function LiveViewers({ login, viewers }: { login: string; viewers: number }) {
  return <Viewers value={useViewers(login, viewers)} className="shrink-0 text-muted" />
}
