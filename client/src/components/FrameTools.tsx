import { ui } from '../i18n'
import type { IconName } from '../icons'
import { cn } from '../lib/cn'
import { Icon } from './Icon'

type Props = { isChatOpen: boolean; isTheatre: boolean; onChat: () => void; onTheatre: () => void }

export function FrameTools({ isChatOpen, isTheatre, onChat, onTheatre }: Props) {
  return (
    <div className="frame-tools absolute right-3 top-1/2 z-10 flex -translate-y-1/2 flex-col gap-2">
      <Tool icon="message-square" label={ui(isChatOpen ? 'hideChat' : 'showChat')} onClick={onChat} className={cn(isChatOpen && 'pointer-coarse:hidden')} />
      <Tool icon="theatre" label={ui('theatreMode')} isOn={isTheatre} onClick={onTheatre} className="max-lg:hidden" />
    </div>
  )
}

type ToolProps = { icon: IconName; label: string; isOn?: boolean; onClick: () => void; className?: string }

function Tool({ icon, label, isOn, onClick, className }: ToolProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={isOn}
      onClick={onClick}
      className={cn('press grid size-10 place-items-center rounded-full bg-black/75 text-white/80 shadow-depth-dark hover:text-white', className)}
    >
      <Icon name={icon} className="size-5" />
    </button>
  )
}
