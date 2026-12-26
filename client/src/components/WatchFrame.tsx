import { useEffect, useRef, useState, type ReactNode } from 'react'
import '../chat/chat-base.css'
import '../chat/chat-skin.css'
import '../chat/chat-connect.css'
import { cn } from '../lib/cn'
import { glide, WIDE } from '../lib/glide'
import { useTheatre } from '../lib/useTheatre'
import { useMini } from '../mini'
import '../player/player-base.css'
import '../player/player-skin.css'
import { ChatPanel } from './ChatPanel'
import { MiniControls, MiniMove, type MiniInfo } from './MiniPlayer'
import { SkeletonReveal } from './SkeletonReveal'
import { HeaderSkeleton, WatchLoading } from './WatchParts'

export type Hosts = { frame: HTMLElement; player: HTMLElement; chat: HTMLElement }

export type FrameControls = {
  isChatOpen: () => boolean
  setChat: (open: boolean | ((v: boolean) => boolean)) => void
  toggleTheatre: () => void
}

type Props = {
  /** puts the player and chat in place and returns its cleanup. must be stable */
  mount: (hosts: Hosts, controls: FrameControls) => () => void
  overlay: ReactNode
  isLoading: boolean
  header: ReactNode
  about: ReactNode
  mini?: MiniInfo | null
}

export function WatchFrame({ mount, overlay, isLoading, header, about, mini = null }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const playerHost = useRef<HTMLDivElement>(null)
  const chatHost = useRef<HTMLElement>(null)
  const isChatOpenRef = useRef(true)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const miniHref = useMini()
  const isMini = miniHref !== null
  const [isTheatre, toggleTheatre] = useTheatre(isMini)

  useEffect(() => {
    if (!frame.current || !playerHost.current || !chatHost.current) return
    // the next video of a collection keeps this page
    frame.current.parentElement?.scrollTo(0, 0)
    let isMounted = false
    const unmount = mount(
      { frame: frame.current, player: playerHost.current, chat: chatHost.current },
      {
        isChatOpen: () => isChatOpenRef.current,
        setChat: (open) => {
          isChatOpenRef.current = typeof open === 'function' ? open(isChatOpenRef.current) : open
          const draw = () => setIsChatOpen(isChatOpenRef.current)
          if (isMounted && WIDE.matches) glide(draw)
          else draw()
        },
        toggleTheatre,
      },
    )
    isMounted = true
    return unmount
  }, [mount, toggleTheatre])

  return (
    <div className={cn('relative flex h-full flex-col overflow-clip md:-ms-[276px] md:ps-[276px] lg:flex-row lg:pb-3 lg:pe-3 lg:ps-[288px]', isTheatre && 'lg:bg-black lg:pb-0 lg:pe-0 lg:ps-[276px]')}>
      {/* reaches under the sidebar and the chat: the video is not cut while they move */}
      <div className={cn('lg:-me-[352px] lg:-ms-[288px] lg:min-w-0 lg:flex-1 lg:overflow-y-auto lg:pe-[352px] lg:ps-[288px]', isChatOpen ? 'shrink-0' : 'max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto')}>
        <div
          ref={frame}
          data-glide
          className={cn(
            'watch-frame aspect-video overflow-hidden bg-black',
            isMini
              ? 'visible fixed bottom-4 end-4 w-80 rounded-2xl shadow-float max-md:bottom-[calc(4.25rem+env(safe-area-inset-bottom))] max-md:end-3 max-md:w-48 max-md:rounded-xl'
              : 'relative mx-auto w-full lg:max-w-[calc((100dvh-200px)*16/9)] lg:rounded-2xl',
            isTheatre && 'lg:aspect-auto lg:h-full lg:max-w-none lg:rounded-none',
          )}
        >
          <div ref={playerHost} className="contents" />
          <WatchLoading isLoading={isLoading} />
          {overlay}
          {isMini && <MiniControls href={miniHref} info={mini} frame={frame} />}
        </div>
        <div className={cn(isTheatre && 'lg:hidden')}>
          {(isLoading || header) && <SkeletonReveal isLoading={!header} skeleton={<HeaderSkeleton />}>{header}</SkeletonReveal>}
          {/* on phones the chat takes this space */}
          <div data-glide className={cn(isChatOpen && 'max-lg:hidden')}>{about}</div>
        </div>
      </div>
      <MiniMove isMini={isMini} frame={frame} />
      <ChatPanel host={chatHost} isOpen={isChatOpen} isTheatre={isTheatre} />
    </div>
  )
}
