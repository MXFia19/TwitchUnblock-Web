import { useEffect, useRef, useState, type ReactNode } from 'react'
import '../chat/chat-base.css'
import '../chat/chat-skin.css'
import { cn } from '../lib/cn'
import '../player/player-base.css'
import '../player/player-skin.css'
import { SkeletonReveal } from './SkeletonReveal'
import { HeaderSkeleton } from './WatchParts'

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
  /** the header is still on its way */
  isLoading: boolean
  header: ReactNode
  about: ReactNode
}

/** what Esc closes before leaving theatre mode */
const OPEN_LAYER = ['.p-menu', '.emote-picker', '.user-card', '.bot-cmds', '.chat-suggest', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).join(', ')

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

/** the engine's player and chat in our layout, for streams and videos */
export function WatchFrame({ mount, overlay, isLoading, header, about }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const playerHost = useRef<HTMLDivElement>(null)
  const chatHost = useRef<HTMLElement>(null)
  const isChatOpenRef = useRef(true)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const [isTheatre, setIsTheatre] = useState(storedTheatre)

  useEffect(() => {
    if (!frame.current || !playerHost.current || !chatHost.current) return
    return mount(
      { frame: frame.current, player: playerHost.current, chat: chatHost.current },
      {
        isChatOpen: () => isChatOpenRef.current,
        setChat: (open) => setIsChatOpen((v) => (isChatOpenRef.current = typeof open === 'function' ? open(v) : open)),
        toggleTheatre: () => setIsTheatre((v) => !v),
      },
    )
  }, [mount])

  // theatre mode lives on <html>, so css can hide both bars
  useEffect(() => {
    try { localStorage.setItem(THEATRE_KEY, isTheatre ? '1' : '0') } catch { /* no storage */ }
    if (!isTheatre) return
    document.documentElement.setAttribute('data-theatre', '')
    // capture: Esc closes any open menu first
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.fullscreenElement || document.querySelector(OPEN_LAYER)) return
      if (e.target instanceof Element && e.target.closest('input, textarea')) return
      setIsTheatre(false)
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.documentElement.removeAttribute('data-theatre')
      window.removeEventListener('keydown', onKey, true)
    }
  }, [isTheatre])

  // 12 px to the edges and between panels, like the sidebar
  return (
    <div className={cn('flex h-full flex-col lg:flex-row lg:gap-3 lg:p-3 lg:pt-0', isTheatre && 'lg:gap-0 lg:p-0')}>
      <div className={cn('lg:min-w-0 lg:flex-1 lg:overflow-y-auto', isChatOpen ? 'shrink-0' : 'max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto')}>
        <div
          ref={frame}
          className={cn(
            'relative mx-auto aspect-video w-full overflow-hidden bg-black lg:max-w-[calc((100dvh-200px)*16/9)] lg:rounded-2xl',
            isTheatre && 'lg:aspect-auto lg:h-full lg:max-w-none lg:rounded-none',
          )}
        >
          <div ref={playerHost} className="contents" />
          {overlay}
        </div>
        <div className={cn(isTheatre && 'lg:hidden')}>
          {(isLoading || header) && <SkeletonReveal isLoading={!header} skeleton={<HeaderSkeleton />}>{header}</SkeletonReveal>}
          {/* on phones the chat takes this space: it shows once the chat is closed */}
          <div className={cn(isChatOpen && 'max-lg:hidden')}>{about}</div>
        </div>
      </div>
      <aside
        ref={chatHost}
        hidden={!isChatOpen}
        aria-label="Chat"
        className={cn(
          'flex min-h-0 flex-1 flex-col overflow-hidden border-t border-line bg-panel lg:w-[340px] lg:flex-none lg:rounded-2xl lg:border-t-0 lg:shadow-float lg:ring-1 lg:ring-line',
          isTheatre && 'lg:rounded-none lg:border-l lg:shadow-none lg:ring-0',
        )}
      />
    </div>
  )
}
