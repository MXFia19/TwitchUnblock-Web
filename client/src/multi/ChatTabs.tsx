import { AnimatePresence, usePresence } from 'motion/react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { cssEase, isStill } from '../chat/chat-motion'
import { cssMs } from '../lib/cssMs'
import { Avatar } from '../components/Avatar'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import type { Tile } from './engine-multi'

type Props = {
  tiles: Tile[]
  /** whose chat shows */
  shownKey: string
  /** whose sound you hear. it gets a violet ring */
  audible: string
  onPick: (key: string) => void
}

/** once there is a choice, whose chat shows. the row makes room as channels come and go */
export function ChatTabs({ tiles, shownKey, audible, onPick }: Props) {
  const shown = tiles.findIndex((x) => x.key === shownKey)
  return (
    <div inert={tiles.length < 2} data-open={tiles.length > 1} className="t-chat-tabs shrink-0 px-3">
      <div className="min-h-0 overflow-hidden">
        <nav ref={markReady} aria-label={t('multi_chat')} className="@container relative isolate mt-2 flex rounded-full bg-panel p-1 ring-1 ring-inset ring-line">
          {/* sized by css alone, so it turns into its new shape along with the tabs. in cqw: safari rounds a % of its own width */}
          <span
            aria-hidden="true"
            className="t-tabs-pill absolute inset-y-1 left-1 -z-10 rounded-full bg-raised"
            style={{ width: `calc(100cqw / ${tiles.length})`, transform: `translateX(calc(100cqw / ${tiles.length} * ${shown}))` }}
          />
          <AnimatePresence>
            {tiles.map((x, i) => (
              <ChatTab key={x.key} tile={x} index={i} count={tiles.length} isShown={x.key === shownKey} isHeard={x.key === audible} isTight={tiles.length === 4 || tiles.length === 5} isPhotoOnly={tiles.length > 5} onPick={() => onPick(x.key)} />
            ))}
          </AnimatePresence>
        </nav>
      </div>
    </div>
  )
}

/** the tabs that were already there do not grow in */
const markReady = (nav: HTMLElement | null) => {
  const frame = requestAnimationFrame(() => nav?.setAttribute('data-ready', ''))
  return () => cancelAnimationFrame(frame)
}

/** grown in, so it does not grow again when it changes places */
const markGrown = (tab: HTMLElement | null) => {
  void tab?.offsetWidth
  tab?.setAttribute('data-grown', '')
}

type TabProps = { tile: Tile; index: number; count: number; isShown: boolean; isHeard: boolean; isTight: boolean; isPhotoOnly: boolean; onPick: () => void }

function ChatTab({ tile, index, count, isShown, isHeard, isTight, isPhotoOnly, onPick }: TabProps) {
  const [isPresent, remove] = usePresence()
  useEffect(() => {
    if (isPresent) return
    const timer = setTimeout(remove, cssMs('--tabs-dur'))
    return () => clearTimeout(timer)
  }, [isPresent, remove])
  const tab = useRef<HTMLButtonElement>(null)
  const last = useRef({ index, count })
  useEffect(() => markGrown(tab.current), [])
  // in another order they travel with the pill. all are as wide
  useLayoutEffect(() => {
    const from = last.current
    last.current = { index, count }
    if (from.count !== count || from.index === index || isStill()) return
    tab.current?.animate([{ transform: `translateX(${(from.index - index) * 100}%)` }, {}], { duration: cssMs('--tabs-dur'), easing: cssEase('--tabs-ease') })
  }, [index, count])
  return (
    <button
      ref={tab}
      type="button"
      onClick={onPick}
      title={tile.name}
      inert={!isPresent}
      data-leaving={isPresent ? undefined : ''}
      aria-current={isShown && isPresent ? 'true' : undefined}
      className={cn(
        't-chat-tab press flex h-8 min-w-0 grow basis-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-1.5 text-sm font-medium text-muted hover:text-fg',
        // names in the chat's width. past five only the photos fit
        isTight && 'gap-1 px-1 text-xs',
        isShown && 'text-fg',
      )}
    >
      <Avatar src={tile.avatar ?? ''} name={tile.name} className={cn('size-5 text-[10px]', isTight && 'size-4', isHeard && '[box-shadow:0_0_0_2px_var(--color-accent-hi)]')} />
      <span className={isPhotoOnly ? 'sr-only' : 'truncate'}>{tile.name}</span>
    </button>
  )
}
