import { useState } from 'react'
import { playerPrefs, type Channel } from '../engine'
import { t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { hoverBackground } from '../lib/hoverBackground'
import type { Async } from '../lib/useAsync'
import { closeNotifications, isIos, MAX_CHANNELS, sendTest, setMuted, support, turnOff, turnOn, usePush } from '../push'
import { PATHS } from '../router'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'
import { Button } from './DownloadSetup'
import { EmptyState } from './EmptyState'
import { Icon } from './Icon'
import { RadioChips } from './RadioChips'
import { Toggle } from './Toggle'

/** a notification when a followed channel goes live. on an iPhone, how to install the site first */
export function NotificationsDialog({ channels }: { channels: Async<Channel[]> }) {
  const { isOpen } = usePush()
  return (
    <Dialog isOpen={isOpen} onClose={closeNotifications} title={t(support === 'install' ? 'notif_install_title' : 'push_title')}>
      {support === 'install' && <InstallSteps />}
      {support === 'none' && <p className="mt-4 text-pretty text-sm text-muted">{t('push_unsupported')}</p>}
      {support === 'ready' && <Notifications channels={channels} />}
    </Dialog>
  )
}

const STEPS = ['install_ios_1', 'install_ios_2', 'install_ios_3', 'install_ios_4']

function InstallSteps() {
  return (
    <>
      <p className="mt-1 text-pretty text-sm text-muted">{t('notif_install_sub')}</p>
      <ol className="mt-5 grid gap-4">
        {STEPS.map((key, i) => (
          <li key={key} className="flex gap-3 text-sm">
            <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-full bg-surface text-xs font-medium tabular-nums shadow-field">{i + 1}</span>
            <span className="min-w-0 text-pretty pt-0.5">{t(key)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}

function Notifications({ channels }: { channels: Async<Channel[]> }) {
  const { isOn, isBusy, isLost, count, followed, note } = usePush()
  const status = isLost ? 'push_lost' : count >= MAX_CHANNELS ? 'push_capped' : 'push_active'
  return (
    <>
      <button
        type="button"
        role="switch"
        aria-checked={isOn}
        disabled={isBusy}
        onClick={() => void (isOn ? turnOff() : turnOn())}
        className="mt-4 flex w-full items-start gap-4 text-left disabled:opacity-60"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">{t('push_live')}</span>
          <span className="mt-0.5 block text-pretty text-sm text-muted">{t('push_live_sub')}</span>
        </span>
        <Toggle isOn={isOn} />
      </button>
      {note && <p role={note.isError ? 'alert' : 'status'} className={cn('mt-4 text-pretty rounded-lg px-3 py-2 text-sm', note.isError ? 'bg-live/15' : 'bg-surface')}>{t(note.key)}</p>}
      {isOn && followed.length > 0 && (
        <>
          <ChannelPicker channels={channels} />
          {isIos && <OpenIn />}
          {(count > 0 || isLost) && <p className="mb-3 mt-5 text-pretty text-sm tabular-nums text-muted">{t(status, { n: count })}</p>}
          {!isLost && <div className={cn(!count && 'mt-5')}><Button onClick={() => void sendTest()} isDisabled={isBusy}>{t('push_test')}</Button></div>}
        </>
      )}
      {isOn && !followed.length && (
        <div onClick={closeNotifications}>
          <EmptyState icon="users" title={t('push_channels_none')} link={{ href: PATHS.explore, label: ui('exploreCategories') }} />
        </div>
      )}
    </>
  )
}

/** where a tapped notification opens */
function OpenIn() {
  const { prefs, savePrefs } = playerPrefs()
  const [app, setApp] = useState((prefs.notifApp as string | null) ?? '')
  const pick = (id: string) => {
    prefs.notifApp = id || null
    savePrefs()
    setApp(id)
  }
  const options = [{ id: '', label: t('notif_app_off') }, { id: 'app', label: 'TwitchUnblock' }, { id: 'test', label: 'TU Test' }]
  return (
    <div className="mt-6">
      <RadioChips name="notif-app" label={t('notif_app')} options={options} value={app} onChange={pick} />
      <p className="mt-2 text-pretty text-xs text-muted">{t('notif_app_sub')}</p>
    </div>
  )
}

/** a search only earns its place in a long list */
const SEARCH_FROM = 8

const lightRows = (list: HTMLUListElement | null) => (list ? hoverBackground(list, 'button', 'inset-x-1.5 rounded-lg bg-raised') : undefined)

function ChannelPicker({ channels }: { channels: Async<Channel[]> }) {
  const { followed, muted } = usePush()
  const [search, setSearch] = useState('')
  const known = new Map(channels.status === 'ready' ? channels.data.map((c) => [c.login, c]) : [])
  const nameOf = (login: string) => known.get(login)?.name || login
  const notified = followed.filter((l) => !muted.has(l)).length
  const q = search.trim().toLowerCase()
  const rows = followed
    .filter((l) => `${l} ${nameOf(l)}`.toLowerCase().includes(q))
    .toSorted((a, b) => nameOf(a).localeCompare(nameOf(b), undefined, { sensitivity: 'base' }))

  const toggle = (login: string) => {
    const next = new Set(muted)
    if (!next.delete(login)) next.add(login)
    setMuted(next)
  }

  return (
    <section aria-label={t('push_channels')} className="mt-6">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-medium">{t('push_channels')}</h3>
        <button type="button" onClick={() => setMuted(new Set(notified ? followed : []))} className="shrink-0 text-sm text-muted transition-colors duration-150 hover:text-fg">
          {t(notified ? 'push_channels_all_off' : 'push_channels_all_on')}
        </button>
      </div>
      <p className="mt-0.5 text-pretty text-sm tabular-nums text-muted">{t('push_channels_count', { n: notified, total: followed.length })}</p>
      {followed.length >= SEARCH_FROM && (
        <label className="mt-3 flex h-10 cursor-text items-center gap-2 rounded-xl bg-surface px-3 text-sm text-subtle shadow-field focus-within:shadow-field-focus">
          <Icon name="search" className="size-4" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t('search')} aria-label={t('search')} autoComplete="off" className="min-w-0 flex-1 cursor-text bg-transparent text-fg outline-none placeholder:text-subtle" />
        </label>
      )}
      <div className="relative mt-3 overflow-hidden rounded-xl bg-surface shadow-field">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]" />
        <ul ref={lightRows} className="relative isolate max-h-64 overflow-y-auto overscroll-contain p-1.5">
          {rows.map((login) => (
            <li key={login}>
              <button type="button" role="switch" aria-checked={!muted.has(login)} onClick={() => toggle(login)} className="flex w-full items-center gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm">
                <Avatar src={known.get(login)?.avatar ?? ''} name={nameOf(login)} isLazy className="size-7 text-xs" />
                <span className="min-w-0 flex-1 truncate">{nameOf(login)}</span>
                <Toggle isOn={!muted.has(login)} />
              </button>
            </li>
          ))}
          {!rows.length && <li role="status" className="px-2.5 py-2 text-sm text-muted">{t('no_result')}</li>}
        </ul>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-surface [-webkit-mask-image:linear-gradient(to_top,black,transparent)]" />
      </div>
    </section>
  )
}
