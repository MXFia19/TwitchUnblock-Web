import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { followSession, mountChat } from '../chat/engine-chat'
import { openKickChat } from '../chat/kick-chat'
import { ADD_ID } from '../components/AddVideos'
import { ChatPanel } from '../components/ChatPanel'
import { MosaicArt } from '../components/MosaicArt'
import { MultiBar } from '../components/MultiBar'
import { getChannelInfo, getVideoInfo, playerPrefs, type Channel } from '../engine'
import { ui } from '../i18n'
import { isKick } from '../kick'
import { cn } from '../lib/cn'
import { glide, WIDE } from '../lib/glide'
import type { Async } from '../lib/useAsync'
import { useTheatre } from '../lib/useTheatre'
import { ChatTabs } from '../multi/ChatTabs'
import { mountMulti, onTileTime, showMulti, tilePosition, useMulti, type Tile } from '../multi/engine-multi'
import '../multi/multi.css'
import { askKick } from '../multi/tile-header'
import { navigate, PATHS } from '../router'

const RETRY_MS = 10_000

type Props = {
  /** from the address: logins and v:<video>~<seconds> */
  videos: string[]
  followed: Async<Channel[]>
}

export function MultiLive({ videos, followed }: Props) {
  const { tiles, audible } = useMulti()
  const host = useRef<HTMLDivElement>(null)
  const [isTheatre, toggleTheatre] = useTheatre()
  const [isChatOn, setIsChatOn] = useState(() => playerPrefs().prefs.multiChat !== false)
  // a tab shows another chat until the sound moves
  const [picked, setPicked] = useState({ key: '', audible: '' })
  const isEmpty = !tiles.length
  const wanted = videos.join()

  // layout: its cleanup must run while the tiles are still in the page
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
    if (WIDE.matches) glide(() => setIsChatOn(isOn))
    else setIsChatOn(isOn)
  }
  const shownKey = picked.audible === audible && tiles.some((x) => x.key === picked.key) ? picked.key : audible
  const shown = tiles.find((x) => x.key === shownKey)
  const isChatOpen = isChatOn && !isEmpty

  return (
    <div className={cn('multi-page relative flex h-full flex-col overflow-clip md:-ms-[276px] md:ps-[276px] lg:flex-row lg:pb-3 lg:pe-3 lg:ps-[288px]', isTheatre && 'lg:pb-0 lg:pe-0 lg:ps-[276px]')}>
      <div className={cn('flex min-w-0 flex-col lg:flex-1', isChatOpen ? 'max-lg:shrink-0' : 'min-h-0 flex-1')}>
        <MultiBar followed={followed} isChatOn={isChatOn} onChat={() => setChat(!isChatOn)} isTheatre={isTheatre} onTheatre={toggleTheatre} />
        <div ref={host} data-chat={isChatOpen} className={cn('multi-host', isEmpty ? 'hidden' : 'min-h-0', !isEmpty && !isChatOpen && 'max-lg:flex-1 max-lg:overflow-y-auto')} />
        {isEmpty && <Empty />}
      </div>
      <ChatPanel isOpen={isChatOpen} isTheatre={isTheatre}>
        {!isEmpty && <ChatTabs tiles={tiles} shownKey={shownKey} audible={audible} onPick={(key) => setPicked({ key, audible })} />}
        {isChatOpen && shown && <TileChat key={shown.key} tile={shown} onHide={() => setChat(false)} />}
      </ChatPanel>
    </div>
  )
}

function Empty() {
  return (
    <div className="grid flex-1 place-content-center justify-items-center px-6 text-center">
      <div data-glide><MosaicArt className="w-72 max-w-full md:w-88" /></div>
      <button type="button" data-glide popoverTarget={ADD_ID} className="press mt-6 inline-flex h-10 items-center rounded-full bg-accent px-5 text-sm font-medium text-accent-fg shadow-depth hover:bg-accent-hover">{ui('chooseChannels')}</button>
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
  let retry = 0
  const { chat, release } = mountChat(host, {
    getDelay: () => 0,
    isPlaying: () => isCurrent,
    onHide,
    onOpenChannel: (l) => { navigate(PATHS.channel(l)) },
  })
  const stopSession = followSession(chat)
  const stopTime = onTileTime((k, seconds) => { if (k === key) chat.tick(seconds) })
  const open = async () => {
    if (isKick(login)) {
      chat.refreshComposer()
      const channel = await askKick(login).catch(() => undefined)
      if (!isCurrent) return
      if (channel) openKickChat(chat, channel)
      // null: there is no such channel
      else if (channel === undefined) retry = window.setTimeout(open, RETRY_MS)
      return
    }
    const channel = vod ? (await getVideoInfo(vod, login).catch(() => null))?.channel : await getChannelInfo(login).catch(() => null)
    if (!isCurrent) return
    if (vod) chat.openVod({ videoId: vod, channelId: channel?.id ?? '', channelLogin: channel?.login ?? login, startAt: tilePosition({ key, vod, login, name: '' }) })
    else chat.openLive({ channel: login, channelId: channel?.id ?? null })
  }
  void open()
  return () => {
    isCurrent = false
    clearTimeout(retry)
    stopSession()
    stopTime()
    release()
  }
}
