import { useState, type ReactNode } from 'react'
import { cn } from '../lib/cn'

type Props = { isLoading: boolean; skeleton: ReactNode; children: ReactNode; className?: string }

/** skeleton reveal (14) in flow, for blocks whose height depends on the data */
export function SkeletonReveal({ isLoading, skeleton, children, className }: Props) {
  // data already loaded: the page fades in on its own
  const [hasSkeleton, setHasSkeleton] = useState(isLoading)
  if (isLoading && !hasSkeleton) setHasSkeleton(true)
  return (
    <div className={cn('t-skel is-flow is-long', !isLoading && 'is-revealed', className)}>
      {hasSkeleton && <div aria-hidden="true" className={cn('t-skel-skeleton', isLoading && 'is-pulsing')}>{skeleton}</div>}
      <div aria-busy={isLoading} className="t-skel-content">{!isLoading && children}</div>
    </div>
  )
}
