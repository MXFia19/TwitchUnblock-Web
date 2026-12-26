import { useSyncExternalStore } from 'react'
import { openBackup } from '../backup'
import { applyChatPrefs } from '../chat/engine-chat'
import { previewMention } from '../chat/mention-sound'
import { playerPrefs, subscribePrefs } from '../engine'
import { canInstall, openConnect, useConnect } from '../connect'
import { openFeedback, useUnread } from '../feedback'
import { t, ui } from '../i18n'
import { openHidden, useHasHidden } from '../lists'
import { openNotifications } from '../push'
import { useSession } from '../session'
import { syncSettings } from '../settings-sync'
import { openTour } from '../tour'
import { isTv } from '../tv/remote'
import { onShareUsage } from '../usage'
import { openChangelog } from '../whats-new'
import type { IconName } from '../icons'
import { Icon } from './Icon'
import { pickSites, type Site } from '../site'
import { openSources } from '../sources'
import { HeaderMenu } from './HeaderMenu'
import { LanguageMenu } from './LanguageMenu'
import { MentionMenu } from './MentionMenu'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SiteIcon } from './SiteMark'
import { ThemeMenu } from './ThemeMenu'
import { Toggle } from './Toggle'

type PrefKey = 'lowLatency' | 'clickPause' | 'bgDataSaver' | 'adBackup' | 'vodProgress' | 'autoRaid' | 'hideCommands' | 'chatSync' | 'timestamps' | 'hideBots' | 'hideGiftSubs' | 'hideWatchStreaks' | 'plainHighlights' | 'showRecommendations' | 'syncSettings' | 'shareUsage' | 'higherQualities' | 'subAdFree' | 'mentionSound' | 'sidebarTime' | 'miniPlayer' | 'groupMessages' | 'chatImages' | 'followingHome' | 'showTwitch' | 'showKick'

type Row = { key: PrefKey; label: string; icon: IconName }

const SWITCHES: Row[] = [
  { key: 'showTwitch', label: 'showTwitch', icon: 'radio' },
  { key: 'showKick', label: 'showKick', icon: 'radio' },
  { key: 'lowLatency', label: 'low_latency', icon: 'zap' },
  { key: 'clickPause', label: 'click_pause', icon: 'circle-pause' },
  { key: 'miniPlayer', label: 'miniPlayer', icon: 'picture-in-picture' },
  { key: 'bgDataSaver', label: 'bg_saver', icon: 'leaf' },
  { key: 'adBackup', label: 'ad_backup', icon: 'megaphone-off' },
  { key: 'vodProgress', label: 'continue_watching', icon: 'history' },
  { key: 'autoRaid', label: 'auto_raid', icon: 'signpost' },
  { key: 'chatSync', label: 'chat_sync', icon: 'refresh-cw' },
  { key: 'timestamps', label: 'timestamps', icon: 'clock' },
  { key: 'groupMessages', label: 'groupMessages', icon: 'messages-square' },
  { key: 'chatImages', label: 'chatImages', icon: 'image' },
  { key: 'hideBots', label: 'hide_bots', icon: 'bot-off' },
  { key: 'hideCommands', label: 'hide_commands', icon: 'terminal' },
  { key: 'hideGiftSubs', label: 'hide_gift_subs', icon: 'gift' },
  { key: 'hideWatchStreaks', label: 'hide_watch_streaks', icon: 'flame-off' },
  { key: 'plainHighlights', label: 'plain_highlights', icon: 'highlighter' },
  { key: 'showRecommendations', label: 'recs_setting', icon: 'compass' },
  { key: 'followingHome', label: 'followingHome', icon: 'users' },
  { key: 'sidebarTime', label: 'sidebarTime', icon: 'timer' },
]
const SYNC: Row = { key: 'syncSettings', label: 'sync_settings', icon: 'cloud-check' }
const USAGE: Row = { key: 'shareUsage', label: 'share_usage', icon: 'chart-column' }

const MENTION: Row = { key: 'mentionSound', label: 'mentionSound', icon: 'at' }

const line = (key: string) => <div key={key} className="pointer-events-none my-1 h-px bg-line" />

export function Settings() {
  const isSignedIn = useSession().status === 'in'
  const unread = useUnread()
  const hasHidden = useHasHidden()
  const { availability, update } = useConnect()
  const hasConnect = canInstall || availability === 'on' || availability === 'off'
  return (
    <SharedLayoutBg data-tip-side="left">
      {/* phones have no sidebar */}
      {SWITCHES.map((r) => <div key={r.key} className={r.key === 'sidebarTime' ? 'max-md:hidden' : r.key === 'miniPlayer' && isTv ? 'hidden' : undefined}><PrefSwitch row={r} /></div>)}
      {isSignedIn && <div key="sync"><PrefSwitch row={SYNC} onChange={(isOn) => { if (isOn) syncSettings({ isPull: true }) }} /></div>}
      <div key="usage"><PrefSwitch row={USAGE} onChange={onShareUsage} /></div>
      {line('menus')}
      <div key="theme"><ThemeMenu /></div>
      {isSignedIn && <div key="mention">{isTv ? <MentionSwitch /> : <MentionMenu><MentionSwitch /></MentionMenu>}</div>}
      {!isTv && <div key="header"><HeaderMenu /></div>}
      <div key="language"><LanguageMenu /></div>
      {line('windows')}
      <div key="sources"><WindowRow icon="radio" label={t('live_source')} onOpen={openSources} /></div>
      {!isTv && <div key="notifications"><WindowRow icon="bell" label={t('push_title')} onOpen={openNotifications} /></div>}
      {hasHidden && <div key="hidden"><WindowRow icon="eye-off" label={t('hidden_title')} onOpen={openHidden} /></div>}
      {hasConnect && <div key="connect"><WindowRow icon="puzzle" label={ui('connectTitle')} isNew={Boolean(update)} onOpen={() => openConnect()} /></div>}
      {!isTv && <div key="backup"><WindowRow icon="archive" label={t('backup')} onOpen={openBackup} /></div>}
      <div key="feedback"><WindowRow icon="bug" label={t('feedback_short')} count={unread} onOpen={() => openFeedback()} /></div>
      <div key="changelog"><WindowRow icon="sparkles" label={t('changelog')} onOpen={openChangelog} /></div>
      <div key="tour"><WindowRow icon="route" label={t('replay_tutorial')} onOpen={openTour} /></div>
    </SharedLayoutBg>
  )
}

const MentionSwitch = () => <PrefSwitch row={MENTION} onChange={(isOn) => { if (isOn) previewMention() }} />

const HINTS = { lowLatency: 'lowLatencySub', bgDataSaver: 'bgSaverSub', adBackup: 'adBackupSub', chatSync: 'chatSyncSub', syncSettings: 'syncSettingsSub', shareUsage: 'shareUsageSub', higherQualities: 'higherQualitiesSub', subAdFree: 'subAdFreeSub', groupMessages: 'groupMessagesSub', chatImages: 'chatImagesSub' } as const
// what leaves the device has to be readable without a mouse too
const LEAVES_DEVICE: PrefKey[] = ['syncSettings', 'shareUsage']

const SITE_OF: Partial<Record<PrefKey, Site>> = { showTwitch: 'twitch', showKick: 'kick' }

export function PrefSwitch({ row, onChange }: { row: Row; onChange?: (isOn: boolean) => void }) {
  const { prefs, savePrefs } = playerPrefs()
  const isOn = useSyncExternalStore(subscribePrefs, () => Boolean(prefs[row.key]))

  const site = SITE_OF[row.key]
  const hint = row.key in HINTS ? ui(HINTS[row.key as keyof typeof HINTS]) : undefined

  const toggle = () => {
    prefs[row.key] = !isOn
    // turning one site off brings the other back
    if (site && isOn) prefs[site === 'kick' ? 'showTwitch' : 'showKick'] = true
    savePrefs()
    applyChatPrefs()
    onChange?.(!isOn)
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      onClick={() => (site ? pickSites(toggle) : toggle())}
      title={hint}
      className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left"
    >
      {site ? <SiteIcon site={site} className="size-[18px] text-muted" /> : <Icon name={row.icon} className="size-[18px] text-muted" />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{row.key === 'adBackup' || row.key === 'mentionSound' || row.key === 'sidebarTime' || row.key === 'miniPlayer' || row.key === 'groupMessages' || row.key === 'chatImages' || row.key === 'followingHome' || row.key === 'showTwitch' || row.key === 'showKick' ? ui(row.key) : t(row.label)}</span>
        {LEAVES_DEVICE.includes(row.key) && <span className="mt-0.5 hidden text-pretty text-xs text-muted pointer-coarse:block">{hint}</span>}
      </span>
      <Toggle isOn={isOn} />
    </button>
  )
}

type WindowRowProps = { icon: IconName; label: string; count?: number; isNew?: boolean; onOpen: () => void }

function WindowRow({ icon, label, count = 0, isNew, onOpen }: WindowRowProps) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onOpen} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium">
      <Icon name={icon} className="size-[18px] text-muted" />
      <span className="flex-1">{label}</span>
      {count > 0 && <span aria-label={t('fb_unread', { n: count })} className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1.5 text-xs font-medium tabular-nums text-accent-fg">{count}</span>}
      {isNew && <span role="img" aria-label={t('connect_update_get')} className="size-2 rounded-full bg-accent-hi" />}
      <Icon name="chevron-right" className="size-4 text-muted rtl:-scale-x-100" />
    </button>
  )
}
