import assert from 'node:assert/strict'
import { BoxGeometry, Ray, Vector3 } from 'three'
import { Surfaces } from './src/surfaces.js'
import { plateHit } from './src/range.js'
import { Recoil, nextShotDelay, pelletOffset } from './src/gunplay.js'

function continuousFire(fps, interval, seconds) {
  let wait = 0,
    shots = 0
  for (let frame = 0; frame < fps * seconds; frame++) {
    const dt = 1 / fps
    if (wait > dt) wait -= dt
    else {
      wait = nextShotDelay(interval, wait, dt, true)
      shots++
    }
  }
  return shots
}

for (const interval of [0.103, 0.23, 0.76]) {
  for (const fps of [15, 30, 60, 144]) {
    const shots = continuousFire(fps, interval, 10)
    assert.ok(Math.abs(shots - 10 / interval) <= 1, `${shots} shots at ${fps} FPS`)
  }
}
assert.equal(nextShotDelay(0.103, 0, 0.08, true), 0.103)
assert.equal(nextShotDelay(0.103, 0.02, 0.08, false), 0.103)

const spring = new Recoil()
spring.fire(0.05, 0, true, -1)
spring.step(1 / 28)
assert.ok(Math.abs(spring.lift - 0.05) < 1e-8)
assert.ok(spring.side < 0)
spring.step(0.8)
assert.ok(Math.abs(spring.lift) < 1e-8 && Math.abs(spring.side) < 1e-8)
spring.reset()
spring.fire(0.05, 1, false, 1)
for (let frame = 0; frame < 5; frame++) spring.step(1 / 140)
assert.ok(Math.abs(spring.lift - 0.029) < 1e-8)
assert.equal(spring.side, 0)

const pellets = Array.from({ length: 9 }, (_, i) => pelletOffset(i, 0, 1, () => 0.5))
assert.ok(Math.hypot(...pellets[0]) < 0.18)
assert.equal(new Set(pellets.slice(1).map(([x, y]) => Math.round((Math.atan2(x, y) * 4) / Math.PI))).size, 8)
assert.ok(pellets.every(point => Math.hypot(...point) <= 1))

const surfaces = new Surfaces('snow')
surfaces.add(new BoxGeometry(3, 3, 1).translate(0, 1, -8), 'stone')
surfaces.add(new BoxGeometry(2, 2, 0.2).rotateY(Math.PI / 4).translate(0, 1, -4), 'metal')
const ray = new Ray(new Vector3(0, 1, 0), new Vector3(0, 0, -1))
const panel = surfaces.cast(ray)
const plates = [{ x: 0.2, y: 1, z: -9 }, { x: 0, y: 1, z: -3 }]
assert.equal(plateHit(plates, ray, 2), null)
assert.equal(plateHit(plates, ray, 12).center, true)
plates[1].down = 1
assert.equal(plateHit(plates, ray, 12).center, false)
assert.equal(plateHit(plates, ray, 5), null)
plates[0].x = 0.5
assert.equal(plateHit(plates, ray, 12), null)
assert.equal(panel.material, 'metal')
assert.ok(Math.abs(panel.point.z + 4 - 0.1 * Math.SQRT2) < 1e-5)
assert.ok(Math.abs(panel.normal.x - Math.SQRT1_2) < 1e-5)
assert.equal(surfaces.cast(ray, 2), null)
ray.direction.set(0, 1, 0)
assert.equal(surfaces.cast(ray), null)
ray.direction.set(0, -1, 0)
assert.equal(surfaces.cast(ray).material, 'snow')
