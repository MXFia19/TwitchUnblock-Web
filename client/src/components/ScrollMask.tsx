import type { ReactNode } from 'react'

const FADE = 'absolute inset-x-0 bg-bg'

/** the page fades at both edges of its scroller instead of being cut. at the top only once it
 *  scrolls (transitions.css) */
export const ScrollMask = ({ children }: { children: ReactNode }) => (
  <>
    <div className="pointer-events-none sticky top-0 z-20 h-0">
      <div className={`${FADE} scroll-mask-top top-0 h-12 [-webkit-mask-image:linear-gradient(to_bottom,black,transparent)]`} />
    </div>
    {children}
    <div className="pointer-events-none sticky bottom-0 z-20 h-0">
      <div className={`${FADE} bottom-0 h-16 [-webkit-mask-image:linear-gradient(to_top,black,transparent)]`} />
    </div>
  </>
)
