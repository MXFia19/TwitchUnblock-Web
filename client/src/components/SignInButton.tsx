import { useEffect, useRef, useState } from 'react'
import { ui } from '../i18n'
import { canConnectKick, connectKick, useKickSession } from '../kick-session'
import { cn } from '../lib/cn'
import { signIn } from '../session'
import { useShownSites } from '../site'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { SiteIcon } from './SiteMark'

const SITES = [
  { site: 'twitch', name: 'Twitch', enter: () => signIn() },
  { site: 'kick', name: 'Kick', enter: () => void connectKick() },
] as const

const BUTTON = 'press flex h-9 items-center gap-2 whitespace-nowrap rounded-full pl-3 pr-4 text-sm font-medium text-fg max-sm:size-9 max-sm:justify-center max-sm:px-0'

export function SignInButton() {
  const shown = useShownSites()
  const kick = useKickSession()
  const canKick = canConnectKick && shown !== 'twitch' && !isTv
  if (canKick && !kick && shown === 'all') return <SiteChoice />
  if (canKick && kick && shown === 'kick') return null
  return <button type="button" onClick={() => (canKick && shown === 'kick' ? void connectKick() : signIn())} title={ui('signIn')} className={cn(BUTTON, 'bg-surface shadow-field hover:bg-raised')}><Label /></button>
}

function Label() {
  return (
    <>
      <Icon name="door-open" className="size-[18px] text-muted" />
      <span className="max-sm:sr-only">{ui('signIn')}</span>
    </>
  )
}

/** the button becomes the menu */
function SiteChoice() {
  const box = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<{ width: number; height: number } | null>(null)
  const isOpen = size !== null

  useEffect(() => {
    if (!isOpen) return
    menu.current!.querySelector('button')!.focus({ preventScroll: true })
    const onPress = (e: PointerEvent) => { if (!box.current!.contains(e.target as Node)) setSize(null) }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setSize(null)
      // still inert until it closes
      requestAnimationFrame(() => button.current?.focus())
    }
    document.addEventListener('pointerdown', onPress, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPress, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [isOpen])

  return (
    <div
      ref={box}
      data-open={isOpen}
      onBlur={(e) => { if (e.relatedTarget && !box.current!.contains(e.relatedTarget)) setSize(null) }}
      className="group/morph relative z-30"
    >
      <div style={size ?? undefined} className="t-morph bg-surface shadow-field group-data-[open=true]/morph:shadow-float group-data-[open=true]/morph:ring-1 group-data-[open=true]/morph:ring-line group-has-[.t-morph-plus:hover]/morph:bg-raised">
        <div ref={menu} role="group" aria-label={ui('signIn')} inert={!isOpen} className="t-morph-menu w-40 p-1.5">
          <SharedLayoutBg>
            {SITES.map(({ site, name, enter }) => (
              <button key={site} type="button" onClick={() => { setSize(null); enter() }} className="flex h-10 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm font-medium">
                <span data-site={site} className="site-badge grid size-6 shrink-0 place-items-center rounded-full"><SiteIcon site={site} className="size-3.5" /></span>
                {name}
              </button>
            ))}
          </SharedLayoutBg>
        </div>
      </div>
      <button
        ref={button}
        type="button"
        inert={isOpen}
        onClick={() => setSize({ width: menu.current!.offsetWidth, height: menu.current!.offsetHeight })}
        title={ui('signIn')}
        aria-expanded={isOpen}
        className={cn(BUTTON, 't-morph-plus')}
      >
        <Label />
      </button>
    </div>
  )
}
