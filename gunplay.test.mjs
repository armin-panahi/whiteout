import assert from 'node:assert/strict'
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
