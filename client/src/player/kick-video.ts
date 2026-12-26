// a <video> that plays a Kick live through Kick's own player, so our controls work on both sites.
// that player takes no orders: it starts again to pause or to change the sound

// its own controls are on the picture until it plays
const SETTLE_MS = 3000
// a double click pauses and plays again
const UNDO_MS = 300
const HANDED_MS = 10_000

// puts its speaker under ours
const SCALE = 0.77
// from 768 px down it has other controls, and getting there turns its sound on
const MIN_WIDTH = 800

const FAKED = ['paused', 'muted', 'readyState', 'play', 'pause', 'webkitEnterFullscreen']

// Safari keeps a new player muted unless the click is inside it
const isSafari = 'GestureEvent' in window
const canSound = () => !isSafari && Boolean(navigator.userActivation?.hasBeenActive)

/** returns how to give the <video> back */
export function playKick(video: HTMLVideoElement, slug: string, speaker: HTMLElement) {
  const host = video.parentElement!
  let isPaused = true
  let isMuted = video.muted
  let frame: HTMLIFrameElement | null = null
  let undo = 0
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
  const clear = (kept?: Element | null) => {
    for (const el of host.querySelectorAll(':scope > .kick-frame')) if (el !== kept) el.remove()
  }

  const load = () => {
    // the muted picture stays until the one with sound is there
    clear(isMuted ? null : host.querySelector(':scope > .kick-frame.is-on'))
    const next = document.createElement('iframe')
    const startsMuted = isMuted
    frame = next
    next.className = 'kick-frame'
    next.ariaLabel = `Kick: ${slug}`
    next.tabIndex = -1
    next.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'
    next.src = `https://player.kick.com/${slug}?autoplay=true&muted=${isMuted}`
    next.addEventListener('load', () => {
      // moving its tile made it start again
      if (frame === next && isOn()) {
        next.classList.remove('is-on')
        setMuted(startsMuted)
        tell('waiting')
      }
      setTimeout(() => {
        if (frame !== next) return
        next.classList.add('is-on')
        clear(next)
        tell('loadeddata', 'playing', 'timeupdate')
      }, SETTLE_MS)
    })
    video.after(next)
    tell('waiting')
  }
  const drop = () => {
    clearTimeout(undo)
    takeBack()
    frame = null
    clear()
  }

  /** Kick's own controls instead of ours, only when a browser asks for a click in them */
  const handOver = () => {
    if (!frame || !isOn() || host.matches('.is-handed')) return
    const handed = new AbortController()
    const timer = setTimeout(() => takeBack(), HANDED_MS)
    const isInKick = () => Boolean(document.activeElement?.matches('.kick-frame'))
    // it does not say what was clicked: most likely, its speaker
    const onClick = () => { if (isInKick()) setMuted(false) }
    takeBack = () => {
      takeBack = () => {}
      handed.abort()
      clearTimeout(timer)
      host.classList.remove('is-handed')
      if (!isInKick()) return
      onClick()
      // or the keys would stay with Kick. Safari only lets go of its frame this way
      speaker.focus({ preventScroll: true })
      speaker.blur()
    }
    host.classList.add('is-handed')
    const back = () => takeBack()
    window.addEventListener('blur', () => setTimeout(onClick), { signal: handed.signal })
    host.addEventListener('pointerleave', back, { signal: handed.signal })
    document.addEventListener('fullscreenchange', back, { signal: handed.signal })
    // not the click that asked for it
    setTimeout(() => document.addEventListener('pointerdown', back, { signal: handed.signal }))
  }

  Object.defineProperties(video, {
    paused: { configurable: true, get: () => isPaused },
    muted: {
      configurable: true,
      get: () => isMuted,
      set: (value: boolean) => {
        if (value === isMuted) return
        // it stays muted until Kick's speaker is clicked
        if (!value && isSafari && !isPaused) handOver()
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
    sizes.disconnect()
    drop()
    video.removeAttribute('poster')
    for (const key of FAKED) Reflect.deleteProperty(video, key)
    video.muted = isMuted
  }
}
