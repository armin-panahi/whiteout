import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All measurements in the viewmodel pass are in centimetres. The weapon's
// receiver is the origin and -Z points down the barrel.
const PI = Math.PI,
  TAU = 2 * PI,
  sin = Math.sin,
  cos = Math.cos
const mix = T.MathUtils.lerp,
  ease = T.MathUtils.smoothstep,
  clamp = T.MathUtils.clamp
const black = 0x11151c,
  rubber = 0x1e222b,
  steel = 0x333944,
  grey = 0x55606a
const red = 0xda3920,
  ivory = 0xd9d8cd,
  silver = 0x989d9e,
  amber = 0xe9a031,
  cyan = 0x65f9ff
const vec = (x, y, z) => new T.Vector3(x, y, z)

// Small, repeatable grain in object space. Scratch density and direction are
// independent of resolution, so the detail stays put throughout the reload.
function grainTexture() {
  const size = 512,
    data = new Uint8Array(size * size)
  let state = 2384
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < data.length; i++) data[i] = 184 + 71 * random()
  for (let i = 0; i < 1200; i++) {
    let x = random() * size,
      y = random() * size
    const length = 2 + random() ** 4 * 54,
      angle = random() * PI,
      shade = random() > 0.5 ? 125 : 255
    for (let j = 0; j < length; j++) {
      data[(x & 511) + (y & 511) * size] = shade
      x += cos(angle)
      y += sin(angle)
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RedFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

function finish(grain, fabric) {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: fabric ? 0x141619 : 0x393e47,
    shininess: fabric ? 11 : 52,
    map: grain,
  })
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
      float wear = texture2D(map, vMapUv).r;
      diffuseColor.rgb *= 1.0 + 1.15 * (wear - .87);
    `
      )
      .replace(
        '#include <opaque_fragment>',
        `
      float edge = 1.0 - abs(dot(normal, normalize(vViewPosition)));
      outgoingLight += vec3(.039, .058, .078) * pow(edge, 3.0);
      #include <opaque_fragment>
    `
      )
  }
  return mat
}

// Each rigid part is rendered as a single coloured mesh. Surface colours,
// edge highlights and texture coordinates are baked once at construction.
class Part {
  constructor(material) {
    this.material = material
    this.pieces = []
  }
  add(g, color, x, y, z, rx = 0, ry = 0, rz = 0, edges = false) {
    if (g.index) g = g.toNonIndexed()
    const { position, normal, uv } = g.attributes
    const count = position.count,
      colors = new Float32Array(count * 3)
    const base = new T.Color(color)
    for (let i = 0; i < count; i++) {
      const a = Math.abs(normal.getX(i)),
        b = Math.abs(normal.getY(i)),
        c = Math.abs(normal.getZ(i))
      const highlight = edges ? Math.max(0, 1 - Math.max(a, b, c)) * 0.145 : 0
      const ao = 1 - 0.16 * Math.max(0, -normal.getY(i))
      colors[3 * i] = base.r * ao + highlight
      colors[3 * i + 1] = base.g * ao + highlight
      colors[3 * i + 2] = base.b * ao + highlight
    }
    g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz)))
    g.translate(x, y, z)
    for (let i = 0; i < count; i++) {
      const u = position.getX(i),
        v = position.getY(i),
        w = position.getZ(i)
      uv.setXY(i, (u + 0.84 * w) / 18, (v + 0.37 * w - 0.39 * u) / 18)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.pieces.push(g)
  }
  box(c, x, y, z, w, h, d, r = 0.06, rx, ry, rz) {
    const g = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d)
    this.add(g, c, x, y, z, rx, ry, rz, !!r)
  }
  cyl(c, x, y, z, radius, length, axis = 'z', n = 16, endRadius = radius, spin = 0) {
    const g = new T.CylinderGeometry(endRadius, radius, length, n)
    if (spin) g.rotateY(spin)
    this.add(g, c, x, y, z, axis === 'z' ? PI / 2 : 0, 0, axis === 'x' ? -PI / 2 : 0)
  }
  join(c, a, b, r1, r2 = r1, segments = 14) {
    const start = vec(...a),
      end = vec(...b),
      axis = end.clone().sub(start)
    const g = new T.CylinderGeometry(r2, r1, axis.length(), segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), axis.normalize()))
    this.add(g, c, ...start.lerp(end, 0.5).toArray())
  }
  pad(c, x, y, z, w, h, d, rx, ry, rz) {
    const g = new T.SphereGeometry(1, 12, 8)
    g.scale(w, h, d)
    this.add(g, c, x, y, z, rx, ry, rz)
  }
  build(parent) {
    const mesh = new T.Mesh(mergeGeometries(this.pieces), this.material)
    this.pieces.length = 0
    parent.add(mesh)
    return mesh
  }
}

function hexBolt(p, x, y, z, r = 0.31) {
  p.cyl(black, x, y, z, r * 1.35, 0.08, 'x', 12)
  p.cyl(grey, x - 0.04, y, z, r, 0.085, 'x', 12)
  p.cyl(black, x - 0.088, y, z, r * 0.52, 0.02, 'x', 6)
}

function rail(p, y, z, n) {
  p.box(black, 0, y - 0.18, z + (n - 1) * 0.52, 2.45, 0.4, n * 1.04, 0.05)
  for (let i = 0; i < n; i++) {
    p.box(steel, 0, y + 0.105, z + i * 1.04, 2.85, 0.29, 0.62, 0.082)
  }
}

function optics(group, mats, pistol, shotgun) {
  const p = new Part(mats.metal),
    light = new Part(mats.light)
  const height = pistol ? 4.42 : 7.72
  const optic = new T.Group()
  optic.position.set(0, height, pistol ? 3 : -0.65)
  const s = pistol ? 0.65 : 1
  optic.scale.setScalar(s)
  group.add(optic)

  // Chamfered open hood, front rubber surround, glass retaining rings.
  const ring = (w, h, cut) => [
    [-w, -h],
    [w, -h],
    [w, h - cut],
    [w - cut, h],
    [-w + cut, h],
    [-w, h - cut],
  ]
  const profile = points => points.map(([x, y]) => new T.Vector2(x, y))
  const hood = (color, w, h, cut, hole, depth, z) => {
    const shape = new T.Shape(profile(ring(w, h, cut)))
    shape.holes.push(new T.Path(profile(ring(w - hole, h - hole, cut * 0.76).reverse())))
    const g = new T.ExtrudeGeometry(shape, {
      depth,
      bevelThickness: 0.055,
      bevelSize: 0.045,
      bevelSegments: 1,
    })
    p.add(g, color, 0, 0, z)
  }
  hood(black, 4.36, 3.54, 1.52, 0.62, 3.9, -1.8)
  hood(steel, 4.46, 3.65, 1.58, 0.44, 2.52, -1.75)
  hood(grey, 4.36, 3.54, 1.51, 0.19, 0.16, 2.14)
  hood(rubber, 4.41, 3.59, 1.55, 0.46, 0.24, 1.73)
  hood(black, 4.15, 3.41, 1.41, 0.4, 0.08, 2.22)
  for (const dir of [-1, 1]) {
    p.box(rubber, 4.15 * dir, -1.53, 0.1, 0.84, 3.9, 5.08, 0.22)
    p.box(red, 3.9 * dir, -0.9, 2.57, 0.34, 1.5, 0.36, 0.065)
    p.cyl(black, 3.95 * dir, -2.61, 2.59, 0.25, 0.18, 'z', 10)
    p.cyl(grey, 3.95 * dir, -2.61, 2.7, 0.14, 0.05, 'z', 6)
    p.box(steel, dir * 3.86, -2.96, 2.39, 0.87, 0.13, 0.2, 0.04)
    light.box(red, dir * 3.92, -0.9, 2.76, 0.18, 0.96, 0.05, 0)
  }
  p.box(rubber, 0, -3.66, 0, 8.53, 1.25, 5.85, 0.26)
  p.box(steel, 0, -4.18, -0.34, 6.2, 0.65, 7.3, 0.14)
  p.box(black, 0, -4.38, 0.1, 4.64, 0.52, 8.05, 0.08)
  p.box(shotgun ? amber : red, 0, -3.83, 2.97, 3.05, 0.17, 0.12, 0.02)
  // Windage dial and knurled elevation cap.
  p.cyl(black, -4.46, -0.84, -0.19, 1.22, 0.65, 'x', 24)
  p.cyl(grey, -4.88, -0.84, -0.19, 1.11, 0.22, 'x', 24)
  p.cyl(rubber, -5.15, -0.84, -0.19, 0.96, 0.53, 'x', 24)
  p.cyl(steel, -5.42, -0.84, -0.19, 0.7, 0.07, 'x', 16)
  p.box(black, -5.47, -0.84, -0.19, 0.07, 0.19, 0.98, 0.025, 0.5)
  for (let i = 0; i < 20; i++) {
    const a = (TAU * i) / 20
    p.box(grey, -5.15, -0.84 + 0.96 * cos(a), -0.19 + 0.96 * sin(a), 0.47, 0.09, 0.13, 0, a)
  }
  p.cyl(rubber, 0, 3.74, 0, 1.18, 0.38, 'y', 20)
  p.cyl(steel, 0, 3.97, 0, 0.98, 0.14, 'y', 20)
  p.box(black, 0, 4.05, 0, 1.4, 0.05, 0.22, 0.02)
  for (let i = 0; i < 5; i++) p.box(black, -4.605, -2.73, 1.81 - i * 0.42, 0.14, 1.05, 0.18, 0.025)
  p.build(optic)
  light.build(optic)
  const lens = new T.Mesh(new T.ShapeGeometry(new T.Shape(profile(ring(3.82, 3.01, 1.25)))), mats.lens)
  lens.position.z = 0.68
  optic.add(lens)
  return height
}

function ammoDisplay(parent, mats, pistol) {
  const screen = new T.Group()
  parent.add(screen)
  screen.position.set(0, pistol ? 0.45 : 2.45, pistol ? 7.07 : 6.66)
  screen.scale.setScalar(pistol ? 0.7 : 0.81)
  screen.rotation.x = -0.36
  const p = new Part(mats.metal)
  p.box(steel, 0, 0, 0, 5.29, 3.74, 1.76, 0.36)
  p.box(rubber, 0, 0, 0.65, 5, 3.54, 0.93, 0.25)
  p.box(0x05141a, 0, 0, 1.08, 4.33, 2.92, 0.17, 0.08)
  for (const x of [-2.27, 2.27]) for (const y of [-1.4, 1.4]) p.cyl(black, x, y, 1.14, 0.11, 0.08, 'z', 6)
  p.build(screen)
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const panel = new T.Mesh(new T.PlaneGeometry(4.05, 2.59), new T.MeshBasicMaterial({ map: tex }))
  panel.position.z = 1.18
  screen.add(panel)
  let value
  return (rounds, max) => {
    if (rounds === value) return
    value = rounds
    const color = rounds < max * 0.25 ? '#ff6236' : '#70f8f2'
    ctx.fillStyle = '#071219'
    ctx.fillRect(0, 0, 256, 160)
    ctx.fillStyle = ctx.shadowColor = color
    ctx.shadowBlur = 7
    ctx.textAlign = 'center'
    ctx.font = '900 139px Arial'
    ctx.fillText(String(rounds).padStart(2, '0'), 128, 118)
    ctx.shadowBlur = 0
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i < (16 * rounds) / max ? color : '#25333b'
      ctx.fillRect(8 + i * 15, 136, 11, 8)
    }
    tex.needsUpdate = true
  }
}

function stencil(parent, name, x, y, z, width, materialColor = black) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = '900 159px Arial'
  ctx.fillText(name, 256, 140)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  const marking = new T.Mesh(
    new T.PlaneGeometry(width, width * 0.375),
    new T.MeshBasicMaterial({
      map,
      color: materialColor,
      transparent: true,
      depthWrite: false,
    })
  )
  marking.position.set(x, y, z)
  marking.rotation.y = -PI / 2
  parent.add(marking)
}

function magazine(parent, mats, pistol, shotgun) {
  const p = new Part(mats.metal)
  const w = pistol ? 3.1 : shotgun ? 5.79 : 4.12
  const h = pistol ? 9 : shotgun ? 17 : 15
  const d = pistol ? 4.3 : shotgun ? 9.2 : 7.15
  p.box(black, 0, -h / 2, 0, w, h, d, 0.36)
  p.box(rubber, 0, -h * 0.98, 0, w + 0.57, 1.64, d + 0.57, 0.23)
  p.box(steel, 0, -h * 0.98 - 0.25, 0, w + 0.64, 0.5, d + 0.63, 0.18)
  p.box(red, 0, -h * 0.98 + 0.87, 0, w + 0.18, 0.28, d + 0.18, 0.1)
  for (const s of [-1, 1]) {
    const x = (s * w) / 2
    for (let i = 0; i < 4; i++) p.box(steel, x, -h * 0.59, (i - 1.5) * d * 0.19, 0.28, h * 0.61, 0.48, 0.13)
    for (let j = 0; j < 3; j++) p.box(rubber, x, -h * (0.35 + j * 0.21), 0, 0.41, 0.42, d - 0.3, 0.1)
  }
  p.cyl(0xa38852, 0, 0.24, 0.21, 1, d - 0.8)
  const mesh = p.build(parent)
  return mesh
}

function longGun(group, mats, shotgun) {
  const p = new Part(mats.metal),
    led = new Part(mats.light)
  const accent = shotgun ? amber : red,
    paint = shotgun ? 0x645e51 : ivory
  // Receiver and a recessed channel for the charging handle.
  p.box(rubber, 0, -0.52, -4.04, 5.86, 6.51, 21.22, 0.54)
  p.box(steel, 0, -1.89, 9.21, 5.5, 4.06, 7.23, 0.53)
  p.box(black, 0, -1.84, 12.95, 5.63, 4.48, 1.74, 0.35)
  p.box(steel, 0, -2.16, 19, 5.36, 4.35, 12.4, 0.74)
  p.box(black, 0, -1.72, 18.6, 4.92, 4.01, 13.4, 0.61)
  for (let i = 0; i < 5; i++) p.box(black, 0, 0.52, 8.56 + i * 1.72, 4.32, 0.68, 0.94, 0.18)
  p.box(rubber, 0, -3.18, -7, 5.42, 3.98, 12.56, 0.31)
  p.box(paint, 0, -0.84, -2.61, 6.21, 5.17, 20.28, 0.39)
  p.box(steel, 0, 1.83, -3.31, 5.55, 1.28, 21.14, 0.36)
  p.box(black, 0, 2.38, -4.21, 4.05, 0.64, 18.98, 0.12)
  rail(p, 2.81, -12.68, 17)
  p.box(black, 0, -0.96, -13.47, 6.29, 5.88, 1.21, 0.19)
  p.box(accent, 0, -0.64, -13.73, 6.41, 6.58, 0.59, 0.14)
  p.box(steel, 0, -0.39, -14.32, 5.87, 6.38, 0.67, 0.09)
  for (const sign of [-1, 1]) {
    const x = sign * 3.1
    p.box(black, x, 0.43, -4.76, 0.39, 1.94, 10.12, 0.16)
    p.box(steel, x * 1.03, 0.47, -4.75, 0.39, 1.42, 9.59, 0.12)
    p.box(grey, x * 1.07, 0.75, -4.95, 0.22, 0.21, 8.85, 0.075)
    p.box(black, x * 1.06, 0.07, -3.73, 0.26, 0.56, 6.71, 0.045)
    p.box(black, x * 1.09, 0.04, -4.45, 0.25, 0.86, 4.55, 0.09)
    p.box(rubber, x, 0.34, 4.49, 0.42, 2.21, 5.38, 0.2)
    for (let i = 0; i < 3; i++) p.box(accent, x * 1.078, 0.23, 3.58 + i * 0.83, 0.32, 1.38, 0.49, 0.11, 0.41)
    for (let i = 0; i < 3; i++) p.box(black, x, -1.63, -8.7 + i * 0.82, 0.17, 1.41, 0.4, 0.06, -0.29)
    p.box(rubber, x, -2.15, 5.18, 0.43, 0.69, 3.91, 0.16)
    p.box(black, x, -1.56, 9.68, 0.64, 3.95, 4.35, 0.2)
    for (let i = 0; i < 4; i++) p.box(steel, x * 1.085, -1.56, 8.21 + i * 0.84, 0.41, 3.86, 0.51, 0.08)
  }
  led.box(cyan, -3.54, 0.04, -4.45, 0.085, 0.38, 3.79, 0.02)
  for (const [y, z] of [
    [0.35, -11.54],
    [-2.15, -11.54],
    [0.39, 0.98],
    [-2.41, 1.35],
    [-2.27, 6.54],
    [-2.27, 3.7],
  ]) {
    hexBolt(p, -3.16, y, z)
  }
  p.box(black, 0, -4.68, -7.41, 5.98, 1.91, 8.96, 0.29)
  p.box(rubber, 0, -5.51, -7.41, 6.19, 0.51, 9.25, 0.18)
  p.box(accent, 0, -4.11, -7.41, 6.13, 0.37, 9.18, 0.07)
  p.box(steel, -3.11, -3.09, -2.76, 0.46, 0.99, 1.56, 0.19)
  p.cyl(black, -3.68, 0.38, -10.43, 0.41, 2.37, 'x')
  p.cyl(steel, -4.99, 0.38, -10.43, 0.66, 1.49, 'x', 12)
  p.cyl(grey, -5.75, 0.38, -10.43, 0.54, 0.2, 'x', 12)
  p.cyl(black, -5.86, 0.38, -10.43, 0.33, 0.06, 'x', 8)
  stencil(group, shotgun ? 'H-8' : 'K-30', -3.119, -1.99, -3.09, 5.62, shotgun ? ivory : black)
  // Grip, trigger, hand guard.
  p.box(rubber, 0, -8.89, 6.69, 3.91, 13.07, 5.02, 0.58, -0.26)
  p.box(steel, 0, -8.81, 0.87, 2.06, 0.74, 8.04, 0.26)
  p.box(steel, 0, -6.61, -2.38, 2.06, 5.01, 0.71, 0.24)
  p.box(black, 0, -5.91, 1.56, 0.83, 3.79, 0.64, 0.19, 0.29)
  p.cyl(black, 0, -0.42, -27.5, 2.65, 26, 'z', 12)
  // Muzzle shroud and rail; twin tubes and a sliding ribbed pump on the H-8.
  let slide
  if (shotgun) {
    p.cyl(steel, 0, 0.04, -37.03, 1.88, 43)
    p.cyl(rubber, 0, -3.96, -34.2, 1.79, 38.67)
    p.cyl(amber, 0, -3.96, -52.7, 1.87, 0.67)
    p.cyl(black, 0, -3.96, -53.75, 1.93, 1.36)
    p.box(rubber, 0, -1.96, -49.26, 4.41, 8.01, 2.96, 1.11)
    p.box(steel, 0, 1.92, -32.9, 1.78, 0.52, 35, 0.14)
    p.box(black, 0, 2.57, -48.9, 1.57, 1.38, 2.26, 0.15)
    led.box(amber, 0, 2.87, -47.71, 0.75, 0.48, 0.19, 0.06)
    const pump = new Part(mats.metal)
    pump.box(rubber, 0, -3.79, -30.46, 6.19, 6, 14.55, 1.12)
    for (let i = 0; i < 11; i++) pump.box(steel, 0, -3.71, -36.95 + i * 1.25, 6.64, 6.39, 0.63, 0.24)
    pump.box(amber, 0, -3.79, -23.53, 6.57, 6.26, 0.82, 0.29)
    slide = pump.build(group)
    for (let i = 0; i < 5; i++) {
      const z = 1.81 + i * 1.69
      p.cyl(red, -3.78, -1.27, z, 0.78, 4.21, 'y')
      p.cyl(0xa52114, -3.78, -3.31, z, 0.73, 0.27, 'y', 10, 0.65)
      p.cyl(0xb4955a, -3.78, 0.57, z, 0.8, 1.27, 'y')
      p.cyl(0xf4c26d, -3.78, 1.17, z, 0.86, 0.27, 'y')
      p.cyl(black, -3.78, 1.34, z, 0.3, 0.11, 'y')
      p.cyl(0xe4a158, -3.78, 1.39, z, 0.22, 0.11, 'y')
    }
    p.box(rubber, -4.45, -1.73, 5.13, 0.69, 2.09, 8.82, 0.19)
  } else {
    p.box(paint, 0, -0.52, -26.43, 5.76, 5.98, 23.01, 0.67)
    p.box(steel, 0, -3.22, -26.19, 4.92, 1.38, 22.37, 0.39)
    p.box(black, 0, 2.39, -26.47, 3.87, 0.52, 23.57, 0.14)
    rail(p, 2.79, -37.41, 23)
    p.box(black, 0, -0.16, -38.06, 5.98, 6.22, 1.09, 0.28)
    p.box(accent, 0, -0.12, -38.62, 6.12, 6.39, 0.54, 0.17)
    for (let i = 0; i < 10; i++) {
      const z = -16.83 - i * 2.08
      p.box(black, -2.81, -0.14, z, 0.56, 3.29, 1.14, 0.24, 0.29)
      p.box(steel, -3.03, -0.07, z, 0.17, 2.7, 0.73, 0.081, 0.29)
      p.box(black, -3.11, -0.06, z, 0.08, 2.51, 0.59, 0.04, 0.29)
      p.box(black, -1.96, 2.47, z, 0.62, 0.17, 1.23, 0.06)
    }
    p.cyl(steel, 0, 0.09, -41.37, 1.53, 5.29)
    p.cyl(black, 0, 0.09, -43.49, 1.95, 2.57)
    p.cyl(red, 0, 0.09, -43.61, 2.09, 0.43)
    p.cyl(steel, 0, 0.09, -47.43, 2.34, 6.94, 'z', 12)
    for (let i = 0; i < 5; i++) p.cyl(black, 0, 0.09, -44.71 - i * 1.31, 2.51, 0.78, 'z', 12)
    p.box(black, 0, 2.31, -38.21, 1.16, 2.57, 1.39, 0.18)
    led.box(cyan, 0, 3.12, -37.44, 0.41, 0.56, 0.11, 0.04)
  }
  p.build(group)
  led.build(group)
  return slide
}

function sidearm(group, mats) {
  const p = new Part(mats.metal)
  p.box(rubber, 0, -2.93, -3.14, 3.69, 2.98, 18.25, 0.54)
  p.box(black, 0, -7.91, 3.12, 4.07, 12.7, 5.3, 0.53, -0.19)
  p.box(steel, 0, -7.44, -1.68, 1.91, 0.69, 5.72, 0.23)
  p.box(steel, 0, -5.48, -4.48, 1.99, 4.42, 0.61, 0.21)
  p.box(black, 0, -5.45, -1.16, 0.71, 2.26, 0.55, 0.09, 0.38)
  p.cyl(black, 0, 0.11, -9.6, 1.32, 12.36)
  p.cyl(red, 0, 0.11, -15.86, 1.41, 0.58)
  p.cyl(steel, 0, 0.11, -18.52, 1.94, 5.01, 'z', 12)
  for (let i = 0; i < 4; i++) p.cyl(black, 0, 0.11, -17.35 - i * 1.04, 2.01, 0.34, 'z', 12)
  p.box(black, 0, -3.03, -10.26, 4.11, 2.86, 6.19, 0.32)
  p.box(rubber, 0, -2.58, -10.21, 4.22, 1.45, 5.39, 0.26)
  p.cyl(black, 0, -3.09, -14.24, 1.32, 2.1)
  p.cyl(grey, 0, -3.09, -14.92, 1.45, 0.51)
  p.build(group)
  const slide = new Part(mats.metal)
  slide.box(steel, 0, 0.11, -3.96, 4.12, 3.59, 21.22, 0.53)
  slide.box(ivory, 0, 0.02, -4.46, 4.23, 3.37, 18.99, 0.49)
  slide.box(rubber, 0, 1.52, -3.86, 3.65, 0.83, 19.65, 0.26)
  slide.box(black, 0, 1.88, -13.91, 0.73, 0.76, 0.96, 0.16)
  slide.box(red, 0, 2.02, -13.38, 0.34, 0.45, 0.16, 0.07)
  for (let i = 0; i < 6; i++) {
    slide.box(black, -2.13, 0, 4.29 - i * 0.71, 0.11, 2.5, 0.32, 0.045, -0.36)
    if (i < 4) slide.box(rubber, -2.13, 0, -12.6 + i * 0.88, 0.11, 2.13, 0.42, 0.045, -0.36)
  }
  slide.box(black, 0, 1.88, -4, 2.95, 0.22, 4.99, 0.1)
  slide.box(red, 0, 1.99, -4, 2.51, 0.11, 0.36, 0.04)
  const mesh = slide.build(group)
  stencil(mesh, 'P15', -2.13, 0.15, -5.72, 5.03)
  return mesh
}
