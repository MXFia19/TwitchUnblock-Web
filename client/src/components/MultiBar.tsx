import { toast, type Channel } from '../engine'
import { t } from '../i18n'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { listenTo, MAX_TILES, multiLink, useMulti } from '../multi/engine-multi'
import { AddVideos } from './AddVideos'
import { Avatar } from './Avatar'
import { CopyButton } from './CopyButton'
import { Icon } from './Icon'

type Props = {
  followed: Async<Channel[]>
  isChatOn: boolean
  onChat: () => void
  isTheatre: boolean
  onTheatre: () => void
}

/** empty places to show: all of them would be clutter */
const PLACES = Math.min(4, MAX_TILES)

/** a place per video: the channels in it, then where the next one goes */
export function MultiBar({ followed, isChatOn, onChat, isTheatre, onTheatre }: Props) {
  const { tiles, audible } = useMulti()
  const isEmpty = !tiles.length
  const isFull = tiles.length >= MAX_TILES
  return (
    <header
      data-glide
      className={cn(
        'multi-bar @container flex h-12 shrink-0 items-center gap-4 px-4',
        !isEmpty && 'lg:mb-2 lg:rounded-2xl lg:bg-panel lg:pr-1.5 lg:ring-1 lg:ring-inset lg:ring-line',
        isTheatre && 'lg:mb-0 lg:rounded-none lg:ring-0',
      )}
    >
      <h1 className={cn('truncate font-medium max-[359px]:sr-only', !isEmpty && 'sm:@max-[30rem]:sr-only', tiles.length > 4 && 'sm:@max-[42rem]:sr-only')}>{t('multi_title')}</h1>
      <div role="group" aria-label={`${tiles.length}/${MAX_TILES}`} className={cn('flex items-center gap-2', tiles.length > 4 && 'max-sm:gap-0 max-sm:-space-x-3')}>
        {tiles.map((x) => (
          <button
            key={x.key}
            type="button"
            onClick={() => listenTo(x.key)}
            aria-label={x.name}
            aria-pressed={x.key === audible}
            title={x.name}
            className={cn('press slot-in shrink-0 rounded-full ring-accent-hi ring-offset-2 ring-offset-panel', tiles.length > 1 && 'aria-pressed:ring-2')}
          >
            <Avatar src={x.avatar ?? ''} name={x.name} className="size-7 text-xs" />
          </button>
        ))}
        <AddVideos followed={followed} hasButton={!isEmpty && !isFull} />
        {!isEmpty && Array.from({ length: Math.max(0, PLACES - tiles.length - 1) }, (_, i) => (
          <span key={i} aria-hidden="true" className="size-7 rounded-full shrink-0 border border-dashed border-subtle/60 max-sm:hidden" />
        ))}
      </div>
      <span className="flex-1" />
      {!isEmpty && (
        <div data-glide className="flex shrink-0 items-center max-lg:-mr-2">
          <CopyButton icon="link" text={multiLink} label={t('multi_share')} done={t('copied')} onFail={(url) => toast(url, 'copy', 8000)} className={BAR_BUTTON} />
          <BarButton icon="message-square" label={t('multi_chat')} isOn={isChatOn} onClick={onChat} />
          <BarButton icon="theatre" label={t('theatre')} isOn={isTheatre} onClick={onTheatre} className="max-lg:hidden" />
        </div>
      )}
    </header>
  )
}

const BAR_BUTTON = 'size-9 text-muted hover:bg-surface hover:text-fg'

function BarButton({ icon, label, isOn, onClick, className }: { icon: IconName; label: string; isOn?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={isOn}
      title={label}
      className={cn('press grid place-items-center rounded-full aria-pressed:text-accent-hi', BAR_BUTTON, className)}
    >
      <Icon name={icon} />
    </button>
  )
}
