import { useState } from 'react'
import { cn } from '../lib/cn'
import { initial } from '../lib/format'

type Props = {
  src: string
  name: string
  /** size and type of the initial, e.g. 'size-8 text-sm' */
  className?: string
  isLazy?: boolean
}

/** falls back to the initial when the photo fails */
export function Avatar({ src, name, className, isLazy = false }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (!src || failedSrc === src) {
    return (
      <span aria-hidden="true" className={cn('img-edge grid shrink-0 place-items-center rounded-full bg-raised font-medium text-muted', className)}>
        {initial(name)}
      </span>
    )
  }
  return (
    <img
      src={src}
      alt=""
      loading={isLazy ? 'lazy' : undefined}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={cn('img-edge shrink-0 rounded-full bg-surface object-cover', className)}
    />
  )
}
