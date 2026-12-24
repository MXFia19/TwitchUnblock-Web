import { useEffect, useState, type ReactNode } from 'react'
import { formatClock } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { formatNumber } from '../lib/format'
// import { useChatters } from '../lib/useChatters'
import { Icon } from './Icon'
import { LiveNumber } from './LiveNumber'

type Props = { viewers: number; startedAt: string }

/** who watches, and for how long it has been live */
export function LiveStats({ viewers, startedAt }: Props) {
  // todo: chatters counter. Twitch does not list chats of more than about 1,000 people, so big channels had no number
  // const chatters = useChatters(login, viewers)
  return (
    <div className="flex h-5 items-center gap-3 text-sm tabular-nums text-muted">
      <Stat label={t('viewers')} value={formatNumber(viewers)} className="text-live-hi">
        <Icon name="user" className="size-4" />
        <LiveNumber value={viewers} isFull />
      </Stat>
      {/* {chatters !== null && (
        <Stat label={ui('inChat')} value={formatNumber(chatters)}>
          <Icon name="message-square" className="size-4" />
          <LiveNumber value={chatters} isFull />
        </Stat>
      )} */}
      <Uptime since={Date.parse(startedAt)} />
    </div>
  )
}

function Stat({ label, value, className, children }: { label: string; value: string; className?: string; children: ReactNode }) {
  return (
    <span title={label} className={cn('live-stat inline-flex items-center gap-1', className)}>
      {children}
      <span className="sr-only">{`${label}: ${value}`}</span>
    </span>
  )
}

function Uptime({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  return <span title={ui('timeLive')} role="timer">{formatClock((now - since) / 1000)}</span>
}
