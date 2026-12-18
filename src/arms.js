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
