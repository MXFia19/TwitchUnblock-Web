import type { ComponentProps } from 'react'
import { cn } from '../lib/cn'

// already seen: it comes from the cache, nothing to wait for
const seen = new Set<string>()

function arrive(img: HTMLImageElement | null) {
  if (!img || seen.has(img.src) || (img.complete && img.naturalWidth)) return
  img.toggleAttribute('data-arriving', true)
  const show = () => { seen.add(img.src); img.removeAttribute('data-arriving') }
  const listeners = new AbortController()
  // decoded first, or the blur would start on an empty box
  img.addEventListener('load', () => { img.decode().then(show, show) }, { once: true, signal: listeners.signal })
  img.addEventListener('error', show, { once: true, signal: listeners.signal })
  return () => listeners.abort()
}

export function Picture({ className, ...props }: ComponentProps<'img'>) {
  return <img ref={arrive} alt="" loading="lazy" decoding="async" {...props} className={cn('t-picture', className)} />
}
