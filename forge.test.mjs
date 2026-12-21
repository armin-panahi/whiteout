import assert from 'node:assert/strict'
import { guns, weaponStats } from './src/arsenal.js'
import { advanceForge, forgeCost, forgeDuration, startForge } from './src/forge.js'
import { takeWeapon } from './src/mystery.js'
import { snapshot, readCheckpoint } from './src/progression.js'
import harborSave from './progression.test.mjs'

const player = () => ({
  ...structuredClone(harborSave),
  points: forgeCost * 2,
  perks: new Set(),
})

const poor = player()
poor.points = forgeCost - 1
assert.equal(startForge(poor), 'poor')
assert.equal(poor.points, forgeCost - 1)
for (const action of ['swapping', 'throwTime', 'melee']) {
  const busy = player()
  busy[action] = 0.5
  assert.equal(startForge(busy), 'busy')
  assert.equal(busy.points, forgeCost * 2)
}

for (const [id, base] of Object.entries(guns)) {
  const run = player()
  run.gun = id
  const entry = { rounds: 0, stock: 0 }
  run.inventory = { [id]: entry }
  assert.equal(startForge(run), 'started')
  assert.equal(startForge(run), 'busy')
  assert.equal(advanceForge(run, forgeDuration / 2), false)
  assert.equal(weaponStats(id, entry), base)
  assert.equal(advanceForge(run, forgeDuration / 2), true)
  const stats = weaponStats(id, entry)
  assert.equal(stats.dmg, base.dmg * 2)
  assert.ok(stats.name && stats.name !== base.name)
  assert.equal(entry.rounds, Math.ceil(base.mag * 1.5))
  assert.equal(entry.stock, Math.ceil(base.reserve * 1.5))
  assert.equal(startForge(run), 'upgraded')
  assert.equal(advanceForge(run, 5), false)
  assert.equal(run.points, forgeCost)
}

const run = player()
startForge(run)
assert.equal(takeWeapon(run, 'plasma'), false)
advanceForge(run, 1)
const saved = snapshot(run)
assert.equal(saved.forgeTime, forgeDuration - 1)
assert.equal(advanceForge(saved, forgeDuration), true)
assert.equal(saved.points, forgeCost)
assert.equal(saved.inventory.rifle.forged, true)
assert.deepEqual(saved.inventory.pistol, harborSave.inventory.pistol)
const restored = snapshot(saved)
assert.ok(!Object.hasOwn(restored, 'forgeTime'))
assert.equal(takeWeapon(saved, 'plasma'), true)
assert.equal(saved.inventory.plasma.forged, undefined)
saved.swapping = 0
assert.equal(takeWeapon(saved, 'rifle'), true)
assert.equal(saved.inventory.rifle.forged, undefined)
assert.equal(saved.inventory.rifle.rounds, guns.rifle.mag)

// Exercise the actual checkpoint validator without a browser storage dependency.
const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
let slot
try {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify(slot) },
  })
  for (slot of [harborSave, snapshot(run), restored]) assert.deepEqual(readCheckpoint('harbor'), slot)
  slot = { ...restored, forgeTime: 1 }
  assert.equal(readCheckpoint('harbor'), null)
  slot = { ...harborSave, forgeTime: 200 }
  assert.equal(readCheckpoint('harbor'), null)
  slot = structuredClone(restored)
  slot.inventory.rifle.forged = 'true'
  assert.equal(readCheckpoint('harbor'), null)
  slot.inventory.rifle.forged = false
  assert.equal(readCheckpoint('harbor'), null)
} finally {
  if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage)
  else delete globalThis.localStorage
}
