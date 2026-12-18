// All samples are synthesized locally. Playing a sound only allocates a source
// and its gain/pan nodes, even for the more complex layered weapon sounds.
const TAU = 2 * Math.PI
const RATE = 32000
const rand = () => Math.random() * 2 - 1
const clamp = (x, min, max) => Math.min(max, Math.max(min, x))

class Track {
  constructor(seconds, rate = RATE) {
    this.rate = rate
    this.data = new Float32Array(Math.ceil(seconds * rate))
  }

  // Difference of two one-pole filters acts as a band of wind, grit or rumble.
  noise(at, length, low, high, level, attack = 0.001, decay = 6) {
    const r = this.rate,
      start = Math.round(at * r)
    const count = Math.min(Math.ceil(length * r), this.data.length - start)
    const fast = 1 - Math.exp((-TAU * high) / r),
      slow = 1 - Math.exp((-TAU * low) / r)
    const fall = Math.exp(-decay / count),
      rise = 1 / (attack * r)
    let a = 0,
      b = 0,
      amp = level / Math.sqrt(fast - slow)
    for (let i = 0; i < count; ++i) {
      const white = rand()
      a += fast * (white - a)
      b += slow * (white - b)
      this.data[start + i] += (a - b) * amp * Math.min(1, i * rise)
      amp *= fall
    }
  }

  tone(at, length, from, to, level, attack = 0.001, decay = 6) {
    const r = this.rate,
      start = Math.round(at * r)
    const count = Math.min(Math.ceil(length * r), this.data.length - start)
    const fall = Math.exp(-decay / count),
      glide = Math.exp(-8 / count)
    let phase = 0,
      bend = from - to
    for (let i = 0; i < count; ++i) {
      phase += (TAU * (to + bend)) / r
      this.data[start + i] += Math.sin(phase) * level * Math.min(1, i / (attack * r))
      level *= fall
      bend *= glide
    }
  }

  metal(at, pitch, level) {
    this.noise(at, 0.046, 1450, 10000, level)
    this.tone(at, 0.055, pitch, pitch * 0.92, level * 0.52)
    this.tone(at, 0.102, pitch * 2.77, pitch * 2.76, level * 0.24)
    this.tone(at, 0.044, 235, 87, level * 0.48)
  }

  render(ctx, level) {
    const buffer = ctx.createBuffer(1, this.data.length, this.rate)
    const out = buffer.getChannelData(0)
    for (let i = 0; i < out.length; i++) {
      out[i] = Math.tanh(this.data[i]) * level * Math.min(1, (out.length - 1 - i) / 120)
    }
    return buffer
  }
}

function shot(ctx, name) {
  const [freq, tail, action] = {
    pistol: [168, 0.355, 0.09],
    rifle: [92, 0.237, 0.06],
    shotgun: [73, 0.68, 0.47],
  }[name]
  const s = new Track(1.05)
  s.metal(0, 1660, 0.66)
  if (name === 'rifle') {
    s.tone(0.012, 0.14, 450, 211, 1.1)
    s.tone(0.024, 0.227, 125, 62, 1.16)
  } else if (name === 'pistol') {
    s.tone(0.014, 0.184, 960, 730, 0.44)
    s.tone(0.021, 0.162, 1290, 1340, 0.208)
  } else {
    s.noise(0.045, 0.427, 66, 1560, 1.55)
  }
  s.noise(0.002, 0.062, 1150, 12900, 2.7, 0.0003)
  s.tone(0.002, tail * 0.51, freq * 3.8, freq * 0.69, 1.53)
  s.noise(0.003, tail * 0.59, 260, 4400, 1.62)
  s.noise(0.005, tail, 48, 390, 1.8)
  // Uneven echoes from the opposing facades.
  s.noise(0.073, tail * 0.64, 130, 2450, 0.39, 0.005)
  s.noise(0.138, tail * 0.93, 120, 1150, 0.28, 0.009)
  s.noise(0.215, tail, 70, 650, 0.17, 0.032)
  s.metal(action, 1470, 0.44)
  if (name === 'shotgun') {
    s.noise(0.441, 0.168, 360, 5300, 0.48, 0.036)
    s.metal(0.648, 800, 0.7)
  } else {
    s.metal(0.381, 3980, 0.085)
    s.metal(0.466, 3240, 0.04)
  }
  return s.render(ctx, 0.94)
}

// A rough vocal-fold pulse, turbulence and three moving vowel resonances.
// The subharmonic and cycle-to-cycle jitter break up a clean musical pitch.
function creature(ctx, name, pitch) {
  const bark = name === 'snarl',
    dying = name === 'death'
  const duration = bark ? 0.62 : dying ? 1.05 : 1.86
  const s = new Track(duration)
  const poles = [72, 118, 228].map(bw => Math.exp((-Math.PI * bw) / RATE))
  const prev = [0, 0, 0],
    older = [0, 0, 0],
    resonance = [0, 0, 0]
  let phase = 0,
    jitter = 1,
    air = 0
  for (let i = 0; i < s.data.length; i++) {
    const t = i / RATE,
      p = t / duration
    const open = Math.sin(Math.PI * Math.pow(p, bark ? 0.45 : 0.76))
    const tension = dying ? 1 - p : open + 0.1 * Math.sin(23 * t + 1)
    const base = pitch * (dying ? 1.78 - p * 1.35 : 1)
    const f = base * (0.78 + (bark ? 0.48 : 0.2) * tension + 0.055 * Math.sin(39 * t))
    phase += (f * jitter) / RATE
    if (phase >= 1) {
      phase -= 1
      jitter = 1 + 0.26 * rand()
    }
    const pulse = (2 * phase - 1) * (1 + 0.57 * Math.sin(160 * t + 6 * Math.sin(16 * t)))
    air += 0.38 * (rand() - air)
    const source = 0.82 * pulse + (bark ? 3.08 : 2.45) * air
    if (!(i % 32)) {
      resonance[0] = 410 + 260 * tension
      resonance[1] = 980 + (bark ? 650 : 280) * open
      resonance[2] = 2120 + 238 * Math.sin(t * 7)
      for (let j = 0; j < 3; j++) {
        resonance[j] = 2 * poles[j] * Math.cos((TAU * resonance[j]) / RATE)
      }
    }
    let signal = 0.19 * source
    for (let j = 0; j < 3; j++) {
      const y = source * (1 - poles[j]) + resonance[j] * prev[j] - poles[j] ** 2 * older[j]
      older[j] = prev[j]
      prev[j] = y
      signal += y * (j === 0 ? 1.28 : 1.84)
    }
    const env = Math.min(1, t / (bark ? 0.026 : 0.135)) * (1 - p) ** 0.82
    s.data[i] = signal * env * (0.68 + 0.32 * Math.sin(31 * t + 4 * Math.sin(23 * t))) * 0.46
  }
  s.noise(0, duration, 510, 5180, dying ? 0.68 : 0.29, dying ? 0.31 : 0.08, dying ? 2.7 : 3.7)
  return s.render(ctx, bark ? 0.64 : 0.43)
}
