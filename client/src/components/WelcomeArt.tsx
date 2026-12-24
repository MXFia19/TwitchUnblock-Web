import { useId } from 'react'
import { cn } from '../lib/cn'
import { Logo } from './Logo'
import './welcome-art.css'

type Props = { className?: string }

/** the logo over soft patches of the accent and its neighbors, with some grain */
export function WelcomeArt({ className }: Props) {
  const id = useId()
  return (
    <div aria-hidden="true" className={cn('welcome-art relative grid place-items-center overflow-hidden', className)}>
      {/* on its own: safari only masks a whole svg */}
      <svg className="welcome-marks absolute inset-0 size-full">
        <pattern id={`${id}marks`} width="16" height="16" patternUnits="userSpaceOnUse">
          <Mark />
        </pattern>
        <rect width="100%" height="100%" fill={`url(#${id}marks)`} />
      </svg>
      <svg className="absolute inset-0 size-full">
        <filter id={`${id}grain`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect className="welcome-grain" width="100%" height="100%" filter={`url(#${id}grain)`} />
      </svg>
      <span className="welcome-tile grid size-18 place-items-center rounded-2xl text-white">
        <Logo className="size-9" />
      </span>
    </div>
  )
}

/** the logo's bubble, small enough to read as texture */
const Mark = () => <path d="M4 4h8v5.5h-1.5L7 12V9.5H4Z" fill="none" stroke="#fff" strokeWidth="0.75" />
