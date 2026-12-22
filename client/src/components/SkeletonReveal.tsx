import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

type Props = { isLoading: boolean; skeleton: ReactNode; children: ReactNode; className?: string }

/** skeleton reveal de transitions.dev (14) en su variante en flujo
 *  (transitions.css): para bloques cuyo alto depende de lo que llega. */
export function SkeletonReveal({ isLoading, skeleton, children, className }: Props) {
  return (
    <div className={cn('t-skel is-flow is-long', !isLoading && 'is-revealed', className)}>
      <div aria-hidden="true" className={cn('t-skel-skeleton', isLoading && 'is-pulsing')}>{skeleton}</div>
      <div aria-busy={isLoading} className="t-skel-content">{!isLoading && children}</div>
    </div>
  )
}
