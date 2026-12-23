import { t } from '../i18n'
import { cn } from '../lib/cn'
import { addTile, toggleTile, useMulti, type Tile } from '../multi/engine-multi'
import { Icon } from './Icon'

type Props = {
  tile: Tile
  title?: string
  /** where the video is now, in seconds */
  position?: () => number
  className?: string
}

/** adds a stream or a video and goes to the multi-live, or takes it out */
export function MultiToggle({ tile, title, position, className }: Props) {
  const isIn = useMulti().tiles.some((x) => x.key === tile.key)
  const label = t(isIn ? 'multi_remove' : 'multi_add')
  return (
    <button
      type="button"
      aria-pressed={isIn}
      aria-label={label}
      title={label}
      onClick={() => (isIn ? toggleTile(tile) : addTile(tile, { title, at: position?.() }))}
      className={cn('press grid place-items-center', className)}
    >
      <Icon name="plus" className={cn(SWAP, isIn && HIDDEN)} />
      <Icon name="check" className={cn(SWAP, !isIn && HIDDEN)} />
    </button>
  )
}

/** icon swap (09): both share the spot */
const SWAP = 'col-start-1 row-start-1 size-4.5 transition-[opacity,scale,filter] duration-250 ease-in-out motion-reduce:transition-none'
const HIDDEN = 'scale-25 opacity-0 blur-[2px]'

/** over a card's picture: on hover, on touch screens, or once added */
export const CardMultiToggle = (props: Omit<Props, 'className'>) => (
  <MultiToggle
    {...props}
    className="absolute right-2 top-2 size-8 rounded-lg bg-black/70 text-white opacity-0 transition-[opacity,background-color,transform] focus-visible:opacity-100 group-hover/card:opacity-100 hover:bg-accent aria-pressed:bg-accent aria-pressed:opacity-100 [@media(hover:none)]:opacity-100"
  />
)
