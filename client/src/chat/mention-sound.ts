import { playerPrefs } from '../engine'
import { getSession } from '../session'
import type { EngineChat } from './engine-chat'
import { kalimba } from './kalimba'
import { ownSound, subscribeSound } from './own-sound'

type Message = { isHistorical: boolean }
type Internals = EngineChat & {
  mode: 'live' | 'vod' | null
  enqueue: (message: Message) => void
  mentionsMe: (message: Message) => boolean
}

// several mentions at once are one sound
const EVERY_MS = 2000
// after this it would ring for a message long gone
const LATE_MS = 1000

let audio: AudioContext | null = null
let sound: Promise<AudioBuffer> | null = null
let playing: AudioBufferSourceNode | null = null
let isUnlocked = false
let lastAt = 0

const isOn = () => playerPrefs().prefs.mentionSound === true && getSession().status === 'in'

export const mentionVolume = () => Number(playerPrefs().prefs.mentionVolume ?? 0.5)

subscribeSound(() => { sound = null })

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

function playMention() {
  if (Date.now() - lastAt >= EVERY_MS) previewMention()
}

/** at once, also right after another */
export function previewMention() {
  lastAt = Date.now()
  void ring(lastAt).catch(() => {})
}

const load = () => ownSound().catch(() => null).then((own) => own ?? kalimba())

async function ring(askedAt: number) {
  const [buffer] = await Promise.all([sound ??= load(), wake()])
  if (Date.now() - askedAt > LATE_MS) return rest()
  playing?.stop()
  const source = playing = new AudioBufferSourceNode(audio!, { buffer })
  source.connect(new GainNode(audio!, { gain: mentionVolume() })).connect(audio!.destination)
  source.addEventListener('ended', () => { if (playing === source) rest() })
  source.start()
}
