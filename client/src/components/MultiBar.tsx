import { toast, type Channel } from '../engine'
import { t } from '../i18n'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import type { Async } from '../lib/useAsync'
import { listenTo, MAX_TILES, multiLink, useMulti } from '../multi/engine-multi'
import { AddVideos } from './AddVideos'
import { Avatar } from './Avatar'
import { Icon } from './Icon'

type Props = {
  followed: Async<Channel[]>
  isChatOn: boolean
  onChat: () => void
  isTheatre: boolean
  onTheatre: () => void
}

/** a place per video: the channels in it, then where the next one goes */
export function MultiBar({ followed, isChatOn, onChat, isTheatre, onTheatre }: Props) {
  const { tiles, audible } = useMulti()
  const isEmpty = !tiles.length
  const isFull = tiles.length >= MAX_TILES
  return (
    <header
      className={cn(
        'multi-bar flex h-12 shrink-0 items-center gap-4 px-4',
        !isEmpty && 'lg:mb-2 lg:rounded-2xl lg:bg-panel lg:pr-1.5 lg:ring-1 lg:ring-inset lg:ring-line',
        isTheatre && 'lg:mb-0 lg:rounded-none lg:ring-0',
      )}
    >
      <h1 className="truncate font-medium max-[359px]:sr-only">{t('multi_title')}</h1>
      <div role="group" aria-label={`${tiles.length}/${MAX_TILES}`} className="flex items-center gap-2">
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
        {!isEmpty && Array.from({ length: Math.max(0, MAX_TILES - tiles.length - 1) }, (_, i) => (
          <span key={i} aria-hidden="true" className="size-7 rounded-full shrink-0 border border-dashed border-subtle/60 max-sm:hidden" />
        ))}
      </div>
      <span className="flex-1" />
      {!isEmpty && (
        <div className="flex shrink-0 items-center max-lg:-mr-2">
          <BarButton icon="link" label={t('multi_share')} onClick={() => void copyLink()} />
          <BarButton icon="message-square" label={t('multi_chat')} isOn={isChatOn} onClick={onChat} />
          <BarButton icon="theatre" label={t('theatre')} isOn={isTheatre} onClick={onTheatre} className="max-lg:hidden" />
        </div>
      )}
    </header>
  )
}

function BarButton({ icon, label, isOn, onClick, className }: { icon: IconName; label: string; isOn?: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={isOn}
      title={label}
      className={cn('press grid size-9 place-items-center rounded-lg text-muted hover:bg-surface hover:text-fg aria-pressed:text-accent-hi', className)}
    >
      <Icon name={icon} />
    </button>
  )
}

async function copyLink() {
  const url = multiLink()
  try {
    await navigator.clipboard.writeText(url)
    toast(t('copied'), 'success')
  } catch {
    // no clipboard permission: at least it can be read
    toast(url)
  }
}
