import { useEffect, useEffectEvent, useRef, useState, type RefObject } from 'react'
import { getVideoStoryboard, paintStoryboard, storyboardSheet, type Storyboard } from '../engine'

/** a pointer passing by loads nothing */
const STAY_MS = 350

/** the mouse stays on the card. a finger does not hover */
function useStay(spot: RefObject<HTMLElement | null>, onStay: (left: AbortSignal) => void, onMove?: (x: number) => void) {
  const stay = useEffectEvent(onStay)
  const move = useEffectEvent((x: number) => onMove?.(x))
  useEffect(() => {
    const card = spot.current?.closest('a')
    const listeners = new AbortController()
    let visit = new AbortController()
    let timer = 0
    const leave = () => { clearTimeout(timer); visit.abort() }
    const on = { signal: listeners.signal }
    card?.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return
      leave()
      const { signal } = visit = new AbortController()
      move(e.clientX)
      timer = window.setTimeout(() => stay(signal), STAY_MS)
    }, on)
    card?.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') move(e.clientX) }, on)
    card?.addEventListener('pointerleave', leave, on)
    return () => { leave(); listeners.abort() }
  }, [spot])
}

async function loadImage(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
}

/** the live as it is now. a picture and not a video: each video would cost the relay dozens of requests */
export function LivePreview({ thumb }: { thumb: string }) {
  const spot = useRef<HTMLSpanElement>(null)
  // the previous one stays below while the new one fades in
  const [pictures, setPictures] = useState<string[]>([])
  useStay(spot, async (left) => {
    const now = `${thumb}${thumb.includes('?') ? '&' : '?'}tu=${Math.floor(Date.now() / 60_000)}`
    if (pictures.includes(now)) return
    try { await loadImage(now) } catch { return }
    if (!left.aborted) setPictures((all) => [...all, now].slice(-2))
  })
  return (
    <span ref={spot} className="absolute inset-0">
      {pictures.map((src) => (
        <img key={src} src={src} alt="" className="img-edge absolute inset-0 size-full rounded-xl object-cover transition-opacity duration-200 ease-out starting:opacity-0" />
      ))}
    </span>
  )
}

const LAYER = 'pointer-events-none absolute inset-x-0 bottom-0 overflow-hidden opacity-0 transition-opacity duration-200 ease-out data-shown:opacity-100'

/** the mouse runs through the video, from its start on the left to its end on the right */
export function VideoPreview({ id, length }: { id: string; length: number }) {
  const spot = useRef<HTMLSpanElement>(null)
  const frame = useRef<HTMLSpanElement>(null)
  const bar = useRef<HTMLSpanElement>(null)
  const board = useRef<Storyboard | null>(null)
  /** sheets asked for, true once they can be painted */
  const sheets = useRef(new Map<string, boolean>())
  const x = useRef(0)
  const isHere = useRef(false)
  const [isShown, setIsShown] = useState(false)

  const paint = () => {
    const [box, sb] = [spot.current?.getBoundingClientRect(), board.current]
    if (!isHere.current || !box?.width || !sb || !frame.current || !bar.current) return
    const ratio = Math.min(1, Math.max(0, (x.current - box.left) / box.width))
    const at = ratio * (length || sb.count * sb.interval)
    bar.current.style.transform = `scaleX(${ratio})`
    const sheet = storyboardSheet(sb, at)
    if (sheets.current.get(sheet)) {
      paintStoryboard(frame.current, sb, at, box.width)
      setIsShown(true)
    } else if (!sheets.current.has(sheet)) {
      // the last frame stays meanwhile
      sheets.current.set(sheet, false)
      loadImage(sheet).then(() => { sheets.current.set(sheet, true); paint() }, () => sheets.current.delete(sheet))
    }
  }

  useStay(spot, async (left) => {
    board.current ??= await getVideoStoryboard(id)
    if (left.aborted) return
    isHere.current = true
    left.addEventListener('abort', () => { isHere.current = false; setIsShown(false) }, { once: true })
    paint()
  }, (at) => { x.current = at; paint() })

  return (
    <>
      <span ref={spot} data-shown={isShown || undefined} className={`${LAYER} top-0`}><span ref={frame} className="block" /></span>
      <span data-shown={isShown || undefined} className={`${LAYER} z-10 h-1 bg-raised`}>
        <span ref={bar} className="block h-full origin-left bg-accent-hi" />
      </span>
    </>
  )
}
