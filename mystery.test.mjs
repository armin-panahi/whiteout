import assert from 'node:assert/strict'
import { cost, draw, MysteryBox, takeWeapon, validOffer } from './src/mystery.js'
import { guns } from './src/arsenal.js'
import { snapshot } from './src/progression.js'

const player = { points: cost - 1, gun: 'pistol', inventory: { pistol: { rounds: 3, stock: 50 } } }
const box = new MysteryBox()
assert.equal(box.open(player), false)
assert.equal(player.points, cost - 1)
player.points = cost * 2
assert.equal(
  box.open(player, () => 0),
  true
)
assert.equal(box.open(player), false)
assert.equal(box.claim(player), false)
assert.equal(player.points, cost)
assert.equal(box.phase, 'rolling')
const restored = new MysteryBox(snapshot({ ...player, box, perks: new Set() }).box)
assert.equal(restored.step(2.5), 'boxWin')
assert.equal(restored.preview, 'rifle')
assert.equal(restored.claim(player), true)
assert.equal(restored.claim(player), false)
assert.equal(player.gun, 'rifle')
assert.equal(player.inventory.rifle.rounds, guns.rifle.mag)
assert.equal(player.inventory.pistol.rounds, 3)
assert.equal(box.step(13), 'boxClose')
assert.equal(box.phase, 'idle')
assert.equal(box.claim(player), false)
assert.equal(player.points, cost)
assert.equal(
  box.open(player, () => 0.999),
  true
)
box.step(3)
assert.equal(box.claim(player), false) // swapping
player.swapping = 0
player.gun = 'pistol'
assert.equal(box.claim(player), true)
assert.deepEqual(Object.keys(player.inventory), ['plasma', 'rifle'])
assert.equal(player.gun, 'plasma')
assert.equal(player.points, 0)
player.swapping = 0
assert.equal(takeWeapon(player, 'rifle'), false)
assert.equal(takeWeapon(player, 'shotgun'), true)
assert.deepEqual(Object.keys(player.inventory), ['shotgun', 'rifle'])
assert.equal(validOffer({ weapon: 'rifle', remaining: 2 }, player.inventory), false)
assert.equal(validOffer({ weapon: 'smg', remaining: -1 }, player.inventory), false)
assert.equal(validOffer({ weapon: 'smg', remaining: 2 }, player.inventory), true)
const legacy = {
  gun: 'rifle',
  inventory: { rifle: {}, pistol: {}, shotgun: {} },
}
assert.equal(takeWeapon(legacy, 'revolver'), true)
assert.deepEqual(Object.keys(legacy.inventory), ['revolver', 'pistol', 'shotgun'])
const all = new Set()
for (let i = 0; i < 100; i++) {
  all.add(draw({ pistol: {} }, () => (i + 0.5) / 100))
  assert.ok(
    !Object.hasOwn(
      player.inventory,
      draw(player.inventory, () => (i + 0.5) / 100)
    )
  )
}
assert.deepEqual(all, new Set(Object.keys(guns).filter(id => id !== 'pistol')))
