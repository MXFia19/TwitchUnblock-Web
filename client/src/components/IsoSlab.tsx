import type { CSSProperties, ReactNode } from 'react'
import { LYING, onFloor } from '../lib/isometric'

const DEPTH = 9

type Props = { x: number; y: number; width: number; height: number; /** in the entrance */ order: number; /** violet, and floats */ isLit?: boolean; children: ReactNode }

/** an isometric tile with something drawn on it */
export function IsoSlab({ x, y, width, height, order, isLit, children }: Props) {
  const face = (depth: number, className: string, strokeWidth?: number) => (
    <g key={`${depth}${className}`} transform={`translate(0 ${depth})`}>
      <rect width={width} height={height} rx="12" transform={LYING} className={className} strokeWidth={strokeWidth} />
    </g>
  )
  // opaque: the copies would add up
  const edge = isLit ? 'stroke-accent-hi' : 'stroke-subtle'
  const side = isLit ? 'fill-[color-mix(in_oklab,var(--color-accent),black_40%)]' : 'fill-panel'
  const layers = Array.from({ length: DEPTH + 1 }, (_, i) => DEPTH - i)
  return (
    <g transform={onFloor(x, y)}>
      <g className="iso-in" style={{ '--i': order } as CSSProperties}>
        {isLit && face(DEPTH, 'fill-black/40')}
        <g className={isLit ? 'iso-float' : undefined}>
          {/* stacked copies give the thickness: outlines first, so only the silhouette shows */}
          {layers.map((depth) => face(depth, edge, 3))}
          {layers.map((depth) => face(depth, side))}
          {face(0, isLit ? 'fill-accent stroke-accent-hi' : 'fill-raised stroke-subtle', 1.5)}
          <g transform={LYING}>{children}</g>
        </g>
      </g>
    </g>
  )
}
