import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvas, texture } from './cinema-kit.js'
import { fixtures, generator, portals, reels, trapLive } from './cinema-run.js'

const { PI, sin } = Math
const brass = 0xc98d49,
  steel = 0xa39b91,
  black = 0x121323,
  iron = 0x313543,
  ivory = 0xffe6aa

// Keep all cabinet lettering on one sheet. Both sides of a machine use
// the same illuminated enamel with the lettering facing the player.
function enamel(scene) {
  const faces = []
  const sheet = canvas(1536, 432, (c, w, h) => {
    c.fillStyle = '#171326'
    c.fillRect(0, 0, w, h)
    fixtures.forEach(({ color, label, x, z, id }, i) => {
      const col = i % 3,
        row = Math.floor(i / 3)
      c.save()
      c.translate(col * 512, row * 144)
      c.strokeStyle = c.fillStyle = color
      c.lineWidth = 4
      c.strokeRect(10, 10, 492, 124)
      c.font = 'bold 88px Arial, sans-serif'
      c.textAlign = 'center'
      c.fillText(label, 250, 105, 350)
      for (let j = -1; j <= 1; j++) {
        const n = 39 - Math.abs(j) * 13
        c.fillRect(22, 68 + j * 14, n, 5)
        c.fillRect(490 - n, 68 + j * 14, n, 5)
      }
      c.restore()
      for (const side of [-1, 1]) {
        const plane = new T.PlaneGeometry(1.05, 0.297)
        const uv = plane.attributes.uv
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (col + uv.getX(k)) / 3, (2 - row + uv.getY(k)) / 3)
        faces.push(
          plane.rotateY(side < 0 ? PI : 0).translate(x, id === 'trap' ? 0.99 : 1.59, z + side * 0.492)
        )
      }
    })
  })
  scene.add(new T.Mesh(mergeGeometries(faces), new T.MeshBasicMaterial({ map: texture(sheet) })))
}

function cabinets({ scene, box, rod, glow }) {
  enamel(scene)
  for (const { id, x, z, color } of fixtures) {
    const mains = id === 'generator',
      trap = id === 'trap'
    const height = trap ? 1.24 : 1.85
    const lacquer = new T.Color(color).multiplyScalar(0.25)
    box(x, height / 2, z, 1.25, height - 0.04, 0.8, lacquer)
    box(x, 0.09, z, 1.4, 0.18, 1, black)
    box(x, 0.18, z, 1.39, 0.035, 0.98, brass)
    box(x, height - 0.085, z, 1.36, 0.08, 0.98, brass)
    box(x, height - 0.03, z, 1.15, 0.06, 0.87, iron)
    glow(x, height - 0.26, z + 0.51, 2.6, 1.3, color, 0.36)
    for (const s of [-1, 1]) {
      const panel = z + s * 0.421
      box(x, height - 0.26, panel, 1.18, 0.38, 0.134, black)
      box(x, height / 2 - 0.11, panel, 1.09, height - 0.7, 0.075, black)
      box(x + s * 0.623, height / 2, z, 0.107, height - 0.18, 0.93, iron)
      for (const d of [-1, 1]) {
        const y = height / 2
        box(x + s * 0.656, y, z + d * 0.31, 0.07, height - 0.31, 0.065, color, true)
        box(x + d * 0.597, y, panel, 0.052, height - 0.22, 0.122, brass)
        for (let j = 0; j < 4; j++)
          box(x + d * 0.564, 0.38 + j * 0.18, z + s * 0.468, 0.036, 0.106, 0.036, color, true)
      }
      for (let j = 0; j < 5; j++) box(x, 0.284 + j * 0.041, z + s * 0.476, 0.95, 0.014, 0.025, steel)
      const front = z + s * 0.466
      if (mains || trap) {
        const y = trap ? 0.634 : 1.002
        for (const d of [-1, 1]) {
          for (let j = 0; j < 5; j++) {
            const dx = x + d * (0.32 + j * 0.04)
            box(dx, y, front, 0.022, trap ? 0.21 : 0.47, 0.03, j % 2 ? color : brass, j % 2 === 1)
          }
          box(x + d * 0.15, y, front, 0.048, trap ? 0.23 : 0.57, 0.03, brass)
        }
        if (trap) box(x, y, front, 0.111, 0.171, 0.051, color, true, 0, -0.5)
        else {
          box(x, 0.565, front, 0.84, 0.121, 0.026, color, true)
          for (let j = -4; j <= 4; j++)
            box(x + 0.086 * j, 0.565, z + s * 0.486, 0.049, 0.123, 0.015, black, false, 0, -0.42)
        }
      } else if (id === 'rifle' || id === 'shotgun') {
        // A chalk outline over a recessed rack, complete with stock and grip.
        const rail = (dx, y, w, h, angle = 0) =>
          box(x + dx * s, y, front, w, h, 0.03, color, true, 0, angle * s)
        rail(-0.39, 0.964, 0.21, 0.122, 0.17)
        rail(-0.1, 1, 0.42, 0.134)
        rail(0.269, 1.032, 0.46, 0.046)
        rail(-0.191, 0.857, 0.073, 0.193, -0.29)
        if (id === 'rifle') {
          rail(0.045, 0.86, 0.11, 0.217, 0.22)
          rail(-0.059, 1.122, 0.19, 0.078)
        } else rail(0.244, 0.966, 0.256, 0.068)
      } else if (id === 'ammo') {
        for (let i = -2; i <= 2; i++) {
          const dx = x + i * 0.163
          box(dx, 0.91, front, 0.108, 0.355, 0.032, color, true)
          box(dx, 1.131, front, 0.078, 0.082, 0.032, ivory, true, 0, PI / 4)
        }
      } else {
        // Glass pressure vials behind two horizontal guards.
        for (let i = -1; i <= 1; i++) {
          const dx = x + i * 0.29
          box(dx, 0.914, front, 0.16, 0.416, 0.042, color, true)
          box(dx, 1.178, front, 0.075, 0.131, 0.042, color, true)
          box(dx, 1.259, front, 0.11, 0.042, 0.044, brass)
          box(dx, 0.93, z + s * 0.49, 0.124, 0.139, 0.01, black)
          box(dx, 0.93, z + s * 0.497, 0.086, 0.026, 0.005, color, true)
          if (id === 'health' || id === 'revive')
            box(dx, 0.93, z + s * 0.497, 0.026, 0.086, 0.005, color, true)
        }
        for (const y of [0.666, 1.323]) rod(x - 0.48, y, front, x + 0.48, y, front, 0.024, steel)
      }
    }
  }
  // Both ends of the same crank protrude through the slots on the two faces.
  const handle = new T.Mesh(
    new T.BoxGeometry(0.37, 0.105, 1.014),
    new T.MeshBasicMaterial({ color: 0xff6939 })
  )
  handle.position.set(generator[0], 0.79, generator[1])
  scene.add(handle)
  return handle
}

function collectibles({ scene, box }) {
  const art = canvas(256, 256, c => {
    c.translate(128, 128)
    const rim = c.createLinearGradient(-90, -120, 90, 120)
    for (const [p, color] of [
      [0, '#ffb742'],
      [0.46, '#fff6b8'],
      [0.61, '#bf7231'],
      [1, '#ffdb7c'],
    ])
      rim.addColorStop(p, color)
    const disk = (x, y, r, color) => {
      c.beginPath()
      c.arc(x, y, r, 0, 2 * PI)
      c.fillStyle = color
      c.fill()
    }
    disk(0, 0, 128, rim)
    disk(0, 0, 119, '#552416')
    disk(0, 0, 114, rim)
    disk(0, 0, 33, '#71391b')
    disk(0, 0, 29, rim)
    disk(0, 0, 13, '#160d16')
    for (let i = 0; i < 6; i++) {
      c.rotate(PI / 3)
      disk(0, 74, 30, '#7f421e')
      disk(0, 75, 26, '#160d16')
    }
  })
  const foil = new T.MeshBasicMaterial({ map: texture(art) })
  const edge = new T.MeshBasicMaterial({ color: 0xc5793d })
  const geometry = new T.CylinderGeometry(0.276, 0.276, 0.098, 32).rotateX(PI / 2)
  return reels.map(([x, z]) => {
    box(x, 0.5, z, 0.55, 0.95, 0.55, iron)
    for (const y of [0.09, 0.9]) {
      box(x, y, z, 0.76, 0.14, 0.76, black)
      box(x, y + 0.075, z, 0.711, 0.024, 0.711, brass)
    }
    for (const side of [-1, 1]) box(x, 0.53, z + side * 0.276, 0.077, 0.54, 0.017, ivory, true)
    const mesh = new T.Mesh(geometry, [edge, foil, foil])
    mesh.position.set(x, 1.41, z)
    mesh.rotation.order = 'YXZ'
    scene.add(mesh)
    return mesh
  })
}

// A rotating aperture cut into the floor. All the movement is UV-based,
// so the metal bands stay fixed as the inner markings spin up.
function warpPads(scene) {
  const material = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, charge: { value: 0 } },
    vertexShader: `
      varying vec2 p;
      void main(){
        p = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      uniform float clock, charge;
      void main(){
        float r=length(p);
        float a=atan(p.y,p.x);
        float turn=a+clock*charge;
        float spiral=pow(.5+.5*cos(turn*5.+10.*r),8.);
        float ticks=step(.24,cos(a*48.));
        float bars=step(-.5,cos(6.*turn));
        float band=step(.87,r)*step(r,.93)*ticks + step(.66,r)*step(r,.73)*bars;
        float rings=step(.976,r)+step(.837,r)*step(r,.85);
        vec3 base=vec3(.012,.018,.035)+vec3(.33,.22,.11)*rings;
        vec3 tint=vec3(.025,.68,1.);
        gl_FragColor=vec4(base+tint*(band*(.135+charge)+charge*(1.-r)*(.14+spiral)),1.);
        #include <colorspace_fragment>
      }`,
  })
  scene.add(
    new T.Mesh(
      mergeGeometries(
        portals.map(([x, z]) => new T.CircleGeometry(1.52, 64).rotateX(-PI / 2).translate(x, 0.032, z))
      ),
      material
    )
  )
  return material.uniforms
}

function barrier({ scene, box }) {
  for (const s of [-1, 1]) box(0, 0.012, 3 + s * 0.84, 6, 0.02, 0.034, 0xff5444, true)
  const geometry = new T.BufferGeometry()
  const pos = new T.BufferAttribute(new Float32Array(4 * 28 * 6), 3).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('position', pos)
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, 3), 3.7)
  const bolts = new T.LineSegments(geometry, new T.LineBasicMaterial({ color: 0x9feaff }))
  scene.add(bolts)
  return (time, active) => {
    bolts.visible = active
    if (!active) return
    let k = 0
    for (let i = 0; i < 4; i++) {
      const y = 0.32 + i * 0.59,
        z = 3 + (i % 2 ? 0.46 : -0.46)
      let previous = 0
      for (let j = 0; j < 28; j++) {
        const shift = j === 27 ? 0 : 0.19 * sin(i * 18 + Math.floor(time * 23) * 17 + j * j * 2.7)
        pos.setXYZ(k++, -3 + (j * 6) / 28, y + previous, z)
        pos.setXYZ(k++, -3 + ((j + 1) * 6) / 28, y + shift, z)
        previous = shift
      }
    }
    pos.needsUpdate = true
  }
}

export function props(kit) {
  const handle = cabinets(kit)
  const film = collectibles(kit)
  const pads = warpPads(kit.scene)
  const zap = barrier(kit)
  return (time, s, camera) => {
    handle.position.y = s.powered ? 1.21 : 0.79
    handle.material.color.setHex(s.powered ? 0x72ffbc : 0xff6939)
    for (const [i, reel] of film.entries()) {
      reel.visible = !(s.films & (1 << i))
      reel.position.y = 1.41 + 0.051 * sin(time * 2.5 + i)
      const yaw = camera
        ? Math.atan2(camera.position.x - reel.position.x, camera.position.z - reel.position.z)
        : 0
      reel.rotation.set(0, yaw + 0.38 * sin(time * 1.4 + i), time * 1.72)
    }
    pads.clock.value = time
    pads.charge.value = !s.powered ? 0 : s.warp ? 0.15 : 1
    zap(time, trapLive(s))
  }
}
