import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { PI, sin, cos, max, min, pow } = Math
const V = T.Vector3,
  UP = new V(0, 1, 0),
  TAU = 2 * PI
const saturate = x => max(0, min(1, x))
const smooth = x => saturate(x) ** 2 * (3 - 2 * saturate(x))
const glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }

// Keep separate batches only for moving parts and light-emitting surfaces.
function batch(parent, material) {
  const parts = []
  function add(shape, color) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.deleteAttribute('uv')
    const colors = new Float32Array(g.attributes.position.count * 3)
    const shade = new T.Color(color)
    for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
  }
  function box(x, y, z, w, h, d, color, angle = 0) {
    add(new T.BoxGeometry(w, h, d).rotateZ(angle).translate(x, y, z), color)
  }
  function rod(x, y, z, X, Y, Z, r, color, end = r, segments = 8) {
    const a = new V(x, y, z),
      axis = new V(X, Y, Z).sub(a)
    const g = new T.CylinderGeometry(end, r, axis.length(), segments)
    a.addScaledVector(axis, 0.5)
    add(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, axis.normalize())).translate(...a), color)
  }
  function quad(a, b, c, d, color) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3))
    g.computeVertexNormals()
    add(g, color)
  }
  function finish() {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    parent.add(mesh)
    parts.forEach(g => g.dispose())
    return mesh
  }
  return { add, box, rod, quad, finish }
}

function halo(parent, map, x, y, z, color, size) {
  const s = new T.Sprite(new T.SpriteMaterial({ ...glow, map, color }))
  s.position.set(x, y, z)
  s.scale.setScalar(size)
  parent.add(s)
  return s
}

// The airframe faces local +X. Cross sections give the nose, cabin and tail
// a continuous silhouette and provide shared edges for the cockpit glazing.
function helicopter(parent, shine) {
  const airframe = new T.Group()
  parent.add(airframe)
  const paint = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 27,
    specular: 0x434a54,
    side: T.DoubleSide,
  })
  const signal = new T.MeshBasicMaterial({ vertexColors: true })
  const hull = batch(airframe, paint),
    lamps = batch(airframe, signal)
  const { box, rod, quad } = hull
  const gray = 0x465661,
    charcoal = 0x233440,
    rubber = 0x101821,
    alloy = 0x82919a
  const ivory = 0xd4e1df,
    orange = 0xf54b20,
    glass = 0x18394a
  const frames = [
    // longitudinal position, center height, half-height, half-width
    [-8.05, 1.05, 0.14, 0.12],
    [-7.45, 0.99, 0.22, 0.21],
    [-6.85, 0.89, 0.24, 0.23],
    [-6.52, 0.83, 0.26, 0.24],
    [-6.22, 0.78, 0.28, 0.26],
    [-3.1, 0.42, 0.49, 0.48],
    [-2.46, 0.21, 0.76, 0.76],
    [-1.69, 0.06, 1.02, 1.07],
    [-1.12, 0, 1.11, 1.2],
    [1.32, 0, 1.11, 1.2],
    [2.25, 0, 1.08, 1.15],
    [3.29, -0.28, 0.65, 0.84],
    [3.73, -0.42, 0.39, 0.61],
    [3.95, -0.43, 0.17, 0.27],
    [4, -0.43, 0.07, 0.07],
  ]
  const profile = [
    [-0.65, 1],
    [0.65, 1],
    [0.94, 0.76],
    [1, 0.09],
    [0.96, -0.63],
    [0.68, -0.93],
    [0.4, -1],
    [-0.4, -1],
    [-0.68, -0.93],
    [-0.96, -0.63],
    [-1, 0.09],
    [-0.94, 0.76],
  ]
  const rings = frames.map(([x, y, h, w]) => profile.map(([z, v]) => [x, y + h * v, z * w]))
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < profile.length; j++) {
      const k = (j + 1) % profile.length
      let color = j >= 4 && j <= 8 ? charcoal : gray
      if (i === 1 || i === 3 || i === 7) color = orange
      if (i === 2 || i === 9) color = ivory
      if (i === 10 && (j <= 2 || j >= 10)) color = j === 0 ? 0x346177 : glass
      if (i === 9 && (j === 2 || j === 10)) color = glass
      quad(rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j], color)
    }
  }
  for (const i of [9, 10, 11]) {
    for (const j of [0, 1, 2, 10, 11]) rod(...rings[i][j], ...rings[i][(j + 1) % 12], 0.037, charcoal)
  }
  for (const j of [0, 1, 3, 10]) rod(...rings[10][j], ...rings[11][j], 0.036, charcoal)
  rod(2.24, 1.09, 0, 3.31, 0.375, 0, 0.041, charcoal)
  // Engine nacelles, exhausts, sliding doors and sprung main landing gear.
  for (const s of [-1, 1]) {
    const z = 0.66 * s
    rod(-1.75, 1.11, z, 1.29, 1.23, z, 0.41, gray, 0.38, 16)
    rod(1.3, 1.23, z, 1.44, 1.23, z, 0.38, alloy, 0.34, 16)
    rod(1.441, 1.23, z, 1.46, 1.23, z, 0.31, rubber, 0.31, 16)
    rod(1.46, 1.23, z, 1.52, 1.23, z, 0.096, charcoal, 0.036)
    rod(-1.57, 1.12, z, -2.27, 1.08, z * 1.16, 0.33, charcoal, 0.29, 14)
    rod(-2.27, 1.08, z * 1.16, -2.43, 1.07, z * 1.18, 0.3, alloy, 0.31, 14)
    rod(-2.43, 1.07, z * 1.18, -2.46, 1.07, z * 1.18, 0.26, rubber, 0.26, 14)
    for (let j = 0; j < 7; j++) box(-1.3 + j * 0.128, 1.15, 1.064 * s, 0.073, 0.28, 0.031, rubber, -0.12)
    box(0.08, -0.06, 1.174 * s, 2.38, 1.82, 0.108, charcoal)
    box(0.08, -0.06, 1.237 * s, 2.27, 1.71, 0.033, gray)
    box(0.08, 0.38, 1.258 * s, 2.09, 0.697, 0.023, rubber)
    for (const i of [-1, 1]) box(0.08 + i * 0.518, 0.38, 1.277 * s, 0.93, 0.58, 0.021, glass)
    box(0.08, -0.431, 1.258 * s, 0.72, 0.72, 0.025, orange)
    box(0.08, -0.431, 1.278 * s, 0.555, 0.178, 0.018, ivory)
    box(0.08, -0.431, 1.279 * s, 0.178, 0.555, 0.018, ivory)
    box(0.93, -0.175, 1.273 * s, 0.23, 0.05, 0.042, rubber)
    box(-0.5, 0.87, 1.174 * s, 3.23, 0.078, 0.073, charcoal)
    box(1.786, -0.555, 1.116 * s, 0.612, 0.194, 0.066, charcoal)
    lamps.box(1.786, -0.555, 1.159 * s, 0.49, 0.045, 0.02, 0xaeffed)
    rod(-1.79, -0.56, 0.84 * s, -1.23, -1.28, 1.52 * s, 0.084, alloy)
    rod(-1.23, -0.33, 1.11 * s, -1.23, -1.33, 1.52 * s, 0.128, charcoal)
    rod(-1.23, -1.34, 1.36 * s, -1.23, -1.34, 1.67 * s, 0.39, rubber, 0.39, 20)
    rod(-1.23, -1.34, 1.681 * s, -1.23, -1.34, 1.69 * s, 0.205, alloy, 0.205, 16)
    rod(-1.23, -1.34, 1.694 * s, -1.23, -1.34, 1.723 * s, 0.12, charcoal)
    // Horizontal stabilizer, antennae and wire cutters
    box(-6.73, 1.04, 0.98 * s, 0.82, 0.08, 1.87, gray, 0.08)
    box(-6.73, 1.04, 1.92 * s, 0.82, 0.085, 0.24, orange, 0.08)
    rod(1.94, 0.94, 0.76 * s, 2.52, 1.42, 0.83 * s, 0.035, charcoal)
    rod(3.41, -0.43, 0.65 * s, 4.42, -0.57, 0.82 * s, 0.026, rubber)
    const color = s === 1 ? 0x37ffaf : 0xff3120
    lamps.box(-6.74, 1.04, 2.06 * s, 0.18, 0.1, 0.11, color)
    halo(airframe, shine, -6.74, 1.04, 2.08 * s, color, 0.91)
  }
  rod(2.71, -0.86, 0, 2.85, -1.49, 0, 0.09, alloy)
  rod(2.85, -1.48, -0.17, 2.85, -1.48, 0.17, 0.26, rubber, 0.26, 16)
  rod(2.85, -1.48, -0.18, 2.85, -1.48, 0.18, 0.122, alloy)
  box(-7.71, 1.66, 0, 0.79, 2.81, 0.156, gray, 0.36)
  box(-8.09, 2.71, 0, 0.81, 0.56, 0.165, orange, 0.36)
  box(-7.92, 2.23, 0, 0.815, 0.18, 0.17, ivory, 0.36)
  rod(-7.99, 2.35, -0.18, -7.99, 2.35, 0.35, 0.15, rubber)
  lamps.box(-8.22, 3.039, 0, 0.16, 0.13, 0.14, 0xff3d24)
  const strobe = halo(airframe, shine, -8.22, 3.12, 0, 0xff2717, 2.12)
  rod(0, 1, 0, 0, 1.74, 0, 0.76, gray, 0.47, 12)
  rod(0, 1.74, 0, 0, 2.32, 0, 0.15, alloy)
  rod(0, 1.99, 0, 0, 2.11, 0, 0.48, charcoal)
  for (const s of [-1, 1]) {
    rod(s * 0.42, 1.33, 0.16, s * 0.24, 2.1, 0.19, 0.058, rubber)
    rod(s * 0.42, 1.33, -0.16, s * 0.24, 2.1, -0.19, 0.058, rubber)
  }
  // Nose-mounted rescue lamp and short winch housing.
  const lampOrigin = new V(2.08, -1.357, 0.575)
  box(2.08, -1.05, 0.575, 0.59, 0.22, 0.52, charcoal)
  rod(2.08, -1.1, 0.575, ...lampOrigin, 0.218, rubber, 0.23, 16)
  lamps.rod(...lampOrigin, 2.08, -1.389, 0.575, 0.196, 0xf2ffff, 0.196, 16)
  halo(airframe, shine, 2.08, -1.415, 0.575, 0xd7faff, 2.69)
  rod(1.16, 0.92, 1.08, 1.16, 0.92, 1.87, 0.119, charcoal)
  rod(0.87, 0.87, 1.81, 1.44, 0.87, 1.81, 0.188, orange)
  // The underside is the closest view from within the evacuation zone.
  // Reinforced cargo hatch, vents, down-facing camera and tie-down rails.
  box(-0.05, -1.082, 0, 2.18, 0.119, 1.42, rubber)
  box(-0.05, -1.145, 0, 2.04, 0.053, 1.31, gray)
  box(-0.084, -1.18, 0, 0.941, 0.026, 0.941, orange)
  box(-0.084, -1.199, 0, 0.756, 0.025, 0.248, ivory)
  box(-0.084, -1.201, 0, 0.248, 0.025, 0.756, ivory)
  box(0.84, -1.184, 0, 0.306, 0.093, 0.88, rubber)
  for (let i = 0; i < 8; i++) box(0.84, -1.237, 0.36 - i * 0.102, 0.295, 0.042, 0.041, gray)
  for (const s of [-1, 1]) {
    rod(-1.54, -1.093, 0.731 * s, 1.41, -1.093, 0.731 * s, 0.049, alloy)
    for (let i = 0; i < 5; i++) {
      box(-1.38 + i * 0.65, -1.046, 0.73 * s, 0.12, 0.195, 0.121, charcoal)
      box(-0.93 + i * 0.42, -1.184, 0.589 * s, 0.056, 0.031, 0.056, alloy)
    }
    box(-1.43, -0.97, 0.45 * s, 0.27, 0.12, 0.256, rubber, 0.23)
    lamps.box(-1.43, -1.033, 0.45 * s, 0.082, 0.053, 0.177, 0xbcfff6, 0.23)
    rod(-2.51, -0.47, 0.15 * s, -5.27, 0.286, 0.149 * s, 0.032, alloy)
  }
  hull.add(new T.SphereGeometry(0.198, 12, 8).translate(1.73, -1.113, -0.497), charcoal)
  rod(1.73, -1.277, -0.497, 1.73, -1.334, -0.497, 0.118, alloy)
  rod(1.73, -1.334, -0.497, 1.73, -1.349, -0.497, 0.089, glass)
  hull.finish()
  lamps.finish()
  const blades = batch(airframe, paint)
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2
    for (const [x, w, d, col] of [
      [0.45, 0.9, 0.13, alloy],
      [3.86, 6.14, 0.36, rubber],
      [6.67, 0.23, 0.37, 0xf6b02f],
    ]) {
      blades.add(new T.BoxGeometry(w, x > 6 ? 0.076 : 0.069, d).translate(x, 0, 0).rotateY(a), col)
    }
  }
  const rotor = blades.finish()
  rotor.position.y = 2.292
  const tailParts = batch(airframe, paint)
  for (let i = 0; i < 4; i++) {
    for (const [x, w, col] of [
      [0.602, 1.201, rubber],
      [1.192, 0.115, ivory],
    ]) {
      tailParts.add(new T.BoxGeometry(w, 0.145, 0.05).translate(x, 0, 0).rotateZ((i * PI) / 2), col)
    }
  }
  const tail = tailParts.finish()
  tail.position.set(-7.99, 2.35, 0.357)
  // Translucent trailing sectors make rotor speed legible at lower frame rates.
  const sectors = []
  for (let i = 0; i < 4; i++) {
    const g = new T.RingGeometry(0.9, 6.92, 16, 1, (i * PI) / 2 - 0.85, 0.85).rotateX(-PI / 2)
    const rgba = new Float32Array(g.attributes.position.count * 4).fill(1)
    for (let j = 0; j < g.attributes.position.count; j++) rgba[j * 4 + 3] = ((j % 17) / 16) ** 1.4
    g.setAttribute('color', new T.BufferAttribute(rgba, 4))
    sectors.push(g)
  }
  const blur = new T.Mesh(
    mergeGeometries(sectors),
    new T.MeshBasicMaterial({
      color: 0x152434,
      vertexColors: true,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      opacity: 0.37,
    })
  )
  rotor.add(blur)
  return { airframe, rotor, tail, strobe, lampOrigin }
}

// A soft falloff across the visible chord of the cone, and at its endpoints.
// No extra dynamic lights or shader variants on the arena's materials.
