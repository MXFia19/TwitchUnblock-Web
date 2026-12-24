import { useEffect, useState, type ReactNode } from 'react'
import { formatClock } from '../engine'
import { t, ui } from '../i18n'
import { formatNumber } from '../lib/format'
import { useChatters } from '../lib/useChatters'
import { Icon } from './Icon'
import { LiveNumber } from './LiveNumber'

type Props = { login: string; viewers: number; startedAt: string }

/** who watches, how many accounts are in the chat, and for how long it has been live */
export function LiveStats({ login, viewers, startedAt }: Props) {
  const chatters = useChatters(login, viewers)
  return (
    <div className="flex h-5 items-center gap-3 text-sm tabular-nums text-muted">
      <Stat label={t('viewers')} value={formatNumber(viewers)}>
        <Icon name="user" className="size-4 text-live" />
        <LiveNumber value={viewers} isFull />
      </Stat>
      {chatters !== null && (
        <Stat label={ui('inChat')} value={formatNumber(chatters)}>
          <Icon name="message-square" className="size-4" />
          <LiveNumber value={chatters} isFull />
        </Stat>
      )}
      <Uptime since={Date.parse(startedAt)} />
    </div>
  )
}

function Stat({ label, value, children }: { label: string; value: string; children: ReactNode }) {
  return (
    <span title={label} className="live-stat inline-flex items-center gap-1">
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
