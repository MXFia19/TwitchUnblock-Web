// a <video> that plays a Kick live through Kick's own player, so our controls work on both sites.
// that player takes no orders: it starts again to pause or to change the sound

// its own controls are on the picture until it plays
const SETTLE_MS = 3000
// a double click pauses and plays again
const UNDO_MS = 300
const HANDED_MS = 10_000
// passing over the speaker is not asking for it
const HOVER_MS = 60
// a longer press in there drags its volume
const CLICK_MS = 300
// how long its page takes to notice its new width
const NUDGE_MS = 150
// how far from the pointer it moves, and for how long at most
const AWAY = 64
const AWAY_MS = 50

// puts its speaker under ours
const SCALE = 0.77
// from 768 px down it has other controls, and getting there turns its sound on
const MIN_WIDTH = 800
const SOUND_WIDTH = 760
// how far its volume goes from the corner of the picture
const VOLUME = { width: 184, height: 56 }
// from our speaker to the start of its volume
const ZERO = 14

const FAKED = ['paused', 'muted', 'readyState', 'play', 'pause', 'webkitEnterFullscreen']

// Safari keeps a new player muted unless the click is inside it
const isSafari = 'GestureEvent' in window
const canSound = () => !isSafari && Boolean(navigator.userActivation?.hasBeenActive)

/** over the speaker, the click and the volume are Kick's. returns how to give the <video> back */
export function playKick(video: HTMLVideoElement, slug: string, speaker: HTMLElement) {
  const host = video.parentElement!
  const stop = new AbortController()
  const { signal } = stop
  let isPaused = true
  let isMuted = video.muted
  let frame: HTMLIFrameElement | null = null
  let undo = 0
  // its volume was dragged all the way down
  let isAtZero = false
  let takeBack: (last?: PointerEvent) => void = () => {}

  const sizes = new ResizeObserver(() => {
    if (host.clientWidth) host.style.setProperty('--kick-scale', String(Math.min(SCALE, host.clientWidth / MIN_WIDTH)))
  })
  sizes.observe(host)

  const tell = (...types: string[]) => { for (const type of types) video.dispatchEvent(new Event(type)) }
  const isOn = () => Boolean(frame?.matches('.is-on'))
  const setMuted = (value: boolean) => {
    if (value === isMuted) return
    isMuted = value
    if (!value) isAtZero = false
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

  /** the hole over Kick's speaker and volume, and what tells its speaker from its volume */
  const openCorner = () => {
    const all = host.getBoundingClientRect()
    const own = speaker.getBoundingClientRect()
    // the picture leaves bars when the player is not 16:9
    const width = Math.min(all.width, (all.height * 16) / 9)
    const left = own.left - all.left - 4
    const right = Math.max(own.right - all.left, (all.width - width) / 2 + VOLUME.width)
    const top = Math.min(own.top - all.top, (all.height + (width * 9) / 16) / 2 - VOLUME.height)
    host.style.setProperty('--kick-hole', `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${left}px ${top}px, ${right}px ${top}px, ${right}px 100%, ${left}px 100%, ${left}px ${top}px)`)
    host.style.setProperty('--kick-hole-x', `${(left + right) / 2}px`)
    return {
      isInside: (e: PointerEvent) => e.clientX >= all.left + left && e.clientX <= all.left + right && e.clientY >= all.top + top && e.clientY <= all.bottom,
      isOnSpeaker: (e: PointerEvent) => e.clientX <= own.right,
      isAtZero: (e: PointerEvent) => e.clientX <= own.right + ZERO,
    }
  }

  /** Kick's own controls: its speaker and volume among ours, or all of them when only a click in them will do */
  const handOver = (where: 'corner' | 'all') => {
    if (!frame || !isOn() || host.matches('.is-handed')) return
    const handed = new AbortController()
    const { signal: until } = handed
    const shield = document.createElement('div')
    shield.className = 'kick-shield'
    let clickedAt = 0
    let isInside = true
    const timer = setTimeout(() => takeBack(), HANDED_MS)
    const isInKick = () => Boolean(document.activeElement?.matches('.kick-frame'))
    // or the keys would stay with Kick. Safari only lets go of its frame this way
    const leaveKick = () => {
      if (!isInKick()) return
      speaker.focus({ preventScroll: true })
      speaker.blur()
    }
    takeBack = (last) => {
      takeBack = () => {}
      handed.abort()
      clearTimeout(timer)
      shield.remove()
      host.classList.remove('is-handed', 'is-corner')
      if (where === 'all' && isInKick()) setMuted(false)
      leaveKick()
      if (isInside && last) freeKick(last)
      else if (isInside) host.addEventListener('pointermove', freeKick, { once: true, signal })
    }
    const back = () => takeBack()
    if (where === 'corner') {
      const corner = openCorner()
      frame.after(shield)
      host.classList.add('is-corner')
      // it does not say what was clicked: the shield closes to see where the pointer is
      const onPointer = (e: PointerEvent) => {
        if (!clickedAt) return takeBack(e)
        const isQuick = performance.now() - clickedAt < CLICK_MS
        clickedAt = 0
        if (corner.isInside(e) ? corner.isOnSpeaker(e) : isQuick) setMuted(!isMuted)
        else if (!isMuted || isAtZero) {
          isAtZero = corner.isAtZero(e)
          setMuted(isAtZero)
        }
        leaveKick()
        if (!corner.isInside(e)) return takeBack(e)
        shield.classList.remove('is-shut')
      }
      shield.addEventListener('pointerenter', onPointer)
      shield.addEventListener('pointermove', onPointer)
    }
    host.classList.add('is-handed')
    window.addEventListener('blur', () => setTimeout(() => {
      if (!isInKick()) return
      if (where === 'all') return setMuted(false)
      clickedAt = performance.now()
      shield.classList.add('is-shut')
    }), { signal: until })
    host.addEventListener('pointerleave', () => { isInside = false; back() }, { signal: until })
    document.addEventListener('fullscreenchange', back, { signal: until })
    // not the click that asked for it
    if (where === 'all') setTimeout(() => document.addEventListener('pointerdown', back, { signal: until }))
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
        if (!value && isSafari && !isPaused) handOver('all')
        else if (!value && !isPaused && isOn() && canSound()) turnSoundOn(frame!)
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
