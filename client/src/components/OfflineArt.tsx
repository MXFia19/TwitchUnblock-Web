import { MARK } from '../lib/isometric'
import { IsoSlab } from './IsoSlab'

/** a screen that is off, with a moon over it */
export function OfflineArt({ className }: { className?: string }) {
  return (
    <svg viewBox="-86 -14 233 152" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <IsoSlab x={0} y={0} width={160} height={90} order={0}>
        <path d="M16 74H144" className="stroke-line-strong" strokeWidth="5" />
      </IsoSlab>
      {/* as thick as a slab, so it rests on the screen */}
      <g transform="translate(0 -9)">
        <IsoSlab x={54} y={8} width={52} height={52} order={2} isLit>
          <path d={MARK.moon} transform="translate(8 8) scale(1.5)" className="fill-accent-fg" />
        </IsoSlab>
      </g>
    </svg>
  )
}
