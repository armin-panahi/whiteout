import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export function canvas(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  return c
}

export function texture(source) {
  const t = new T.CanvasTexture(source)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}

// Batch the architectural trim and lamps by material. Keep moving shutters,
// projection surfaces and other independent props out of these batches.
export function cinemaKit(scene, shine, grain) {
  const solids = [],
    lamps = [],
    halos = []
  function add(shape, x, y, z, paint, lit) {
    const g = shape.index ? shape.toNonIndexed() : shape
    g.translate(x, y, z)
    const { position, normal, uv } = g.attributes
    const colors = new Float32Array(position.count * 3)
    const tint = new T.Color(paint)
    for (let i = 0; i < position.count; i++) {
      tint.toArray(colors, 3 * i)
      const vertical = Math.abs(normal.getY(i)) < 0.7
      uv.setXY(
        i,
        (Math.abs(normal.getX(i)) > 0.7 ? position.getZ(i) : position.getX(i)) / 3.2,
        (vertical ? position.getY(i) : position.getZ(i)) / 3.2
      )
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    ;(lit ? lamps : solids).push(g)
  }
  function box(x, y, z, w, h, d, color, lit = false, yaw = 0, roll = 0) {
    add(new T.BoxGeometry(w, h, d).rotateZ(roll).rotateY(yaw), x, y, z, color, lit)
  }
  function rod(x, y, z, u, v, w, r, color, lit = false) {
    const axis = new T.Vector3(u - x, v - y, w - z)
    const g = new T.CylinderGeometry(r, r, axis.length(), 10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()))
    add(g, (x + u) / 2, (y + v) / 2, (z + w) / 2, color, lit)
  }
  function image(x, y, z, w, h, source, yaw = 0) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: texture(source) }))
    m.position.set(x, y, z)
    m.rotation.y = yaw
    scene.add(m)
    return m
  }
  function sign(x, y, z, w, h, text, ink, bg, yaw = 0) {
    const art = canvas(512, Math.max(64, Math.round((512 * h) / w)), (c, width, height) => {
      c.fillStyle = bg
      c.fillRect(0, 0, width, height)
      c.font = '900 ' + height * 0.77 + 'px Impact, Arial, sans-serif'
      c.fillStyle = ink
      c.shadowColor = ink
      c.shadowBlur = 6
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, width / 2, height * 0.54, width * 0.91)
    })
    return image(x, y, z, w, h, art, yaw)
  }
  function glow(x, y, z, w, h, color, opacity = 0.5) {
    const g = new T.PlaneGeometry(w, h).translate(x, y, z)
    const data = new Float32Array(12)
    const tint = new T.Color(color).multiplyScalar(opacity)
    for (let i = 0; i < 4; i++) tint.toArray(data, i * 3)
    g.setAttribute('color', new T.BufferAttribute(data, 3))
    halos.push(g)
  }
  function finish() {
    const structure = new T.Mesh(
      mergeGeometries(solids),
      new T.MeshPhongMaterial({
        map: grain,
        vertexColors: true,
        specular: 0x393039,
        shininess: 25,
      })
    )
    structure.receiveShadow = true
    const bulbs = new T.Mesh(mergeGeometries(lamps), new T.MeshBasicMaterial({ vertexColors: true }))
    const haze = new T.Mesh(
      mergeGeometries(halos),
      new T.MeshBasicMaterial({
        vertexColors: true,
        map: shine,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      })
    )
    scene.add(structure, bulbs, haze)
    solids.length = lamps.length = halos.length = 0
    return bulbs
  }
  return { scene, box, rod, glow, image, sign, finish }
}
