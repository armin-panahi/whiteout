import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { createForgePreviews } from './cache-model.js'

const { PI, sin, cos } = Math
const iron = 0x1b202a,
  nickel = 0x9598a5,
  ruby = 0x92223f,
  black = 0x080b12
const neon = 0xff335d,
  warm = 0xffe6ab

// One atlas for both marquees and the stamped badges on all four sides.
function enamel() {
  const atlas = document.createElement('canvas')
  atlas.width = 1024
  atlas.height = 512
  const c = atlas.getContext('2d')
  const enamel = c.createLinearGradient(0, 0, 0, 256)
  enamel.addColorStop(0, '#46162b')
  enamel.addColorStop(0.46, '#200f21')
  enamel.addColorStop(1, '#080d18')
  c.fillStyle = enamel
  c.fillRect(0, 0, 1024, 512)
  c.shadowColor = '#ff1246'
  c.shadowBlur = 23
  c.lineWidth = 8
  c.strokeStyle = '#ff5079'
  c.beginPath()
  c.roundRect(13, 13, 998, 230, 38)
  c.stroke()
  c.textAlign = 'center'
  c.fillStyle = '#fff2cb'
  c.font = 'bold 184px Impact, Arial, sans-serif'
  c.save()
  c.transform(1, 0, -0.15, 1, 19, 0)
  c.fillText('VOLT FORGE', 512, 199, 925)
  c.restore()
  c.translate(128, 384)
  c.beginPath()
  c.arc(0, 0, 110, 0, PI * 2)
  c.stroke()
  c.beginPath()
  c.moveTo(-7, -84)
  for (const [x, y] of [
    [54, -84],
    [9, -14],
    [60, -14],
    [-40, 89],
    [-10, 17],
    [-58, 17],
  ])
    c.lineTo(x, y)
  c.closePath()
  c.fill()
  const map = new T.CanvasTexture(atlas)
  map.anisotropy = 4
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function createForge(scene, x, z, shine) {
  const root = new T.Group()
  root.position.set(x, 0, z)
  scene.add(root)

  // Static geometry is split by finish, not by part or side.
  const chassis = [],
    lamps = [],
    labels = []
  function mount(shape, paint, x, y, z, lit = false) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const tint = new T.Color(paint)
    const a = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < a.length; i += 3) tint.toArray(a, i)
    g.setAttribute('color', new T.BufferAttribute(a, 3))
    const batch = lit ? lamps : chassis
    batch.push(g.translate(x, y, z))
  }
  function block(color, x, y, z, w, h, d, bevel = 0) {
    const g = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d)
    mount(g, color, x, y, z, color === neon || color === warm)
  }
  function cylinder(color, x, y, z, r, h, horizontal = false) {
    const g = new T.CylinderGeometry(r, r, h, 16)
    mount(horizontal ? g.rotateZ(PI / 2) : g, color, x, y, z, color === neon || color === warm)
  }
  function sign(x, y, z, angle, width, title = false) {
    const g = new T.PlaneGeometry(width, title ? width / 4 : width)
    const uv = g.attributes.uv
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) * (title ? 1 : 0.25), (uv.getY(i) + Number(title)) * 0.5)
    labels.push(g.rotateY(angle).translate(x, y, z))
  }
  block(black, 0, 0.095, 0, 1.98, 0.19, 1.34, 0.043)
  block(nickel, 0, 0.196, 0, 1.92, 0.056, 1.29)
  block(iron, 0, 0.55, 0, 1.85, 0.69, 1.17, 0.073)
  block(ruby, 0, 0.86, 0, 1.94, 0.18, 1.3, 0.045)
  block(black, 0, 0.961, 0, 1.76, 0.068, 1.22)
  block(iron, 0, 1.74, 0, 1.72, 0.21, 1.2, 0.056)
  block(ruby, 0, 2.02, 0, 1.64, 0.47, 1.12, 0.074)
  block(iron, 0, 2.26, 0, 1.34, 0.13, 0.93, 0.045)
  block(nickel, 0, 2.338, 0, 0.97, 0.049, 0.75)
  block(iron, 0, 2.384, 0, 0.85, 0.116, 0.71, 0.04)
  // The center plate keeps the weapon legible from either side in daylight.
  block(black, 0, 1.348, 0, 1.39, 0.58, 0.04)
  for (let i = -7; i <= 7; i++) {
    block(iron, i * 0.086, 1.35, 0, 0.056, 0.51, 0.057)
    block(ruby, i * 0.086, 1.56, 0, 0.033, 0.018, 0.062)
  }
  // Feed rollers occupy the bottom of the two-sided induction chamber.
  for (let i = -3; i <= 3; i++) {
    cylinder(nickel, 0, 1, i * 0.173, 0.077, 1.46, true)
    for (let j = -2; j <= 2; j++) cylinder(iron, j * 0.246, 1, i * 0.173, 0.08, 0.071, true)
  }
  for (const s of [-1, 1]) {
    const facing = s > 0 ? 0 : PI
    block(black, 0, 2.02, s * 0.565, 1.62, 0.461, 0.108, 0.039)
    sign(0, 2.02, s * 0.622, facing, 1.54, true)
    block(neon, 0, 1.665, s * 0.584, 1.43, 0.032, 0.043)
    block(warm, 0, 1.629, s * 0.434, 1.24, 0.028, 0.057)
    block(neon, 0, 2.38, s * 0.357, 0.65, 0.024, 0.02)
    block(black, 0, 0.865, s * 0.65, 1.42, 0.112, 0.024)
    for (let i = -9; i <= 9; i++) block(ruby, i * 0.07, 0.865, s * 0.664, 0.053, 0.054, 0.008)
    block(black, 0, 0.491, s * 0.59, 0.5, 0.515, 0.096, 0.04)
    sign(0, 0.491, s * 0.64, facing, 0.449)
    // Twin exposed capacitor columns. Bright ceramic separators alternate
    // with dark rings so the silhouette stays legible against snow or rain.
    const cx = s * 0.836
    block(iron, s * 0.711, 1.322, 0, 0.09, 0.713, 1.175)
    block(neon, s * 0.659, 1.322, 0, 0.016, 0.562, 0.921)
    for (let j = 0; j < 7; j++) block(iron, s * 0.651, 1.101 + j * 0.078, 0, 0.014, 0.052, 0.934)
    cylinder(black, cx, 1.613, 0, 0.123, 1.351)
    cylinder(neon, cx, 1.645, 0, 0.136, 1.204)
    for (let i = 0; i < 8; i++) cylinder(iron, cx, 1.061 + 0.164 * i, 0, 0.164, 0.089)
    cylinder(nickel, cx, 2.259, 0, 0.14, 0.078)
    cylinder(warm, cx, 2.321, 0, 0.091, 0.069)
    cylinder(iron, cx, 2.39, 0, 0.113, 0.075)
    block(black, s * 0.931, 0.51, 0, 0.04, 0.495, 0.514)
    sign(s * 0.953, 0.51, 0, (s * PI) / 2, 0.434)
    for (const end of [-1, 1]) {
      block(iron, cx, 1.327, end * 0.5, 0.214, 0.775, 0.245, 0.035)
      block(neon, cx, 1.335, end * 0.624, 0.079, 0.504, 0.022)
      block(warm, cx, 1.335, end * 0.639, 0.029, 0.442, 0.012)
      block(nickel, cx, 0.483, end * 0.568, 0.085, 0.553, 0.092)
      for (let j = 0; j < 5; j++) {
        block(black, s * 0.517, 0.337 + j * 0.081, end * 0.592, 0.388, 0.057, 0.041)
        block(nickel, s * 0.517, 0.358 + j * 0.081, end * 0.62, 0.352, 0.016, 0.019)
      }
    }
  }
  const frame = new T.Mesh(
    mergeGeometries(chassis),
    new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 46,
      specular: 0x715761,
    })
  )
  frame.castShadow = frame.receiveShadow = true
  const light = new T.Mesh(mergeGeometries(lamps), new T.MeshBasicMaterial({ vertexColors: true }))
  const signs = new T.Mesh(mergeGeometries(labels), new T.MeshBasicMaterial({ map: enamel() }))
  root.add(frame, light, signs)

  // Bake the glow planes into a single additive pass, without a shadow light.
  const halos = []
  for (const side of [-1, 1]) {
    const halo = (x, y, z, w, h) =>
      halos.push(new T.PlaneGeometry(w, h).rotateY(side < 0 ? PI : 0).translate(x, y, z * side))
    for (const cx of [-0.836, 0.836]) halo(cx, 1.335, 0.67, 0.65, 1.6)
    halo(0, 1.635, 0.633, 2.6, 0.69)
    halo(0, 2.02, 0.635, 3.4, 1.45)
  }
  const glow = new T.MeshBasicMaterial({
    color: neon,
    map: shine,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  root.add(new T.Mesh(mergeGeometries(halos), glow))

  const meter = new T.Mesh(new T.BoxGeometry(1.32, 0.055, 1.347), new T.MeshBasicMaterial({ color: warm }))
  const tray = new T.Group()
  const previews = createForgePreviews(tray)
  root.add(tray)
  const rail = new T.Group()
  const copper = new T.MeshBasicMaterial({ color: neon })
  const ring = new T.Mesh(new T.TorusGeometry(0.244, 0.014, 8, 40), copper)
  ring.rotation.y = PI / 2
  ring.scale.x = 2.19
  const gap = new T.Mesh(
    new T.BoxGeometry(0.022, 0.364, 0.91),
    new T.MeshBasicMaterial({
      color: neon,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity: 0.48,
    })
  )
  rail.position.y = 1.359
  rail.add(ring, gap)
  // Use a single dynamic line batch. Both discharge filaments meet the moving
  // scan head and fade out as soon as the weapon leaves the chamber.
  const wire = new T.BufferGeometry()
  const path = new T.BufferAttribute(new Float32Array(4 * 12 * 6), 3).setUsage(T.DynamicDrawUsage)
  wire.setAttribute('position', path)
  wire.boundingSphere = new T.Sphere(new T.Vector3(0, 1.35, 0), 1)
  const arcs = new T.LineSegments(wire, new T.LineBasicMaterial({ color: 0xffefd6 }))
  root.add(rail, meter, arcs)
  let time = 0,
    selected
  function update(dt, progress, player, weaponId) {
    time += dt
    const active = progress >= 0
    const near = Math.hypot(player.x - x, player.z - z) < 2.35
    glow.opacity = active ? 0.69 + 0.14 * sin(time * 18) : 0.25 + 0.05 * sin(time * 4)
    light.material.color.setScalar(
      active ? 1.7 + 0.45 * sin(time * 24) : 0.9 + 0.16 * sin(time * 4) + Number(near) * 0.24
    )
    rail.visible = arcs.visible = meter.visible = tray.visible = active
    if (!active) return
    const weapon = previews.get(weaponId)
    if (weapon !== selected) {
      if (selected) selected.visible = false
      selected = weapon
      if (selected) selected.visible = true
    }
    // Feed from the player's side, lift while the coils scan, then return.
    const feed = T.MathUtils.smoothstep(Math.min(progress, 1 - progress), 0, 0.19)
    tray.position.set(0, 1.329 + feed * 0.035, (player.z >= z ? 1 : -1) * (0.55 - feed * 0.33))
    meter.scale.x = Math.max(0.001, progress)
    meter.position.set(0.66 * (progress - 1), 0.865, 0)
    const scan = -0.6 * cos(progress * PI * 5)
    rail.position.x = scan
    let index = 0
    for (const side of [-1, 1])
      for (const face of [-1, 1]) {
        let previous = 0
        for (let i = 0; i < 12; i++) {
          const next = i === 11 ? 0 : 0.115 * sin(Math.floor(time * 32) + i * 7.1 + face * side)
          const start = side * 0.66
          const step = (scan - start) / 12
          path.setXYZ(index++, start + step * i, 1.35 + previous, face * 0.435)
          path.setXYZ(index++, start + step * (i + 1), 1.35 + next, face * 0.435)
          previous = next
        }
      }
    path.needsUpdate = true
  }
  update(0, -1, root.position)
  return { id: 'forge', x, z, color: '#ff5478', update }
}
