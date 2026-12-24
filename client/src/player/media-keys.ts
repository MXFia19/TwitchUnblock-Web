export type Heading = { name?: string; title?: string; avatar?: string }

type Controls = {
  video: HTMLVideoElement
  /** through the engine, which tells a wanted pause from a stall */
  toggle: () => void
  seekBy?: (seconds: number) => void
  seekTo?: (seconds: number) => void
}

const SKIP_S = 10

function handle({ video, toggle, seekBy, seekTo }: Partial<Controls>) {
  const set = (action: MediaSessionAction, run?: MediaSessionActionHandler | false) => navigator.mediaSession.setActionHandler(action, run || null)
  set('play', toggle && (() => { if (video?.paused) toggle() }))
  set('pause', toggle && (() => { if (!video?.paused) toggle() }))
  set('seekbackward', seekBy && ((e) => seekBy(-(e.seekOffset || SKIP_S))))
  set('seekforward', seekBy && ((e) => seekBy(e.seekOffset || SKIP_S)))
  set('seekto', seekTo && ((e) => { if (e.seekTime !== undefined) seekTo(e.seekTime) }))
}

export function showMedia({ name = '', title, avatar }: Heading, controls: Controls) {
  navigator.mediaSession.metadata = new MediaMetadata({
    title: title || name, artist: name, album: 'TwitchUnblock', artwork: avatar ? [{ src: avatar }] : [],
  })
  handle(controls)
}

export function clearMedia() {
  navigator.mediaSession.metadata = null
  handle({})
}
