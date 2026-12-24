import { IsoSlab } from './IsoSlab'

const W = 172
const H = 56
const PITCH = H + 14

// in a 24 px box
const MARK = {
  moon: 'M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401Z',
  heart: 'M12 20.5 4.4 13.1A5.1 5.1 0 0 1 11.6 5.8L12 6.2l.4-.4a5.1 5.1 0 0 1 7.2 7.3Z',
}

/** a list of channels lying on the floor. the violet one says why it is empty: asleep, or none followed yet */
export function ChannelsArt({ mark, className }: { mark: keyof typeof MARK; className?: string }) {
  return (
    <svg viewBox="-182 -26 341 226" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <Row order={0} name={96} game={64} />
      <IsoSlab x={0} y={PITCH} width={W} height={H} order={1} isLit>
        <path d={MARK[mark]} transform="translate(12 10) scale(1.5)" className="fill-accent-fg" />
        <path d="M64 22H140M64 36H108" className="stroke-accent-fg/60" strokeWidth="5" />
      </IsoSlab>
      <Row order={2} name={68} game={44} />
    </svg>
  )
}

type RowProps = { order: number; /** how long its lines are */ name: number; game: number }

function Row({ order, name, game }: RowProps) {
  return (
    <IsoSlab x={0} y={order * PITCH} width={W} height={H} order={order}>
      <circle cx="30" cy="28" r="14" className="fill-line-strong" />
      <path d={`M64 22h${name}M64 36h${game}`} className="stroke-line-strong" strokeWidth="5" />
    </IsoSlab>
  )
}
