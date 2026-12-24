import { useRef, type ReactNode, type Ref } from 'react'
import type { IconName } from '../icons'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { TIMING } from '../lib/iconSwap'
import { moveItems } from '../lib/moveItems'
import { useSwitched } from '../lib/useSwitched'
import { togglePin, usePinned } from '../lists'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { PinMark } from './PinMark'

type Props = { icon: IconName; label: string; name: string; isPressed?: boolean; ref?: Ref<HTMLButtonElement>; children?: ReactNode; className?: string; onClick: () => void }

/** over a card's link, shows up with the pointer or focus. always there on a touch screen */
function CardButton({ icon, label, name, isPressed, ref, children, className, onClick }: Props) {
  if (isTv) return null
  return (
    <button
      ref={ref}
      type="button"
      title={label}
      aria-label={`${label}: ${name}`}
      aria-pressed={isPressed}
      onClick={onClick}
      className={cn(
        'press absolute grid size-8 place-items-center rounded-full text-muted opacity-0 transition-opacity duration-150 before:absolute before:-inset-1 hover:text-fg tv:focus-visible:opacity-100 group-hover/item:opacity-100 pointer-coarse:text-subtle pointer-coarse:opacity-100',
        className,
      )}
    >
      <Icon name={icon} className="size-[18px] pointer-coarse:size-4" />
      {children}
    </button>
  )
}

type PinProps = { login: string; name: string; /** hidden at rest, pinned or not */ isQuiet?: boolean; className?: string }

export function PinButton({ login, name, isQuiet, className }: PinProps) {
  const isPinned = usePinned().includes(login)
  const button = useRef<HTMLButtonElement>(null)
  const isClicked = useRef(false)
  // the card leaves the pointer behind, so the button fades out on the way. pinned from another list, it fades in
  useSwitched(isPinned, () => {
    if (isClicked.current ? !isPinned : !isQuiet) button.current?.animate([{ opacity: isPinned ? 0 : 1 }, {}], TIMING)
    isClicked.current = false
  })
  return (
    <CardButton
      icon="pin"
      label={t(isPinned ? 'unpin_streamer' : 'pin_streamer')}
      name={name}
      isPressed={isPinned}
      ref={button}
      className={cn(isPinned && !isQuiet && 'opacity-100', className)}
      onClick={() => { isClicked.current = true; moveItems(() => togglePin(login)) }}
    >
      <PinMark isOn={isPinned} className="absolute size-[18px] text-accent-hi pointer-coarse:size-4" />
    </CardButton>
  )
}
