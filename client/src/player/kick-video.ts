// a <video> that plays a Kick live through Kick's own player, so our controls work on both sites.
// that player takes no orders: it starts again to pause or to change the sound

// its own controls are on the picture until it plays
const SETTLE_MS = 2200
// a double click pauses and plays again
const UNDO_MS = 300
// passing over the speaker is not asking for it
const HOVER_MS = 200
const HANDED_MS = 10_000

// puts its speaker under ours
const SCALE = 0.77
// from 768 px down it has other controls, and getting there turns its sound on
const MIN_WIDTH = 800
// how far its volume goes from the corner of the picture
const VOLUME = { width: 184, height: 56 }

const FAKED = ['paused', 'muted', 'play', 'pause', 'webkitEnterFullscreen']

// Safari keeps a new player muted unless the click is inside it
const isSafari = 'GestureEvent' in window
const canSound = () => !isSafari && Boolean(navigator.userActivation?.hasBeenActive)

/** the speaker opens Kick's volume. returns how to give the <video> back */
export function playKick(video: HTMLVideoElement, slug: string, speaker: HTMLElement) {
  const host = video.parentElement!
  const stop = new AbortController()
  const { signal } = stop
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
  const clear = (kept?: Element | null) => {
    for (const el of host.querySelectorAll(':scope > .kick-frame')) if (el !== kept) el.remove()
  }

  const load = () => {
    // the muted picture stays until the one with sound is there
    clear(isMuted ? null : host.querySelector(':scope > .kick-frame.is-on'))
    const next = document.createElement('iframe')
    frame = next
    next.className = 'kick-frame'
    next.ariaLabel = `Kick: ${slug}`
    next.tabIndex = -1
    next.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media'
    next.src = `https://player.kick.com/${slug}?autoplay=true&muted=${isMuted}`
    next.addEventListener('load', () => setTimeout(() => {
      if (frame !== next) return
      next.classList.add('is-on')
      clear(next)
      tell('loadeddata', 'playing', 'timeupdate')
    }, SETTLE_MS))
    video.after(next)
    tell('waiting')
  }
  const drop = () => {
    clearTimeout(undo)
    takeBack()
    frame = null
    clear()
  }

  /** Kick's own controls, the only ones that set its volume. `where`: only around the speaker */
  const handOver = (where: 'corner' | 'all') => {
    if (!frame?.matches('.is-on') || host.matches('.is-handed')) return
    const handed = new AbortController()
    const shield = document.createElement('div')
    shield.className = 'kick-shield'
    if (where === 'corner') {
      const all = host.getBoundingClientRect()
      const own = speaker.getBoundingClientRect()
      // the picture leaves bars when the player is not 16:9
      const width = Math.min(all.width, (all.height * 16) / 9)
      const left = own.left - all.left - 4
      const right = Math.max(own.right - all.left, (all.width - width) / 2 + VOLUME.width)
      const top = Math.min(own.top - all.top, (all.height + (width * 9) / 16) / 2 - VOLUME.height)
      shield.style.clipPath = `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${right}px ${top}px, ${right}px 100%, ${left}px 100%, ${left}px ${top}px)`
      frame.after(shield)
    }
    const timer = setTimeout(() => takeBack(), HANDED_MS)
    takeBack = () => {
      takeBack = () => {}
      handed.abort()
      clearTimeout(timer)
      shield.remove()
      host.classList.remove('is-handed')
      if (!document.activeElement?.matches('.kick-frame')) return
      // or the keys would stay with Kick
      (document.activeElement as HTMLElement).blur()
      // it does not say what was clicked: most likely, its speaker
      if (!isMuted) return
      isMuted = false
      tell('volumechange')
    }
    host.classList.add('is-handed')
    const back = () => takeBack()
    shield.addEventListener('pointerenter', back)
    host.addEventListener('pointerleave', back, { signal: handed.signal })
    document.addEventListener('fullscreenchange', back, { signal: handed.signal })
    // not the click that asked for it
    setTimeout(() => document.addEventListener('pointerdown', back, { signal: handed.signal }))
  }

  let hover = 0
  speaker.addEventListener('pointerenter', (e) => {
    // in a small picture its speaker is not under ours
    if (e.pointerType === 'mouse' && !isPaused && host.clientWidth >= MIN_WIDTH * SCALE) hover = window.setTimeout(handOver, HOVER_MS, 'corner')
  }, { signal })
  for (const type of ['pointerleave', 'click']) speaker.addEventListener(type, () => clearTimeout(hover), { signal })

  Object.defineProperties(video, {
    paused: { configurable: true, get: () => isPaused },
    muted: {
      configurable: true,
      get: () => isMuted,
      set: (value: boolean) => {
        if (value === isMuted) return
        // it stays muted until Kick's speaker is clicked
        if (!value && isSafari && !isPaused) return handOver('all')
        isMuted = value
        tell('volumechange')
        if (!isPaused) load()
      },
    },
    play: {
      configurable: true,
      value: async () => {
        if (!isPaused) return
        if (!isMuted && !canSound()) throw new DOMException('', 'NotAllowedError')
        isPaused = false
        clearTimeout(undo)
        tell('play')
        if (frame?.matches('.is-on')) tell('playing')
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
      },
    },
    // iPhones only make a video of the page itself fullscreen
    webkitEnterFullscreen: { configurable: true, value: () => handOver('all') },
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
