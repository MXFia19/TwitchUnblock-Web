import { useEffect, useRef, useState, type ReactNode } from 'react'
import '../chat/chat-base.css'
import '../chat/chat-skin.css'
import '../chat/chat-connect.css'
import { cn } from '../lib/cn'
import { useTheatre } from '../lib/useTheatre'
import '../player/player-base.css'
import '../player/player-skin.css'
import { ChatPanel } from './ChatPanel'
import { SkeletonReveal } from './SkeletonReveal'
import { HeaderSkeleton, WatchLoading } from './WatchParts'

export type Hosts = { frame: HTMLElement; player: HTMLElement; chat: HTMLElement }

export type FrameControls = {
  isChatOpen: () => boolean
  setChat: (open: boolean | ((v: boolean) => boolean)) => void
  toggleTheatre: () => void
}

type Props = {
  /** puts the engine's player and chat in place and returns its cleanup. must be stable */
  mount: (hosts: Hosts, controls: FrameControls) => () => void
  overlay: ReactNode
  /** nothing to play yet, and the header may still be on its way */
  isLoading: boolean
  header: ReactNode
  about: ReactNode
}

/** the engine's player and chat in our layout, for streams and videos */
export function WatchFrame({ mount, overlay, isLoading, header, about }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const playerHost = useRef<HTMLDivElement>(null)
  const chatHost = useRef<HTMLElement>(null)
  const isChatOpenRef = useRef(true)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const [isTheatre, toggleTheatre] = useTheatre()

  useEffect(() => {
    if (!frame.current || !playerHost.current || !chatHost.current) return
    // the next video of a collection keeps this page
    frame.current.parentElement?.scrollTo(0, 0)
    return mount(
      { frame: frame.current, player: playerHost.current, chat: chatHost.current },
      {
        isChatOpen: () => isChatOpenRef.current,
        setChat: (open) => {
          isChatOpenRef.current = typeof open === 'function' ? open(isChatOpenRef.current) : open
          setIsChatOpen(isChatOpenRef.current)
        },
        toggleTheatre,
      },
    )
  }, [mount, toggleTheatre])

  // 12 px to the edges and between panels, like the sidebar
  return (
    <div className={cn('relative flex h-full flex-col overflow-hidden lg:flex-row lg:p-3 lg:pt-0', isTheatre && 'lg:p-0')}>
      <div className={cn('lg:min-w-0 lg:flex-1 lg:overflow-y-auto', isChatOpen ? 'shrink-0' : 'max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto')}>
        <div
          ref={frame}
          className={cn(
            'watch-frame relative mx-auto aspect-video w-full overflow-hidden bg-black lg:max-w-[calc((100dvh-200px)*16/9)] lg:rounded-2xl',
            isTheatre && 'lg:aspect-auto lg:h-full lg:max-w-none lg:rounded-none',
          )}
        >
          <div ref={playerHost} className="contents" />
          <WatchLoading isLoading={isLoading} />
          {overlay}
        </div>
        <div className={cn(isTheatre && 'lg:hidden')}>
          {(isLoading || header) && <SkeletonReveal isLoading={!header} skeleton={<HeaderSkeleton />}>{header}</SkeletonReveal>}
          {/* on phones the chat takes this space: it shows once the chat is closed */}
          <div className={cn(isChatOpen && 'max-lg:hidden')}>{about}</div>
        </div>
      </div>
      <ChatPanel host={chatHost} isOpen={isChatOpen} isTheatre={isTheatre} />
    </div>
  )
}
