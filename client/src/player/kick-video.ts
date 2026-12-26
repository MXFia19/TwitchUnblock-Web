// a <video> that plays a Kick live through Kick's own player, so our controls work on both sites.
// that player takes no orders: it starts again to pause or to change the sound

// its own controls are on the picture until it plays
const SETTLE_MS = 3000
// a double click pauses and plays again
const UNDO_MS = 300
const HANDED_MS = 10_000
// passing over the speaker is not asking for it
const HOVER_MS = 60
// how long the muted one waits for a click
const SPARE_MS = 10_000
// how long its page takes to notice its new width
const NUDGE_MS = 150
// how far from the pointer it moves, and for how long at most
const AWAY = 64
const AWAY_MS = 50

// its page is a bit bigger than the picture
const SCALE = 0.77
// from 768 px down it has other controls, and getting there turns its sound on
const MIN_WIDTH = 800
const SOUND_WIDTH = 760

const FAKED = ['paused', 'muted', 'readyState', 'play', 'pause', 'webkitEnterFullscreen']

// Safari keeps a new player muted unless the click is inside it
const isSafari = 'GestureEvent' in window
const canSound = () => !isSafari && Boolean(navigator.userActivation?.hasBeenActive)

/** returns how to give the <video> back */
export function playKick(video: HTMLVideoElement, slug: string, speaker: HTMLElement) {
  const host = video.parentElement!
  const stop = new AbortController()
  const { signal } = stop
  let isPaused = true
  let isMuted = video.muted
  let frame: HTMLIFrameElement | null = null
  let undo = 0
  // the muted one, loading while the pointer is on the speaker
  let spare: HTMLIFrameElement | null = null
  const ready = new WeakSet<HTMLIFrameElement>()
  let takeBack = () => {}

  const sizes = new ResizeObserver(() => {
    if (host.clientWidth) host.style.setProperty('--kick-scale', String(Math.min(SCALE, host.clientWidth / MIN_WIDTH)))
  })
  sizes.observe(host)

  const tell = (...types: string[]) => { for (const type of types) video.dispatchEvent(new Event(type)) }
  const isOn = () => Boolean(frame?.matches('.is-on'))
  const setMuted = (value: boolean) => {
    if (value === isMuted) return
    isMuted = value
    tell('volumechange')
  }
  const clear = (...kept: (Element | null)[]) => {
    for (const el of host.querySelectorAll(':scope > .kick-frame')) if (!kept.includes(el)) el.remove()
  }
  const show = (on: HTMLIFrameElement) => {
    on.classList.add('is-on')
    clear(on)
    tell('loadeddata', 'playing', 'timeupdate')
  }

  const make = (startsMuted: boolean) => {
    const next = document.createElement('iframe')
    next.className = 'kick-frame'
    next.ariaLabel = `Kick: ${slug}`
    next.tabIndex = -1
    next.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'
    next.src = `https://player.kick.com/${slug}?autoplay=true&muted=${startsMuted}`
    next.addEventListener('load', () => {
      ready.delete(next)
      // moving its tile made it start again
      if (frame === next && isOn()) {
        next.classList.remove('is-on')
        setMuted(startsMuted)
        tell('waiting')
      }
      setTimeout(() => {
        ready.add(next)
        if (frame === next) show(next)
      }, SETTLE_MS)
    })
    video.after(next)
    return next
  }
  const load = () => {
    // the muted picture stays until the one with sound is there
    const kept = isMuted ? null : host.querySelector(':scope > .kick-frame.is-on')
    const next = (isMuted && spare) || make(isMuted)
    spare = null
    frame = next
    clear(next, kept)
    if (ready.has(next)) show(next)
    else tell('waiting')
  }
  const drop = () => {
    clearTimeout(undo)
    takeBack()
    frame = null
    spare = null
    clear()
  }

  /** the sound without starting again */
  const turnSoundOn = (on: HTMLIFrameElement) => {
    // the same picture, from a narrower page
    on.style.setProperty('--kick-scale', String(host.clientWidth / SOUND_WIDTH))
    setTimeout(() => on.style.removeProperty('--kick-scale'), NUDGE_MS)
    setMuted(false)
  }

  /** Safari does not tell a frame that the pointer left it for something on top: its bar would stay */
  const freeKick = (last: PointerEvent) => {
    if (!isSafari || !frame) return
    const on = frame
    const free = new AbortController()
    const settle = (isDone: boolean) => {
      free.abort()
      on.style.removeProperty('translate')
      host.classList.remove('is-freeing')
      if (!isDone && frame === on) host.addEventListener('pointermove', freeKick, { once: true, signal })
    }
    const isSame = (a: PointerEvent, b: PointerEvent) => a.screenX === b.screenX && a.screenY === b.screenY
    host.classList.add('is-freeing')
    on.addEventListener('pointerenter', (from) => {
      // Safari makes up moves when the page changes, and the frame does not get those
      if (isSame(from, last)) return settle(false)
      on.style.translate = `0 ${Math.floor(from.clientY - host.getBoundingClientRect().bottom) - AWAY}px`
      setTimeout(() => { if (!free.signal.aborted) settle(false) }, AWAY_MS)
      host.addEventListener('pointermove', (e) => {
        if (e.target === on || isSame(e, from)) return
        setTimeout(() => { if (!free.signal.aborted) settle(true) })
      }, { signal: free.signal })
    }, { signal: free.signal })
    host.addEventListener('pointerleave', () => settle(true), { signal: free.signal })
  }

  /** Kick's own controls, when only a click in them will do */
  const handOver = () => {
    if (!frame || !isOn() || host.matches('.is-handed')) return
    const handed = new AbortController()
    const { signal: until } = handed
    let isInside = true
    const timer = setTimeout(() => takeBack(), HANDED_MS)
    const isInKick = () => Boolean(document.activeElement?.matches('.kick-frame'))
    takeBack = () => {
      takeBack = () => {}
      handed.abort()
      clearTimeout(timer)
      host.classList.remove('is-handed')
      if (isInKick()) {
        setMuted(false)
        // or the keys would stay with Kick. Safari only lets go of its frame this way
        speaker.focus({ preventScroll: true })
        speaker.blur()
      }
      if (isInside) host.addEventListener('pointermove', freeKick, { once: true, signal })
    }
    const back = () => takeBack()
    host.classList.add('is-handed')
    window.addEventListener('blur', () => setTimeout(() => { if (isInKick()) setMuted(false) }), { signal: until })
    host.addEventListener('pointerleave', () => { isInside = false; back() }, { signal: until })
    document.addEventListener('fullscreenchange', back, { signal: until })
    // not the click that asked for it
    setTimeout(() => document.addEventListener('pointerdown', back, { signal: until }))
  }

  // muting takes another player: it starts loading before the click
  let hover = 0
  const prepare = () => {
    if (isMuted || isPaused || spare || !isOn()) return
    const next = spare = make(true)
    setTimeout(() => {
      if (spare !== next) return
      next.remove()
      spare = null
    }, SPARE_MS)
  }
  speaker.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'mouse') hover = window.setTimeout(prepare, HOVER_MS)
  }, { signal })
  speaker.addEventListener('pointerleave', () => clearTimeout(hover), { signal })

  Object.defineProperties(video, {
    paused: { configurable: true, get: () => isPaused },
    muted: {
      configurable: true,
      get: () => isMuted,
      set: (value: boolean) => {
        if (value === isMuted) return
        // it stays muted until Kick's speaker is clicked
        if (!value && isSafari && !isPaused) handOver()
        else if (!value && !isPaused && isOn() && canSound()) {
          turnSoundOn(frame!)
          if (speaker.matches(':hover')) prepare()
        }
        else {
          setMuted(value)
          if (isPaused) drop()
          else load()
        }
      },
    },
    // what counts as watching. 0 while paused, or coming back to the tab would play it
    readyState: { configurable: true, get: () => (!isPaused && isOn() ? HTMLMediaElement.HAVE_ENOUGH_DATA : HTMLMediaElement.HAVE_NOTHING) },
    play: {
      configurable: true,
      value: async () => {
        if (!isPaused) return
        if (!isMuted && !isOn() && !canSound()) throw new DOMException('', 'NotAllowedError')
        isPaused = false
        clearTimeout(undo)
        tell('play')
        if (isOn()) tell('playing')
        else load()
      },
    },
    pause: {
      configurable: true,
      value: () => {
        if (isPaused) return
        isPaused = true
        undo = window.setTimeout(drop, UNDO_MS)
        tell('pause')
        // or it would look like it is still loading
        if (!isOn()) tell('canplay')
      },
    },
    // iPhones only make a video of the page itself fullscreen
    webkitEnterFullscreen: { configurable: true, value: () => handOver() },
  })

  return () => {
    stop.abort()
    sizes.disconnect()
    clearTimeout(hover)
    drop()
    video.removeAttribute('poster')
    for (const key of FAKED) Reflect.deleteProperty(video, key)
    video.muted = isMuted
  }
}
