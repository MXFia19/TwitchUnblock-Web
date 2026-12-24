import { playerPrefs } from '../engine'
import { getSession } from '../session'
import type { EngineChat } from './engine-chat'

type Message = { isHistorical: boolean }
type Internals = EngineChat & {
  mode: 'live' | 'vod' | null
  enqueue: (message: Message) => void
  mentionsMe: (message: Message) => boolean
}

const NOTES = [{ hz: 880, at: 0 }, { hz: 1318.5, at: 0.09 }]
const VOLUME = 0.12
const NOTE_S = 0.35
// several mentions at once are one sound
const EVERY_MS = 2000
// after this it would ring for a message long gone
const LATE_MS = 1000

let audio: AudioContext | null = null
let isUnlocked = false
let lastAt = 0

const isOn = () => playerPrefs().prefs.mentionSound === true && getSession().status === 'in'

/** enqueue and not the drawing, which stops while the tab is hidden */
export function soundOnMention(view: EngineChat) {
  const chat = view as Internals
  const enqueue = chat.enqueue.bind(chat)
  chat.enqueue = (message) => {
    enqueue(message)
    if (isOn() && chat.mode === 'live' && !message.isHistorical && chat.mentionsMe(message)) playMention()
  }
  // Safari only lets a click start the audio
  document.addEventListener('click', unlock, true)
  document.addEventListener('keydown', unlock, true)
}

function unlock() {
  if (!isUnlocked && isOn()) void wake().then(rest, () => {})
}

async function wake() {
  audio ??= new AudioContext()
  await audio.resume()
  isUnlocked = true
}

// awake, it would keep the computer's audio on
const rest = () => { if (audio?.state === 'running') void audio.suspend() }

export function playMention() {
  const now = Date.now()
  if (now - lastAt < EVERY_MS) return
  lastAt = now
  void wake().then(() => { if (Date.now() - now < LATE_MS) ring(audio!); else rest() }, () => {})
}

function ring(ctx: AudioContext) {
  const last = NOTES.map(({ hz, at }) => {
    const note = new OscillatorNode(ctx, { frequency: hz })
    const volume = new GainNode(ctx, { gain: 0 })
    const start = ctx.currentTime + at
    volume.gain.setValueAtTime(0, start)
    volume.gain.linearRampToValueAtTime(VOLUME, start + 0.01)
    volume.gain.exponentialRampToValueAtTime(0.0001, start + NOTE_S)
    note.connect(volume).connect(ctx.destination)
    note.start(start)
    note.stop(start + NOTE_S)
    return note
  }).at(-1)
  last?.addEventListener('ended', rest)
}
