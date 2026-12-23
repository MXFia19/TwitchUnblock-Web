import { AnimatePresence, motion, MotionConfig } from 'motion/react'
import { useEffect, useEffectEvent, useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { lang, t, ui } from '../i18n'
import { cn } from '../lib/cn'
import { SLIDE } from '../lib/slide'
import { resizeToContent } from '../lib/surface'
import { MAX_TILES } from '../multi/engine-multi'
import { closeTour, goTo, useTour } from '../tour'
import { isTv } from '../tv/remote'
import { Icon } from './Icon'
import { LanguageMenu } from './LanguageMenu'

/** `at`: the data-tour it points to. without one it is a centered card */
type Step = { at?: string; title: string; text?: string }

const hasKeyboard = !isTv && matchMedia('(pointer: fine)').matches

const steps = (): Step[] => [
  { title: t('tour_welcome_title'), text: t('tour_welcome_text') },
  { at: 'following', title: t('rail_title'), text: ui('tourFollowing', { follow: t('follow') }) },
  { at: 'browse', title: new Intl.ListFormat(lang()).format([ui('explore'), t('multi_title')]), text: ui('tourBrowse', { explore: ui('explore'), multi: t('multi_title'), n: String(MAX_TILES) }) },
  { at: 'search', title: t('tour_channel_title'), text: t('tour_channel_text') },
  { at: 'account', title: t('tour_settings_title'), text: ui('tourAccount') },
  ...(hasKeyboard ? [{ title: t('tour_player_title') }] : []),
]

const KEYS = (): [string, string][] => [
  ['K', t('play')],
  ['←', t('back10')],
  ['→', t('fwd10')],
  ['M', t('mute')],
  ['F', t('fullscreen')],
  // its text already carries the key
  ['T', t('theatre').replace(/\s*[(（]t[)）]/i, '')],
]

const BUTTON = 'press h-10 rounded-lg px-4 text-sm font-medium'

/** a dark veil with a hole over the real thing, and a bubble next to it */
export function Tour() {
  const { isOpen, step, side } = useTour()
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const veil = useRef<HTMLDivElement>(null)
  const bubble = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)

  const all = steps()
  const { at, title, text } = all[step] ?? all[0]
  const isLast = step === all.length - 1
  // the hole of a card closes over its neighbour
  const near = at ?? all[step ? step - 1 : 1].at

  const place = useEffectEvent(() => {
    if (dialog.current?.open) placeTour(veil.current!, bubble.current!, near!, Boolean(at))
  })

  // every render: a new language or step changes its size
  useLayoutEffect(() => {
    const el = dialog.current!
    if (!isOpen) return el.close()
    if (el.open) return place()
    el.showModal()
    // it opens in its place instead of travelling there
    const moving = [veil.current!, bubble.current!]
    for (const m of moving) m.style.transition = 'none'
    place()
    void el.offsetWidth
    for (const m of moving) m.style.transition = ''
  })

  useEffect(() => {
    const observer = new ResizeObserver(() => place())
    observer.observe(dialog.current!)
    observer.observe(contentOf(bubble.current!))
    return () => observer.disconnect()
  }, [])

  // what had the focus can leave with its step
  useEffect(() => { if (isOpen) next.current?.focus({ preventScroll: true }) }, [isOpen, step])

  const forward = () => (isLast ? closeTour() : goTo(step + 1))
  const back = () => { if (step) goTo(step - 1) }
  const onKeyDown = (e: KeyboardEvent) => {
    if (isTv || (e.target as Element).closest('[popover]')) return
    if (e.key === 'ArrowRight' && !isLast) forward()
    if (e.key === 'ArrowLeft') back()
  }

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={closeTour} onKeyDown={onKeyDown} className="t-dialog t-tour fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent text-fg">
      <div ref={veil} className="t-tour-veil absolute inset-0 bg-black/70" />
      <div ref={bubble} className="t-tour-bubble absolute left-0 top-0 w-[min(360px,calc(100vw-24px))]">
        <div className="t-tour-panel overflow-hidden rounded-2xl bg-panel shadow-float ring-1 ring-line">
          <div ref={resizeToContent} className="t-resize overflow-hidden">
            <div className="p-5">
              <div aria-live="polite" className="relative">
                <MotionConfig reducedMotion="user" transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}>
                  <AnimatePresence initial={false} mode="popLayout" custom={side}>
                    <motion.div key={step} custom={side} variants={SLIDE} initial="from" animate="shown" exit="to" className="w-full">
                      <div className="flex items-baseline gap-3">
                        <h2 id={titleId} className="min-w-0 flex-1 text-balance font-medium">{title}</h2>
                        {at && <span className="text-xs tabular-nums text-subtle">{step}/{all.filter((s) => s.at).length}</span>}
                      </div>
                      {text && <p className="mt-1.5 text-pretty text-sm text-muted">{text}</p>}
                      {!step && <div className="mt-4 rounded-lg bg-surface shadow-field"><LanguageMenu id="tour-language" /></div>}
                      {!at && step > 0 && <Shortcuts />}
                    </motion.div>
                  </AnimatePresence>
                </MotionConfig>
              </div>
              <div className="mt-5 flex items-center gap-2">
                {!isLast && <button type="button" onClick={closeTour} className={cn(BUTTON, '-ml-4 text-muted hover:text-fg')}>{t('tour_skip')}</button>}
                <span className="flex-1" />
                {step > 0 && (
                  <button type="button" onClick={back} aria-label={t('back')} title={t('back')} className="press grid size-10 place-items-center rounded-lg bg-surface text-muted shadow-field hover:text-fg">
                    <Icon name="chevron-left" className="size-[18px] rtl:-scale-x-100" />
                  </button>
                )}
                <button ref={next} type="button" onClick={forward} className={cn(BUTTON, 'bg-accent text-accent-fg shadow-depth hover:bg-accent-hi')}>
                  {isLast ? t('tour_done') : step ? t('next') : t('tour_start')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}

function Shortcuts() {
  return (
    <dl className="mt-3 grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 text-sm">
      {KEYS().map(([key, label]) => (
        <div key={key} className="contents">
          <dt><kbd className="grid h-7 min-w-7 place-items-center rounded-md bg-surface px-2 font-sans text-xs font-medium shadow-field">{key}</kbd></dt>
          <dd className="text-muted">{label}</dd>
        </div>
      ))}
    </dl>
  )
}

const PAD = 6
const GAP = 12
const EDGE = 12

const contentOf = (bubble: HTMLElement) => bubble.querySelector<HTMLElement>('.t-resize > div')!

/** phones and computers have their own bars: the one on screen */
const find = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-tour~="${name}"]`)].find((el) => el.getClientRects().length)

function placeTour(veil: HTMLElement, bubble: HTMLElement, name: string, isPointing: boolean) {
  const target = find(name)
  const r = target?.getBoundingClientRect() ?? new DOMRect(innerWidth / 2, innerHeight / 2)
  const width = bubble.offsetWidth
  // the height it is growing to
  const height = contentOf(bubble).offsetHeight
  if (!target || !isPointing) {
    veil.style.clipPath = hole(r.x + r.width / 2, r.y + r.height / 2, 0, 0, 0)
    bubble.style.transform = `translate(${(innerWidth - width) / 2}px, ${(innerHeight - height) / 2}px)`
    return
  }
  const radius = Math.max(parseFloat(getComputedStyle(target).borderRadius) || 0, 8) + PAD
  // the bottom bar reaches the edge: around it only the page would show
  const pad = r.bottom < innerHeight ? PAD : 0
  veil.style.clipPath = hole(r.x - pad, r.y - pad, r.width + pad * 2, r.height + pad * 2, radius)

  const isTall = r.height > innerHeight / 2
  const isAbove = r.top + r.height / 2 > innerHeight / 2
  const beside = r.right + PAD + GAP + width + EDGE <= innerWidth ? r.right + PAD + GAP : r.left - PAD - GAP - width
  const x = isTall ? beside : r.left + r.width / 2 - width / 2
  const y = isTall ? r.top : isAbove ? r.top - PAD - GAP - height : r.bottom + PAD + GAP
  bubble.style.transform = `translate(${keep(x, innerWidth - width)}px, ${keep(y, innerHeight - height)}px)`
}

const keep = (at: number, end: number) => Math.max(EDGE, Math.min(at, end - EDGE))

/** all the screen but a rounded box. always the same commands, so it can animate */
function hole(x: number, y: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2)
  const corner = (dx: number, dy: number) => `a${r} ${r} 0 0 1 ${dx} ${dy}`
  return `path(evenodd, "M0 0H${innerWidth}V${innerHeight}H0Z M${x + r} ${y}h${w - 2 * r}${corner(r, r)}v${h - 2 * r}${corner(-r, r)}h${2 * r - w}${corner(-r, -r)}v${2 * r - h}${corner(r, -r)}Z")`
}
