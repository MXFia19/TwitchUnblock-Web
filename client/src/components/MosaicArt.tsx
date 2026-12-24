import type { CSSProperties } from 'react'
import { LYING, onFloor } from '../lib/isometric'
import { IsoSlab } from './IsoSlab'

const W = 160
const H = 90
const GAP = 16

/** a place in the mosaic */
const at = (column: number, row: number) => ({ x: column * (W + GAP), y: row * (H + GAP), width: W, height: H })
const FREE = at(1, 1)

/** isometric mosaic: three videos, the violet one sounding, and a place to fill */
export function MosaicArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-190 -36 480 312" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <IsoSlab {...at(0, 0)} order={1} isLit>
        <path d="M62 33 98 45 62 57Z" className="fill-accent-fg stroke-accent-fg" strokeWidth="4" />
      </IsoSlab>
      <IsoSlab {...at(1, 0)} order={0}>
        <circle cx="30" cy="62" r="10" className="fill-line-strong" />
        <path d="M52 57H104M52 68H84" className="stroke-line-strong" strokeWidth="5" />
      </IsoSlab>
      <IsoSlab {...at(0, 1)} order={2}>
        <path d="M18 68H142" className="stroke-line-strong" strokeWidth="5" />
        <path d="M18 68H76" className="stroke-muted" strokeWidth="5" />
        <circle cx="76" cy="68" r="6" className="fill-fg" />
      </IsoSlab>
      <g transform={onFloor(FREE.x, FREE.y)}>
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
