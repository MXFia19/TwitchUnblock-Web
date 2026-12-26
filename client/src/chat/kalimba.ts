const RATE = 44100
const HZ = 587
const NOTE_S = 0.7
const ROOM_S = 0.5
const VOLUME = 0.34

/** one note of a kalimba in a small room, ready to play */
export function kalimba() {
  const ctx = new OfflineAudioContext(1, RATE * (NOTE_S + ROOM_S), RATE)
  const out = new GainNode(ctx, { gain: VOLUME })
  const echo = new ConvolverNode(ctx, { buffer: noise(ctx, ROOM_S, (left) => left ** 3) })
  out.connect(ctx.destination)
  out.connect(echo).connect(new GainNode(ctx, { gain: 0.25 })).connect(ctx.destination)

  const note = new OscillatorNode(ctx, { frequency: HZ })
  note.connect(fade(ctx, 1, 0.004, NOTE_S)).connect(out)
  // the short buzz of the metal as it is plucked
  const buzz = new OscillatorNode(ctx, { frequency: HZ * 5.4 })
  buzz.connect(fade(ctx, HZ * 1.2, 0.001, 0.05)).connect(note.frequency)
  // the thumb on the wood
  const thumb = new AudioBufferSourceNode(ctx, { buffer: noise(ctx, 0.02) })
  thumb.connect(new BiquadFilterNode(ctx, { type: 'bandpass', frequency: 1200 })).connect(fade(ctx, 0.3, 0.001, 0.02)).connect(out)

  for (const source of [note, buzz, thumb]) source.start()
  return ctx.startRendering()
}

function fade(ctx: BaseAudioContext, peak: number, attack: number, seconds: number) {
  const node = new GainNode(ctx, { gain: 0 })
  node.gain.setValueAtTime(0, 0)
  node.gain.linearRampToValueAtTime(peak, attack)
  node.gain.exponentialRampToValueAtTime(0.0001, seconds)
  return node
}

/** shape gets how much is left, from 1 to 0 */
function noise(ctx: BaseAudioContext, seconds: number, shape = (_left: number) => 1) {
  const buffer = ctx.createBuffer(1, RATE * seconds, RATE)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(1 - i / data.length)
  return buffer
}
