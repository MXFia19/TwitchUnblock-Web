import { useSyncExternalStore } from 'react'
import { applyChatPrefs } from '../chat/engine-chat'
import { playerPrefs, subscribePrefs } from '../engine'
import { t } from '../i18n'
import { openNotifications } from '../push'
import { isTv } from '../tv/remote'
import { onShareUsage } from '../usage'
import type { IconName } from '../icons'
import { Icon } from './Icon'
import { LanguageMenu } from './LanguageMenu'
import { SharedLayoutBg } from './SharedLayoutBg'
import { Toggle } from './Toggle'

/** engine preferences (store.js) that can change here */
type PrefKey = 'lowLatency' | 'clickPause' | 'bgDataSaver' | 'chatSync' | 'timestamps' | 'hideBots' | 'hideGiftSubs' | 'shareUsage'

/** label and label_sub are i18n.js keys */
type Row = { key: PrefKey; label: string; icon: IconName }

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'video',
    rows: [
      { key: 'lowLatency', label: 'low_latency', icon: 'zap' },
      { key: 'clickPause', label: 'click_pause', icon: 'circle-pause' },
      { key: 'bgDataSaver', label: 'bg_saver', icon: 'leaf' },
    ],
  },
  {
    title: 'chat',
    rows: [
      { key: 'chatSync', label: 'chat_sync', icon: 'refresh-cw' },
      { key: 'timestamps', label: 'timestamps', icon: 'clock' },
      { key: 'hideBots', label: 'hide_bots', icon: 'bot-off' },
      { key: 'hideGiftSubs', label: 'hide_gift_subs', icon: 'gift' },
    ],
  },
]

const USAGE: Row = { key: 'shareUsage', label: 'share_usage', icon: 'chart-column' }

export function Settings() {
  return (
    <SharedLayoutBg data-tip-side="left">
      {GROUPS.flatMap((g) => [
        ...g.rows.map((r) => <div key={r.key}><PrefSwitch row={r} /></div>),
        <div key={g.title} className="pointer-events-none my-1 h-px bg-line" />,
      ])}
      {!isTv && <div key="notifications"><NotificationsRow /></div>}
      <div key="language"><LanguageMenu /></div>
      <div key="usage"><PrefSwitch row={USAGE} onChange={onShareUsage} /></div>
    </SharedLayoutBg>
  )
}

const HAS_HINT: PrefKey[] = ['lowLatency', 'bgDataSaver', 'chatSync', 'shareUsage']

function PrefSwitch({ row, onChange }: { row: Row; onChange?: (isOn: boolean) => void }) {
  const { prefs, savePrefs } = playerPrefs()
  const isOn = useSyncExternalStore(subscribePrefs, () => Boolean(prefs[row.key]))

  const toggle = () => {
    prefs[row.key] = !isOn
    savePrefs()
    applyChatPrefs()
    onChange?.(!isOn)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={toggle}
      title={HAS_HINT.includes(row.key) ? t(`${row.label}_sub`) : undefined}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left"
    >
      <Icon name={row.icon} className="size-[18px] text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{t(row.label)}</span>
        {/* what it sends has to be readable without a mouse too */}
        {row.key === 'shareUsage' && <span className="mt-0.5 hidden text-pretty text-xs text-muted pointer-coarse:block">{t('share_usage_sub')}</span>}
      </span>
      <Toggle isOn={isOn} />
    </button>
  )
}

/** opens their own window */
function NotificationsRow() {
  return (
    <button type="button" aria-haspopup="dialog" onClick={openNotifications} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium">
      <Icon name="bell" className="size-[18px] text-muted" />
      <span className="flex-1">{t('push_title')}</span>
      <Icon name="chevron-right" className="size-4 text-muted rtl:-scale-x-100" />
    </button>
  )
}
