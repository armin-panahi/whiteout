const { PI, cos, sin } = Math
const black = 0x18131a,
  brass = 0xbb783b,
  bronze = 0x724121,
  wine = 0x68172a,
  lamp = 0xffd79c,
  hot = 0xfc4536

function print(width, height, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const c = canvas.getContext('2d')
  c.textAlign = 'center'
  draw(c)
  // Seed the wear locally so the artwork never affects a weapon draw.
  let seed = 423
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  c.fillStyle = '#100b1740'
  for (let i = 0; i < 7200; i++) c.fillRect(next() * width, next() * height, next() * 2.8, next() * 3)
  c.fillStyle = '#ffe7ad25'
  for (let i = 0; i < 580; i++) c.fillRect(next() * width, next() * height, 0.8, next() ** 4 * 67)
  return canvas
}

// The tube lettering stays aligned with the stamped trim on every platform.
function marquee() {
  return print(1536, 352, c => {
    const panel = c.createLinearGradient(0, 0, 0, 352)
    panel.addColorStop(0, '#1e0e1b')
    panel.addColorStop(0.54, '#681327')
    panel.addColorStop(1, '#1c0a14')
    c.fillStyle = panel
    c.fillRect(0, 0, 1536, 352)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.strokeStyle = '#ffb471'
    c.lineWidth = 4
    c.strokeRect(10, 10, 1516, 332)
    c.strokeStyle = '#b8593e'
    c.strokeRect(21, 21, 1494, 310)
    for (const side of [-1, 1]) {
      c.save()
      c.translate(768, 176)
      c.scale(side, 1)
      c.lineWidth = 6
      for (let i = -2; i <= 2; i++) {
        c.strokeStyle = '#fb9e50'
        c.beginPath()
        c.moveTo(547 + Math.abs(i) * 18, i * 21)
        c.lineTo(660, i * 21)
        c.lineTo(712, i * 45)
        c.stroke()
      }
      c.strokeStyle = '#ffe4a4'
      for (let i = 0; i < 3; i++) {
        c.beginPath()
        c.moveTo(591 - 23 * i, -114)
        c.lineTo(513 - 23 * i, 0)
        c.lineTo(591 - 23 * i, 114)
        c.stroke()
      }
      c.restore()
    }
    const letters = new Path2D(
      'M374 238V65H456Q545 65 545 151Q545 238 456 238Z ' +
        'M615 65V165Q615 238 695 238Q775 238 775 165V65 ' +
        'M989 65H883Q837 65 837 108Q837 151 883 151H942Q989 151 989 194Q989 238 942 238H837 ' +
        'M1054 65V238 M1196 65L1054 160 M1118 118L1200 238'
    )
    c.shadowColor = '#ff0b23'
    c.shadowBlur = 32
    for (const [w, color] of [
      [47, '#fe4924'],
      [35, '#ffd19a'],
      [19, '#96172c'],
      [9, '#fff4c1'],
    ]) {
      c.lineWidth = w
      c.strokeStyle = color
      c.stroke(letters)
      c.shadowBlur = 0
    }
    c.font = 'bold 42px Arial'
    c.fillStyle = '#ffdc9a'
    c.fillText('C   I   N   E   M   A', 768, 315)
  })
}

// Two screen-printed mountain thrillers share a series border and credits.
function poster(night) {
  return print(384, 576, c => {
    const ink = '#0d121d',
      cream = '#efd69e'
    const poly = (color, points) => {
      c.fillStyle = color
      c.beginPath()
      for (const [x, y] of points) c.lineTo(x, y)
      c.closePath()
      c.fill()
    }
    const disc = (x, y, r, color) => {
      c.fillStyle = color
      c.beginPath()
      c.arc(x, y, r, 0, 2 * PI)
      c.fill()
    }
    c.fillStyle = night ? '#296168' : '#b03226'
    c.fillRect(0, 0, 384, 576)
    disc(192, 210, 139, night ? '#a1d5bf' : '#ffbf5e')
    for (let i = 0; i < 14; i++) {
      c.fillStyle = night ? '#296168' : '#b03226'
      c.fillRect(0, 220 + 10 * i, 384, 1 + i * 0.48)
    }
    poly(night ? '#2c3b4c' : '#8f2022', [
      [0, 280],
      [94, 192],
      [156, 251],
      [276, 129],
      [384, 258],
      [384, 516],
      [0, 516],
    ])
    poly(cream, [
      [156, 251],
      [276, 129],
      [239, 199],
      [229, 184],
    ])
    poly(ink, [
      [0, 223],
      [107, 308],
      [231, 350],
      [323, 254],
      [384, 231],
      [384, 576],
      [0, 576],
    ])
    if (night) {
      // Radio mast and the missing segment of a transmission.
      for (const s of [-1, 1]) {
        poly(ink, [
          [190, 104],
          [193, 104],
          [194 + 51 * s, 366],
          [181 + 45 * s, 366],
        ])
        for (let i = 0; i < 4; i++) {
          c.strokeStyle = ink
          c.lineWidth = 4
          c.beginPath()
          c.arc(192, 109, 31 + i * 18, (s * PI) / 2 + 0.99, (s * PI) / 2 + 2.15)
          c.stroke()
        }
      }
      for (let i = 0; i < 6; i++) {
        const a = 9 + i * 6
        poly(ink, [
          [192 - a, 146 + i * 32],
          [192 + a, 172 + i * 32],
          [192 + a, 179 + i * 32],
          [192 - a, 153 + i * 32],
        ])
      }
      disc(192, 109, 16, '#ff3c28')
      disc(192, 109, 6, cream)
    } else {
      // A lone figure walking under a flock of birds.
      disc(169, 200, 17, ink)
      poly(ink, [
        [123, 328],
        [151, 216],
        [184, 212],
        [230, 307],
        [199, 297],
        [205, 360],
        [142, 357],
        [148, 279],
      ])
      for (let i = 0; i < 8; i++) {
        const x = 73 + i * 24,
          y = 136 + 30 * sin(i * 1.1)
        poly(ink, [
          [x - 16, y],
          [x, y + 5],
          [x + 18, y - 7],
          [x, y + 11],
        ])
      }
    }
    c.strokeStyle = cream
    c.lineWidth = 8
    c.strokeRect(9, 9, 366, 558)
    c.font = 'bold 16px Arial'
    c.fillStyle = cream
    c.fillText('D U S K   •   P I C T U R E S', 192, 44)
    c.font = 'bold 89px Impact, sans-serif'
    c.fillText(night ? 'STATIC' : 'LAST LIGHT', 192, 455, 318)
    c.fillStyle = '#df5342'
    c.fillRect(46, 472, 292, 5)
    c.fillStyle = cream
    c.font = 'bold 15px Arial'
    c.fillText(night ? 'THE SIGNAL IS STILL ALIVE' : 'ONE MORE NIGHT ON THE RIDGE', 192, 512)
    c.font = 'bold 11px Arial'
    c.fillText('IN WIDESCREEN    /    35 MM    /    4 TRACK STEREO', 192, 538)
  })
}

export function foyer({ box, rod, glow, sign, image }) {
  const sides = [-1, 1]
  // Central stepped canopy. The bottom lip clears the rising steel shutter.
  box(0, 4.75, 3.82, 7.22, 2.08, 1.21, black)
  box(0, 4.74, 4.43, 6.92, 1.82, 0.08, bronze)
  const title = image(0, 4.74, 4.481, 6.8, 1.56, marquee())
  for (const y of [3.73, 5.75]) {
    box(0, y, 3.92, 7.56, 0.17, 1.49, brass)
    box(0, y, 4.67, 7.47, 0.092, 0.026, black)
    for (let i = -22; i <= 22; i++)
      box(i * 0.165, y, 4.696, 0.062, 0.055, 0.033, i === -16 || i === 11 ? bronze : lamp, true)
  }
  glow(0, 4.75, 4.55, 9.3, 4.2, hot, 0.28)
  for (let i = -8; i <= 8; i++) {
    const h = 1.72 - Math.abs(i) * 0.16
    box(0.35 * i, 5.8 + h / 2, 3.49, 0.29, h, 0.3, wine)
    box(0.35 * i, 5.8 + h / 2, 3.65, 0.065, h, 0.065, brass)
  }
  for (const side of sides) {
    for (const x of [3.27, 6.73, 11.27, 17.77]) {
      box(side * x, 3.72, 3.32, 0.51, 7.44, 0.15, black)
      for (const n of [-1, 0, 1]) {
        const u = side * x + 0.158 * n
        box(u, 3.65, 3.399, 0.075, 6.68, 0.062, brass)
        if (n === 0) box(u, 2.44, 3.44, 0.044, 2.23, 0.02, lamp, true)
      }
      for (const y of [0.18, 0.41, 3.58, 6.98]) box(side * x, y, 3.37, 0.532, 0.113, 0.19, bronze)
    }
    const px = 5 * side
    box(px, 1.82, 3.309, 2.31, 3.48, 0.083, black)
    box(px, 1.84, 3.36, 2.14, 3.18, 0.069, brass)
    image(px, 1.84, 3.407, 2.03, 3.045, poster(side > 0))
    box(px, 3.43, 3.405, 2.17, 0.065, 0.117, lamp, true)
    glow(px, 3.416, 3.49, 3.6, 0.91, lamp, 0.4)

    // Long brass rails guide the eye to the two admission lanes.
    box(side * 9, 4.26, 3.5, 4.64, 1.27, 0.48, black)
    for (const y of [3.76, 4.76]) box(side * 9, y, 3.75, 4.46, 0.062, 0.074, lamp, true)
    sign(side * 9, 4.26, 3.756, 2.52, 0.78, side < 0 ? 'WEST' : 'EAST', '#ffdeaa', '#241521')
    for (const d of sides)
      for (let i = -1; i <= 1; i++)
        box(side * 9 + d * 1.72, 4.26 + i * 0.14, 3.75, 0.78 - Math.abs(i) * 0.28, 0.054, 0.044, hot, true)
    for (const y of [5.36, 5.64, 6.72])
      box(side * 10.94, y, 3.43, 15.75, 0.09, 0.34, y === 5.64 ? bronze : brass)

    // Closed concessions counter with a tarnished security grille.
    const cx = side * 14.49
    box(cx, 1.69, 3.318, 5.78, 3.36, 0.094, black)
    box(cx, 0.61, 3.394, 5.77, 1.19, 0.1, wine)
    box(cx, 1.23, 3.4, 5.82, 0.093, 0.132, brass)
    for (let i = -13; i <= 13; i++)
      rod(cx + i * 0.212, 1.26, 3.411, cx + i * 0.212, 3.32, 3.411, 0.017, brass)
    for (const y of [1.81, 2.54, 3.29]) box(cx, y, 3.41, 5.7, 0.055, 0.074, bronze)
    for (let i = -13; i <= 13; i++)
      box(cx + 0.21 * i, 4.23, 3.36, 0.223, 1.8, 0.16, i % 2 ? wine : 0x3f0d1a, false, i % 2 ? 0.4 : -0.4)
    sign(cx, 4.23, 3.52, 4.55, 0.57, side < 0 ? 'REFRESHMENTS' : 'CLOAKROOM', '#f6b469', '#310f1c')
    kiosk(box, sign, side)
  }

  // Tiered pendant rings hang clear of the sight line to the marquee.
  for (const x of [-11.8, 0, 11.8]) {
    const z = x ? 8.4 : 14.8
    rod(x, 5.96, z, x, 8.4, z, 0.082, bronze)
    for (let ring = 0; ring < 3; ring++) {
      const r = 0.36 + ring * 0.35,
        y = 5.26 + 0.32 * ring
      for (let n = 0; n < 12; n++) {
        const angle = (n * PI) / 6,
          u = x + sin(angle) * r,
          v = z + cos(angle) * r
        box(u, y, v, 0.5 * r, 0.344, 0.12, lamp, true, angle)
        box(u, y + 0.192, v, 0.55 * r, 0.085, 0.17, brass, false, angle)
      }
    }
  }
  return (time, powered) => {
    const tremor = sin(2.4 * time) * 0.018
    title.material.color.setScalar((powered ? 1.21 : 0.87) + tremor)
  }
}

function kiosk(box, sign, side) {
  const x = side * 6,
    z = 10.2
  box(x, 0.54, z, 1.88, 1.08, 1.88, wine)
  box(x, 1.85, z, 1.73, 1.63, 1.73, black)
  box(x, 3.11, z, 1.96, 0.92, 1.96, black)
  for (const y of [0.11, 1.08, 2.71, 3.53]) box(x, y, z, 2, 0.12, 2, brass)
  for (let i = 0; i < 4; i++) {
    const yaw = (i * PI) / 2
    const u = sin(yaw),
      v = cos(yaw)
    const face = (offset, height, depth, w, h, color, lit = false, tilt = 0) =>
      box(x + u * depth + v * offset, height, z + v * depth - u * offset, w, h, 0.04, color, lit, yaw, tilt)
    face(0, 3.16, 0.985, 1.91, 0.41, wine)
    for (const d of [-1, 1]) {
      face(0.914 * d, 1.88, 0.93, 0.091, 1.56, brass)
      face(0, 3.145 + 0.25 * d, 0.984, 1.95, 0.045, lamp, true)
      face(d * 0.641, 0.561, 0.955, 0.043, 0.78, brass)
    }
    for (let j = -5; j <= 5; j++) {
      const damaged = i === (side < 0 ? 1 : 3) && Math.abs(j) < 3
      const h = damaged ? 0.38 + ((j + 11) % 3) * 0.22 : 1.52
      face(j * 0.15, 2.64 - h / 2, 0.91, 0.028, h, bronze, false, damaged ? j * 0.135 : 0)
    }
    if (i === (side < 0 ? 1 : 3)) {
      sign(x + u * 1.014, 3.14, z, 1.68, 0.376, 'TICKETS', '#ffe7ac', '#420e20', yaw)
      face(0, 1.6, 0.964, 1.7, 0.126, bronze, false, side * 0.34)
    }
  }
}
