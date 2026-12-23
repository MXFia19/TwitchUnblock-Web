import { useEffect, useRef, useState, type ReactNode } from 'react'
import '../chat/chat-base.css'
import '../chat/chat-skin.css'
import { cn } from '../lib/cn'
import '../player/player-base.css'
import '../player/player-skin.css'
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

/** what Esc closes before leaving theatre mode */
const OPEN_LAYER = ['.p-menu', '.emote-picker', '.user-card', '.bot-cmds', '.chat-suggest', '.chat-users', '.chat-info', '.chat-rewards']
  .map((s) => `${s}:not([hidden])`).concat('dialog[open]').join(', ')

const THEATRE_KEY = 'tu_theatre'
const storedTheatre = () => { try { return localStorage.getItem(THEATRE_KEY) === '1' } catch { return false } }

/** the engine's player and chat in our layout, for streams and videos */
export function WatchFrame({ mount, overlay, isLoading, header, about }: Props) {
  const frame = useRef<HTMLDivElement>(null)
  const playerHost = useRef<HTMLDivElement>(null)
  const chatHost = useRef<HTMLElement>(null)
  const chatSlide = useRef<HTMLDivElement>(null)
  const isChatOpenRef = useRef(true)
  const [isChatOpen, setIsChatOpen] = useState(true)
  const [isTheatre, setIsTheatre] = useState(storedTheatre)

  useEffect(() => {
    if (!frame.current || !playerHost.current || !chatHost.current) return
    // the next video of a collection keeps this page
    frame.current.parentElement?.scrollTo(0, 0)
    return mount(
      { frame: frame.current, player: playerHost.current, chat: chatHost.current },
      {
        isChatOpen: () => isChatOpenRef.current,
        setChat: (open) => {
          // on phones it leaves the flow to slide down, so it keeps its height
          const slide = chatSlide.current
          if (slide && isChatOpenRef.current) slide.style.setProperty('--chat-h', `${slide.offsetHeight}px`)
          isChatOpenRef.current = typeof open === 'function' ? open(isChatOpenRef.current) : open
          setIsChatOpen(isChatOpenRef.current)
        },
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
    <div className={cn('relative flex h-full flex-col overflow-hidden lg:flex-row lg:p-3 lg:pt-0', isTheatre && 'lg:p-0')}>
      <div className={cn('lg:min-w-0 lg:flex-1 lg:overflow-y-auto', isChatOpen ? 'shrink-0' : 'max-lg:min-h-0 max-lg:flex-1 max-lg:overflow-y-auto')}>
        <div
          ref={frame}
          className={cn(
            'relative mx-auto aspect-video w-full overflow-hidden bg-black lg:max-w-[calc((100dvh-200px)*16/9)] lg:rounded-2xl',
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
      <div ref={chatSlide} inert={!isChatOpen} data-open={isChatOpen} className="chat-slide flex min-h-0 lg:shrink-0">
        <aside
          ref={chatHost}
          aria-label="Chat"
          className={cn(
            'flex min-h-0 flex-col overflow-hidden border-t border-line bg-panel max-lg:w-full lg:ml-3 lg:w-[340px] lg:shrink-0 lg:rounded-2xl lg:border-t-0 lg:shadow-float lg:ring-1 lg:ring-line',
            isTheatre && 'lg:ml-0 lg:w-[352px] lg:rounded-none lg:border-l lg:shadow-none lg:ring-0',
          )}
        />
      </div>
    </div>
  )
}
