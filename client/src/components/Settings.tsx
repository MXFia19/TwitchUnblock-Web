import { useState } from 'react'
import { applyChatPrefs } from '../chat/engine-chat'
import { playerPrefs } from '../engine'
import { t } from '../i18n'
import type { IconName } from '../icons'
import { Icon } from './Icon'
import { LanguageMenu } from './LanguageMenu'
import { SharedLayoutBg } from './SharedLayoutBg'

/** engine preferences (store.js) that can change here */
type PrefKey = 'lowLatency' | 'clickPause' | 'bgDataSaver' | 'chatSync' | 'timestamps' | 'hideBots' | 'hideGiftSubs'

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

export function Settings() {
  return (
    <SharedLayoutBg data-tip-side="left">
      {GROUPS.flatMap((g) => [
        ...g.rows.map((r) => <div key={r.key}><PrefSwitch row={r} /></div>),
        <div key={g.title} className="pointer-events-none my-1 h-px bg-line" />,
      ])}
      <div key="language"><LanguageMenu /></div>
    </SharedLayoutBg>
  )
}

const HAS_HINT: PrefKey[] = ['lowLatency', 'bgDataSaver', 'chatSync']

function PrefSwitch({ row }: { row: Row }) {
  const { prefs, savePrefs } = playerPrefs()
  const [isOn, setIsOn] = useState(Boolean(prefs[row.key]))
  // otherwise switches that are off play their bounce on mount
  const [isTouched, setIsTouched] = useState(false)

  const toggle = () => {
    prefs[row.key] = !isOn
    savePrefs()
    applyChatPrefs()
    setIsOn(!isOn)
    setIsTouched(true)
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
      </span>
      <span
        data-on={isOn}
        className={`t-toggle ${isTouched ? 'is-init' : ''} block h-5 w-9 shrink-0 rounded-full p-0.5 ${isOn ? 'bg-accent' : 'bg-line-strong'}`}
      >
        <span className="t-toggle-thumb block size-4 rounded-full bg-white shadow-sm" />
      </span>
    </button>
  )
}
