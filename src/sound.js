// All samples are synthesized locally. Each shot, including its mechanical
// action and the first reflections, plays through a single buffer source.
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

  // Short pressure impulse with a negative lobe. Keep the attack independent
  // of pitch so the initial crack stays distinct during automatic fire.
  pressure(at, width, level) {
    const start = Math.round(at * this.rate)
    const period = width * this.rate
    const count = Math.min(Math.ceil(period * 9), this.data.length - start)
    for (let i = 0; i < count; i++) {
      const t = i / period
      this.data[start + i] += level * (1 - t) * Math.exp(-t)
    }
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

const weapons = {
  pistol: { length: 0.62, level: 0.63, echo: 0.094, coil: 1318 },
  rifle: { length: 0.7, level: 0.66, echo: 0.066, coil: 988 },
  shotgun: { length: 0.99, level: 0.72, echo: 0.148, coil: 587 },
  smg: { length: 0.56, level: 0.59, echo: 0.051, coil: 1480 },
  lmg: { length: 0.81, level: 0.67, echo: 0.086, coil: 740 },
  sniper: { length: 1.27, level: 0.73, echo: 0.179, coil: 1175 },
  revolver: { length: 0.88, level: 0.69, echo: 0.112, coil: 880 },
  plasma: { length: 0.61, level: 0.63, echo: 0.078, coil: 1760 },
}

// Give the upgraded round a second pressure pulse and a ringing coil.
// The pulse fits between automatic shots. Slow weapons sustain the arc.
function discharge(length, hz) {
  const layer = new Track(length)
  const body = length * 0.23
  layer.pressure(0.005, 0.0021, 1.63)
  layer.tone(0.006, body, 182, 49, 1.18, 0.002, 4.9)
  layer.noise(0.009, body, 48, 480, 0.77)
  layer.tone(0.017, body, hz * 2.6, hz * 0.5, 0.39, 0.003)
  for (const ratio of [1, 1.011, 1.503])
    layer.tone(0.025, length * 0.6, hz * ratio * 0.73, hz * ratio, 0.13, 0.016, 5)
  for (let i = 0; i < 7; i++) {
    const t = 0.022 + body * (i + Math.random()) * 0.27
    layer.noise(t, 0.033, 2600, 9700, 0.45 - i * 0.054, 0.0003)
  }
  return layer.data
}

function shot(ctx, name) {
  const { length, level, echo, coil } = weapons[name]
  const s = new Track(length)
  const pitch = 1 + 0.055 * rand()
  if (name !== 'plasma') s.metal(0, 1570 * pitch, 0.34)
  if (name === 'pistol') {
    // Sharp report, then the slide reaching both ends of its travel.
    s.pressure(0.001, 0.00055 / pitch, 2.4)
    s.pressure(0.005, 0.00125 / pitch, -1.75)
    s.noise(0.001, 0.042, 1850, 12200, 1.78, 0.00035)
    s.noise(0.002, 0.109, 320, 4600, 1.15)
    s.tone(0.002, 0.058, 535, 142 * pitch, 0.72)
    s.tone(0.006, 0.136, 179, 105 * pitch, 0.76)
    s.noise(0.009, 0.183, 142, 685, 0.85)
    s.noise(0.017, 0.12, 660, 7860, 0.64, 0.003)
    s.metal(0.029, 2280 * pitch, 0.53)
    s.noise(0.044, 0.083, 630, 4140, 0.51, 0.026, 3.6)
    s.metal(0.088, 1290 * pitch, 0.63)
    s.metal(0.094, 735 * pitch, 0.33)
  } else if (name === 'rifle') {
    // Keep the bolt and the low-mid bark inside one automatic fire cycle.
    s.pressure(0.001, 0.00072 / pitch, 2.65)
    s.pressure(0.004, 0.00153 / pitch, -1.96)
    s.noise(0.001, 0.045, 1210, 10900, 1.71, 0.00025)
    s.noise(0.002, 0.124, 580, 3860, 1.45)
    s.tone(0.002, 0.066, 355, 188 * pitch, 0.67)
    s.tone(0.004, 0.127, 162, 78 * pitch, 1.13)
    s.noise(0.005, 0.171, 78, 510, 1.07)
    s.noise(0.019 + 0.002 * rand(), 0.103, 440, 6880, 0.92, 0.002)
    s.metal(0.032, 1870 * pitch, 0.34)
    s.noise(0.035, 0.052, 370, 2950, 0.62, 0.008)
    s.metal(0.059, 880 * pitch, 0.49)
    s.metal(0.066, 2040 * pitch, 0.24)
  } else if (name === 'smg') {
    // Compact, high-mid burst and a fast, light action.
    s.pressure(0.001, 0.00042 / pitch, 1.82)
    s.noise(0, 0.043, 1510, 11300, 1.48, 0.00025)
    s.noise(0.002, 0.072, 470, 3570, 1.37)
    s.tone(0.003, 0.067, 316, 125 * pitch, 0.93)
    s.metal(0.022, 2580 * pitch, 0.33)
    s.metal(0.043, 1060 * pitch, 0.53)
  } else if (name === 'lmg') {
    // Two low pressure lobes and a rattling feed mechanism.
    s.pressure(0.001, 0.00094 / pitch, 2.81)
    s.pressure(0.006, 0.00164 / pitch, -2.11)
    s.noise(0, 0.059, 950, 9100, 1.62, 0.0003)
    s.noise(0.003, 0.17, 360, 2310, 1.58)
    s.tone(0.004, 0.163, 226, 63 * pitch, 1.28)
    s.noise(0.008, 0.24, 60, 445, 1.39)
    s.metal(0.022, 1460 * pitch, 0.49)
    s.metal(0.053, 605 * pitch, 0.7)
    s.metal(0.065, 2210 * pitch, 0.37)
  } else if (name === 'sniper') {
    // A sharp crack over a long low rumble, then a bolt sliding home.
    s.pressure(0.001, 0.00045 / pitch, 3.36)
    s.pressure(0.006, 0.002 / pitch, -2.13)
    s.noise(0, 0.053, 2400, 13200, 2.24, 0.0001)
    s.noise(0.003, 0.184, 320, 4120, 1.91)
    s.tone(0.006, 0.213, 360, 54 * pitch, 1.16)
    s.noise(0.023, 0.75, 38, 510, 1.41, 0.02)
    s.metal(0.314, 1180 * pitch, 0.54)
    s.noise(0.331, 0.261, 422, 4690, 0.6, 0.058, 3.5)
    s.metal(0.6, 670 * pitch, 0.74)
  } else if (name === 'revolver') {
    s.pressure(0.002, 0.00104 / pitch, 2.7)
    s.noise(0.003, 0.075, 1140, 9440, 1.94)
    s.noise(0.006, 0.174, 270, 2070, 1.51)
    s.tone(0.004, 0.22, 290, 85 * pitch, 1.26)
    s.tone(0.008, 0.28, 870 * pitch, 803 * pitch, 0.28)
    s.metal(0.188, 1220 * pitch, 0.46)
    s.metal(0.226, 2110 * pitch, 0.39)
  } else if (name === 'plasma') {
    // A rising charge collapses into three detuned ion sweeps.
    s.tone(0, 0.028, 190, 1740 * pitch, 0.5, 0.009, 2.7)
    s.noise(0.01, 0.144, 1510, 9690, 1.13)
    s.pressure(0.014, 0.00121, 2.04)
    for (const ratio of [1, 1.017, 1.5])
      s.tone(0.013, 0.28, 1570 * pitch * ratio, 104 * ratio, 0.38, 0.002, 4.6)
    s.tone(0.018, 0.27, 164, 62, 0.85)
    s.noise(0.041, 0.53, 450, 5710, 0.76, 0.013)
  } else {
    // Broad blast and much slower pressure decay. Time both clacks to the pump.
    s.pressure(0.001, 0.00114 / pitch, 2.46)
    s.pressure(0.006, 0.00219 / pitch, -1.84)
    s.noise(0.001, 0.089, 910, 9900, 1.56, 0.0005)
    s.noise(0.004, 0.225, 160, 2770, 1.32)
    s.tone(0.002, 0.172, 216, 72 * pitch, 1.21)
    s.tone(0.017, 0.31, 95, 51 * pitch, 0.97, 0.007)
    s.noise(0.012, 0.38, 45, 445, 1.3, 0.006)
    s.noise(0.024, 0.254, 425, 5420, 0.79, 0.004)
    s.noise(0.053, 0.213, 80, 3130, 0.71, 0.008)
    s.noise(0.152, 0.176, 340, 3920, 0.42, 0.057, 3.1)
    s.metal(0.25, 1150 * pitch, 0.74)
    s.noise(0.322, 0.163, 540, 4840, 0.48, 0.081, 2.9)
    s.metal(0.447, 687 * pitch, 0.88)
    s.metal(0.461, 1530 * pitch, 0.41)
  }
  // Center the direct report. Reflect a filtered copy of its pressure wave
  // from either side at slightly different distances for each take.
  const buffer = ctx.createBuffer(2, s.data.length, RATE)
  const forged = ctx.createBuffer(2, s.data.length, RATE)
  const charge = discharge(length, coil * pitch)
  const early = echo * (0.74 + 0.1 * rand())
  const late = echo * (1.51 + 0.17 * rand())
  const bounce = 0.38 + 0.032 * rand()
  for (let c = 0; c < 2; c++) {
    const side = c ? 1 : -1
    const a = Math.round((early + side * 0.003) * RATE)
    const b = Math.round((late - side * 0.007) * RATE)
    const out = buffer.getChannelData(c)
    const powered = forged.getChannelData(c)
    // Independent high and low bands diffuse after the first wall returns.
    // Damp the high end faster to leave a distant rumble in the last frame.
    const air = new Track(length)
    air.noise(early, length * 0.63, 490, 5100, 0.32, 0.022)
    air.noise(late, length - late, 59, 1290, 0.34, 0.034)
    if (!['shotgun', 'revolver', 'plasma'].includes(name)) {
      const ring = c ? 0.11 : 0.048
      air.metal(bounce, 3070 * pitch, ring)
      air.metal(bounce + 0.082, 3740 * pitch, ring * 0.44)
    }
    const end = Math.floor(RATE * echo)
    let wall = 0,
      distant = 0
    for (let i = 0; i < out.length; i++) {
      wall += 0.31 * ((i >= a && i < a + end ? s.data[i - a] : 0) - wall)
      distant += 0.13 * ((i >= b && i < b + end ? s.data[i - b] : 0) - distant)
      const sample = s.data[i] + wall * (0.21 - side * 0.05) + distant * (0.14 + side * 0.032)
      // Bake both variants from the same take so either costs one voice.
      const dry = sample + air.data[i]
      const volume = level * Math.min(1, (out.length - 1 - i) / 120)
      out[i] = Math.tanh(dry) * volume
      powered[i] = Math.tanh(dry + charge[i]) * volume
    }
  }
  return { buffer, forged }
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
  for (const name of Object.keys(weapons)) {
    bank[name] = []
    bank['forged-' + name] = []
    for (let i = 0; i < 4; i++) {
      const { buffer, forged } = shot(ctx, name)
      bank[name].push(buffer)
      bank['forged-' + name].push(forged)
      yield
    }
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
  // Leave the first 36 ms clear for the shot. These short confirmation
  // sounds stay dry so the room tail never masks the next hit.
  for (const name of ['hit', 'critical']) {
    const critical = name === 'critical'
    add(name, critical ? 0.155 : 0.099, critical ? 0.57 : 0.48, s => {
      s.noise(0.036, 0.027, 1340, 8900, 0.8, 0.0006)
      s.tone(0.036, 0.033, 1380, 670, 0.43)
      s.noise(0.043, 0.049, 505, 2400, 0.6)
      s.noise(0.046, 0.021, 3110, 10700, 0.54)
      if (critical) {
        s.tone(0.045, 0.097, 2480, 2170, 0.52)
        s.tone(0.051, 0.089, 3220, 3040, 0.32)
      }
    })
  }
  add('lowAmmo', 0.23, 0.38, s => {
    s.tone(0.065, 0.075, 1175, 1175, 0.54, 0.004, 4)
    s.tone(0.152, 0.076, 784, 784, 0.52, 0.004, 4)
  })
  for (const name of ['head', 'hurt']) {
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
  add('plate', 0.76, 0.48, s => {
    s.metal(0.038, 1850, 0.45)
    for (const hz of [682, 1180, 1825, 3350]) s.tone(0.04, 0.64, hz, hz * 0.996, 0.24)
  })
  add('inspect', 0.55, 0.51, s => {
    // Glove rub, fabric movement and the slight rattle of the sling mount.
    s.noise(0, 0.31, 180, 2240, 0.43, 0.061, 3.8)
    s.noise(0.039, 0.27, 1490, 10500, 0.23, 0.043, 4)
    s.metal(0.128, 1040, 0.33)
    s.metal(0.149, 2170, 0.21)
    s.noise(0.208, 0.34, 290, 4200, 0.44, 0.083, 4.1)
    s.metal(0.327, 791, 0.32)
  })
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
  // The box controls the tick cadence, so each tick fits within one roll step.
  add('boxOpen', 0.82, 0.6, s => {
    s.metal(0, 817, 0.84)
    s.metal(0.067, 1730, 0.61)
    s.tone(0.075, 0.32, 129, 66, 0.88)
    s.noise(0.087, 0.63, 150, 3400, 0.72, 0.11, 3.8)
    s.tone(0.094, 0.65, 98, 294, 0.42, 0.09, 4.7)
  })
  add('boxSpin', 0.087, 0.38, s => {
    s.metal(0, 1580, 0.64)
    s.tone(0.007, 0.074, 530, 390, 0.51)
  })
  add('boxWin', 1.42, 0.52, s => {
    s.metal(0, 1020, 0.72)
    s.noise(0.014, 0.59, 680, 7300, 0.39, 0.053)
    for (const [i, hz] of [294, 440, 587, 740, 988].entries()) {
      const onset = i * 0.068
      s.tone(onset, 1.12, hz * 1.012, hz, 0.35, 0.008)
      s.tone(onset, 0.44, hz * 2.76, hz * 2.74, 0.11)
    }
  })
  add('boxClose', 0.51, 0.55, s => {
    s.noise(0, 0.23, 210, 2150, 0.83, 0.072, 3.7)
    s.tone(0.085, 0.37, 184, 47, 1.2)
    s.noise(0.085, 0.27, 54, 760, 1.21)
    s.metal(0.093, 621, 0.73)
    s.metal(0.165, 1012, 0.36)
  })
  yield
  add('forgeStart', 2.4, 0.54, s => {
    // Lock the breech, feed the carriage, then wind up the induction motor.
    s.metal(0, 650, 0.93)
    s.tone(0.011, 0.31, 245, 57, 0.89)
    s.noise(0.038, 0.6, 170, 3100, 0.84, 0.081, 3.6)
    for (const [i, t] of [0.085, 0.18, 0.26, 0.325, 0.38, 0.43].entries()) s.metal(t, 780 + i * 81, 0.35)
    s.metal(0.52, 470, 0.82)
    s.noise(0.52, 1.88, 120, 1800, 0.61, 0.29, 2.4)
    let phase = 0
    for (let i = 0.4 * RATE; i < s.data.length; i++) {
      const t = (i / RATE - 0.4) / 2
      phase += (TAU * (54 + 166 * t * t)) / RATE
      const pulse = 0.76 + 0.24 * Math.sin(phase * 0.071)
      const overtone = Math.sin(4 * phase + 1.2 * Math.sin(phase * 0.51))
      const env = Math.min(1, t * 4, (1 - t) * 25)
      s.data[i] += env * pulse * (0.39 * Math.sin(phase) + t * 0.28 * overtone)
    }
    for (let i = 0; i < 9; i++) s.noise(1.41 + i * 0.105, 0.13, 1960, 9200, 0.16 + i * 0.03)
  })
  add('forgeReady', 1.24, 0.57, s => {
    // Release the clamp and resolve the rising motor into a bright chord.
    s.pressure(0, 0.003, 1.32)
    s.metal(0.01, 560, 0.77)
    s.noise(0.027, 0.49, 810, 6350, 0.72, 0.03)
    s.metal(0.147, 1390, 0.58)
    for (const [i, hz] of [220, 554.37, 659.25, 880].entries()) {
      s.tone(0.054 * i, 1.03, hz * 0.99, hz, 0.34, 0.012, 4.7)
      s.tone(0.054 * i, 0.61, hz * 2.02, hz * 2, 0.11)
    }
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
  yield* cinemaCues(add)
  bank.auditorium = yield* auditorium(ctx)
  bank.rotor = rotorLoop(ctx)
  yield
  return yield* wind(ctx)
}

// The little two-note reel chime returns in the projectionist's final theme.
function* cinemaCues(add) {
  function chime(s, at, hz, level) {
    s.tone(at, 1.33, hz * 1.006, hz, level, 0.004, 4.7)
    s.tone(at, 0.91, hz * 2.01, hz * 2.006, level * 0.48, 0.003)
    s.tone(at, 0.52, hz * 2.77, hz * 2.75, level * 0.37)
    s.tone(at + 0.096, 1.1, hz * 0.995, hz * 0.992, level * 0.17, 0.03)
  }
  add('gate', 1.36, 0.59, s => {
    s.metal(0, 478, 0.9)
    s.metal(0.085, 893, 0.73)
    s.noise(0.065, 0.92, 83, 660, 0.91, 0.16, 1.8)
    s.noise(0.076, 0.89, 1000, 5300, 0.28, 0.27, 1.9)
    for (let i = 0; i < 12; i++) {
      const t = 0.125 + 0.066 * i
      s.metal(t, 418 + 47 * rand(), 0.21 + 0.06 * rand())
      s.tone(t, 0.089, 164, 83, 0.28)
    }
    s.metal(0.93, 324, 1.12)
    s.tone(0.934, 0.4, 135, 43, 1.21)
    s.metal(1.04, 735, 0.39)
  })
  add('generator', 2.63, 0.54, s => {
    s.metal(0, 845, 1.16)
    s.noise(0.07, 1.8, 120, 1530, 0.83, 0.34, 2.6)
    // Starter cranks, catches, then settles to mains frequency.
    for (let t = 0.093; t < 1.86; t += Math.max(0.051, 0.184 - t * 0.1)) {
      s.pressure(t, 0.002, 0.71)
      s.tone(t, 0.13, 123, 43, 0.49)
    }
    for (const f of [50, 100, 201, 400]) s.tone(0.56, 2.06, f * 0.43, f, 0.32, 0.59, 2.8)
    for (const t of [1.37, 1.48, 1.76]) {
      s.metal(t, 1150, 0.46)
      s.noise(t, 0.16, 2100, 10200, 0.69)
    }
    s.tone(1.78, 0.8, 220, 440, 0.27, 0.055)
  })
  yield
  add('warp', 1.68, 0.59, s => {
    // The rising suction folds onto a deep hit, then expands in octaves.
    s.noise(0, 0.39, 75, 3600, 0.91, 0.36, 0.3)
    for (const ratio of [1, 1.015, 2, 3]) {
      s.tone(0, 0.39, 184 * ratio, 53 * ratio, 0.21, 0.36, 0.38)
      s.tone(0.393, 1.27, 497 * ratio, 98 * ratio, 0.35, 0.008, 5.3)
    }
    s.pressure(0.39, 0.0027, 2.2)
    s.noise(0.39, 1.28, 480, 10800, 0.94, 0.008)
    s.tone(0.391, 0.91, 175, 40, 1.15)
  })
  add('trap', 1.37, 0.55, s => {
    s.metal(0, 458, 1.18)
    s.tone(0.043, 1.28, 42, 99, 0.71, 0.026)
    for (const t of [0.059, 0.19, 0.236, 0.43, 0.71, 0.816]) {
      s.pressure(t, 0.00063, 1.29)
      s.noise(t, 0.17, 1140, 12500, 0.88, 0.0004)
      s.tone(t, 0.25, 2390 + rand() * 270, 103, 0.32)
    }
    s.noise(0.06, 1.3, 190, 1680, 0.81, 0.056, 3.3)
  })
  add('reel', 1.51, 0.53, s => {
    s.metal(0, 1080, 0.97)
    for (let i = 0; i < 7; i++) s.metal(0.045 + i / 24, 1660, 0.32 - i * 0.035)
    chime(s, 0.08, 587.33, 0.44)
    chime(s, 0.265, 830.61, 0.32)
  })
  yield
  add('premiere', 5.65, 0.47, s => {
    // Detuned pipes below a pair of uneven phrases. Leave the first reel
    // click clear when the third reel and the premiere fire together.
    const beat = 0.185
    const notes = [
      [0, 0],
      [1, 6],
      [3, 5],
      [4, 3],
      [6, -1],
      [9, -4],
      [11, -1],
      [12, 0],
      [14, 3],
      [15, 6],
      [17, 7],
      [20, 12],
    ]
    for (const [step, semitones] of notes) chime(s, 0.45 + step * beat, 587.33 * 2 ** (semitones / 12), 0.43)
    for (const [step, root] of [
      [0, 73.42],
      [6, 69.3],
      [12, 58.27],
      [17, 55],
      [20, 73.42],
    ]) {
      const t = 0.32 + step * beat
      for (const ratio of [1, 2, 2.99, 4.024]) s.tone(t, 1.63, root * ratio, root * ratio, 0.27, 0.12, 3.9)
    }
    s.noise(4, 1.54, 65, 810, 0.73, 0.074)
  })
  yield
}

// One low-rate stereo loop. Fold a second of lead-in over the seam to keep
// the 24 fps film movement, fan and organ continuous without per-frame work.
function* auditorium(ctx) {
  const rate = 12000,
    seconds = 16
  const buffer = ctx.createBuffer(2, rate * seconds, rate)
  for (let c = 0; c < 2; c++) {
    const s = new Track(seconds + 1, rate)
    s.noise(0, seconds + 1, 41, 281, 0.054, 0.01, 0)
    s.noise(0, seconds + 1, 290, 1940, 0.015, 0.01, 0)
    for (let i = 0; i < (seconds + 1) * 24; i++) {
      const t = i / 24 + 0.003 * c
      const level = (i % 4 ? 0.054 : 0.081) * (c ? 0.66 : 1) * (1 + 0.16 * rand())
      s.noise(t, 0.012, 710, 3850, level)
      s.tone(t + 0.009, 0.026, 416, 184, level * 0.42)
    }
    yield
    for (const [t, f] of [
      [0.7, 73.42],
      [2.1, 110],
      [7.9, 103.83],
      [11.4, 98],
    ]) {
      const hz = f * (1 + c * 0.003)
      s.tone(t, 5.45, hz, hz, 0.047, 0.91, 4.1)
      s.tone(t, 5.45, 2 * hz, 2 * hz, 0.024, 1.2, 4.1)
    }
    const out = buffer.getChannelData(c)
    for (let i = 0; i < out.length; i++) {
      const t = i / rate
      const blend = Math.min(1, t)
      const room = s.data[i] * blend + (t < 1 ? s.data[i + out.length] * (1 - blend) : 0)
      out[i] = room + 0.011 * Math.sin(TAU * t * 50) + 0.005 * Math.sin(TAU * t * (100 + c / seconds))
    }
    yield
  }
  return buffer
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
    this.take = {}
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
      this.direct = limiter
      this.bus.connect(reverb(ctx)).connect(wet).connect(limiter)
      this.bus.connect(limiter).connect(this.master).connect(ctx.destination)
      if (!this.ambient) {
        this.prep ||= buildBank(ctx, this.bank)
        this.prepare()
      }
      this.environment(this.arena)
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

  environment(arena) {
    this.arena = arena
    const ctx = this.ctx
    if (!ctx) return
    const buffer = arena === 'cinema' ? this.bank.auditorium : this.ambient
    const previous = this.background
    if (previous?.source.buffer === buffer) return
    const now = ctx.currentTime
    if (previous) {
      previous.gain.setTargetAtTime(0, now, 0.035)
      previous.source.stop(now + 0.21)
    }
    const source = ctx.createBufferSource()
    const mix = ctx.createGain()
    source.buffer = buffer
    source.loop = true
    source.connect(mix).connect(this.direct)
    mix.gain.value = 0
    mix.gain.setTargetAtTime(1, now, 0.035)
    source.start()
    this.background = { source, gain: mix.gain }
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
    const now = ctx.currentTime
    const dt = now - (this.last[name] ?? -1)
    if (dt < (name === 'groan' || name === 'snarl' ? 0.16 : 0.022)) return
    if (name === 'lowAmmo' && dt < 0.45) return
    this.last[name] = now
    const sample = this.bank[name],
      source = ctx.createBufferSource()
    const mix = ctx.createGain(),
      panner = ctx.createStereoPanner()
    if (weapons[name] || name.startsWith('forged-')) {
      // Step by a nonzero offset so even a long burst never repeats a take.
      const jump = 1 + Math.floor(Math.random() * (sample.length - 1))
      this.take[name] = ((this.take[name] ?? -1) + jump) % sample.length
      source.buffer = sample[this.take[name]]
      source.playbackRate.value = 1 + 0.018 * rand()
      // Crossfade the previous tail into the new shot. A single shot keeps
      // its full echo, while rapid fire has at most two overlapping reports.
      const previous = this.report
      if (previous && previous.end > now) {
        previous.gain.setTargetAtTime(0, now, 0.009)
        previous.source.stop(now + 0.045)
      }
      this.report = { source, gain: mix.gain, end: now + source.buffer.duration / source.playbackRate.value }
      if (dt < 0.16) gain *= 0.9
    } else {
      source.buffer = Array.isArray(sample) ? sample[Math.random() < 0.5 ? 0 : 1] : sample
      const spread = ['step', 'run', 'groan', 'snarl', 'death', 'hurt'].includes(name) ? 0.135 : 0.042
      // The machine animation and the winding motor end on the same beat.
      if (!['forgeStart', 'forgeReady', 'reel', 'premiere'].includes(name))
        source.playbackRate.value = 1 + spread * rand()
    }
    const feedback = name === 'hit' || name === 'critical' || name === 'lowAmmo'
    mix.gain.value = gain
    panner.pan.value = clamp(pan, -1, 1)
    source
      .connect(mix)
      .connect(panner)
      .connect(feedback ? this.direct : this.bus)
    source.start()
  }
}
