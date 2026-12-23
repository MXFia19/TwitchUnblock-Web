import type { CSSProperties, ReactNode } from 'react'

const W = 160
const H = 90
const GAP = 16
const DEPTH = 9
/** the floor seen from above at 30°: whatever is drawn flat inside lies on it */
const LYING = 'matrix(0.866 0.5 -0.866 0.5 0 0)'

/** isometric mosaic: three videos, the violet one sounding, and a place to fill */
export function MosaicArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-190 -36 480 312" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <Slab column={0} row={0} order={1} isAudible>
        <path d="M62 33 98 45 62 57Z" className="fill-accent-fg stroke-accent-fg" strokeWidth="4" />
      </Slab>
      <Slab column={1} row={0} order={0}>
        <circle cx="30" cy="62" r="10" className="fill-line-strong" />
        <path d="M52 57H104M52 68H84" className="stroke-line-strong" strokeWidth="5" />
      </Slab>
      <Slab column={0} row={1} order={2}>
        <path d="M18 68H142" className="stroke-line-strong" strokeWidth="5" />
        <path d="M18 68H76" className="stroke-muted" strokeWidth="5" />
        <circle cx="76" cy="68" r="6" className="fill-fg" />
      </Slab>
      <g transform={at(1, 1)}>
        <g className="iso-in" style={{ '--i': 3 } as CSSProperties}>
          <g transform={LYING}>
            <rect width={W} height={H} rx="12" className="stroke-subtle" strokeWidth="2" strokeDasharray="7 8" />
            <path d="M80 33V57M68 45H92" className="stroke-muted" strokeWidth="4" />
          </g>
        </g>
      </g>
    </svg>
  )
}

/** where a tile starts on the floor */
function at(column: number, row: number) {
  const x = column * (W + GAP)
  const y = row * (H + GAP)
  return `translate(${0.866 * (x - y)} ${0.5 * (x + y)})`
}

type SlabProps = { column: number; row: number; order: number; isAudible?: boolean; children: ReactNode }

function Slab({ column, row, order, isAudible, children }: SlabProps) {
  const face = (y: number, className: string, strokeWidth?: number) => (
    <g key={`${y}${className}`} transform={`translate(0 ${y})`}>
      <rect width={W} height={H} rx="12" transform={LYING} className={className} strokeWidth={strokeWidth} />
    </g>
  )
  // opaque: the copies would add up
  const edge = isAudible ? 'stroke-accent-hi' : 'stroke-subtle'
  const side = isAudible ? 'fill-[color-mix(in_oklab,var(--color-accent),black_40%)]' : 'fill-panel'
  const layers = Array.from({ length: DEPTH + 1 }, (_, i) => DEPTH - i)
  return (
    <g transform={at(column, row)}>
      <g className="iso-in" style={{ '--i': order } as CSSProperties}>
        {isAudible && face(DEPTH, 'fill-black/40')}
        <g className={isAudible ? 'iso-float' : undefined}>
          {/* stacked copies give the thickness: outlines first, so only the silhouette shows */}
          {layers.map((y) => face(y, edge, 3))}
          {layers.map((y) => face(y, side))}
          {face(0, isAudible ? 'fill-accent stroke-accent-hi' : 'fill-raised stroke-subtle', 1.5)}
          <g transform={LYING}>{children}</g>
        </g>
      </g>
    </g>
  )
}
