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

function* buildBank(ctx, bank) {
  function add(name, length, level, fill) {
    const s = new Track(length)
    fill(s)
    bank[name] = s.render(ctx, level)
  }
  for (const name of ['pistol', 'shotgun', 'rifle']) {
    bank[name] = shot(ctx, name)
    yield
  }
  for (const name of ['groan', 'snarl', 'death']) {
    bank[name] = []
    for (const f of [58, 81]) {
      bank[name].push(creature(ctx, name, f))
      yield
    }
  }
  for (const name of ['step', 'run']) {
    const run = name === 'run'
    add(name, 0.34, run ? 0.53 : 0.42, s => {
      s.tone(0.004, 0.149, run ? 140 : 113, 48, 0.64)
      s.noise(0, 0.19, 62, 450, 0.89, 0.011)
      s.noise(0, 0.17, 850, 7100, 0.26, 0.021)
      s.noise(0.074, 0.26, 350, 3500, 0.27, 0.034)
      for (let i = 0; i < 13; i++) s.noise(0.01 + Math.random() * 0.132, 0.029, 1300, 8100, 0.16)
      if (run) s.metal(0.146, 1090, 0.15)
    })
  }
  add('slash', 0.38, 0.68, s => {
    s.noise(0, 0.32, 130, 2900, 1.26, 0.075, 4)
    s.noise(0.065, 0.18, 2200, 11600, 0.48, 0.024)
    s.tone(0.069, 0.25, 340, 65, 0.41)
  })
  for (const name of ['hit', 'head', 'hurt']) {
    const heavy = name === 'hurt'
    add(name, heavy ? 0.68 : 0.34, heavy ? 0.86 : 0.66, s => {
      s.noise(0, 0.23, 82, 1150, 1.8)
      s.tone(0, heavy ? 0.56 : 0.18, 190, heavy ? 38 : 62, 1.12)
      for (let i = 0; i < 8; ++i) s.noise(i * 0.012, 0.04, 1000, 7000, 0.54)
      if (heavy) s.noise(0.057, 0.616, 28, 230, 0.83, 0.029)
      if (name === 'head') {
        s.metal(0.024, 2380, 0.62)
        s.tone(0.034, 0.26, 3210, 2960, 0.225)
      }
    })
  }
  add('reload', 0.99, 0.58, s => {
    s.metal(0, 1420, 0.84)
    s.noise(0.045, 0.18, 420, 3900, 0.47, 0.023)
    s.metal(0.129, 760, 0.56)
    s.noise(0.29, 0.39, 200, 3200, 0.43, 0.071, 4.1)
    s.metal(0.65, 940, 0.67)
    s.metal(0.756, 620, 1.15)
  })
  add('rack', 0.309, 0.65, s => {
    s.metal(0, 1770, 0.78)
    s.noise(0.013, 0.174, 470, 5400, 0.72, 0.021)
    s.metal(0.132, 840, 1.1)
    s.metal(0.156, 1580, 0.42)
  })
  add('dry', 0.14, 0.52, s => s.metal(0, 1260, 0.99))
  add('flashlight', 0.17, 0.41, s => {
    s.metal(0, 1190, 0.79)
    s.metal(0.046, 2240, 0.69)
  })
  add('hover', 0.081, 0.21, s => s.metal(0, 840, 0.72))
  add('fail', 0.34, 0.42, s => {
    for (const t of [0, 0.122]) s.tone(t, 0.21, 200, 132, 0.79)
  })
  add('pickup', 0.49, 0.43, s => {
    s.metal(0, 870, 0.66)
    s.tone(0, 0.27, 540, 550, 0.58)
    s.tone(0.07, 0.41, 820, 825, 0.46)
  })
  add('buy', 0.84, 0.51, s => {
    s.metal(0, 930, 0.97)
    s.metal(0.096, 1580, 0.59)
    for (const [j, f] of [392, 587, 784].entries()) s.tone(0.07 * j, 0.68, f, f, 0.41, 0.009)
  })
  yield
  for (const name of ['wave', 'end']) {
    const end = name === 'end'
    add(name, 3.54, 0.69, s => {
      s.noise(0, 2.3, 32, 300, 1.03)
      s.tone(0, 1.58, 117, 41, 0.87)
      for (const f of [73.42, 109.9, 146.83, 147.45, 220.1, 312.4]) {
        s.tone(0.09, 3.4, f, f * (end ? 0.59 : 1.013), 0.25, end ? 0.14 : 0.37, 4.9)
      }
      s.metal(0, 378, 0.54)
    })
    yield
  }
  for (const name of ['explosion', 'thunder']) {
    const storm = name === 'thunder'
    add(name, 4.2, storm ? 0.61 : 0.98, s => {
      s.noise(0, 0.47, 300, storm ? 1800 : 8800, 1.64, 0.004)
      s.tone(0, 0.98, 155, 34, storm ? 0.38 : 1.65)
      for (let j = 0; j < 7; ++j) {
        s.noise(j * 0.17, 2.9, 28, 327 - j * 36, 1.6 / (1 + j * 0.45), 0.024 + j * 0.036)
      }
    })
    yield
  }
  add('boss', 3.2, 0.79, s => {
    s.noise(0, 2.8, 24, 510, 1.5, 0.012)
    for (const f of [54, 81, 109, 136, 162, 217, 267, 341]) {
      s.tone(0.02, 3.1, f * 1.41, f, 0.255, 0.18, 4)
      s.tone(0.49, 2.45, f * 1.07, f * 0.76, 0.23, 0.16, 5)
    }
    s.metal(0, 450, 0.67)
  })
  add('alarm', 1.87, 0.48, s => {
    for (const t of [0, 0.56, 1.12]) {
      for (const f of [441, 447, 882, 1323]) s.tone(t, 0.7, f * 0.8, f, 0.35, 0.036, 3.2)
      s.noise(t, 0.38, 900, 4200, 0.12)
    }
  })
  add('shockwave', 1.82, 0.93, s => {
    s.tone(0, 0.68, 283, 32, 1.65)
    s.tone(0.038, 1.25, 117, 41, 1.16)
    s.noise(0, 0.25, 1030, 10300, 1.47)
    s.noise(0.015, 1.68, 42, 1160, 1.34, 0.051)
    s.noise(0.11, 1.6, 250, 6330, 0.57, 0.15)
  })
  yield
  add('rescue', 2.6, 0.68, s => {
    // Radio squelch, then a short locator signal and a sustained open fifth.
    s.noise(0, 0.41, 690, 3520, 0.52)
    for (const t of [0.09, 0.29, 0.6]) {
      s.tone(t, 0.42, 884, 880, 0.31)
      s.tone(t + 0.06, 0.46, 1316, 1318, 0.26)
    }
    for (const f of [110, 165, 220, 330, 493.88]) s.tone(0.25, 2.32, f * 0.98, f, 0.21, 0.22, 4)
  })
  add('victory', 5.3, 0.72, s => {
    s.noise(0, 3.6, 28, 380, 1.1)
    for (const [i, f] of [146.83, 220, 293.66, 369.99, 440, 587.33, 659.25].entries()) {
      const start = 0.14 * i
      s.tone(start, 5.22 - start, f * 0.997, f, 0.22, 0.143, 4.3)
      s.tone(start, 5.22 - start, f * 0.501, f * 0.503, 0.16, 0.43, 4.3)
      s.tone(start, 1.94, f * 2.003, f * 2, 0.085, 0.011)
    }
  })
  add('choose', 0.68, 0.47, s => {
    s.metal(0, 1030, 0.73)
    s.tone(0.028, 0.4, 493, 494, 0.53)
    s.tone(0.092, 0.57, 742, 740, 0.41)
  })
  yield
  bank.rotor = rotorLoop(ctx)
  yield
  return yield* wind(ctx)
}

// Four blade passages per turn. Synchronized pressure pulses, low rotor
// wash and turbine whine all repeat at full cycles across the loop boundary.
function rotorLoop(ctx) {
  const rate = 16000,
    length = rate * 4
  const buffer = ctx.createBuffer(1, length, rate),
    data = buffer.getChannelData(0)
  const s = new Track(4, rate)
  s.noise(0, 4, 66, 420, 0.68, 0.001, 0)
  s.noise(0, 4, 270, 3800, 0.31, 0.001, 0)
  for (let i = 0; i < length; ++i) {
    const t = (TAU * i) / length
    const shaft = t * 19 + 0.025 * Math.sin(t * 3)
    const pulse = (0.5 + 0.5 * Math.cos(shaft * 4)) ** 2
    const slap = Math.sin(shaft * 12) + 0.42 * Math.sin(shaft * 8)
    const whine = Math.sin(t * 4780 + Math.sin(t * 5) * 2)
    const engine =
      0.22 * Math.sin(shaft * 11 + 0.34 * Math.sin(shaft * 2)) +
      0.18 * Math.sin(t * 319 + Math.sin(t * 3) * 6)
    const wash = s.data[i] * Math.min(1, (length - i) / 160)
    data[i] =
      0.25 *
      (wash * (0.68 + pulse * 0.79) +
        0.046 * whine +
        engine +
        (0.12 + pulse * (0.34 + 0.29 * Math.sin(shaft))) * slap)
  }
  return buffer
}

function* wind(ctx) {
  const rate = 16000,
    seconds = 23
  const buffer = ctx.createBuffer(2, rate * seconds, rate)
  for (let c = 0; c < 2; ++c) {
    const s = new Track(seconds + 1, rate)
    s.noise(0, seconds + 1, 35, 430, 0.145, 0.01, 0)
    s.noise(0, seconds + 1, 530, 4900, 0.033, 0.01, 0)
    yield
    for (const start of [0.3, 4.7, 11.6, 15.1]) {
      s.noise(start + c * 0.2, 7, 180, 1220, 0.13, 1.75, 4.6)
    }
    yield
    const out = buffer.getChannelData(c)
    for (let i = 0; i < out.length; ++i) {
      const t = i / rate,
        phase = (TAU * t) / seconds
      const blend = Math.min(1, t)
      const rush = s.data[i] * blend + (t < 1 ? s.data[i + out.length] * (1 - blend) : 0)
      const gust = 0.7 + 0.28 * Math.sin(3 * phase + c * 0.37) + 0.17 * Math.sin(7 * phase)
      const wire = Math.sin(phase * 7820 + 9 * Math.sin(5 * phase + c * 0.4))
      out[i] = 0.52 * rush * gust + wire * 0.011 * gust ** 3 + 0.016 * Math.sin(TAU * t * (50 + c / seconds))
      if (!(i % 81920)) yield
    }
  }
  return buffer
}

// Short, wide concrete reflections. The input is shared by all emitters.
function reverb(ctx) {
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 1.33), ctx.sampleRate)
  for (let c = 0; c < 2; ++c) {
    const out = impulse.getChannelData(c)
    let low = 0
    for (let i = Math.floor(ctx.sampleRate * 0.034); i < out.length; ++i) {
      low += 0.47 * (rand() - low)
      out[i] = low * Math.exp((-6.3 * i) / out.length)
    }
  }
  const room = ctx.createConvolver()
  room.buffer = impulse
  return room
}

export class Sound {
  constructor() {
    this.level = 0.75
    this.paused = false
    this.rotorLevel = 0
    this.last = {}
    this.bank = {}
    // Generate in small slices on the title screen, without activating audio.
    if (typeof requestIdleCallback === 'function' && typeof AudioBuffer === 'function') {
      this.prep = buildBank(
        {
          createBuffer: (numberOfChannels, length, sampleRate) =>
            new AudioBuffer({ numberOfChannels, length, sampleRate }),
        },
        this.bank
      )
      const warm = deadline => {
        if (!this.ambient && !this.prepare(deadline)) requestIdleCallback(warm)
      }
      requestIdleCallback(warm)
    }
  }

  prepare(deadline) {
    do {
      const result = this.prep.next()
      if (result.done) {
        this.ambient = result.value
        this.prep = null
        return true
      }
    } while (!deadline || deadline.timeRemaining() > 8)
    return false
  }

  start() {
    if (!this.ctx) {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      const ctx = (this.ctx = new Audio({ latencyHint: 'interactive' }))
      this.master = ctx.createGain()
      this.master.gain.value = this.level
      this.bus = ctx.createGain()
      const wet = ctx.createGain(),
        limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 8
      limiter.ratio.value = 9
      limiter.attack.value = 0.002
      limiter.release.value = 0.19
      wet.gain.value = 0.4
      this.bus.connect(reverb(ctx)).connect(wet).connect(limiter)
      this.bus.connect(limiter).connect(this.master).connect(ctx.destination)
      if (!this.ambient) {
        this.prep ||= buildBank(ctx, this.bank)
        this.prepare()
      }
      const air = ctx.createBufferSource()
      air.buffer = this.ambient
      air.loop = true
      air.connect(limiter)
      air.start()
      this.rotorGain = ctx.createGain()
      this.rotorGain.gain.value = this.rotorLevel
      const loop = ctx.createBufferSource()
      loop.buffer = this.bank.rotor
      loop.loop = true
      loop.connect(this.rotorGain).connect(limiter)
      loop.start()
    }
    this.pause(false)
  }

  pause(paused) {
    this.paused = paused
    if (!this.ctx) return
    clearTimeout(this.timer)
    this.volume(this.level)
    if (paused) {
      this.timer = setTimeout(() => this.ctx.suspend().catch(() => {}), 125)
    } else {
      this.ctx.resume().catch(() => {})
    }
  }

  volume(value) {
    this.level = clamp(value, 0, 1)
    if (!this.ctx) return
    const gain = this.master.gain
    gain.cancelScheduledValues(this.ctx.currentTime)
    gain.setTargetAtTime(this.paused ? 0 : this.level, this.ctx.currentTime, 0.02)
  }

  rotor(level) {
    level = clamp(level, 0, 1)
    if (level === this.rotorLevel) return
    this.rotorLevel = level
    if (!this.rotorGain) return
    const { gain } = this.rotorGain
    gain.cancelScheduledValues(this.ctx.currentTime)
    gain.setTargetAtTime(level, this.ctx.currentTime, 0.14)
  }

  play(name, pan = 0, gain = 1) {
    const ctx = this.ctx
    if (!ctx || this.paused || gain <= 0 || !this.level || !this.bank[name]) return
    // Shotgun pellet impacts and groups of attackers can arrive in one frame.
    const dt = ctx.currentTime - (this.last[name] ?? -1)
    if (dt < (name === 'groan' || name === 'snarl' ? 0.16 : 0.022)) return
    this.last[name] = ctx.currentTime
    const sample = this.bank[name],
      source = ctx.createBufferSource()
    const mix = ctx.createGain(),
      panner = ctx.createStereoPanner()
    source.buffer = Array.isArray(sample) ? sample[Math.random() < 0.5 ? 0 : 1] : sample
    const spread = ['step', 'run', 'groan', 'snarl', 'death', 'hurt'].includes(name) ? 0.135 : 0.042
    source.playbackRate.value = 1 + spread * rand()
    mix.gain.value = gain
    panner.pan.value = clamp(pan, -1, 1)
    source.connect(mix).connect(panner).connect(this.bus)
    source.start()
  }
}
