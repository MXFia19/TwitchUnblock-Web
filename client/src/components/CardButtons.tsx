import { useRef, type MouseEvent, type ReactNode, type Ref } from 'react'
import type { IconName } from '../icons'
import { isStill } from '../chat/chat-motion'
import type { Category, Stream } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { TIMING } from '../lib/iconSwap'
import { moveItems } from '../lib/moveItems'
import { undoToast } from '../lib/undoToast'
import { useSwitched } from '../lib/useSwitched'
import { hideCategory, hideChannel, showCategory, showChannel, togglePin, usePinned } from '../lists'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { PinMark } from './PinMark'

type Props = { icon: IconName; label: string; name: string; isPressed?: boolean; ref?: Ref<HTMLButtonElement>; children?: ReactNode; className?: string; onClick: (e: MouseEvent<HTMLButtonElement>) => void }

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
        'press absolute grid size-8 place-items-center rounded-lg text-muted opacity-0 transition-opacity duration-150 before:absolute before:-inset-1 hover:text-fg focus-visible:opacity-100 group-hover/item:opacity-100 pointer-coarse:text-subtle pointer-coarse:opacity-100',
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

/** the card fades away, then the rest closes the gap */
async function hideCard(button: HTMLElement, hide: () => void) {
  const card = button.closest('li')
  // from the keyboard, the next card takes the focus
  const next = button.matches(':focus-visible') ? card?.nextElementSibling ?? card?.previousElementSibling : null
  const fade = isStill() ? null : card?.animate([{}, { opacity: 0, transform: 'scale(0.96)' }], { duration: 150, easing: 'ease-out', fill: 'forwards' })
  await fade?.finished
  moveItems(hide)
  fade?.cancel()
  next?.querySelector('a')?.focus({ preventScroll: true })
}

export function HideChannelButton({ stream: s, className }: { stream: Stream; className?: string }) {
  const hide = async (e: MouseEvent<HTMLButtonElement>) => {
    await hideCard(e.currentTarget, () => hideChannel(s))
    undoToast(t('hidden_channel_done', { u: s.name }), () => moveItems(() => showChannel(s.login)))
  }
  return <CardButton icon="eye-off" label={t('hide_channel')} name={s.name} className={className} onClick={hide} />
}

export function HideCategoryButton({ category: c, className }: { category: Category; className?: string }) {
  const hide = async (e: MouseEvent<HTMLButtonElement>) => {
    await hideCard(e.currentTarget, () => hideCategory(c))
    undoToast(t('hidden_category_done', { c: c.name }), () => moveItems(() => showCategory(c.id)))
  }
  return <CardButton icon="eye-off" label={t('hide_this_category')} name={c.name} className={className} onClick={hide} />
}
