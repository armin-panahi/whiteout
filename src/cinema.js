import * as T from 'three'
import { Surfaces } from './surfaces.js'
import { haze } from './world.js'
import night from '../assets/harbor-sky.webp'
import { cinemaKit, canvas, texture } from './cinema-kit.js'
import { auditorium } from './auditorium.js'
import { foyer } from './foyer.js'
import { props } from './cinema-props.js'
import {
  cinemaWalls,
  windows,
  windowSills,
  doorCost,
  doors,
  fixtures,
  portals,
  reels,
  allGates,
  lobbyGates,
} from './cinema-run.js'

const { PI, sin, cos } = Math
const brass = 0xba8047,
  steel = 0x292635,
  crimson = 0x711c31,
  lamp = 0xffc882

// Generate the weathering once per scene, in the same places on every visit.
function grainMap(random) {
  const map = texture(
    canvas(512, 512, c => {
      c.fillStyle = '#eeeae5'
      c.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 32000; i++) {
        c.fillStyle = i % 3 ? '#1a132227' : '#ffffff81'
        c.fillRect(random() * 512, random() * 512, 1 + random() * 1.7, i < 260 ? random() * 110 : 2)
      }
    })
  )
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

function floor(scene, random, grain) {
  const art = canvas(2048, 2048, c => {
    c.scale(2048 / 38, 2048 / 38)
    c.translate(19, 19)
    c.fillStyle = '#191821'
    c.fillRect(-19, -19, 38, 38)
    for (let x = -19; x < 19; x++)
      for (let z = -19; z < 19; z++) {
        c.fillStyle = (x + z) % 2 ? '#41404a' : '#32323c'
        c.fillRect(x + 0.01, z + 0.01, 0.98, 0.98)
        c.fillStyle = 'rgba(12,9,16,' + random() * 0.32 + ')'
        c.fillRect(x, z, 1, 1)
      }
    // Three worn carpet runners align with the three entryways.
    for (const { x } of doors) {
      c.fillStyle = '#732037'
      c.fillRect(x - 1.72, -8.7, 3.44, 28)
      for (const side of [-1, 1]) {
        c.fillStyle = '#331320'
        c.fillRect(x + side * 1.52 - 0.15, -8.7, 0.3, 28)
        c.fillStyle = '#cc985b'
        for (const t of [1.38, 1.66]) c.fillRect(x + side * t, -8.7, 0.036, 28)
      }
      for (let z = -8; z < 19; z += 0.84) {
        c.save()
        c.translate(x, z)
        c.rotate(PI / 4)
        c.lineWidth = 0.024
        c.strokeStyle = '#c37e565c'
        for (const a of [0.28, 0.34]) c.strokeRect(-a, -a, a * 2, a * 2)
        c.restore()
      }
    }
    for (let i = 0; i < 22000; i++) {
      const x = random() * 38 - 19,
        z = random() * 38 - 19
      c.fillStyle = i % 3 ? '#11091842' : '#faf2d321'
      c.fillRect(x, z, random() * 0.14, random() * 0.045)
    }
    // Pools of marquee light, scuff marks, and old admission stubs.
    for (const [x, z, r, color] of [
      [0, 4, 7, '#ff616157'],
      [-9, 4, 4, '#ffbd644a'],
      [9, 4, 4, '#ffbd644a'],
      [0, -15, 6, '#ff356c38'],
    ]) {
      const g = c.createRadialGradient(x, z, 0, x, z, r)
      g.addColorStop(0, color)
      g.addColorStop(1, '#ff7b3000')
      c.fillStyle = g
      c.fillRect(x - r, z - r, r * 2, r * 2)
    }
    for (let j = 0; j < 20; j++) {
      const x = random() * 36 - 18,
        z = random() * 36 - 18
      for (let i = 0; i < 35; i++) {
        c.fillStyle = '#1b080e88'
        c.beginPath()
        c.ellipse(
          x + (random() - 0.5) * 1.6,
          z + (random() - 0.5) * 2,
          0.02 + random() * 0.08,
          random() * 0.18,
          0.55,
          0,
          2 * PI
        )
        c.fill()
      }
    }
    for (let i = 0; i < 185; i++) {
      c.save()
      c.translate(random() * 38 - 19, random() * 38 - 19)
      c.rotate(random() * PI)
      c.fillStyle = i % 3 ? '#c5a27c' : '#d7c8ae'
      c.fillRect(0, 0, 0.16, 0.28)
      c.fillStyle = '#57232a'
      c.fillRect(0.01, 0.04, 0.14, 0.05)
      c.fillRect(0.01, 0.205, 0.14, 0.012)
      c.restore()
    }
  })
  const rough = grain.clone()
  rough.repeat.set(13, 13)
  rough.needsUpdate = true
  const plane = new T.Mesh(
    new T.PlaneGeometry(38, 38).rotateX(-PI / 2),
    new T.MeshPhongMaterial({
      map: texture(art),
      bumpMap: rough,
      bumpScale: 0.042,
      specular: 0x372435,
      shininess: 27,
    })
  )
  plane.receiveShadow = true
  scene.add(plane)
}

function shell({ box, rod, sign }) {
  // The roof is intact above the lobby. The roofless auditorium has open
  // airspace over the evacuation ring and a broken steel truss at its edge.
  box(0, 8.52, 11, 38, 0.24, 16, steel)
  box(0, 6, 3, 38, 4.8, 0.5, 0x36212b)
  for (const s of [-1, 1]) {
    box(15 * s, 1.8, 3, 8, 3.6, 0.5, steel)
    box(5 * s, 1.8, 3, 4, 3.6, 0.5, steel)
    box(19.2 * s, 5, 0, 0.4, 10, 38, 0x48212e)
    box(0, 5, 19.2 * s, 38, 10, 0.4, 0x38212b)
    for (const y of [0.2, 1.15, 3.5, 7.88, 8.18]) {
      box(18.94 * s, y, 0, 0.12, 0.095, 38, brass)
      box(0, y, 18.94 * s, 38, 0.095, 0.12, brass)
    }
    for (let i = -16; i <= 16; i += 4) {
      box(18.88 * s, 4, i, 0.2, 8, 0.35, steel)
      box(18.77 * s, 3.67, i, 0.04, 7.32, 0.06, brass)
      box(i, 4, 18.88 * s, 0.4, 8, 0.2, steel)
      box(i, 4, 18.76 * s, 0.08, 7.92, 0.045, brass)
      if (i > 2) {
        box(18.72 * s, 2.52, i, 0.14, 1.33, 0.15, lamp, true)
        box(18.7 * s, 2.52, i, 0.17, 0.13, 0.22, brass)
      }
    }
    for (const x of [3.1, 7, 11, 16]) {
      box(s * x, 8.22, 11, 0.25, 0.36, 16, 0x31252a)
      box(s * x, 8.03, 11, 0.1, 0.036, 16, brass)
      box(s * x, 1.8, 2.72, 0.1, 3.6, 0.075, brass)
    }
    for (const x of [5, 14]) {
      box(x * s, 2.1, 2.72, 2.8, 1.92, 0.055, crimson)
      sign(x * s, 2.1, 2.675, 2.56, 0.62, s < 0 ? '←  LOBBY' : 'LOBBY  →', '#ffdd96', '#201522', PI)
    }
    for (let j = 0; j < 4; j++) {
      const x = s * (16.9 - j * 3.1)
      rod(x - 1.58, 8, 1, x + 1.58, 8, 1, 0.115, steel)
      rod(x - 1.58, 9, 1, x + 1.58, 9, 1, 0.1, steel)
      rod(x - 1.58, 8, 1, x, 9, 1, 0.08, brass)
      rod(x, 9, 1, x + 1.58, 8, 1, 0.08, brass)
    }
    box(s * 4.8, 7.76, -0.8, 0.24, 0.21, 6, steel, false, 0, s * 0.14)
    for (const x of [3, 9]) box(x * s, 4.1, 2.65, 5, 0.06, 0.12, lamp, true)
  }
  sign(0, 4.8, 18.7, 6.6, 1.1, 'D U S K    /    35 MM', '#ffeabf', '#4e202e', PI)
  sign(0, 4.4, 2.61, 4.65, 0.68, 'MAIN HALL', '#f5e1b5', '#341520', PI)
  for (let i = 0; i < 5; i++) box(0, 8.19, 3.9 + i * 3.55, 38, 0.27, 0.15, steel)
}

function shutters({ scene, image }) {
  return doors.map(({ x, z, w, h, id }) => {
    const center = id === 'powered'
    const source = canvas(1024, 640, (c, W, H) => {
      for (let y = 0; y < H; y += 32) {
        const l = c.createLinearGradient(0, y, 0, y + 32)
        l.addColorStop(0, '#1c1c24')
        l.addColorStop(0.24, '#53414c')
        l.addColorStop(0.94, '#2b2833')
        l.addColorStop(1, '#131019')
        c.fillStyle = l
        c.fillRect(0, y, W, 32)
      }
      for (const x of [10, 95, 900, 985]) {
        c.fillStyle = '#171823'
        c.fillRect(x, 0, 28, H)
        c.fillStyle = '#a27348'
        c.fillRect(x + 6, 0, 5, H)
        for (let y = 15; y < H; y += 47) c.fillRect(x + 15, y, 6, 6)
      }
      for (let i = 0; i < 20; i++) {
        c.fillStyle = i % 2 ? '#171a20' : '#d99a51'
        c.fillRect(i * 52, 580, 52, 33)
      }
      c.fillStyle = '#100f18'
      c.fillRect(235, 202, 554, 227)
      c.strokeStyle = c.shadowColor = center ? '#ea573b' : '#ffd57b'
      c.lineWidth = 6
      c.shadowBlur = 15
      c.strokeRect(247, 214, 530, 201)
      c.fillStyle = '#ffe2ad'
      c.textAlign = 'center'
      c.font = 'bold 34px monospace'
      c.fillText(center ? 'M A I N S' : 'A D M I S S I O N', 512, 268)
      c.font = 'bold 96px Impact, Arial, sans-serif'
      c.fillText(center ? 'NO POWER' : String(doorCost), 512, 379, 460)
    })
    const front = image(x, 1.8, z + 0.254, w, h, source)
    const back = front.clone()
    back.rotation.y = PI
    back.position.z = z - 0.254
    scene.add(back)
    return (dt, state) => {
      const open = state[id]
      const lift = open && dt ? Math.min(h, front.position.y - 1.8 + dt * 5.2) : open ? h : 0
      front.visible = back.visible = lift < h
      front.position.y = back.position.y = 1.8 + lift
    }
  })
}

function barricades({ scene, box }, grain) {
  const geo = new T.BoxGeometry(2.6, 0.235, 0.093)
  const wood = new T.MeshPhongMaterial({ color: 0xb57345, map: grain })
  const planks = windowSills.map(({ x, z }) => {
    const side = z < 10
    const angle = side ? (-Math.sign(x) * PI) / 2 : PI
    const nx = sin(angle),
      nz = cos(angle)
    box(x - nx * 0.61, 1.47, z - nz * 0.61, 2.51, 2.95, 0.12, 0x08070b, false, angle)
    for (const d of [-1, 1])
      box(x + nz * d * 1.25, 1.47, z - nx * d * 1.25, 0.18, 2.97, 1.4, brass, false, angle)
    box(x, 2.99, z, 2.7, 0.14, 1.4, steel, false, angle)
    box(x + nx * 0.71, 2.99, z + nz * 0.71, 2.7, 0.095, 0.04, 0xff592a, true, angle)
    return [0, 1, 2].map(n => {
      const mesh = new T.Mesh(geo, wood)
      mesh.position.set(x + nx * 0.67, 0.74 + n * 0.53, z + nz * 0.67)
      mesh.rotation.set(0, angle, n === 1 ? -0.14 : 0.09, 'YXZ')
      scene.add(mesh)
      return mesh
    })
  })
  return s => planks.forEach((list, i) => list.forEach((m, j) => (m.visible = j < s.boards[i])))
}

function lightRig(scene, random) {
  const ambient = new T.HemisphereLight(0xffe6dc, 0x897492, 1.48)
  const sun = new T.DirectionalLight(0xa6c6ff, 1.54)
  sun.position.set(6, 15, -9)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 26, bottom: -26, near: 0.1, far: 60 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.normalBias = 0.035
  sun.shadow.bias = -0.0003
  const canopy = new T.PointLight(0xff6d3e, 42, 12, 1.65)
  canopy.position.set(0, 4.14, 6.12)
  const beam = new T.PointLight(0xffd98f, 62, 20, 1.6)
  beam.position.set(0, 5, -12)
  scene.add(ambient, sun, canopy, beam)
  const motes = new T.BufferGeometry()
  const positions = new Float32Array(1050 * 3)
  for (let i = 0; i < positions.length; i += 3) {
    positions[i] = (random() - 0.5) * 36
    positions[i + 1] = random() * 8
    positions[i + 2] = (random() - 0.5) * 36
  }
  motes.setAttribute('position', new T.BufferAttribute(positions, 3))
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffddaa,
      size: 0.027,
      opacity: 0.38,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    })
  )
  scene.add(dust)
  function light(time, powered) {
    dust.position.set(0.56 * sin(time * 0.45), 0.4 * cos(time * 0.28), 0.41 * sin(time * 0.38))
    canopy.intensity = (powered ? 74 : 49) + sin(time * 2.7) * 3
    beam.intensity = powered ? 137 + sin(time * 18) * 5 : 28
    ambient.intensity = powered ? 1.76 : 1.28
  }
  return { sun, light }
}

function collider({ x, z, w, h, d }) {
  return new T.BoxGeometry(w, h, d).translate(x, h / 2, z)
}

export async function buildCinema(scene) {
  let seed = 427
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const shine = haze(),
    shade = haze('#000000', true)
  const grain = grainMap(random)
  const sky = await new T.TextureLoader().loadAsync(night)
  sky.colorSpace = T.SRGBColorSpace
  scene.add(
    new T.Mesh(
      new T.SphereGeometry(102, 48, 32),
      new T.MeshBasicMaterial({ map: sky, side: T.BackSide, depthWrite: false, fog: false })
    )
  )
  scene.fog = new T.FogExp2(0x302336, 0.024)
  const { sun, light } = lightRig(scene, random)
  const kit = cinemaKit(scene, shine, grain)
  floor(scene, random, grain)
  shell(kit)
  const marquee = foyer(kit),
    projector = auditorium(kit)
  const roll = shutters(kit),
    boards = barricades(kit, grain)
  const machines = props(kit)
  const bulbs = kit.finish()
  const surfaces = new Surfaces('stone')
  const boxes = [...cinemaWalls]
  for (const b of boxes) surfaces.add(collider(b), 'stone')
  for (const s of [-1, 1]) {
    surfaces.add(collider({ x: 19.2 * s, z: 0, w: 0.4, h: 10, d: 38 }), 'stone')
    surfaces.add(collider({ x: 0, z: 19.2 * s, w: 38, h: 10, d: 0.4 }), 'stone')
  }
  for (const door of doors) surfaces.add(collider({ ...door, h: 4 }).translate(0, 3.6, 0), 'stone')
  const markers = (coords, id, color) => coords.map(([x, z], index) => ({ x, z, id, color, index }))
  const stations = [
    ...fixtures,
    ...doors.map(door => ({ ...door, color: '#ffcb70' })),
    ...markers(windows, 'window', '#c49069'),
    ...markers(portals, 'warp', '#60f3fd'),
    ...markers(reels, 'reel', '#ffbc53'),
  ]
  // Only shutters change collision. Keep all other panels, including the
  // weapon stations added by Game.selectArena after construction.
  let fixed
  function configure(state) {
    fixed ??= { boxes: boxes.length, panels: surfaces.panels.length }
    boxes.length = fixed.boxes
    surfaces.panels.length = fixed.panels
    for (const door of doors)
      if (!state[door.id]) {
        boxes.push(door)
        surfaces.add(collider(door), 'metal')
      }
    world.gates = state.west || state.east ? allGates : lobbyGates
    world.state = state
    sun.shadow.needsUpdate = true
  }
  function update(dt, time, camera) {
    const s = world.state
    light(time, s.powered)
    bulbs.material.color.setScalar(s.powered ? 1.25 : 0.72)
    marquee(time, s.powered)
    projector(time, s.powered, s.films === 7)
    roll.forEach(fn => fn(dt, s))
    boards(s)
    machines(time, s, camera)
  }
  const world = {
    sun,
    shine,
    shade,
    boxes,
    surfaces,
    stations,
    starts: [[-3.2, 5], [2.5, 4.6], windows[1], windows[2]],
    configure,
    update,
  }
  return world
}
