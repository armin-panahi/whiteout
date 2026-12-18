import * as T from 'three'
import { Arms } from './arms.js'
import { buildWorld } from './world.js'
import { Navigation } from './nav.js'
import { prepareUndead, createUndead } from './undead.js'

const { sin, cos, hypot, min, max, random, abs, PI } = Math
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const clamp = (v, l = 0, h = 1) => max(l, min(h, v))
const mix = (from, to, speed, dt) => to + (from - to) * Math.exp(-speed * dt)
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
const $ = id => document.getElementById(id)
const set = (id, v) => {
  if ($(id).textContent !== String(v)) $(id).textContent = v
}
const guns = {
  rifle: {
    name: 'K-30',
    mag: 30,
    reserve: 150,
    dmg: 38,
    delay: 0.103,
    reload: 1.75,
    spread: 0.006,
    recoil: 0.012,
  },
  pistol: {
    name: 'P15',
    mag: 15,
    reserve: 90,
    dmg: 53,
    delay: 0.23,
    reload: 1.26,
    spread: 0.004,
    recoil: 0.021,
  },
  shotgun: {
    name: 'H-8',
    mag: 8,
    reserve: 48,
    dmg: 31,
    delay: 0.76,
    reload: 2.16,
    spread: 0.071,
    recoil: 0.047,
  },
}
const starts = [
  [0.08, 1.66],
  [-2.25, -1.7],
  [2.98, -3.3],
  [-1.3, -11],
  [4, 1.38],
]
const gates = [
  [0, -18],
  [5, -17],
  [-6, -17],
  [-18, -7],
  [-18, 9],
  [-14, 17],
  [-6, 18],
  [0, 18],
  [18, 4],
  [18, 12],
  [12, -17],
  [-12, -15],
]
const controls = ['rifle', 'pistol', 'shotgun']
const mark2 = n => String(n).padStart(2, '0')

export class Game {
  constructor(audio, opts, input, end) {
    this.audio = audio
    this.opts = opts
    this.input = input
    this.end = end
    this.maps = new Map()
    this.camera = new T.PerspectiveCamera(opts.angle, 1, 0.038, 135)
    this.camera.rotation.order = 'YXZ'
    this.renderer = new T.WebGLRenderer({
      canvas: $('view'),
      antialias: true,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.renderer.autoClear = false
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.burst = new T.PointLight(0xff9944, 0, 6)
    this.pool = []
    this.enemies = []
    this.drops = []
    this.effects = []
    this.radar = $('radar').getContext('2d')
    this.armed = false
  }
  async prepare() {
    await prepareUndead()
    this.arms = new Arms()
    this.particles = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 160)
    this.particles.frustumCulled = false
    this.particles.count = 0
    this.shadowGeo = new T.PlaneGeometry(1.7, 1.36).rotateX(-PI / 2)
    this.shadowMat = new T.MeshBasicMaterial({
      opacity: 0.76,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    })
    this.bonuses = new T.BoxGeometry(0.47, 0.35, 0.32)
    this.bonusMat = new T.MeshBasicMaterial({ color: 0x9fffe0 })
    this.armed = true
  }
  async selectArena(arena) {
    if (!this.maps.has(arena)) {
      const scene = new T.Scene()
      const world = await buildWorld(scene)
      const nav = new Navigation(world.boxes)
      const hulls = world.boxes.map(
        ({ x, z, w, d, h }) => new T.Box3(vec(x - w / 2, 0, z - d / 2), vec(x + w / 2, h, z + d / 2))
      )
      this.maps.set(arena, { arena, world, scene, nav, hulls })
    }
    this.clearActors()
    Object.assign(this, this.maps.get(arena))
    this.shadowMat.map = this.world.shade
    this.scene.add(this.burst, this.particles)
    this.resize()
  }
  resize() {
    const w = innerWidth,
      h = innerHeight,
      q = this.opts.quality
    const ratio = min(devicePixelRatio, [0.8, 1, 1.5][q], Math.sqrt([745000, 1800000, 3400000][q] / (w * h)))
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.shadowMap.enabled = q > 0
    if (this.world) {
      this.world.sun.shadow.needsUpdate = true
      this.world.sun.shadow.autoUpdate = q === 2
      for (const e of this.pool) e.root.traverse(m => (m.castShadow = q === 2))
    }
  }
  clearActors() {
    for (const e of this.enemies) this.retire(e)
    for (const d of this.drops) {
      this.scene.remove(d.mesh)
      d.mesh.children[0].material.dispose()
    }
    this.drops = []
    this.enemies = []
    this.effects = []
  }
  reset() {
    this.clearActors()
    this.healDelay = 0
    for (const obj of [...this.arms.shells, ...this.arms.hulls, ...this.arms.puffs])
      (obj.mesh || obj.puff).visible = false
    Object.assign(this, {
      p: vec(0, 0, 10.7),
      yaw: 0,
      pitch: -0.014,
      vy: 0,
      walk: 0,
      phase: 0,
      sprint: 0,
      step: 0,
      health: 100,
      maxHealth: 100,
      points: 0,
      kills: 0,
      heads: 0,
      power: 0,
      invincible: 0,
      damage: 0,
      time: 0,
      wave: 0,
      intermission: 0,
      spawnTimer: 0,
      shot: 0,
      kick: 0,
      ads: 0,
      gun: 'rifle',
      switchTo: null,
      reload: 0,
      swapping: 0,
      melee: 0,
      near: null,
      roundTimer: 0,
      tipTimer: 0,
      scoreTimer: 0,
      markerTimer: 0,
      serial: 0,
      instant: 0,
      ending: false,
      grounded: true,
      recoil: 0,
    })
    this.inventory = {}
    for (const id of ['rifle', 'pistol', 'shotgun']) this.equip(id)
    this.burst.intensity = 0
    this.arms.sinceShot = 10
    this.cameraUpdate(0)
  }
  equip(id) {
    this.inventory[id] = { rounds: guns[id].mag, stock: guns[id].reserve }
  }
  tip(text, t = 1.5) {
    set('action', text)
    this.tipTimer = t
  }
  action(key) {
    if (key === 'KeyR') this.load()
    if (key === 'Space' && this.grounded) {
      this.vy = 6.28
      this.grounded = false
    }
    if (key === 'KeyV' && !this.melee && !this.swapping) {
      this.melee = 0.001
      this.reload = 0
      this.audio.play('slash')
    }
    if (key === 'KeyQ') {
      const ids = Object.keys(this.inventory)
      this.change(ids[(ids.indexOf(this.gun) + 1) % ids.length])
    }
    if (key.startsWith('Digit')) this.change(controls[Number(key.slice(-1)) - 1])
  }
  load() {
    const inv = this.inventory[this.gun]
    if (this.swapping || this.reload || this.melee || inv.rounds === guns[this.gun].mag) return
    if (!inv.stock) {
      this.tip('مهمات نداری')
      return
    }
    this.reload = 0.001
    this.audio.play('reload')
  }
  change(id) {
    if (!id || this.gun === id || this.swapping || this.melee) return
    if (!this.inventory[id]) {
      this.tip('شاتگان را از صندوق بنفش بخر')
      return
    }
    this.reload = 0
    this.swapping = 0.001
    this.switchTo = id
  }
  move(dt) {
    const i = this.input,
      k = i.keys
    const speed = this.opts.sensitivity * 0.000022 * (1 - this.ads * 0.37)
    this.yaw -= speed * i.dx
    this.pitch = clamp(this.pitch - speed * i.dy, -1.43, 1.43)
    let side = +k.has('KeyD') - k.has('KeyA') + i.side,
      forward = +k.has('KeyW') - k.has('KeyS') + i.forward
    const len = hypot(side, forward),
      run =
        forward > 0.1 &&
        (k.has('ShiftLeft') || k.has('ShiftRight') || i.forward > 0.84) &&
        !(i.fire || i.aim || this.reload || this.melee)
    const aim = i.aim && !(this.reload || this.swapping || this.melee)
    this.ads = mix(this.ads, aim ? 1 : 0, 16, dt)
    this.sprint = mix(this.sprint, run ? 1 : 0, 10, dt)
    this.walk = mix(this.walk, min(1, len), 11, dt)
    const step = (dt * (run ? 6.55 : aim ? 2.31 : 4.15)) / max(1, len)
    this.nav.move(
      this.p,
      (side * cos(this.yaw) - forward * sin(this.yaw)) * step,
      (-forward * cos(this.yaw) - side * sin(this.yaw)) * step,
      0.34,
      this.p.y
    )
    this.vy -= 17.5 * dt
    this.p.y += this.vy * dt
    // The horde can pin the player. A sidestep or a gap still permits escape.
    for (const e of this.enemies) {
      if (e.hp <= 0) continue
      const gap = dist(this.p, e.pos),
        minGap = 0.53 * e.scale
      if (gap < minGap && gap > 0.0001) {
        const push = (minGap - gap) / gap
        this.nav.move(this.p, (this.p.x - e.pos.x) * push, (this.p.z - e.pos.z) * push, 0.34, this.p.y)
      }
    }
    const floor = this.nav.ground(this.p, 0.34)
    this.grounded = this.p.y <= floor
    if (this.grounded) {
      this.p.y = floor
      this.vy = 0
    }
    this.phase += step * len * 2.7
    this.step -= dt
    if (len > 0.2 && this.step < 0 && this.grounded) {
      this.audio.play(run ? 'run' : 'step', 0, 0.58)
      this.step = run ? 0.295 : 0.437
    }
    this.cameraUpdate(dt)
  }
  cameraUpdate(dt) {
    const c = this.camera
    const shake = this.opts.shake ? 1 : 0
    c.position.copy(this.p)
    c.position.y += 1.61 + shake * (0.032 * sin(this.phase * 2) * this.walk + 0.008 * sin(this.time * 2))
    this.recoil = mix(this.recoil, 0, 7.5, dt)
    c.rotation.set(
      this.pitch + this.recoil,
      this.yaw,
      shake * (0.009 * cos(this.phase) * this.walk + 0.047 * this.damage * sin(this.time * 29)),
      'YXZ'
    )
    c.fov = this.opts.angle + this.sprint * 6 - this.ads * 22
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
  }
  render(dt) {
    const i = this.input
    this.arms.update(dt, {
      weapon: this.gun,
      ads: this.ads,
      walk: this.walk,
      phase: this.phase,
      sprint: this.sprint,
      kick: this.kick,
      reload: this.reload,
      melee: this.melee,
      swap: sin(PI * this.swapping),
      ammo: this.inventory[this.gun].rounds,
      time: this.time,
      dx: i.dx,
      dy: i.dy,
    })
    i.dx = i.dy = 0
    this.renderer.clear()
    this.renderer.render(this.scene, this.camera)
    this.arms.render(this.renderer)
  }
  tick(dt) {
    this.time += dt
    for (const key of [
      'instant',
      'invincible',
      'tipTimer',
      'scoreTimer',
      'markerTimer',
      'roundTimer',
      'healDelay',
    ])
      this[key] = max(0, (this[key] || 0) - dt)
    this.damage = max(0, this.damage - dt * 1.41)
    if (!this.healDelay) this.health = min(this.maxHealth, this.health + dt * 13)
    this.move(dt)
    this.world.update(dt, this.time, this.camera, this.audio, this.opts.quality)
    this.render(dt)
    if (this.ending) this.end(this)
  }
}
