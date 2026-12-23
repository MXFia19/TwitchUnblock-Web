import type { ReactNode } from 'react'
import './clapper.css'

const W = 128
const SLATE_H = 84
const BAR_H = 18
/** the thickness, seen along the top edges */
const DEPTH = 8
/** from the left end of the bar to where it turns */
const HINGE = 5
const STRIPES = [0, 30, 60, 90]

/** an open clapperboard with nothing written on it. it claps once, then rests */
export function ClapperArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-8 -64 144 152" aria-hidden="true" fill="none" strokeLinejoin="round" strokeWidth="1.5" className={className}>
      <Solid height={SLATE_H} radius={6}>
        {STRIPES.map((x) => <path key={x} d={`M${x + 12} 0h15l-10 ${BAR_H}h-15Z`} className="fill-line-strong" />)}
        <path d={`M0 ${BAR_H}H${W}`} className="stroke-subtle" />
        <path d="M16 36H70M16 51H50M16 66H60" className="stroke-line-strong" strokeWidth="5" />
      </Solid>
      <g transform={`translate(${HINGE} 0)`}>
        <Solid x={-HINGE} y={-BAR_H} height={BAR_H} radius={2} motion="clapper-bar">
          {STRIPES.map((x) => <path key={x} d={`M${x + 2 - HINGE} ${-BAR_H}h15l10 ${BAR_H}h-15Z`} className="fill-line-strong" />)}
        </Solid>
      </g>
    </svg>
  )
}

type SolidProps = { x?: number; y?: number; height: number; radius: number; motion?: string; children: ReactNode }

/** a flat piece with its thickness. every layer turns in place, so the depth always points up */
function Solid({ x = 0, y = 0, height, radius, motion, children }: SolidProps) {
  const face = (className: string) => <rect x={x} y={y} width={W} height={height} rx={radius} className={className} />
  const layer = (depth: number, className: string) => (
    <g key={`${depth}${className}`} transform={`translate(0 ${-depth})`}><g className={motion}>{face(className)}</g></g>
  )
  const depths = Array.from({ length: DEPTH + 1 }, (_, i) => DEPTH - i)
  return (
    <>
      {/* outlines go under their fill, so only the outer half shows */}
      {depths.map((depth) => layer(depth, 'stroke-muted stroke-3'))}
      {depths.map((depth) => layer(depth, 'fill-surface'))}
      {layer(0, 'stroke-muted stroke-3')}
      <g className={motion}>
        {face('fill-raised')}
        {children}
      </g>
    </>
  )
}
