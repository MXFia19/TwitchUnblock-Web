import type { ReactNode, Ref } from 'react'
import { cn } from '../lib/cn'
import { WIDE } from '../lib/glide'

type Props = {
  isOpen: boolean
  isTheatre: boolean
  /** where the engine's chat goes */
  host?: Ref<HTMLElement>
  children?: ReactNode
}

/** on phones it leaves the flow to slide down, so it keeps its height */
function keepHeight(slide: HTMLElement | null) {
  if (!slide) return
  // every message inherits it: beside the video it isn't used, and there it stalled each click
  const observer = new ResizeObserver(() => { if (!WIDE.matches) slide.style.setProperty('--chat-h', `${slide.offsetHeight}px`) })
  observer.observe(slide)
  return () => observer.disconnect()
}

/** the chat beside the video, or under it on phones. it slides out of the window */
export function ChatPanel({ isOpen, isTheatre, host, children }: Props) {
  return (
    <div ref={keepHeight} inert={!isOpen} data-open={isOpen} className="chat-slide flex min-h-0 lg:shrink-0">
      <aside
        ref={host}
        data-glide
        aria-label="Chat"
        className={cn(
          'flex min-h-0 flex-col overflow-hidden border-t border-line bg-panel max-lg:w-full lg:ml-3 lg:w-[340px] lg:shrink-0 lg:rounded-2xl lg:border-t-0 lg:shadow-float lg:ring-1 lg:ring-line',
          isTheatre && 'lg:ml-0 lg:w-[352px] lg:rounded-none lg:border-l lg:shadow-none lg:ring-0',
        )}
      >
        {children}
      </aside>
    </div>
  )
}
