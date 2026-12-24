import { useEffect, useRef, useState } from 'react'
import { formatClock, toast } from '../engine'
import { t } from '../i18n'
import { cn } from '../lib/cn'
import { cssMs } from '../lib/cssMs'
import { popoverDropdown } from '../lib/surface'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { SharedLayoutBg } from './SharedLayoutBg'
import { ACTION } from './WatchParts'

const MENU_ID = 'share-menu'
const WIDTH_PX = 240
const HEIGHT_PX = 120
const GAP_PX = 6
const MARGIN_PX = 16
/** time for the check to draw itself */
const CLOSE_MS = 900

/** under the button and inside the screen, or above when it does not fit */
function place(menu: HTMLElement, button: HTMLElement) {
  const r = button.getBoundingClientRect()
  const { clientWidth } = document.documentElement
  const left = Math.min(Math.max(MARGIN_PX, r.right - WIDTH_PX), clientWidth - WIDTH_PX - MARGIN_PX)
  const isUp = innerHeight - r.bottom < HEIGHT_PX && r.top > HEIGHT_PX
  const isLeft = left > r.right - WIDTH_PX
  menu.dataset.origin = `${isUp ? 'bottom' : 'top'}-${isLeft ? 'left' : 'right'}`
  Object.assign(menu.style, {
    left: `${left}px`,
    top: isUp ? 'auto' : `${r.bottom + GAP_PX}px`,
    bottom: isUp ? `${innerHeight - r.top + GAP_PX}px` : 'auto',
  })
}

/** the 1h2m3s of Twitch links */
const stamp = (s: number) => `${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m${s % 60}s`

/** phones have their own share sheet */
const hasShareSheet = () => matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function'

type Props = {
  /** the same on Twitch and here */
  path: string
  /** where a video is, in seconds */
  position?: () => number
}

/** the link to what is playing, on Twitch or on this site */
export function ShareButton({ path, position }: Props) {
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  // read when the menu opens, so the link is the one it announces
  const [at, setAt] = useState(0)
  const [copied, setCopied] = useState('')

  useEffect(() => {
    if (!copied) return
    const close = setTimeout(() => menu.current?.hidePopover(), CLOSE_MS)
    // out of sight, so the check is not seen leaving the next time
    const reset = setTimeout(() => setCopied(''), CLOSE_MS + cssMs('--dropdown-close-dur'))
    return () => { clearTimeout(close); clearTimeout(reset) }
  }, [copied])

  // the button would move away from the menu
  useEffect(() => {
    const hide = () => menu.current?.hidePopover()
    const onScroll = (e: Event) => { if (e.target instanceof Node && e.target.contains(button.current)) hide() }
    document.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', hide)
    return () => {
      document.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', hide)
    }
  }, [])

  if (isTv) return null

  const share = async (origin: string) => {
    const url = `${origin}${path}${at ? `?t=${stamp(at)}` : ''}`
    if (hasShareSheet()) {
      try {
        await navigator.share({ url })
        return menu.current?.hidePopover()
      } catch (e) {
        // closed without picking anything
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    navigator.clipboard.writeText(url).then(() => setCopied(origin), () => toast(url, 'copy', 8000))
  }

  const rows = [
    { origin: 'https://www.twitch.tv', label: t('share_twitch') },
    { origin: location.origin, label: t('share_site') },
  ]
  return (
    <>
      <button ref={button} type="button" popoverTarget={MENU_ID} aria-label={t('share')} title={t('share')} className={cn(ACTION, 'w-9 justify-center px-0')}>
        <Icon name="share-2" className="size-[18px]" />
      </button>
      <div
        id={MENU_ID}
        ref={(el) => { menu.current = el; return popoverDropdown(el) }}
        popover="auto"
        role="group"
        aria-label={t('share')}
        onBeforeToggle={(e) => {
          if (e.newState !== 'open' || !button.current) return
          place(e.currentTarget, button.current)
          setAt(Math.floor(position?.() ?? 0))
          setCopied('')
        }}
        style={{ width: WIDTH_PX }}
        className="t-dropdown fixed inset-auto m-0 rounded-xl border border-line-strong bg-surface p-1.5 text-fg shadow-float"
      >
        {at > 0 && <p className="px-2.5 pb-1 pt-1.5 text-xs tabular-nums text-muted">{t('share_at', { t: formatClock(at) })}</p>}
        <SharedLayoutBg as="ul">
          {rows.map(({ origin, label }) => (
            <li key={origin}>
              <button type="button" onClick={() => void share(origin)} className="flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-left text-sm">
                <span className="min-w-0 flex-1 truncate">{label}</span>
                <span className={cn('t-check', copied === origin ? 'is-on' : 'is-off')}>
                  <span className="grid size-5 place-items-center text-muted"><Icon name="copy" className="size-4" /></span>
                  <Icon name="check" className="size-5 rounded-full bg-accent p-0.5 text-accent-fg" />
                </span>
              </button>
            </li>
          ))}
        </SharedLayoutBg>
        <span role="status" className="sr-only">{copied && t('copied')}</span>
      </div>
    </>
  )
}
