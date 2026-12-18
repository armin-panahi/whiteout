import assert from 'node:assert/strict'
import { Navigation } from './src/nav.js'

const nav = new Navigation([{ x: 0, z: 0, w: 2, d: 6, h: 1 }])
const source = { x: 3, z: 0 },
  target = { x: -3, z: 0 }
assert.equal(nav.clear(source, target, 0.32), false)
assert.equal(nav.ground({ x: 0, z: 0 }, 0.32), 1)
for (let i = 0; i < 240; i++) {
  const dir = nav.steer(source, target)
  nav.move(source, dir.x * 0.05, dir.z * 0.05, 0.32)
  assert.equal(nav.ground(source, 0.32), 0)
}
assert.ok(Math.hypot(source.x - target.x, source.z - target.z) < 0.1)
