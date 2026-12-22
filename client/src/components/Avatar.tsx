import { useState } from 'react'
import { cn } from '../lib/cn'
import { initial } from '../lib/format'

type Props = {
  src: string
  name: string
  /** Tamaño y tipografía de la inicial, p. ej. 'size-8 text-sm'. */
  className?: string
  isLazy?: boolean
}

/** Foto de canal con respaldo: si no carga, muestra la inicial del nombre. */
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
      onError={() => setFailedSrc(src)}
      className={cn('img-edge shrink-0 rounded-full bg-surface object-cover', className)}
    />
  )
}
