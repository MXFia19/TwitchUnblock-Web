import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { followSession, mountChat } from '../chat/engine-chat'
import { AddVideos, ADD_ID } from '../components/AddVideos'
import { ChatPanel } from '../components/ChatPanel'
import { Icon } from '../components/Icon'
import { Tabs } from '../components/Tabs'
import { getChannelInfo, getVideoInfo, playerPrefs, toast, type Channel } from '../engine'
import { t, ui } from '../i18n'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { useTheatre } from '../lib/useTheatre'
import { MAX_TILES, mountMulti, multiLink, onTileTime, showMulti, tilePosition, useMulti, type Tile } from '../multi/engine-multi'
import '../multi/multi.css'
import { navigate, PATHS } from '../router'

type Props = {
  /** from the address: logins and v:<video>~<seconds> */
  videos: string[]
  followed: Async<Channel[]>
}

/** up to four streams and videos at once, with the chat of the one that sounds */
export function MultiLive({ videos, followed }: Props) {
  const { tiles, audible } = useMulti()
  const host = useRef<HTMLDivElement>(null)
  const [isTheatre, toggleTheatre] = useTheatre()
  const [isChatOn, setIsChatOn] = useState(() => playerPrefs().prefs.multiChat !== false)
  // a tab shows another chat until the sound moves
  const [picked, setPicked] = useState({ key: '', audible: '' })
  const isEmpty = !tiles.length
  const wanted = videos.join()

  // layout: its cleanup runs while the tiles are still in the page, where the engine looks for them
  useLayoutEffect(() => (host.current ? mountMulti(host.current) : undefined), [])
  // also with the first video added
  useEffect(() => showMulti(wanted ? wanted.split(',') : []), [wanted, isEmpty])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 't' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (!(e.target instanceof Element && e.target.closest('input, textarea, [contenteditable]'))) toggleTheatre()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [toggleTheatre])

  const setChat = (isOn: boolean) => {
    const { prefs, savePrefs } = playerPrefs()
    prefs.multiChat = isOn
    savePrefs()
    setIsChatOn(isOn)
  }
  const shownKey = picked.audible === audible && tiles.some((x) => x.key === picked.key) ? picked.key : audible
  const shown = tiles.find((x) => x.key === shownKey)
  const isChatOpen = isChatOn && !isEmpty

  return (
    <div className={cn('relative flex h-full flex-col overflow-hidden lg:flex-row lg:p-3 lg:pt-0', isTheatre && 'lg:p-0')}>
      <div className={cn('flex min-w-0 flex-col lg:flex-1', isChatOpen ? 'max-lg:shrink-0' : 'min-h-0 flex-1')}>
        <header className={cn('flex h-12 shrink-0 items-center gap-1 px-4 lg:px-1', isTheatre && 'lg:px-4')}>
          <h1 className="text-lg font-medium">{t('multi_title')}</h1>
          <span className="ml-1 mr-3 text-sm tabular-nums text-muted">{tiles.length}/{MAX_TILES}</span>
          <AddVideos followed={followed} hasButton={!isEmpty && tiles.length < MAX_TILES} />
          <span className="flex-1" />
          {!isEmpty && (
            <>
              <BarButton icon="link" label={t('multi_share')} onClick={() => void copyLink()} />
              <BarButton icon="message-square" label={t('multi_chat')} isOn={isChatOn} onClick={() => setChat(!isChatOn)} />
              <BarButton icon="theatre" label={t('theatre')} isOn={isTheatre} onClick={toggleTheatre} className="max-lg:hidden" />
            </>
          )}
        </header>
        <div ref={host} data-chat={isChatOpen} className={cn('multi-host', isEmpty ? 'hidden' : 'min-h-0', !isEmpty && !isChatOpen && 'max-lg:flex-1 max-lg:overflow-y-auto')} />
        {isEmpty && <Empty />}
      </div>
      <ChatPanel isOpen={isChatOpen} isTheatre={isTheatre}>
        {tiles.length > 1 && (
          <div className="shrink-0 p-2 pb-0">
            <Tabs
              label={t('multi_chat')}
              tabs={tiles.map((x) => ({
                id: x.key,
                label: x.name,
                icon: x.key === audible ? 'volume' : undefined,
                isCurrent: x.key === shownKey,
                onPick: () => setPicked({ key: x.key, audible }),
              }))}
            />
          </div>
        )}
        {isChatOpen && shown && <TileChat key={shown.key} tile={shown} onHide={() => setChat(false)} />}
      </ChatPanel>
    </div>
  )
}

function BarButton({ icon, label, isOn, onClick, className }: { icon: IconName; label: string; isOn?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={isOn}
      title={label}
      className={cn('press grid size-10 place-items-center rounded-lg text-muted hover:bg-surface hover:text-fg aria-pressed:text-accent-hi', className)}
    >
      <Icon name={icon} />
    </button>
  )
}

async function copyLink() {
  const url = multiLink()
  try {
    await navigator.clipboard.writeText(url)
    toast(t('copied'), 'success')
  } catch {
    // no clipboard permission: at least it can be read
    toast(url)
  }
}

function Empty() {
  return (
    <div className="grid flex-1 place-content-center justify-items-center px-6 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-surface text-muted shadow-field">
        <Icon name="layout-dashboard" className="size-6" />
      </span>
      <p className="mt-4 text-balance font-medium">{ui('multiEmpty', { n: String(MAX_TILES) })}</p>
      <p className="mt-1 max-w-sm text-pretty text-sm text-muted">{ui('multiEmptySub')}</p>
      <button type="button" popoverTarget={ADD_ID} className="press mt-5 inline-flex h-9 items-center rounded-lg bg-accent px-3 text-sm font-medium text-accent-fg shadow-depth hover:bg-accent-hi">{ui('add')}</button>
    </div>
  )
}

function TileChat({ tile, onHide }: { tile: Tile; onHide: () => void }) {
  const host = useRef<HTMLDivElement>(null)
  const { key, vod, login } = tile
  const hide = useRef(onHide)
  useEffect(() => { hide.current = onHide })
  const source = useMemo(() => ({ key, vod, login }), [key, vod, login])
  useEffect(() => (host.current ? mountTileChat(host.current, source, () => hide.current()) : undefined), [source])
  return <div ref={host} className="flex min-h-0 flex-1 flex-col" />
}

function mountTileChat(host: HTMLElement, { key, vod, login }: Omit<Tile, 'name'>, onHide: () => void) {
  let isCurrent = true
  const { chat, release } = mountChat(host, {
    getDelay: () => 0,
    isPlaying: () => isCurrent,
    onHide,
    onOpenChannel: (l) => { navigate(PATHS.channel(l)) },
  })
  const stopSession = followSession(chat)
  const stopTime = onTileTime((k, seconds) => { if (k === key) chat.tick(seconds) })
  const open = async () => {
    const channel = vod ? (await getVideoInfo(vod, login).catch(() => null))?.channel : await getChannelInfo(login).catch(() => null)
    if (!isCurrent) return
    if (vod) chat.openVod({ videoId: vod, channelId: channel?.id ?? '', channelLogin: channel?.login ?? login, startAt: tilePosition({ key, vod, login, name: '' }) })
    else chat.openLive({ channel: login, channelId: channel?.id ?? null })
  }
  void open()
  return () => {
    isCurrent = false
    stopSession()
    stopTime()
    release()
  }
}
